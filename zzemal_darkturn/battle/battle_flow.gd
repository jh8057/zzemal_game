extends Node
## 전투 진행 제어(순수 턴제, 2026-12-13).
## 아군 차례: 대상 고르기(move_* 또는 클릭) → 행동 하나(confirm 평타 / skill_1 / skill_2 / end_turn 방어) → 차례 끝.
## 피해를 주는 행동은 타격마다 타이밍 고리가 뜬다(timing_ring.gd). 고리가 겹칠 때 confirm 또는 클릭.
## 적 차례: 아군 차례 동안 보여 준 의도(스킬·대상)대로 예고 후 공격. 회피 입력 없음.
## 매복(ambush.gd): 정해진 차례 수가 지나면 적이 새로 튀어나온다.
## 화면 노드는 참조하지 않고 EventBus로만 알린다.

const EnemyAI = preload("res://battle/logic/enemy_ai.gd")
const TimingRing = preload("res://battle/logic/timing_ring.gd")
const Ambush = preload("res://battle/logic/ambush.gd")
const Combo = preload("res://battle/logic/combo.gd")
const UnitFactory = preload("res://actors/unit_factory.gd")

enum Phase { IDLE, SELECT, ACTING, ENEMY, ENDED }

const SKILL_ACTIONS := ["confirm", "skill_1", "skill_2"]
const GUARD_SKILL := "guard"

var state
var phase: Phase = Phase.IDLE
var rng := RandomNumberGenerator.new()
var actor
var focus               # 아군이 고른 대상 적
var ring                # 진행 중인 타이밍 고리(없으면 null)
var ambush := {}        # 남은 매복 계획 {at, group}
var turns_taken := 0


func setup(battle_state, ambush_plan: Dictionary = {}) -> void:
	state = battle_state
	ambush = ambush_plan
	rng.randomize()
	state.unit_damaged.connect(func(u, a, c): EventBus.unit_damaged.emit(u, a, c))
	state.unit_healed.connect(func(u, a): EventBus.unit_healed.emit(u, a))
	state.unit_died.connect(func(u): EventBus.unit_died.emit(u))
	state.tide_rose.connect(func(l): EventBus.tide_rose.emit(l))
	state.status_changed.connect(func(u): EventBus.status_changed.emit(u))


func start() -> void:
	EventBus.battle_started.emit(state.allies, state.enemies)
	_next_turn()


func now_ms() -> float:
	return float(Time.get_ticks_msec())


func _flow_s(key: String) -> float:
	return float(state.config.get("flow", {}).get(key, 500)) / 1000.0


func _wait(seconds: float) -> void:
	await get_tree().create_timer(seconds).timeout


func my_turn() -> bool:
	return actor != null and actor.is_ally and phase == Phase.SELECT


func _next_turn() -> void:
	var result = state.outcome()
	if result != null:
		phase = Phase.ENDED
		EventBus.battle_ended.emit(result)
		return
	if Ambush.due(ambush, turns_taken, state.alive_count(state.enemies), state.config):
		await _spring_ambush()
	actor = state.next_actor()
	state.begin_turn(actor)
	phase = Phase.IDLE
	if actor.is_ally:
		for e in state.enemies:
			EnemyAI.refresh_intent(e, state, rng)
	EventBus.turn_started.emit(actor, state.preview())
	await _wait(_flow_s("turn_start_pause_ms"))
	if actor.is_ally:
		_set_focus(_default_focus())
		phase = Phase.SELECT
		EventBus.player_turn_started.emit(actor)
		EventBus.skills_changed.emit(actor)
	else:
		_enemy_turn()


# --- 대상 고르기 ---

## 기본 대상: 이전에 고른 적(살아 있으면) > 지금 조작하는 아군을 노리는 적 > 첫 번째 적.
func _default_focus():
	if focus != null and focus.is_alive():
		return focus
	var pool := targetable()
	for e in pool:
		if e.intent.get("target") == actor:
			return e
	return pool[0] if not pool.is_empty() else null


## 고를 수 있는 적(화면 위→아래, 왼쪽→오른쪽 순).
func targetable() -> Array:
	var pool: Array = state.alive(state.enemies)
	pool.sort_custom(func(a, b): return a.pos.y < b.pos.y - 0.01 or (absf(a.pos.y - b.pos.y) <= 0.01 and a.pos.x < b.pos.x))
	return pool


func _set_focus(u) -> void:
	focus = u
	EventBus.focus_changed.emit(u)


## 화면 클릭 등으로 대상을 직접 고른다.
func select_focus(u) -> void:
	if my_turn() and u != null and not u.is_ally and u.is_alive() and u != focus:
		_set_focus(u)
		EventBus.ui_moved.emit()


func cycle_focus(step: int) -> void:
	var pool := targetable()
	if pool.is_empty():
		return
	var i := pool.find(focus)
	_set_focus(pool[posmod(i + step, pool.size())])
	EventBus.ui_moved.emit()


# --- 입력 ---

func _unhandled_input(event: InputEvent) -> void:
	if event.is_echo():
		return
	if phase == Phase.ACTING and ring != null and _is_press(event):
		get_viewport().set_input_as_handled()
		ring.press(now_ms())
		return
	if phase != Phase.SELECT:
		return
	if event.is_action_pressed("move_up") or event.is_action_pressed("move_left"):
		get_viewport().set_input_as_handled()
		cycle_focus(-1)
	elif event.is_action_pressed("move_down") or event.is_action_pressed("move_right"):
		get_viewport().set_input_as_handled()
		cycle_focus(1)
	elif event.is_action_pressed("end_turn"):
		get_viewport().set_input_as_handled()
		use_skill(GUARD_SKILL)
	else:
		for i in SKILL_ACTIONS.size():
			if event.is_action_pressed(SKILL_ACTIONS[i]):
				get_viewport().set_input_as_handled()
				if i < actor.skills.size():
					use_skill(actor.skills[i])
				return


func _is_press(event: InputEvent) -> bool:
	if event.is_action_pressed("confirm"):
		return true
	return event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT


## 타이밍 고리 입력(화면 클릭을 battle_scene이 넘겨줄 때).
func press_timing() -> void:
	if phase == Phase.ACTING and ring != null:
		ring.press(now_ms())


# --- 아군 행동 ---

## 행동 하나를 하고 차례를 끝낸다. 방어(guard)도 같은 길로 처리한다.
func use_skill(skill_id: String) -> void:
	if not my_turn():
		return
	var reason: String = state.use_block_reason(actor, skill_id)
	if reason != "":
		EventBus.action_denied.emit(actor, reason)
		return
	phase = Phase.ACTING
	await _perform(skill_id)
	_end_turn()


func _perform(skill_id: String) -> void:
	var s: Dictionary = state.skill(skill_id)
	var timed: bool = s.get("effect", "damage") == "damage" and s.get("target", "enemy") == "enemy"
	var hits := Combo.max_hits(s) if Combo.is_basic(s) else 1
	for i in hits:
		if state.outcome() != null:
			return
		if focus == null or not focus.is_alive():
			_set_focus(_default_focus())
		var targets: Array = state.targets_for(actor, skill_id, focus)
		if targets.is_empty():
			return
		var timing := ""
		if timed:
			timing = await _timing(skill_id, targets)
			targets = state.targets_after_timing(actor, skill_id, targets, focus, timing)
		else:
			var windup := float(s.get("windup_ms", 300))
			EventBus.action_started.emit(actor, skill_id, targets, windup, {})
			await _wait(windup / 1000.0)
		var crits := {}
		if timing == TimingRing.PERFECT:
			for t in targets:
				crits[t] = true
		var results: Array = state.resolve(actor, skill_id, targets, crits, timing)
		if skill_id == GUARD_SKILL and float(state.mods.get("guard_bless", 0)) > 0:
			actor.statuses["blessed"] = true
			EventBus.status_changed.emit(actor)
		EventBus.action_resolved.emit(actor, skill_id, results)
		EventBus.skills_changed.emit(actor)
		await _wait(float(s.get("recover_ms", 250)) / 1000.0)


## 타이밍 고리 하나를 띄우고 판정을 기다린다.
func _timing(skill_id: String, targets: Array) -> String:
	ring = TimingRing.from_config(now_ms(), state.config, state.mods, rng, state.skill(skill_id).get("ring", {}))
	EventBus.action_started.emit(actor, skill_id, targets, ring.hit_ms - now_ms(), {})
	EventBus.timing_started.emit(targets, ring)
	while not ring.finished(now_ms()):
		await get_tree().process_frame
	var result: String = ring.result
	var lean: String = ring.lean()
	ring = null
	EventBus.timing_judged.emit(targets, result, lean)
	return result


# --- 적 ---

func _enemy_turn() -> void:
	phase = Phase.ENEMY
	var plan := EnemyAI.plan(actor, state, rng)
	actor.intent = {}
	var skill_id: String = plan["skill"]
	if skill_id == "" or not state.can_use(actor, skill_id):
		EventBus.enemy_waited.emit(actor)
		_end_turn()
		return
	var targets: Array = state.targets_for(actor, skill_id, plan["target"])
	var telegraph := float(actor.telegraph_ms)
	EventBus.action_started.emit(actor, skill_id, targets, telegraph, {})
	await _wait(telegraph / 1000.0)
	var results: Array = state.resolve(actor, skill_id, targets)
	for r in results:
		if r["kind"] == "summon":
			_spawn(String(r["id"]), false)
	EventBus.action_resolved.emit(actor, skill_id, results)
	_end_turn()


## 매복: 나올 자리를 먼저 알리고(불이 꺼지고 땅이 갈라지는 연출 시간), 한 마리씩 느리게 기어 나온다.
func _spring_ambush() -> void:
	var group: Array = Ambush.fit(ambush.get("group", []), state.alive_count(state.enemies), state.config)
	ambush = {}
	if group.is_empty():
		return
	phase = Phase.IDLE
	EventBus.ambush_started.emit(state.free_slots(group.size()))
	await _wait(_flow_s("ambush_buildup_ms"))
	for id in group:
		_spawn(String(id), true)
		await _wait(_flow_s("ambush_pause_ms"))
	EventBus.ambush_finished.emit()
	await _wait(0.5)


func _spawn(enemy_id: String, ambusher: bool) -> void:
	var u = UnitFactory.build_enemy(enemy_id, DataDB.table("enemies"), state.enemies.size() + 1, state.mods)
	state.add_enemy(u)
	if ambusher and float(state.mods.get("ambush_stagger", 0)) > 0:
		u.statuses["staggered"] = true
	EventBus.unit_spawned.emit(u)


# --- 공통 ---

func _end_turn() -> void:
	if phase == Phase.ENDED:
		return
	phase = Phase.IDLE
	state.end_turn(actor)
	turns_taken += 1
	await _wait(_flow_s("result_pause_ms"))
	_next_turn()
