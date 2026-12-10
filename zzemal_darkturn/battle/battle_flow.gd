extends Node
## 전투 진행 제어. 아군 차례: 제한 시간 안에 이동(move_*) + 평타 연타(confirm, 최대 3타) + 스킬 1회(skill_1) + 추가 행동(skill_2 등).
## 행동은 예비 동작 → 명중 → 회복 동작 순서이고, 그동안에도 시간이 흐른다.
## 적 차례: 아군 차례 동안 보여 준 의도(스킬·대상)대로 다가와 예고 후 공격. 예고 끝 직전에 dodge를 누르면 회피.
## 화면 노드는 참조하지 않고 EventBus로만 알린다.

const EnemyAI = preload("res://battle/logic/enemy_ai.gd")
const TurnClock = preload("res://battle/logic/turn_clock.gd")
const WeakPoint = preload("res://battle/logic/weak_point.gd")
const DodgeWindow = preload("res://battle/logic/dodge_window.gd")
const UnitFactory = preload("res://actors/unit_factory.gd")
const Formation = preload("res://battle/logic/formation.gd")
const RelicEffects = preload("res://battle/logic/relic_effects.gd")

enum Phase { IDLE, MOVE, WINDUP, RECOVER, ENEMY, ENEMY_WINDUP, ENDED }

const SKILL_ACTIONS := ["confirm", "skill_1", "skill_2"]
const MY_PHASES := [Phase.MOVE, Phase.WINDUP, Phase.RECOVER]

var state
var phase: Phase = Phase.IDLE
var rng := RandomNumberGenerator.new()
var clock
var actor
var dodge
var enemy_targets: Array = []
var _skill_id := ""
var _targets: Array = []
var _crits := {}
var _phase_end_ms := 0.0
var _weak_window := 500.0
var _weak_warn := 350.0


func setup(battle_state) -> void:
	state = battle_state
	rng.randomize()
	state.generate_terrain(rng)
	for e in state.enemies:
		WeakPoint.assign(e, state.config, rng)
	_weak_window = WeakPoint.window_ms(state.config, state.mods)
	_weak_warn = float(state.config.get("weak", {}).get("warn_ms", 350))
	state.unit_damaged.connect(func(u, a, c): EventBus.unit_damaged.emit(u, a, c))
	state.unit_healed.connect(func(u, a): EventBus.unit_healed.emit(u, a))
	state.unit_died.connect(func(u): EventBus.unit_died.emit(u))
	state.status_changed.connect(func(u): EventBus.status_changed.emit(u))


func start() -> void:
	EventBus.battle_started.emit(state.allies, state.enemies)
	_next_turn()


func now_ms() -> float:
	return float(Time.get_ticks_msec())


func _flow_s(key: String) -> float:
	return float(state.config.get("flow", {}).get(key, 500)) / 1000.0


func my_turn() -> bool:
	return actor != null and actor.is_ally and phase in MY_PHASES


## 화면용 약점 상태: 0 닫힘 / 1 곧 열림 / 2 열림. 아군 차례 + 현재 유닛 기본 공격 사거리 안의 적만.
func weak_state(u) -> int:
	if u.is_ally or not u.is_alive() or not my_turn() or u.pos.distance_to(actor.pos) > attack_range(actor):
		return 0
	return WeakPoint.state(u, now_ms(), _weak_window, _weak_warn)


func weak_visible(u) -> bool:
	return weak_state(u) == 2


## 적이 다음 차례에 닿을 수 있는 거리(이동 + 최대 사거리).
func threat_radius(e) -> float:
	var r := 0.0
	for id in e.skills:
		r = maxf(r, state.reach_of(id))
	return e.move_dist + r


func threatens(e, u) -> bool:
	return e.is_alive() and e.pos.distance_to(u.pos) <= threat_radius(e)


func attack_range(u) -> float:
	return state.reach_of(u.skills[0]) if not u.skills.is_empty() else 1.8


func _next_turn() -> void:
	var result = state.outcome()
	if result != null:
		phase = Phase.ENDED
		EventBus.battle_ended.emit(result)
		return
	actor = state.next_actor()
	state.begin_turn(actor)
	phase = Phase.IDLE
	if actor.is_ally:
		for e in state.enemies:
			EnemyAI.refresh_intent(e, state, rng)
	EventBus.turn_started.emit(actor, state.preview())
	await get_tree().create_timer(_flow_s("turn_start_pause_ms")).timeout
	if actor.is_ally:
		clock = TurnClock.new(state.turn_time_ms())
		phase = Phase.MOVE
		EventBus.player_turn_started.emit(actor, clock.total_ms)
		EventBus.skills_changed.emit(actor)
	else:
		_enemy_turn()


# --- 아군 ---

func _physics_process(delta: float) -> void:
	if not my_turn():
		return
	var now := now_ms()
	match phase:
		Phase.MOVE:
			var dir := Input.get_vector("move_left", "move_right", "move_up", "move_down")
			if dir.length() > 0.1:
				clock.start(now)
				state.move(actor, dir * actor.move_speed * delta)
			if clock.expired(now):
				_end_turn()
				return
		Phase.WINDUP:
			if now >= _phase_end_ms:
				_impact(now)
		Phase.RECOVER:
			if now >= _phase_end_ms:
				_after_action(now)
	if clock != null:
		EventBus.turn_time_changed.emit(clock.remaining(now), clock.total_ms, clock.started)


func _unhandled_input(event: InputEvent) -> void:
	if event.is_echo():
		return
	if phase == Phase.ENEMY_WINDUP and event.is_action_pressed("dodge") and dodge != null:
		get_viewport().set_input_as_handled()
		var r: String = dodge.press(now_ms())
		if r != DodgeWindow.PENDING:
			EventBus.dodge_result.emit(enemy_targets, r)
		return
	if phase != Phase.MOVE:
		return
	if event.is_action_pressed("end_turn"):
		get_viewport().set_input_as_handled()
		_end_turn()
		return
	for i in SKILL_ACTIONS.size():
		if event.is_action_pressed(SKILL_ACTIONS[i]):
			get_viewport().set_input_as_handled()
			if i < actor.skills.size():
				use_skill(actor.skills[i])
			return


## 스킬 사용 시작. 약점 판정은 누른 순간 기준.
func use_skill(skill_id: String) -> void:
	if phase != Phase.MOVE:
		return
	var reason: String = state.use_block_reason(actor, skill_id)
	if reason != "":
		EventBus.action_denied.emit(actor, reason)
		return
	var now := now_ms()
	clock.start(now)
	_skill_id = skill_id
	_targets = state.targets_for(actor, skill_id)
	_crits = _weak_crits(_targets, now)
	var s: Dictionary = state.skill(skill_id)
	if not _targets.is_empty() and _targets[0] != actor and not s.has("dash") and not s.has("area"):
		state.face(actor, _targets[0])
	var windup := float(s.get("windup_ms", 300))
	phase = Phase.WINDUP
	_phase_end_ms = now + windup
	EventBus.action_started.emit(actor, skill_id, _targets, windup, _crits)


func _weak_crits(targets: Array, now: float) -> Dictionary:
	var out := {}
	for t in targets:
		if not t.is_ally and WeakPoint.exposed(t, now, _weak_window):
			out[t] = true
	return out


func _impact(now: float) -> void:
	if clock.expired(now):
		EventBus.action_cancelled.emit(actor, "시간 초과")
		_end_turn()
		return
	if state.skill(_skill_id).has("dash"):
		_targets = state.targets_for(actor, _skill_id)
		_crits.merge(_weak_crits(_targets, now))
	var results: Array = state.resolve(actor, _skill_id, _targets, _crits)
	for r in results:
		if r["kind"] == "haste":
			_add_time(float(r["amount"]))
	var crit_ms := float(state.mods.get("crit_time_ms", 0))
	if crit_ms > 0 and results.any(func(r): return r.get("crit", false) and r["kind"] == "damage"):
		_add_time(crit_ms)
	var kill_ms := RelicEffects.kill_bonus_ms(state.mods, results)
	if kill_ms > 0:
		_add_time(kill_ms)
	EventBus.action_resolved.emit(actor, _skill_id, results)
	EventBus.skills_changed.emit(actor)
	phase = Phase.RECOVER
	_phase_end_ms = now + float(state.skill(_skill_id).get("recover_ms", 250))


func _add_time(ms: float) -> void:
	clock.total_ms += ms
	EventBus.turn_time_added.emit(ms)


func _after_action(now: float) -> void:
	if state.outcome() != null or clock.expired(now):
		_end_turn()
	else:
		phase = Phase.MOVE


# --- 적 ---

func _enemy_turn() -> void:
	phase = Phase.ENEMY
	var plan := EnemyAI.plan(actor, state, rng)
	actor.intent = {}
	await _walk(plan["dest"])
	var skill_id: String = plan["skill"]
	if skill_id == "" or not state.can_use(actor, skill_id):
		EventBus.enemy_waited.emit(actor)
		_end_turn()
		return
	var targets: Array = state.targets_for(actor, skill_id)
	var s: Dictionary = state.skill(skill_id)
	state.guard_hits = {}
	if not s.get("aoe", false) and not s.has("area"):
		if plan["target"] in targets:
			targets = [plan["target"]]
		var guard = Formation.guard_for(state, actor, targets[0]) if targets[0] != actor else null
		if guard != null:
			targets = [guard]
			state.guard_hits[guard] = true
	if targets[0] != actor:
		state.face(actor, targets[0])
	var telegraph := float(actor.telegraph_ms) + float(state.mods.get("telegraph_bonus_ms", 0))
	enemy_targets = targets.filter(func(t): return t.is_ally)
	dodge = null
	if s.get("effect", "damage") == "damage" and not enemy_targets.is_empty():
		var d: Dictionary = state.config.get("dodge", {})
		dodge = DodgeWindow.new(now_ms() + telegraph, float(d.get("before_ms", 260)), float(d.get("lockout_ms", 450)))
	phase = Phase.ENEMY_WINDUP
	EventBus.action_started.emit(actor, skill_id, targets, telegraph, {})
	await get_tree().create_timer(telegraph / 1000.0).timeout
	phase = Phase.ENEMY
	var dodged: bool = dodge != null and dodge.succeeded()
	var results: Array = state.resolve(actor, skill_id, targets, {}, dodged)
	state.guard_hits = {}
	if dodged and float(state.mods.get("dodge_bless", 0)) > 0:
		for t in enemy_targets:
			t.statuses["blessed"] = true
			EventBus.status_changed.emit(t)
	for r in results:
		if r["kind"] == "summon":
			_spawn(String(r["id"]))
	EventBus.action_resolved.emit(actor, skill_id, results)
	dodge = null
	if float(plan["retreat"]) > 0.0 and actor.is_alive():
		await get_tree().create_timer(0.25).timeout
		var away: Vector2 = actor.pos - plan["target"].pos
		await _walk(actor.pos + away.normalized() * float(plan["retreat"]))
	_end_turn()


func _walk(dest: Vector2) -> void:
	var from: Vector2 = actor.pos
	state.move(actor, dest - actor.pos)
	var t := from.distance_to(actor.pos) / float(state.config.get("enemy_ai", {}).get("walk_speed", 4.0))
	if t > 0.05:
		await get_tree().create_timer(t + 0.1).timeout


func _spawn(enemy_id: String) -> void:
	var u = UnitFactory.build_enemy(enemy_id, DataDB.table("enemies"), state.enemies.size() + 1, state.mods)
	state.add_enemy(u, actor.pos)
	WeakPoint.assign(u, state.config, rng)
	EventBus.unit_spawned.emit(u)


# --- 공통 ---

func _end_turn() -> void:
	if phase == Phase.ENDED:
		return
	phase = Phase.IDLE
	clock = null
	state.end_turn(actor)
	EventBus.turn_time_changed.emit(0.0, 1.0, false)
	await get_tree().create_timer(_flow_s("result_pause_ms")).timeout
	_next_turn()
