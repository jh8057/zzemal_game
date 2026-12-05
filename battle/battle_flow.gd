extends Node
## 전투 진행 제어(턴 → 메뉴 → 타이밍/패링 → 결과). 입력 시각을 받아 logic에 넘기고,
## 결과를 EventBus로 알린다. 화면 노드는 참조하지 않는다.

const TimingJudge = preload("res://battle/logic/timing_judge.gd")
const ParryWindow = preload("res://battle/logic/parry_window.gd")

enum Phase { IDLE, MENU, ATTACK_TIMING, PARRY, RESOLVING, ENDED }

var state
var phase: Phase = Phase.IDLE
var _actor
var _target
var _skill_id := ""
var _attack_start_ms := 0.0
var _parry
var _cfg: Dictionary


func setup(battle_state) -> void:
	state = battle_state
	_cfg = state.config
	state.unit_damaged.connect(func(u, a): EventBus.unit_damaged.emit(u, a))
	state.unit_died.connect(func(u): EventBus.unit_died.emit(u))
	state.gauge_changed.connect(func(v, m): EventBus.gauge_changed.emit(v, m))
	EventBus.skill_chosen.connect(_on_skill_chosen)


func start() -> void:
	EventBus.battle_started.emit(state.allies, state.enemies)
	EventBus.gauge_changed.emit(state.gauge, state.gauge_max)
	_next_turn()


func _now() -> float:
	return float(Time.get_ticks_msec())


func _flow_ms(key: String) -> float:
	return float(_cfg.get("flow", {}).get(key, 500)) / 1000.0


func _next_turn() -> void:
	var result = state.outcome()
	if result != null:
		phase = Phase.ENDED
		EventBus.battle_ended.emit(result)
		return
	_actor = state.next_actor()
	_target = state.default_target(_actor)
	phase = Phase.RESOLVING
	EventBus.turn_started.emit(_actor, state.preview())
	await get_tree().create_timer(_flow_ms("turn_start_pause_ms")).timeout
	if _actor.is_ally:
		phase = Phase.MENU
		EventBus.action_menu_requested.emit(_actor, state.skill_options(_actor))
	else:
		_start_enemy_attack()


# --- 아군 공격 ---

func _on_skill_chosen(skill_id: String) -> void:
	if phase != Phase.MENU or not state.can_use(skill_id):
		return
	_skill_id = skill_id
	var t: Dictionary = _cfg.get("attack_timing", {})
	if not state.skill(skill_id).get("timing", true):
		_finish_attack(TimingJudge.GOOD)
		return
	phase = Phase.ATTACK_TIMING
	_attack_start_ms = _now()
	EventBus.attack_timing_started.emit(_actor, _target, int(t.get("bar_ms", 1000)),
		int(t.get("target_ms", 700)), t.get("windows", {}))


func _attack_target_ms() -> float:
	return float(_cfg.get("attack_timing", {}).get("target_ms", 700))


func _attack_windows() -> Dictionary:
	return _cfg.get("attack_timing", {}).get("windows", {})


func _finish_attack(judge: String) -> void:
	phase = Phase.RESOLVING
	var dmg: int = state.resolve_attack(_actor, _target, _skill_id, judge)
	EventBus.attack_resolved.emit(_actor, _target, judge, dmg)
	_end_turn()


# --- 적 공격 / 패링 ---

func _start_enemy_attack() -> void:
	_skill_id = _actor.skills[0] if not _actor.skills.is_empty() else ""
	var p: Dictionary = _cfg.get("parry", {})
	var windows: Dictionary = p.get("windows", {})
	_parry = ParryWindow.new(_now() + _actor.telegraph_ms, windows, float(p.get("lockout_ms", 300)))
	phase = Phase.PARRY
	EventBus.enemy_telegraph_started.emit(_actor, _target, _actor.telegraph_ms, windows)


func _finish_parry(judge: String) -> void:
	phase = Phase.RESOLVING
	var dmg: int = state.resolve_enemy_attack(_actor, _target, _skill_id, judge)
	EventBus.parry_resolved.emit(_actor, _target, judge, dmg)
	_end_turn()


# --- 공통 ---

func _end_turn() -> void:
	state.end_turn(_actor)
	await get_tree().create_timer(_flow_ms("result_pause_ms")).timeout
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
