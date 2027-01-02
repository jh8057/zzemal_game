extends RefCounted
## 가라앉은 예배당 전투장: 푸른 안개, 빛나는 색유리 창, 기울어진 장의자, 제단, 천장의 종. 물과 떠 있는 촛불은 battle/view/tide_view.gd.

const L = preload("res://fx/lowpoly.gd")
const Grim = preload("res://fx/grim_props.gd")

const STONE := Color(0.12, 0.17, 0.19)
const WOOD := Color(0.17, 0.12, 0.1)
const PANES := [Color(0.16, 0.62, 0.78), Color(0.2, 0.36, 0.8), Color(0.42, 0.28, 0.72), Color(0.8, 0.58, 0.24)]


static func decorate(root: Node3D) -> void:
	# dungeon_set이 이 파일을 preload하므로 서로 물리지 않게 여기서는 load로 부른다
	var base: GDScript = load("res://fx/dungeon_set.gd")
	root.add_child(base.environment(Color(0.1, 0.24, 0.3), 0.04, 0.34, 0.85))
	base._moon(root, 0.75)
	base._floor(root, 22, 18, STONE)
	base._wall(root, -5.8)
	# 가운데는 화면 위 행동 순서표에 가리므로 창은 양옆에만 둔다
	for x in [-10.0, -6.1, 6.1, 10.0]:
		_window(root, Vector3(x, 0.35, -5.42), 0.85)
	for x in [-8.9, -3.3, 3.3, 8.9]:
		base._pillar(root, Vector3(x, 0, -4.8), false)
	_altar(root, Vector3(0, 0, -4.2))
	# 물 아래에서 올라오는 푸른 빛
	for p in [Vector3(-3.0, 2.8, 2.6), Vector3(3.0, 2.8, 2.6), Vector3(0, 3.0, -0.8)]:
		base._light(root, p, Color(0.3, 0.75, 0.85), 0.9, 7.0)
	for p in [[-7.4, 2.9, 24.0, 9.0], [-7.9, 0.6, -12.0, -14.0], [7.5, 2.7, -30.0, 12.0], [8.0, 0.2, 16.0, -10.0], [-5.6, -3.4, 70.0, 20.0], [5.7, -3.3, -64.0, -18.0]]:
		_pew(root, Vector3(p[0], 0.1, p[1]), Vector3(p[3], p[2], p[3] * 0.5))
	_bell(root, Vector3(4.9, 3.5, -4.0))
	var rng := RandomNumberGenerator.new()
	rng.seed = 3
	for x in [-5.0, 2.2, 7.2]:
		Grim._chain(root, Vector3(x, 0, -3.9), 1.8, false)
	Grim._bones(root, Vector3(-7.0, 0, -2.4), rng)
	base._dust(root)


## 뾰족 아치 색유리 창. 뒤에서 달빛이 드는 것처럼 스스로 빛난다.
static func _window(root: Node3D, pos: Vector3, s: float) -> void:
	L.part(root, L.box(2.1 * s, 2.7 * s, 0.12), STONE.darkened(0.45), pos + Vector3(0, 1.3 * s, 0))
	L.part(root, L.prism(2.1 * s, 0.9 * s, 0.12), STONE.darkened(0.45), pos + Vector3(0, 3.1 * s, 0))
	for c in 3:
		for r in 4:
			var col: Color = PANES[(c * 2 + r * 3) % PANES.size()]
			L.part(root, L.box(0.54 * s, 0.56 * s, 0.1), col.darkened(0.5), pos + Vector3((c - 1) * 0.62 * s, (0.4 + r * 0.64) * s, 0.06), Vector3.ZERO, 0.0, col * 0.2)
	L.part(root, L.prism(1.5 * s, 0.6 * s, 0.1), PANES[3].darkened(0.5), pos + Vector3(0, 3.0 * s, 0.06), Vector3.ZERO, 0.0, PANES[3] * 0.2)
	var light := OmniLight3D.new()
	light.light_color = Color(0.3, 0.68, 0.9)
	light.light_energy = 1.7 * s
	light.omni_range = 7.0
	light.light_volumetric_fog_energy = 2.0
	light.position = pos + Vector3(0, 1.7 * s, 1.4)
	root.add_child(light)


static func _altar(root: Node3D, pos: Vector3) -> void:
	L.part(root, L.box(2.8, 0.25, 1.1), STONE.lightened(0.05), pos + Vector3(0, 0.12, 0))
	L.part(root, L.box(2.0, 0.85, 0.7), STONE.lightened(0.14), pos + Vector3(0, 0.65, 0))
	L.part(root, L.box(0.6, 0.9, 0.74), Color(0.2, 0.06, 0.1), pos + Vector3(0, 0.66, 0.01))


## 물에 밀려 기운 장의자.
static func _pew(root: Node3D, pos: Vector3, rot: Vector3) -> void:
	var n := Node3D.new()
	n.position = pos
	n.rotation_degrees = rot
	root.add_child(n)
	L.part(n, L.box(1.9, 0.09, 0.5), WOOD, Vector3(0, 0.45, 0))
	L.part(n, L.box(1.9, 0.6, 0.08), WOOD.lightened(0.05), Vector3(0, 0.8, -0.24), Vector3(-8, 0, 0))
	for x in [-0.88, 0.88]:
		L.part(n, L.box(0.09, 0.95, 0.55), WOOD.darkened(0.15), Vector3(x, 0.45, 0))


static func _bell(root: Node3D, pos: Vector3) -> void:
	var brass := Color(0.36, 0.3, 0.18)
	L.part(root, L.cyl(0.03, 0.03, 2.6, 5), WOOD, pos + Vector3(0, 1.7, 0))
	L.part(root, L.cyl(0.2, 0.52, 0.8, 8), brass, pos, Vector3(0, 0, 7), 0.7)
	L.part(root, L.cyl(0.58, 0.6, 0.12, 8), brass.darkened(0.2), pos + Vector3(0.05, -0.42, 0), Vector3(0, 0, 7), 0.7)
	L.part(root, L.ball(0.12, 5, 3), brass.darkened(0.4), pos + Vector3(0.07, -0.55, 0), Vector3.ZERO, 0.7)
