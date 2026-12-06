extends RefCounted
## 효과: 타격 불꽃, 퍼지는 고리, 약점 반짝임 입자, 바닥 원(사거리 표시).


static func burst(parent: Node, pos: Vector3, color: Color, amount: int = 24, speed: float = 4.0) -> void:
	var p := CPUParticles3D.new()
	p.one_shot = true
	p.explosiveness = 0.95
	p.amount = amount
	p.lifetime = 0.5
	p.direction = Vector3.UP
	p.spread = 180
	p.gravity = Vector3(0, -6, 0)
	p.initial_velocity_min = speed * 0.4
	p.initial_velocity_max = speed
	p.scale_amount_min = 0.6
	p.scale_amount_max = 1.4
	var q := QuadMesh.new()
	q.size = Vector2(0.06, 0.06)
	q.material = _glow_mat(color)
	p.mesh = q
	parent.add_child(p)
	p.global_position = pos
	p.emitting = true
	p.finished.connect(p.queue_free)


static func ring(parent: Node, pos: Vector3, color: Color) -> void:
	var mi := MeshInstance3D.new()
	var t := TorusMesh.new()
	t.inner_radius = 0.45
	t.outer_radius = 0.55
	t.rings = 24
	t.ring_segments = 4
	mi.mesh = t
	mi.material_override = _glow_mat(color, false)
	parent.add_child(mi)
	mi.global_position = pos
	var tw := mi.create_tween()
	tw.tween_property(mi, "scale", Vector3.ONE * 2.6, 0.3).from(Vector3.ONE * 0.4)
	tw.parallel().tween_property(mi.material_override, "albedo_color:a", 0.0, 0.3).from(1.0)
	tw.tween_callback(mi.queue_free)


## 계속 켜고 끄는 반짝임 입자(약점 노출용). emitting으로 제어.
static func sparkle(parent: Node3D, pos: Vector3) -> CPUParticles3D:
	var p := CPUParticles3D.new()
	p.amount = 14
	p.lifetime = 0.45
	p.emitting = false
	p.position = pos
	p.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
	p.emission_sphere_radius = 0.45
	p.direction = Vector3.UP
	p.spread = 180
	p.gravity = Vector3.ZERO
	p.initial_velocity_min = 0.3
	p.initial_velocity_max = 1.0
	p.scale_amount_min = 0.6
	p.scale_amount_max = 1.5
	var q := QuadMesh.new()
	q.size = Vector2(0.09, 0.09)
	q.material = _glow_mat(Color(1, 0.85, 0.35))
	p.mesh = q
	parent.add_child(p)
	return p


## 바닥에 눕힌 얇은 원. 반지름은 scale로 조절(메시 반지름 1).
static func ground_ring(parent: Node3D, color: Color, thickness: float = 0.04) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var t := TorusMesh.new()
	t.inner_radius = 1.0 - thickness
	t.outer_radius = 1.0
	t.rings = 64
	t.ring_segments = 3
	mi.mesh = t
	var m := _glow_mat(color, false)
	m.emission_energy_multiplier = 2.0
	mi.material_override = m
	mi.position.y = 0.03
	parent.add_child(mi)
	return mi


static func set_ring_radius(mi: MeshInstance3D, r: float, thickness: float = 0.05) -> void:
	var t: TorusMesh = mi.mesh
	if absf(t.outer_radius - r) > 0.001:
		t.outer_radius = r
		t.inner_radius = maxf(0.01, r - thickness)


static func _glow_mat(color: Color, billboard: bool = true) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	if billboard:
		m.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color = color
	m.emission_enabled = true
	m.emission = color
	m.emission_energy_multiplier = 5.0
	return m
