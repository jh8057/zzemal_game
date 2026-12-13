extends Camera3D
## 사선 탑뷰 카메라: 기준점에서 일정 오프셋으로 내려다보고, 지정한 노드를 살짝 따라간다.
## 연출: 흔들림, 히트스톱(치명타). 전투 시그널만 받는다. 허브에서는 follow 없이 고정.

var _base_pos: Vector3
var _base_look: Vector3
var _follow: Node3D
var _follow_weight := 0.35
var _offset := Vector3.ZERO
var _trauma := 0.0
var _t := 0.0
var _rumble := 0.0   # 남은 땅울림 시간(초): 약하게 계속 흔들린다


func set_base(pos: Vector3, look: Vector3, field_of_view: float = 46.0) -> void:
	_base_pos = pos
	_base_look = look
	fov = field_of_view
	_apply()


func _ready() -> void:
	EventBus.turn_started.connect(_on_turn_started)
	EventBus.unit_damaged.connect(_on_damaged)
	EventBus.ambush_started.connect(func(_s): _rumble = 2.4)
	EventBus.unit_spawned.connect(func(_u): shake(0.95))


func _on_turn_started(actor, _preview) -> void:
	_follow = get_tree().get_first_node_in_group("unit_view_%d" % actor.get_instance_id())


func _on_damaged(_u, amount: int, crit: bool) -> void:
	if amount <= 0:
		return
	shake(clampf(amount / 30.0, 0.12, 0.5) + (0.25 if crit else 0.0))
	if crit:
		hit_stop(0.1)


func shake(amount: float) -> void:
	_trauma = clampf(_trauma + amount, 0.0, 1.0)


## 짧은 정지감. 실제 시간 기준으로 복구한다.
func hit_stop(seconds: float) -> void:
	Engine.time_scale = 0.08
	await get_tree().create_timer(seconds, true, false, true).timeout
	Engine.time_scale = 1.0


func _process(delta: float) -> void:
	_t += delta
	_trauma = maxf(0.0, _trauma - delta * 1.8)
	if _rumble > 0.0:
		_rumble -= delta
		_trauma = maxf(_trauma, 0.32 + 0.1 * (2.4 - _rumble))
	var want := Vector3.ZERO
	if is_instance_valid(_follow):
		want = (_follow.global_position - _base_look) * _follow_weight
		want.y = 0.0
	_offset = _offset.lerp(want, clampf(delta * 3.0, 0.0, 1.0))
	_apply()


func _apply() -> void:
	var s := _trauma * _trauma
	var jitter := Vector3(sin(_t * 47.0), sin(_t * 59.0 + 1.0), 0) * s * 0.25
	var breathe := Vector3(sin(_t * 0.4) * 0.06, sin(_t * 0.3) * 0.04, 0)
	position = _base_pos + _offset + jitter + breathe
	look_at(_base_look + _offset + jitter * 0.5)


func _exit_tree() -> void:
	Engine.time_scale = 1.0
