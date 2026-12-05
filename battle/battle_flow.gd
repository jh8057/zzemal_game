extends Node
## 전투 진행 제어(턴 → 스킬 → 대상 → 타이밍/패링 → 결과). 입력 시각을 받아 logic에 넘기고,
## 결과를 EventBus로 알린다. 화면 노드는 참조하지 않는다.

const TimingJudge = preload("res://battle/logic/timing_judge.gd")
const ParryWindow = preload("res://battle/logic/parry_window.gd")
const EnemyAI = preload("res://battle/logic/enemy_ai.gd")

enum Phase { IDLE, MENU, TARGET, ATTACK_TIMING, PARRY, RESOLVING, ENDED }

var state
var phase: Phase = Phase.IDLE
var rng := RandomNumberGenerator.new()
var _actor
var _skill_id := ""
var _targets: Array = []
var _attack_start_ms := 0.0
var _parry
var _cfg: Dictionary


func setup(battle_state) -> void:
	state = battle_state
	_cfg = state.config
	rng.randomize()
	state.unit_damaged.connect(func(u, a): EventBus.unit_damaged.emit(u, a))
	state.unit_healed.connect(func(u, a): EventBus.unit_healed.emit(u, a))
	state.unit_died.connect(func(u): EventBus.unit_died.emit(u))
	state.gauge_changed.connect(func(v, m): EventBus.gauge_changed.emit(v, m))
	state.slots_changed.connect(func(): EventBus.slots_changed.emit())
	state.status_changed.connect(func(u): EventBus.status_changed.emit(u))
	EventBus.skill_chosen.connect(_on_skill_chosen)
	EventBus.target_chosen.connect(_on_target_chosen)
	EventBus.target_cancelled.connect(_on_target_cancelled)


func start() -> void:
	EventBus.battle_started.emit(state.allies, state.enemies)
	EventBus.gauge_changed.emit(state.gauge, state.gauge_max)
	_next_turn()


func _now() -> float:
	return float(Time.get_ticks_msec())


func _flow_s(key: String) -> float:
	return float(_cfg.get("flow", {}).get(key, 500)) / 1000.0


func _next_turn() -> void:
	var result = state.outcome()
	if result != null:
		phase = Phase.ENDED
		EventBus.battle_ended.emit(result)
		return
	_actor = state.next_actor()
	state.begin_turn(_actor)
	phase = Phase.RESOLVING
	EventBus.turn_started.emit(_actor, state.preview())
	await get_tree().create_timer(_flow_s("turn_start_pause_ms")).timeout
	if _actor.is_ally:
		_open_menu()
	else:
		_enemy_turn()


# --- 아군 ---

func _open_menu() -> void:
	phase = Phase.MENU
	EventBus.action_menu_requested.emit(_actor, state.skill_options(_actor))


func _on_skill_chosen(skill_id: String) -> void:
	if phase != Phase.MENU or not state.can_use(_actor, skill_id):
		return
	_skill_id = skill_id
	if state.needs_target_choice(skill_id):
		phase = Phase.TARGET
		EventBus.target_selection_started.emit(_actor, skill_id, state.valid_targets(_actor, skill_id))
	else:
		_targets = state.valid_targets(_actor, skill_id)
		_begin_attack()


func _on_target_chosen(unit) -> void:
	if phase != Phase.TARGET:
		return
	_targets = [unit]
	_begin_attack()


func _on_target_cancelled() -> void:
	if phase == Phase.TARGET:
		_open_menu()


func _begin_attack() -> void:
	if not state.skill(_skill_id).get("timing", false):
		_finish_attack("auto")
		return
	var t: Dictionary = _cfg.get("attack_timing", {})
	phase = Phase.ATTACK_TIMING
	_attack_start_ms = _now()
	EventBus.attack_timing_started.emit(_actor, _targets, int(t.get("bar_ms", 1000)), int(t.get("target_ms", 700)), t.get("windows", {}))


func _attack_target_ms() -> float:
	return float(_cfg.get("attack_timing", {}).get("target_ms", 700))


func _attack_windows() -> Dictionary:
	return _cfg.get("attack_timing", {}).get("windows", {})


func _finish_attack(judge: String) -> void:
	phase = Phase.RESOLVING
	var results: Array = state.resolve(_actor, _skill_id, _targets, judge)
	EventBus.action_resolved.emit(_actor, _skill_id, judge, results)
	_end_turn()


# --- 적 ---

func _enemy_turn() -> void:
	var choice := EnemyAI.choose(_actor, state, rng)
	if choice.is_empty():
		EventBus.enemy_waited.emit(_actor)
		_end_turn()
		return
	_skill_id = choice["skill"]
	_targets = choice["targets"]
	var p: Dictionary = _cfg.get("parry", {})
	var windows: Dictionary = p.get("windows", {})
	_parry = ParryWindow.new(_now() + _actor.telegraph_ms, windows, float(p.get("lockout_ms", 300)))
	phase = Phase.PARRY
	EventBus.enemy_telegraph_started.emit(_actor, _targets, state.skill(_skill_id).get("name", ""), _actor.telegraph_ms, windows)


func _finish_parry(judge: String) -> void:
	phase = Phase.RESOLVING
	var results: Array = state.resolve(_actor, _skill_id, _targets, judge)
	EventBus.action_resolved.emit(_actor, _skill_id, judge, results)
	_end_turn()


# --- 공통 ---

func _end_turn() -> void:
	state.end_turn(_actor)
	await get_tree().create_timer(_flow_s("result_pause_ms")).timeout
	_next_turn()


func _process(_delta: float) -> void:
	var now := _now()
	match phase:
		Phase.ATTACK_TIMING:
			if now - _attack_start_ms > TimingJudge.expire_time(_attack_target_ms(), _attack_windows()):
				_finish_attack(TimingJudge.MISS)
		Phase.PARRY:
			var r: String = _parry.update(now)
			if r != ParryWindow.PENDING:
				_finish_parry(r)


func _unhandled_input(event: InputEvent) -> void:
	if event.is_echo():
		return
	var now := _now()
	if phase == Phase.ATTACK_TIMING and event.is_action_pressed("confirm"):
		get_viewport().set_input_as_handled()
		_finish_attack(TimingJudge.judge(now - _attack_start_ms - _attack_target_ms(), _attack_windows()))
	elif phase == Phase.PARRY and event.is_action_pressed("parry"):
		get_viewport().set_input_as_handled()
		var r: String = _parry.press(now)
		if r == ParryWindow.EARLY or r == ParryWindow.LOCKED:
			EventBus.parry_input.emit(r)
		elif r != ParryWindow.PENDING:
			_finish_parry(r)
