extends RefCounted
## 배경 세트: 환경(안개·글로우·SSAO), 돌바닥, 기둥, 횃불, 불씨 입자. 전투/허브 공용.

const L = preload("res://fx/lowpoly.gd")
const Flicker = preload("res://fx/flicker_light.gd")
const CameraRig = preload("res://fx/camera_rig.gd")
const Grim = preload("res://fx/grim_props.gd")

const ChapelSet = preload("res://fx/chapel_set.gd")

const STONE := Color(0.16, 0.15, 0.15)


static func environment(fog_color: Color, fog_density: float, ambient: float = 0.45, saturation: float = 0.8) -> WorldEnvironment:
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.01, 0.01, 0.015)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.22, 0.22, 0.32)
	env.ambient_light_energy = ambient
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.tonemap_exposure = 1.1
	env.glow_enabled = true
	env.glow_intensity = 1.0
	env.glow_bloom = 0.08
	env.glow_hdr_threshold = 0.9
	env.ssao_enabled = true
	env.ssao_intensity = 2.5
	env.volumetric_fog_enabled = true
	env.volumetric_fog_density = fog_density
	env.volumetric_fog_albedo = fog_color
	env.volumetric_fog_emission = fog_color * 0.05
	env.volumetric_fog_length = 40.0
	env.adjustment_enabled = true
	env.adjustment_saturation = saturation
	env.adjustment_contrast = 1.1
	var we := WorldEnvironment.new()
	we.environment = env
	return we


## look: 출정지 모습(dungeons.json의 look). chapel = 가라앉은 예배당, 그 밖은 지하묘지.
static func build_battle(root: Node3D, look: String = "catacomb") -> Camera3D:
	if look == "chapel":
		ChapelSet.decorate(root)
		return _battle_camera(root)
	root.add_child(environment(Color(0.32, 0.17, 0.17), 0.05, 0.22, 0.62))
	_moon(root, 0.45)
	_floor(root, 22, 18)
	for x in [-3.6, 3.6]:
		_light(root, Vector3(x, 3.2, 1.2), Color(0.95, 0.55, 0.3), 0.75, 6.5)
	_light(root, Vector3(0, 2.6, 0.2), Color(0.8, 0.12, 0.08), 0.9, 6.0)
	Grim.decorate(root)
	for x in [-8.5, -4.2, 0.0, 4.2, 8.5]:
		_pillar(root, Vector3(x, 0, -4.8), x == -4.2 or x == 4.2)
	for x in [-8.6, 8.6]:
		_pillar(root, Vector3(x, 0, 0.4), false)
	_wall(root, -5.8)
	_brazier(root, Vector3(-2.1, 0, -4.3))
	_brazier(root, Vector3(2.1, 0, -4.3))
	_embers(root, Vector3(0, 0.5, -4.3), 3.0)
	_dust(root)
	return _battle_camera(root)


static func _battle_camera(root: Node3D) -> Camera3D:
	var cam = CameraRig.new()
	root.add_child(cam)
	cam.set_base(Vector3(0, 8.2, 7.6), Vector3(0, 0.3, 0.3), 46.0)
	return cam


static func build_hub(root: Node3D) -> Camera3D:
	root.add_child(environment(Color(0.4, 0.33, 0.3), 0.03))
	_moon(root, 0.2)
	_floor(root, 18, 12)
	for x in [-5.0, 6.5]:
		_pillar(root, Vector3(x, 0, -4.0), false)
	_wall(root, -5.0)
	_campfire(root, Vector3(1.2, 0, 0))
	_embers(root, Vector3(1.2, 0.3, 0), 1.2)
	_dust(root)
	L.part(root, L.box(0.8, 0.6, 0.6), Color(0.3, 0.2, 0.12), Vector3(5.0, 0.3, -1.0), Vector3(0, 20, 0))
	L.part(root, L.box(0.6, 0.5, 0.6), Color(0.28, 0.19, 0.1), Vector3(5.6, 0.25, -0.2), Vector3(0, -10, 0))
	L.part(root, L.prism(2.4, 1.8, 2.0), Color(0.3, 0.26, 0.2), Vector3(-1.8, 0.9, -2.6), Vector3(0, 15, 0))
	var cam = CameraRig.new()
	root.add_child(cam)
	cam.set_base(Vector3(-2.5, 3.2, 6.8), Vector3(1.6, 0.9, -0.5))
	return cam


static func _moon(root: Node3D, energy: float) -> void:
	var sun := DirectionalLight3D.new()
	sun.light_color = Color(0.55, 0.6, 0.9)
	sun.light_energy = energy
	sun.shadow_enabled = true
	sun.rotation_degrees = Vector3(-62, -25, 0)
	root.add_child(sun)


## 색이 조금씩 다른 돌판(MultiMesh).
static func _floor(root: Node3D, w: int, d: int, stone: Color = STONE) -> void:
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_colors = true
	mm.mesh = L.flat(L.box(0.96, 0.2, 0.96))
	mm.instance_count = w * d
	var rng := RandomNumberGenerator.new()
	rng.seed = 7
	var i := 0
	for x in w:
		for z in d:
			var t := Transform3D(Basis(), Vector3(x - w / 2.0 + 0.5, -0.1 - rng.randf() * 0.04, z - d / 2.0 + 0.5 - 0.5))
			mm.set_instance_transform(i, t)
			var v := 0.7 + rng.randf() * 0.4
			mm.set_instance_color(i, Color(v, v * 0.97, v * 0.93))
			i += 1
	var mmi := MultiMeshInstance3D.new()
	mmi.multimesh = mm
	var mat := StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo = true
	mat.albedo_color = stone
	mat.roughness = 0.95
	mmi.material_override = mat
	root.add_child(mmi)


static func _wall(root: Node3D, z: float) -> void:
	for i in 12:
		var x := -11.0 + i * 2.0
		L.part(root, L.box(1.95, 4.5 + (i % 3) * 0.3, 0.6), STONE.darkened(0.2), Vector3(x, 2.25, z))


static func _pillar(root: Node3D, pos: Vector3, torch: bool) -> void:
	L.part(root, L.cyl(0.42, 0.48, 4.6, 6), STONE, pos + Vector3(0, 2.3, 0))
	L.part(root, L.box(1.1, 0.3, 1.1), STONE.darkened(0.1), pos + Vector3(0, 0.15, 0))
	L.part(root, L.box(1.1, 0.3, 1.1), STONE.darkened(0.1), pos + Vector3(0, 4.55, 0))
	if torch:
		var tpos := pos + Vector3(0, 2.4, 0.55)
		L.part(root, L.cyl(0.06, 0.04, 0.45), Color(0.25, 0.15, 0.08), tpos)
		L.part(root, L.ball(0.11, 5, 3), Color(1, 0.6, 0.2), tpos + Vector3(0, 0.3, 0), Vector3.ZERO, 0.0, Color(1, 0.5, 0.15))
		_light(root, tpos + Vector3(0, 0.45, 0.2), Color(1.0, 0.55, 0.25), 2.2, 7.0)


static func _brazier(root: Node3D, pos: Vector3) -> void:
	L.part(root, L.cyl(0.45, 0.25, 0.4, 6), Color(0.2, 0.18, 0.17), pos + Vector3(0, 0.7, 0), Vector3.ZERO, 0.6)
	L.part(root, L.cyl(0.08, 0.12, 0.6, 6), Color(0.2, 0.18, 0.17), pos + Vector3(0, 0.3, 0), Vector3.ZERO, 0.6)
	L.part(root, L.cyl(0.0, 0.32, 0.5, 5), Color(1, 0.55, 0.15), pos + Vector3(0, 1.1, 0), Vector3.ZERO, 0.0, Color(1, 0.45, 0.1))
	_light(root, pos + Vector3(0, 1.5, 0.3), Color(1.0, 0.5, 0.2), 3.0, 9.0)


static func _campfire(root: Node3D, pos: Vector3) -> void:
	for i in 6:
		var a := TAU * i / 6.0
		L.part(root, L.box(0.25, 0.18, 0.25), STONE.lightened(0.1), pos + Vector3(cos(a) * 0.55, 0.09, sin(a) * 0.55))
	for i in 3:
		L.part(root, L.cyl(0.07, 0.07, 0.9), Color(0.25, 0.15, 0.08), pos + Vector3(0, 0.15, 0), Vector3(80, i * 60, 0))
	L.part(root, L.cyl(0.0, 0.35, 0.7, 5), Color(1, 0.55, 0.15), pos + Vector3(0, 0.45, 0), Vector3.ZERO, 0.0, Color(1, 0.45, 0.1))
	_light(root, pos + Vector3(0, 1.0, 0), Color(1.0, 0.55, 0.25), 3.5, 10.0)


static func _light(root: Node3D, pos: Vector3, color: Color, energy: float, rng_range: float) -> void:
	var l = Flicker.new()
	l.light_color = color
	l.base_energy = energy
	l.omni_range = rng_range
	l.shadow_enabled = true
	l.light_volumetric_fog_energy = 1.5
	l.position = pos
	root.add_child(l)


static func _embers(root: Node3D, pos: Vector3, spread: float) -> void:
	var p := CPUParticles3D.new()
	p.amount = 40
	p.lifetime = 3.0
	p.position = pos
	p.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
	p.emission_sphere_radius = spread * 0.3
	p.direction = Vector3.UP
	p.spread = 25
	p.gravity = Vector3(0, 0.25, 0)
	p.initial_velocity_min = 0.3
	p.initial_velocity_max = 0.9
	p.scale_amount_min = 0.5
	p.scale_amount_max = 1.0
	var q := QuadMesh.new()
	q.size = Vector2(0.04, 0.04)
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	m.albedo_color = Color(1, 0.55, 0.2)
	m.emission_enabled = true
	m.emission = Color(1, 0.45, 0.1)
	m.emission_energy_multiplier = 4.0
	q.material = m
	p.mesh = q
	root.add_child(p)


static func _dust(root: Node3D) -> void:
	var p := CPUParticles3D.new()
	p.amount = 60
	p.lifetime = 8.0
	p.preprocess = 8.0
	p.position = Vector3(0, 2, -1)
	p.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
	p.emission_box_extents = Vector3(9, 2, 4)
	p.gravity = Vector3(0.05, -0.02, 0)
	p.initial_velocity_min = 0.0
	p.initial_velocity_max = 0.05
	var q := QuadMesh.new()
	q.size = Vector2(0.025, 0.025)
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color = Color(0.8, 0.8, 0.9, 0.35)
	q.material = m
	p.mesh = q
	root.add_child(p)
