extends RefCounted
## 전투장의 음산한 소품(2026-12-13 "더 어두운 느낌"): 핏자국, 뼈 무더기, 벽의 해골, 매달린 쇠사슬과 새장,
## 바닥을 기는 붉은 안개. 전부 코드로 조립한 로우폴리. 위치는 고정(전투마다 같은 방이라도 핏자국만 무작위).

const L = preload("res://fx/lowpoly.gd")

const BLOOD := Color(0.22, 0.02, 0.02)
const BONE := Color(0.7, 0.66, 0.58)
const IRON := Color(0.16, 0.15, 0.16)


static func decorate(root: Node3D) -> void:
	var rng := RandomNumberGenerator.new()
	rng.randomize()
	for i in 7:
		var p := Vector3(rng.randf_range(-7.5, 7.5), 0.012 + i * 0.001, rng.randf_range(-3.8, 3.2))
		_blood(root, p, rng.randf_range(0.4, 1.1), rng)
	for p in [Vector3(-7.2, 0, -3.6), Vector3(6.8, 0, -3.2), Vector3(-6.4, 0, 3.4), Vector3(7.4, 0, 2.6)]:
		_bones(root, p, rng)
	for i in 9:
		_skull(root, Vector3(-8.0 + i * 2.0, 3.1 + (i % 2) * 0.5, -5.45), Vector3(0, 0, 0))
	for x in [-6.0, 1.6, 6.4]:
		_chain(root, Vector3(x, 0, -3.9), rng.randf_range(1.6, 2.6), x == 1.6)
	_mist(root)


## 바닥 핏자국: 납작한 원판 몇 개를 겹친다.
static func _blood(root: Node3D, pos: Vector3, r: float, rng: RandomNumberGenerator) -> void:
	for i in 3:
		var off := Vector3(rng.randf_range(-r, r) * 0.5, 0, rng.randf_range(-r, r) * 0.5)
		var mi := L.part(root, L.cyl(r * (1.0 - i * 0.25), r * (1.0 - i * 0.25), 0.01, 9), BLOOD.lightened(i * 0.05), pos + off, Vector3(0, rng.randf() * 60, 0), 0.4)
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF


static func _bones(root: Node3D, pos: Vector3, rng: RandomNumberGenerator) -> void:
	for i in 6:
		var rot := Vector3(rng.randf_range(-20, 20), rng.randf() * 180.0, 90)
		L.part(root, L.cyl(0.04, 0.05, rng.randf_range(0.4, 0.7), 5), BONE.darkened(rng.randf() * 0.3), pos + Vector3(rng.randf_range(-0.5, 0.5), 0.05 + i * 0.03, rng.randf_range(-0.4, 0.4)), rot)
	_skull(root, pos + Vector3(0.1, 0.2, 0.1), Vector3(0, rng.randf() * 360.0, 15))


static func _skull(root: Node3D, pos: Vector3, rot: Vector3) -> void:
	L.part(root, L.ball(0.17, 6, 4), BONE, pos, rot)
	L.part(root, L.box(0.18, 0.1, 0.14), BONE.darkened(0.1), pos + Vector3(0, -0.13, 0.03), rot)
	for s in [-1, 1]:
		L.part(root, L.ball(0.045, 4, 2), Color(0.02, 0.01, 0.01), pos + Vector3(0.06 * s, 0.01, 0.14), rot)


## 천장에서 늘어진 쇠사슬. cage면 끝에 녹슨 새장(안에 뼈).
static func _chain(root: Node3D, pos: Vector3, length: float, cage: bool) -> void:
	var top := 6.5
	var links := int(length / 0.22)
	for i in links:
		L.part(root, L.torus(0.04, 0.07, 6), IRON, pos + Vector3(0, top - i * 0.2, 0), Vector3(0, 90 * (i % 2), 90), 0.7)
	if not cage:
		return
	var bottom := top - links * 0.2 - 0.5
	for i in 6:
		var a := TAU * i / 6.0
		L.part(root, L.cyl(0.02, 0.02, 0.9, 4), IRON, pos + Vector3(cos(a) * 0.3, bottom, sin(a) * 0.3), Vector3.ZERO, 0.7)
	L.part(root, L.cyl(0.34, 0.34, 0.05, 6), IRON, pos + Vector3(0, bottom - 0.45, 0), Vector3.ZERO, 0.7)
	L.part(root, L.cyl(0.0, 0.36, 0.25, 6), IRON, pos + Vector3(0, bottom + 0.55, 0), Vector3.ZERO, 0.7)
	_skull(root, pos + Vector3(0, bottom - 0.3, 0), Vector3(0, 30, 40))


## 바닥 가까이 천천히 흐르는 붉은 안개 입자.
static func _mist(root: Node3D) -> void:
	var p := CPUParticles3D.new()
	p.amount = 26
	p.lifetime = 10.0
	p.preprocess = 10.0
	p.position = Vector3(0, 0.25, -0.5)
	p.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
	p.emission_box_extents = Vector3(9, 0.15, 4)
	p.gravity = Vector3(0.06, 0, 0)
	p.initial_velocity_min = 0.0
	p.initial_velocity_max = 0.08
	p.scale_amount_min = 0.7
	p.scale_amount_max = 1.4
	var q := QuadMesh.new()
	q.size = Vector2(2.2, 0.8)
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color = Color(0.35, 0.04, 0.04, 0.07)
	q.material = m
	p.mesh = q
	root.add_child(p)
