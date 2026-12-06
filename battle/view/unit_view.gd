extends Node3D
## 유닛 로우폴리 모델 표현. unit.pos/facing을 따라가고, 시그널을 받아 걷기·예비 동작·공격·피격·사망을 연출한다.
## weak_query: Callable(unit) -> int (0 닫힘 / 1 곧 열림 / 2 열림). battle_scene이 넣어 준다.

const Models = preload("res://battle/view/models.gd")
const Vfx = preload("res://fx/vfx.gd")

const WALK_SPEED := 9.0
const DASH_SPEED := 30.0

var unit
var weak_query: Callable
var _model: Node3D
var _body: Node3D
var _flash_mat := StandardMaterial3D.new()
var _weak_mat := StandardMaterial3D.new()
var _glow := OmniLight3D.new()
var _sparkle: CPUParticles3D
var _phase := randf() * TAU
var _t := 0.0
var _dead := false
var _speed := WALK_SPEED
var _moving := 0.0
var _lean := 0.0
var _weak_prev := 0
var _shown_status: Array = []
const STATUS_TEXT := {"staggered": ["비틀거림", Color(1, 0.85, 0.35)], "rooted": ["속박", Color(0.6, 0.8, 1)],
	"barrier": ["방벽", Color(0.6, 0.85, 1)], "marked": ["표식", Color(1, 0.6, 0.3)]}


func setup(u) -> void:
	unit = u
	add_to_group("unit_view_%d" % u.get_instance_id())
	position = _target_pos()
	_model = Models.build(u.model, u.color)
	_model.scale = Vector3.ONE * u.scale
	add_child(_model)
	_model.rotation.y = _facing_angle()
	_body = _model.get_node("Body")
	for m in [_flash_mat, _weak_mat]:
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		m.albedo_color = Color(1, 1, 1, 0)
	_set_overlay(_flash_mat)
	_glow.light_energy = 0.0
	_glow.omni_range = 3.0
	_glow.position = Vector3(0, 1.4, 0)
	add_child(_glow)
	_sparkle = Vfx.sparkle(self, Vector3(0, 1.3 * u.scale, 0))
	EventBus.unit_damaged.connect(_on_damaged)
	EventBus.unit_healed.connect(_on_healed)
	EventBus.unit_died.connect(_on_died)
	EventBus.action_started.connect(_on_action_started)
	EventBus.action_resolved.connect(_on_resolved)
	EventBus.action_cancelled.connect(_on_cancelled)
	EventBus.status_changed.connect(_on_status_changed)
	EventBus.dodge_result.connect(_on_dodge)
	EventBus.dashed.connect(func(u):
		if u == unit:
			_speed = DASH_SPEED
			Vfx.ring(get_parent(), global_position + Vector3(0, 0.15, 0), Color(0.6, 0.85, 1)))


func _target_pos() -> Vector3:
	return Vector3(unit.pos.x, 0, unit.pos.y)


## 모델 정면(-Z)이 facing(x, z)을 향하는 Y 회전.
func _facing_angle() -> float:
	return atan2(-unit.facing.x, -unit.facing.y)


func _set_overlay(mat: Material) -> void:
	for mi in _model.find_children("*", "MeshInstance3D", true, false):
		mi.material_overlay = mat


func _process(delta: float) -> void:
	_t += delta
	if _dead or _body == null:
		return
	var target := _target_pos()
	var before := position
	position = position.move_toward(target, _speed * delta)
	_moving = lerpf(_moving, 1.0 if position.distance_to(before) > 0.001 else 0.0, clampf(delta * 12.0, 0, 1))
	if position.distance_to(target) < 0.01:
		_speed = WALK_SPEED
	_model.rotation.y = lerp_angle(_model.rotation.y, _facing_angle(), clampf(delta * 14.0, 0, 1))
	var hover := 0.3 if unit.model == "wraith" else 0.0
	var step := absf(sin(_t * 11.0)) * 0.09 * _moving
	_body.position.y = sin(_t * 2.0 + _phase) * 0.025 * (1.0 - _moving) + step + hover
	_body.rotation_degrees.x = sin(_t * 1.3 + _phase) * 1.5 + _moving * 8.0 + _lean
	_update_weak()


## 약점: 곧 열림 = 옅은 금빛 맥동 / 열림 = 밝은 금빛 깜빡임 + 입자 + 바닥 고리 + 소리.
func _update_weak() -> void:
	var st: int = weak_query.call(unit) if weak_query.is_valid() else 0
	var a := 0.0
	if st == 2:
		a = 0.6 + 0.25 * sin(_t * 40.0)
	elif st == 1:
		a = 0.12 + 0.1 * sin(_t * 25.0)
	if (a > 0.0) != (_weak_mat.albedo_color.a > 0.0):
		_set_overlay(_weak_mat if a > 0.0 else _flash_mat)
	_weak_mat.albedo_color = Color(1, 0.85, 0.35, a)
	_sparkle.emitting = st == 2
	if st == 2 and _weak_prev != 2:
		Vfx.ring(get_parent(), global_position + Vector3(0, 0.08, 0), Color(1, 0.85, 0.35))
		Sfx.play("tick", -2)
	_weak_prev = st


func _on_action_started(actor, _skill_id: String, _targets: Array, windup_ms: float, _crits: Dictionary) -> void:
	if actor != unit:
		return
	var s := windup_ms / 1000.0
	_glow.light_color = Color(1, 0.25, 0.1) if not unit.is_ally else Color(1, 0.75, 0.35)
	var tw := create_tween()
	tw.tween_property(_glow, "light_energy", 6.0 if not unit.is_ally else 2.5, s)
	tw.parallel().tween_property(self, "_lean", -16.0, s).set_trans(Tween.TRANS_SINE)


func _on_resolved(actor, skill_id: String, results: Array) -> void:
	if actor != unit:
		return
	_glow.light_energy = 0.0
	_lean = 0.0
	if skill_id == "dash":
		_speed = DASH_SPEED
		Vfx.ring(get_parent(), global_position + Vector3(0, 0.2, 0), Color(1, 0.8, 0.4))
	if results.any(func(r): return r["kind"] == "damage"):
		var tw := create_tween()
		tw.tween_property(_body, "position:z", -0.6, 0.07).set_trans(Tween.TRANS_BACK)
		tw.tween_property(_body, "position:z", 0.0, 0.25).set_trans(Tween.TRANS_SINE)
		tw.parallel().tween_property(self, "_lean", 0.0, 0.1)


func _on_cancelled(actor, _reason: String) -> void:
	if actor != unit:
		return
	_glow.light_energy = 0.0
	_flash_mat.albedo_color = Color(0.4, 0.4, 0.5, 0.6)
	var tw := create_tween()
	tw.tween_interval(0.35)
	tw.tween_property(_flash_mat, "albedo_color:a", 0.0, 0.2)
	tw.parallel().tween_property(self, "_lean", 0.0, 0.3)


func _on_damaged(u, amount: int, crit: bool) -> void:
	if u != unit:
		return
	var text := ("%d!" % amount) if crit else str(amount)
	_spawn_number(text, Color(1, 0.8, 0.25) if crit else Color(1, 0.9, 0.75), 1.4 if crit else 1.0)
	if amount <= 0:
		return
	Vfx.burst(get_parent(), global_position + Vector3(0, 1.1, 0), Color(1, 0.35, 0.15) if not crit else Color(1, 0.8, 0.3), 18 + mini(amount, 30))
	_flash_mat.albedo_color = Color(1, 1, 1, 0.85)
	create_tween().tween_property(_flash_mat, "albedo_color:a", 0.0, 0.18)
	var tw := create_tween()
	tw.tween_property(_body, "position:z", 0.7 if crit else 0.4, 0.05)
	tw.parallel().tween_property(_body, "rotation_degrees:x", -18.0 if crit else -10.0, 0.05)
	tw.tween_property(_body, "position:z", 0.0, 0.25)


func _on_healed(u, amount: int) -> void:
	if u != unit:
		return
	_spawn_number("+%d" % amount, Color(0.5, 1, 0.55), 1.0)
	Vfx.burst(get_parent(), global_position + Vector3(0, 0.8, 0), Color(0.5, 1, 0.55), 16, 1.5)


func _on_status_changed(u) -> void:
	if u != unit:
		return
	if unit.statuses.get("taunt", false):
		_spawn_number("도발", Color(1, 0.5, 0.3), 1.0)
		Vfx.ring(get_parent(), global_position + Vector3(0, 0.1, 0), Color(1, 0.5, 0.2))
	if unit.statuses.get("blessed", false):
		_spawn_number("축복", Color(1, 0.9, 0.55), 1.0)
		Vfx.burst(get_parent(), global_position + Vector3(0, 1.0, 0), Color(1, 0.9, 0.55), 20, 1.5)
	for key in STATUS_TEXT:
		if unit.statuses.has(key) and not _shown_status.has(key):
			_spawn_number(STATUS_TEXT[key][0], STATUS_TEXT[key][1], 0.8)
	_shown_status = unit.statuses.keys()


## 회피 성공(구르기 무적으로 피함): 글자 + 짧은 흔들림(모델만).
func _on_dodge(targets: Array, result: String) -> void:
	if not unit in targets or result != "success":
		return
	_spawn_number("회피!", Color(0.6, 0.9, 1), 1.2)
	var side := Vector3(randf_range(-1, 1), 0, 1).normalized() * 0.6
	var tw := create_tween()
	tw.tween_property(_model, "position", side, 0.08)
	tw.tween_property(_model, "position", Vector3.ZERO, 0.3).set_delay(0.25)


func _spawn_number(text: String, color: Color, size: float) -> void:
	var l := Label3D.new()
	l.text = text
	l.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	l.font_size = int(80 * size)
	l.outline_size = 16
	l.modulate = color
	l.no_depth_test = true
	l.position = Vector3(randf_range(-0.2, 0.2), 2.3 * unit.scale, 0)
	add_child(l)
	var tw := create_tween()
	tw.tween_property(l, "position:y", l.position.y + 0.9, 0.7).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	tw.parallel().tween_property(l, "modulate:a", 0.0, 0.7).set_delay(0.35)
	tw.tween_callback(l.queue_free)


func _on_died(u) -> void:
	if u != unit:
		return
	_dead = true
	_sparkle.emitting = false
	_set_overlay(_flash_mat)
	var tw := create_tween()
	tw.tween_property(_body, "rotation_degrees:x", -85.0, 0.5).set_trans(Tween.TRANS_BOUNCE).set_ease(Tween.EASE_OUT)
	tw.parallel().tween_property(_body, "position:y", -0.2, 0.5)
	Vfx.burst(get_parent(), global_position + Vector3(0, 0.4, 0), Color(0.5, 0.48, 0.45), 30, 2.0)
	_flash_mat.albedo_color = Color(0, 0, 0, 0)
	tw.tween_property(_flash_mat, "albedo_color:a", 0.65, 0.6)
	tw.tween_interval(0.6)
	tw.tween_property(self, "position:y", -0.6, 1.2).set_trans(Tween.TRANS_SINE)
