extends Camera3D
## 고정 사선 카메라 + 연출(초점 이동, 흔들림, 히트스톱). 전투 시그널만 받는다.

var _base_pos: Vector3
var _base_look: Vector3
var _offset := Vector3.ZERO
var _trauma := 0.0
var _focus_tw: Tween
var _t := 0.0


func set_base(pos: Vector3, look: Vector3) -> void:
	_base_pos = pos
	_base_look = look
	fov = 46
	_apply()


func _ready() -> void:
	EventBus.enemy_telegraph_started.connect(func(actor, _t2, _n, ms, _w): _focus_on(actor, ms / 1000.0))
	EventBus.attack_timing_started.connect(func(_a, targets, _b, _tm, _w): _focus_on(targets[0], 0.5))
	EventBus.action_resolved.connect(_on_resolved)
	EventBus.turn_started.connect(func(_a, _p): _focus_reset())


func _focus_on(unit, seconds: float) -> void:
	var view = get_tree().get_first_node_in_group("unit_view_%d" % unit.get_instance_id())
	if view == null:
		return
	var target: Vector3 = (view.global_position - _base_look) * 0.18 + Vector3(0, 0, -0.9)
	_tween_offset(target, seconds)


func _focus_reset() -> void:
	_tween_offset(Vector3.ZERO, 0.5)


func _tween_offset(to: Vector3, seconds: float) -> void:
	if _focus_tw:
		_focus_tw.kill()
	_focus_tw = create_tween().set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
	_focus_tw.tween_property(self, "_offset", to, maxf(seconds, 0.05))


func _on_resolved(actor, _skill, judge: String, results: Array) -> void:
	var total := 0
	for r in results:
		if r["kind"] == "damage":
			total += int(r["amount"])
	if not actor.is_ally and judge == "perfect":
		shake(0.35)
		hit_stop(0.14)
	elif total > 0:
		shake(clampf(total / 30.0, 0.15, 0.6))
		if actor.is_ally and judge == "perfect":
			hit_stop(0.08)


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
	_apply()


func _apply() -> void:
	var s := _trauma * _trauma
	var jitter := Vector3(sin(_t * 47.0), sin(_t * 59.0 + 1.0), 0) * s * 0.25
	var breathe := Vector3(sin(_t * 0.4) * 0.08, sin(_t * 0.3) * 0.05, 0)
	position = _base_pos + _offset + jitter + breathe
	look_at(_base_look + _offset * 0.6 + jitter * 0.5)


func _exit_tree() -> void:
	Engine.time_scale = 1.0
