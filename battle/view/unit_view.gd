extends Node3D
## 유닛 임시 도형(캡슐) 표현. 시그널을 받아 피격·공격·사망 연출만 한다.

const ALLY_COLOR := Color(0.35, 0.55, 0.85)
const ENEMY_COLOR := Color(0.75, 0.2, 0.2)

var unit
var _mesh := MeshInstance3D.new()
var _mat := StandardMaterial3D.new()
var _name_label := Label3D.new()
var _home: Vector3
var _forward := 1.0


func setup(u, home: Vector3) -> void:
	unit = u
	_home = home
	position = home
	_forward = 1.0 if u.is_ally else -1.0
	var capsule := CapsuleMesh.new()
	capsule.radius = 0.4
	capsule.height = 1.6
	_mesh.mesh = capsule
	_mesh.position.y = 0.8
	_mat.albedo_color = ALLY_COLOR if u.is_ally else ENEMY_COLOR
	_mat.emission_enabled = true
	_mat.emission = Color.BLACK
	_mesh.material_override = _mat
	add_child(_mesh)
	_name_label.text = u.name
	_name_label.position.y = 2.0
	_name_label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	_name_label.font_size = 48
	add_child(_name_label)
	EventBus.unit_damaged.connect(_on_damaged)
	EventBus.unit_died.connect(_on_died)
	EventBus.attack_resolved.connect(_on_attack_resolved)
	EventBus.enemy_telegraph_started.connect(_on_telegraph)
	EventBus.parry_resolved.connect(_on_parry_resolved)
	EventBus.turn_started.connect(_on_turn_started)


func _on_turn_started(actor, _preview) -> void:
	_name_label.modulate = Color(1, 0.9, 0.4) if actor == unit else Color.WHITE


func _lunge(duration: float) -> void:
	var tw := create_tween()
	tw.tween_property(self, "position", _home + Vector3(_forward * 1.2, 0, 0), duration)
	tw.tween_property(self, "position", _home, 0.2)


func _on_attack_resolved(actor, _target, _judge, _dmg) -> void:
	if actor == unit:
		_lunge(0.08)


func _on_telegraph(actor, _target, telegraph_ms: int, _windows) -> void:
	if actor != unit:
		return
	# 예고: 발광이 점점 강해지다 명중 시점에 최대.
	var tw := create_tween()
	tw.tween_property(_mat, "emission", Color(1, 0.4, 0.2) * 2.0, telegraph_ms / 1000.0)


func _on_parry_resolved(actor, _target, _judge, _dmg) -> void:
	if actor != unit:
		return
	_mat.emission = Color.BLACK
	_lunge(0.08)


func _on_damaged(u, amount: int) -> void:
	if u != unit:
		return
	_spawn_number(amount)
	if amount <= 0:
		return
	var tw := create_tween()
	tw.tween_property(_mat, "albedo_color", Color.WHITE, 0.05)
	tw.tween_property(_mat, "albedo_color", ALLY_COLOR if unit.is_ally else ENEMY_COLOR, 0.15)
	var shake := create_tween()
	for i in 4:
		shake.tween_property(_mesh, "position:x", 0.12 * (1 if i % 2 == 0 else -1), 0.03)
	shake.tween_property(_mesh, "position:x", 0.0, 0.03)


func _spawn_number(amount: int) -> void:
	var l := Label3D.new()
	l.text = str(amount) if amount > 0 else "0"
	l.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	l.font_size = 64
	l.modulate = Color(1, 0.9, 0.5) if amount > 0 else Color(0.6, 0.9, 1)
	l.position = Vector3(0, 2.3, 0)
	add_child(l)
	var tw := create_tween()
	tw.tween_property(l, "position:y", 3.0, 0.6)
	tw.parallel().tween_property(l, "modulate:a", 0.0, 0.6)
	tw.tween_callback(l.queue_free)


func _on_died(u) -> void:
	if u != unit:
		return
	var tw := create_tween()
	tw.tween_property(self, "rotation:z", -_forward * PI / 2, 0.4)
	tw.parallel().tween_property(_mat, "albedo_color", Color(0.15, 0.15, 0.15), 0.4)
