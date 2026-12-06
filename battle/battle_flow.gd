extends Node
## 전투 진행 제어. 아군 차례: 제한 시간 안에 이동(move_*) + 행동 1회(confirm/skill_1) + 추가 행동(돌진).
## 행동은 예비 동작 → 명중 → 회복 동작 순서이고, 그동안에도 시간이 흐른다.
## 적 차례: 자동으로 다가와 공격. 화면 노드는 참조하지 않고 EventBus로만 알린다.

const EnemyAI = preload("res://battle/logic/enemy_ai.gd")
const TurnClock = preload("res://battle/logic/turn_clock.gd")
const WeakPoint = preload("res://battle/logic/weak_point.gd")

enum Phase { IDLE, MOVE, WINDUP, RECOVER, ENEMY, ENDED }

const SKILL_ACTIONS := ["confirm", "skill_1", "skill_2"]

var state
var phase: Phase = Phase.IDLE
var rng := RandomNumberGenerator.new()
var clock
var actor
var _skill_id := ""
var _targets: Array = []
var _crits := {}
var _phase_end_ms := 0.0
var _weak_window := 420.0


func setup(battle_state) -> void:
	state = battle_state
	rng.randomize()
	for e in state.enemies:
		WeakPoint.assign(e, state.config, rng)
	_weak_window = WeakPoint.window_ms(state.config, state.mods)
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


## 화면용: 지금 이 적의 약점 반짝임을 보여 줄지(아군 차례 + 현재 행동 유닛의 기본 공격 사거리 안).
func weak_visible(u) -> bool:
	if u.is_ally or not u.is_alive() or actor == null or not actor.is_ally:
		return false
	if phase != Phase.MOVE and phase != Phase.WINDUP and phase != Phase.RECOVER:
		return false
	return u.pos.distance_to(actor.pos) <= attack_range(actor) and WeakPoint.exposed(u, now_ms(), _weak_window)


## 적이 다음 차례에 닿을 수 있는 거리(이동 + 최대 사거리).
func threat_radius(e) -> float:
	var r := 0.0
	for id in e.skills:
		r = maxf(r, float(state.skill(id).get("range", 1.7)))
	return e.move_dist + r


func threatens(e, u) -> bool:
	return e.is_alive() and e.pos.distance_to(u.pos) <= threat_radius(e)


func attack_range(u) -> float:
	return float(state.skill(u.skills[0]).get("range", 1.8)) if not u.skills.is_empty() else 1.8


func _next_turn() -> void:
	var result = state.outcome()
	if result != null:
		phase = Phase.ENDED
		EventBus.battle_ended.emit(result)
		return
	actor = state.next_actor()
	state.begin_turn(actor)
	phase = Phase.IDLE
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
	if actor == null or not actor.is_ally:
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
		Phase.WINDUP:
			if now >= _phase_end_ms:
				_impact(now)
		Phase.RECOVER:
			if now >= _phase_end_ms:
				_after_action(now)
	if clock != null and phase != Phase.ENDED:
		EventBus.turn_time_changed.emit(clock.remaining(now), clock.total_ms, clock.started)


func _unhandled_input(event: InputEvent) -> void:
	if phase != Phase.MOVE or event.is_echo():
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
	_crits = {}
	for t in _targets:
		if not t.is_ally and WeakPoint.exposed(t, now, _weak_window):
			_crits[t] = true
	if not _targets.is_empty() and _targets[0] != actor and not state.skill(skill_id).has("dash"):
		state.face(actor, _targets[0])
	var windup := float(state.skill(skill_id).get("windup_ms", 300))
	phase = Phase.WINDUP
	_phase_end_ms = now + windup
	EventBus.action_started.emit(actor, skill_id, _targets, windup, _crits)


func _impact(now: float) -> void:
	if clock.expired(now):
		EventBus.action_cancelled.emit(actor, "시간 초과")
		_end_turn()
		return
	if state.skill(_skill_id).has("dash"):
		_targets = state.targets_for(actor, _skill_id)
		for t in _targets:
			if WeakPoint.exposed(t, now, _weak_window):
				_crits[t] = true
	var results: Array = state.resolve(actor, _skill_id, _targets, _crits)
	EventBus.action_resolved.emit(actor, _skill_id, results)
	EventBus.skills_changed.emit(actor)
	phase = Phase.RECOVER
	_phase_end_ms = now + float(state.skill(_skill_id).get("recover_ms", 250))


func _after_action(now: float) -> void:
	if state.outcome() != null or clock.expired(now):
		_end_turn()
	else:
		phase = Phase.MOVE


# --- 적 ---

func _enemy_turn() -> void:
	phase = Phase.ENEMY
	var plan := EnemyAI.plan(actor, state, rng)
	var from: Vector2 = actor.pos
	state.move(actor, plan["dest"] - actor.pos)
	var walk := from.distance_to(actor.pos) / float(state.config.get("enemy_ai", {}).get("walk_speed", 4.0))
	if walk > 0.05:
		await get_tree().create_timer(walk + 0.1).timeout
	var target = plan["target"]
	var skill_id: String = plan["skill"]
	if target == null or skill_id == "" or not state.can_use(actor, skill_id):
		EventBus.enemy_waited.emit(actor)
		_end_turn()
		return
	var targets: Array = state.targets_for(actor, skill_id)
	if not state.skill(skill_id).get("aoe", false):
		targets = [target] if target in targets else targets
	state.face(actor, targets[0])
	EventBus.action_started.emit(actor, skill_id, targets, float(actor.telegraph_ms), {})
	await get_tree().create_timer(actor.telegraph_ms / 1000.0).timeout
	var results: Array = state.resolve(actor, skill_id, targets)
	EventBus.action_resolved.emit(actor, skill_id, results)
	_end_turn()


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
