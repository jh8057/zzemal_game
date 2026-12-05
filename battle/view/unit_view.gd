extends Node3D
## 유닛 로우폴리 모델 표현. 시그널을 받아 대기·공격·피격·사망·자리이동 연출만 한다.

const Models = preload("res://battle/view/models.gd")
const Vfx = preload("res://fx/vfx.gd")
const L = preload("res://fx/lowpoly.gd")

var unit
var slot_to_pos: Callable
var _model: Node3D
var _body: Node3D
var _ring := MeshInstance3D.new()
var _ring_mat := StandardMaterial3D.new()
var _flash_mat := StandardMaterial3D.new()
var _wind_light := OmniLight3D.new()
var _phase := randf() * TAU
var _t := 0.0
var _dead := false
var _hovered := false
var _current := false


func setup(u, slot_pos: Callable) -> void:
	unit = u
	slot_to_pos = slot_pos
	add_to_group("unit_view_%d" % u.get_instance_id())
	position = slot_pos.call(u)
	_model = Models.build(u.model, u.color)
	_model.scale = Vector3.ONE * u.scale
	_model.rotation_degrees.y = -90 if u.is_ally else 90
	add_child(_model)
	_body = _model.get_node("Body")
	_build_ring()
	_flash_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_flash_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	_flash_mat.albedo_color = Color(1, 1, 1, 0)
	_set_overlay(_flash_mat)
	_wind_light.light_color = Color(1, 0.25, 0.1)
	_wind_light.light_energy = 0.0
	_wind_light.omni_range = 3.0
	_wind_light.position = Vector3(0, 1.4, 0)
	add_child(_wind_light)
	EventBus.unit_damaged.connect(_on_damaged)
	EventBus.unit_healed.connect(_on_healed)
	EventBus.unit_died.connect(_on_died)
	EventBus.action_resolved.connect(_on_resolved)
	EventBus.enemy_telegraph_started.connect(_on_telegraph)
	EventBus.turn_started.connect(_on_turn_started)
	EventBus.target_hovered.connect(_on_target_hovered)
	EventBus.slots_changed.connect(_on_slots_changed)
	EventBus.status_changed.connect(_on_status_changed)


func _on_turn_started(actor, _preview) -> void:
	_current = actor == unit
	_update_ring()


func _on_target_hovered(u) -> void:
	_hovered = u == unit
	_update_ring()


func _build_ring() -> void:
	var t := TorusMesh.new()
	t.inner_radius = 0.55
	t.outer_radius = 0.65
	t.rings = 24
	t.ring_segments = 3
	_ring.mesh = t
	_ring_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_ring_mat.emission_enabled = true
	_ring_mat.emission_energy_multiplier = 3.0
	_ring.material_override = _ring_mat
	_ring.scale = Vector3(1, 0.1, 1) * unit.scale
	_ring.position.y = 0.03
	_ring.visible = false
	add_child(_ring)


func _update_ring() -> void:
	_ring.visible = (_current or _hovered) and not _dead
	var c := Color(1, 0.75, 0.3)
	if _hovered:
		c = Color(0.4, 1, 0.5) if unit.is_ally else Color(1, 0.2, 0.15)
	_ring_mat.albedo_color = c
	_ring_mat.emission = c


func _set_overlay(mat: Material) -> void:
	for mi in _model.find_children("*", "MeshInstance3D", true, false):
		mi.material_overlay = mat


func _process(delta: float) -> void:
	_t += delta
	if _dead or _body == null:
		return
	var hover := 0.12 if unit.model == "wraith" else 0.0
	_body.position.y = sin(_t * 2.0 + _phase) * (0.025 + hover * 0.5) + (0.3 if unit.model == "wraith" else 0.0)
	_body.rotation_degrees.x = sin(_t * 1.3 + _phase) * 1.5
	if _ring.visible:
		_ring.rotation_degrees.y += delta * 40.0


func _forward() -> Vector3:
	return Vector3(1, 0, 0) if unit.is_ally else Vector3(-1, 0, 0)


func _lunge(distance: float, out_time: float) -> void:
	var home: Vector3 = slot_to_pos.call(unit)
	var tw := create_tween()
	tw.tween_property(self, "position", home + _forward() * distance, out_time).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tw.tween_property(self, "position", home, 0.3).set_trans(Tween.TRANS_SINE)


func _on_resolved(actor, _skill_id: String, _judge: String, results: Array) -> void:
	_wind_light.light_energy = 0.0
	if actor != unit:
		return
	var attacking := results.any(func(r): return r["kind"] == "damage")
	_lunge(1.6 if attacking else 0.3, 0.09)


func _on_telegraph(actor, _targets, _name, telegraph_ms: int, _w) -> void:
	if actor != unit:
		return
	var s := telegraph_ms / 1000.0
	var tw := create_tween()
	tw.tween_property(_wind_light, "light_energy", 6.0, s)
	tw.parallel().tween_property(self, "position", slot_to_pos.call(unit) - _forward() * 0.45, s).set_trans(Tween.TRANS_SINE)
	tw.parallel().tween_property(_body, "rotation_degrees:z", 12.0 * (-1 if unit.is_ally else 1), s)
	tw.tween_property(_body, "rotation_degrees:z", 0.0, 0.1)


func _on_damaged(u, amount: int) -> void:
	if u != unit:
		return
	_spawn_number(str(amount) if amount > 0 else "0", Color(1, 0.88, 0.6) if amount > 0 else Color(0.6, 0.85, 1))
	if amount <= 0:
		Vfx.ring(get_parent(), global_position + Vector3(0, 1.1, 0), Color(0.6, 0.85, 1))
		return
	Vfx.burst(get_parent(), global_position + Vector3(0, 1.1, 0), Color(1, 0.35, 0.15), 18 + mini(amount, 30))
	_flash_mat.albedo_color = Color(1, 1, 1, 0.85)
	create_tween().tween_property(_flash_mat, "albedo_color:a", 0.0, 0.18)
	var home: Vector3 = slot_to_pos.call(unit)
	var tw := create_tween()
	tw.tween_property(self, "position", home - _forward() * 0.35, 0.05)
	tw.tween_property(self, "position", home, 0.2)


func _on_healed(u, amount: int) -> void:
	if u != unit:
		return
	_spawn_number("+%d" % amount, Color(0.5, 1, 0.55))
	Vfx.burst(get_parent(), global_position + Vector3(0, 0.8, 0), Color(0.5, 1, 0.55), 16, 1.5)


func _on_status_changed(u) -> void:
	if u == unit and unit.statuses.get("taunt", false):
		_spawn_number("도발", Color(1, 0.5, 0.3))
		Vfx.ring(get_parent(), global_position + Vector3(0, 0.1, 0), Color(1, 0.5, 0.2))


func _spawn_number(text: String, color: Color) -> void:
	var l := Label3D.new()
	l.text = text
	l.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	l.font_size = 72
	l.outline_size = 14
	l.modulate = color
	l.no_depth_test = true
	l.position = Vector3(randf_range(-0.2, 0.2), 2.2 * unit.scale, 0)
	add_child(l)
	var tw := create_tween()
	tw.tween_property(l, "position:y", l.position.y + 0.8, 0.7).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	tw.parallel().tween_property(l, "modulate:a", 0.0, 0.7).set_delay(0.35)
	tw.tween_callback(l.queue_free)


func _on_died(u) -> void:
	if u != unit:
		return
	_dead = true
	_update_ring()
	var tw := create_tween()
	tw.tween_property(_body, "rotation_degrees:z", 85.0 * (1 if unit.is_ally else -1), 0.5).set_trans(Tween.TRANS_BOUNCE).set_ease(Tween.EASE_OUT)
	tw.parallel().tween_property(_body, "position:y", -0.2, 0.5)
	_flash_mat.albedo_color = Color(0, 0, 0, 0)
	tw.tween_property(_flash_mat, "albedo_color:a", 0.65, 0.6)


func _on_slots_changed() -> void:
	if _dead or not unit.is_alive():
		return
	create_tween().tween_property(self, "position", slot_to_pos.call(unit), 0.35).set_trans(Tween.TRANS_SINE)
