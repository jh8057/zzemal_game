extends RefCounted
## 코드로 조립하는 로우폴리 캐릭터. 정면 = -Z. 반환 노드의 "Body" 자식이 몸 전체(애니메이션용).

const L = preload("res://fx/lowpoly.gd")

const SKIN := Color(0.62, 0.5, 0.42)
const STEEL := Color(0.55, 0.56, 0.6)
const DARK := Color(0.08, 0.07, 0.08)
const BONE := Color(0.82, 0.78, 0.68)
const RED_EYE := Color(1.0, 0.25, 0.1)


static func build(model_id: String, color: Color) -> Node3D:
	var root := Node3D.new()
	var body := Node3D.new()
	body.name = "Body"
	root.add_child(body)
	match model_id:
		"knight": _knight(body, color)
		"shield": _shieldbearer(body, color)
		"archer": _archer(body, color)
		"ghoul": _ghoul(body, color)
		"skeleton": _skeleton(body, color, false)
		"bone_knight": _skeleton(body, color, true)
		"cultist": _cultist(body, color)
		"wraith": _wraith(body, color)
		"hollow_king": _king(body, color)
		"weeping_queen": _queen(body, color)
		"mimic": _mimic(body, color)
		"weeper": _weeper(body, color)
		"bell_warden": _bell_warden(body, color)
		_: L.part(body, L.cyl(0.35, 0.35, 1.6), color, Vector3(0, 0.8, 0))
	return root


## 보스 유물을 몸에 단다(주인공): 텅 빈 왕관 = 투구 위 이가 빠진 금관, 왕비의 눈물 = 어깨 위에 떠 있는 푸른 눈물.
static func adorn(b: Node3D, trophies: Array) -> void:
	if "hollow_crown" in trophies:
		var gold := Color(0.85, 0.66, 0.2)
		var shine := Color(0.35, 0.22, 0.04)
		L.part(b, L.cyl(0.25, 0.23, 0.1, 8), gold, Vector3(0, 1.87, 0), Vector3(0, 0, 4), 0.8, shine)
		for i in 5:   # 여섯 뿔 중 하나는 부러졌다
			var a := TAU * i / 6.0
			L.part(b, L.prism(0.1, 0.22, 0.05), gold, Vector3(cos(a) * 0.22, 2.02, sin(a) * 0.22), Vector3(0, -rad_to_deg(a) + 90, 0), 0.8, shine)
	if "queens_tear" in trophies:
		var tear := Color(0.45, 0.75, 1.0)
		L.part(b, L.ball(0.11, 6, 4), tear, Vector3(-0.55, 1.78, 0.1), Vector3.ZERO, 0.0, tear)
		L.part(b, L.cyl(0.0, 0.095, 0.22, 6), tear, Vector3(-0.55, 1.93, 0.1), Vector3.ZERO, 0.0, tear)


## 공통 인체: 다리·몸통·팔·머리. 손 위치(오른손 +X)를 돌려준다.
static func _humanoid(b: Node3D, torso: Color, legs: Color, head: Color, bulk: float = 1.0) -> Dictionary:
	L.part(b, L.box(0.18 * bulk, 0.75, 0.2), legs, Vector3(-0.14, 0.38, 0))
	L.part(b, L.box(0.18 * bulk, 0.75, 0.2), legs, Vector3(0.14, 0.38, 0))
	L.part(b, L.cyl(0.3 * bulk, 0.24 * bulk, 0.7, 6), torso, Vector3(0, 1.1, 0))
	L.part(b, L.box(0.14, 0.62, 0.16), torso.darkened(0.15), Vector3(-0.4 * bulk, 1.08, 0), Vector3(0, 0, -8))
	L.part(b, L.box(0.14, 0.62, 0.16), torso.darkened(0.15), Vector3(0.4 * bulk, 1.08, 0), Vector3(0, 0, 8))
	L.part(b, L.ball(0.19, 6, 4), head, Vector3(0, 1.64, 0))
	return {"right": Vector3(0.44 * bulk, 0.8, -0.05), "left": Vector3(-0.44 * bulk, 0.8, -0.05)}


static func _sword(b: Node3D, hand: Vector3, length: float = 0.9) -> void:
	L.part(b, L.box(0.06, length, 0.03), STEEL.lightened(0.2), hand + Vector3(0, length * 0.5 + 0.1, -0.15), Vector3(-20, 0, 0), 0.8)
	L.part(b, L.box(0.26, 0.05, 0.06), Color(0.4, 0.3, 0.15), hand + Vector3(0, 0.08, -0.05), Vector3(-20, 0, 0), 0.5)


## 직업의 원래 무기를 담는 노드. arm()이 이것을 산 무기로 갈아 끼운다. pair: 두 손이 비어 단검을 한 쌍 들 수 있는지.
static func _held(b: Node3D, hands: Dictionary, pair := true) -> Node3D:
	var n := Node3D.new()
	n.name = "Weapon"
	n.set_meta("hand", hands["right"])
	n.set_meta("pair", pair)
	b.add_child(n)
	return n


## 산 무기를 손에 쥐여 준다. 무기가 없거나 녹슨 검이면 직업의 원래 무기를 그대로 든다.
static func arm(body: Node3D, weapon: String) -> void:
	var held := body.get_node_or_null("Weapon")
	if held != null and _weapon(body, held.get_meta("hand"), weapon, held.get_meta("pair")):
		held.free()


## 상점 무기의 모양. 멀리서도 윤곽으로 구별되게 크게 만든다. 모양이 따로 없는 무기면 false.
static func _weapon(b: Node3D, hand: Vector3, id: String, pair: bool) -> bool:
	var w := Node3D.new()
	w.position = hand + Vector3(0.04, 0, -0.12)
	w.rotation_degrees = Vector3(-20, 0, -8)
	var wood := Color(0.36, 0.25, 0.15)
	var iron := STEEL.darkened(0.25)
	match id:
		"war_axe":   # 양날 도끼
			L.part(w, L.box(0.07, 1.5, 0.07), wood, Vector3(0, 0.45, 0))
			for s in [-1, 1]:
				L.part(w, L.prism(0.62, 0.36, 0.06), STEEL.lightened(0.15), Vector3(0.2 * s, 1.0, 0), Vector3(0, 0, 90 * s), 0.7)
			L.part(w, L.box(0.14, 0.2, 0.1), iron, Vector3(0, 1.0, 0), Vector3.ZERO, 0.6)
		"ritual_dagger":   # 보랏빛 날의 단검 한 쌍
			var glow := Color(0.65, 0.25, 0.95)
			for x in ([0.0, -hand.x * 2.0 - 0.04] if pair else [0.0]):
				L.part(w, L.prism(0.13, 0.55, 0.04), glow.lightened(0.35), Vector3(x, 0.4, 0), Vector3.ZERO, 0.3, glow * 0.7)
				L.part(w, L.box(0.24, 0.05, 0.07), Color(0.6, 0.45, 0.2), Vector3(x, 0.12, 0), Vector3.ZERO, 0.7)
				L.part(w, L.box(0.05, 0.16, 0.05), DARK, Vector3(x, 0.02, 0))
		"funeral_spear":   # 키를 넘는 창과 검은 조기
			L.part(w, L.box(0.05, 2.5, 0.05), wood.darkened(0.3), Vector3(0, 0.6, 0))
			L.part(w, L.prism(0.2, 0.5, 0.05), BONE, Vector3(0, 2.08, 0), Vector3.ZERO, 0.4)
			L.part(w, L.box(0.32, 0.5, 0.02), Color(0.32, 0.05, 0.08), Vector3(0.18, 1.55, 0.02), Vector3(0, 0, -6))
		"bell_hammer":   # 긴 자루 끝에 가로로 매단 구리 종
			L.part(w, L.box(0.08, 1.5, 0.08), wood, Vector3(0, 0.45, 0))
			L.part(w, L.cyl(0.12, 0.3, 0.5, 8), Color(0.72, 0.45, 0.2), Vector3(0.12, 1.22, 0), Vector3(0, 0, 90), 0.8, Color(0.12, 0.06, 0.015))
			L.part(w, L.box(0.24, 0.3, 0.3), Color(0.5, 0.32, 0.15), Vector3(-0.2, 1.22, 0), Vector3.ZERO, 0.7)
		"blood_saw":   # 이빨이 늘어선 넓은 날
			L.part(w, L.box(0.3, 1.15, 0.05), Color(0.5, 0.34, 0.34), Vector3(0, 0.75, 0), Vector3.ZERO, 0.5)
			for i in 6:
				L.part(w, L.prism(0.18, 0.15, 0.05), Color(0.78, 0.1, 0.1), Vector3(0.21, 0.28 + i * 0.18, 0), Vector3(0, 0, -90), 0.3, Color(0.35, 0.02, 0.02))
			L.part(w, L.box(0.4, 0.07, 0.1), DARK, Vector3(0, 0.14, 0))
		_:
			w.free()
			return false
	b.add_child(w)
	return true


static func _knight(b: Node3D, c: Color) -> void:
	var h := _humanoid(b, c, c.darkened(0.3), STEEL, 1.1)
	L.part(b, L.cyl(0.21, 0.23, 0.32, 7), STEEL, Vector3(0, 1.68, 0), Vector3.ZERO, 0.7)
	L.part(b, L.box(0.3, 0.04, 0.05), DARK, Vector3(0, 1.7, -0.21))
	L.part(b, L.box(0.62, 0.95, 0.05), Color(0.35, 0.06, 0.08), Vector3(0, 1.0, 0.24), Vector3(8, 0, 0))
	L.part(b, L.box(0.75, 0.12, 0.32), STEEL, Vector3(0, 1.42, 0), Vector3.ZERO, 0.7)
	_sword(_held(b, h), h["right"], 1.0)


static func _shieldbearer(b: Node3D, c: Color) -> void:
	var h := _humanoid(b, c, c.darkened(0.3), STEEL, 1.2)
	L.part(b, L.cyl(0.22, 0.24, 0.26, 6), STEEL, Vector3(0, 1.7, 0), Vector3.ZERO, 0.6)
	L.part(b, L.box(0.75, 1.15, 0.09), c.darkened(0.1), h["left"] + Vector3(0.1, 0.35, -0.3), Vector3(0, 20, 0))
	L.part(b, L.ball(0.12, 5, 3), STEEL, h["left"] + Vector3(0.1, 0.4, -0.37), Vector3.ZERO, 0.8)
	var held := _held(b, h, false)
	L.part(held, L.cyl(0.04, 0.04, 0.6), Color(0.35, 0.25, 0.15), h["right"] + Vector3(0, 0.2, -0.1))
	L.part(held, L.ball(0.12, 5, 3), STEEL, h["right"] + Vector3(0, 0.52, -0.1), Vector3.ZERO, 0.8)


static func _archer(b: Node3D, c: Color) -> void:
	var h := _humanoid(b, c, Color(0.25, 0.2, 0.15), SKIN, 0.9)
	L.part(b, L.cyl(0.0, 0.26, 0.45, 6), c.darkened(0.2), Vector3(0, 1.78, 0.03))
	L.part(b, L.box(0.5, 0.9, 0.04), c.darkened(0.35), Vector3(0, 1.05, 0.2), Vector3(6, 0, 0))
	L.part(b, L.cyl(0.08, 0.08, 0.55), Color(0.3, 0.2, 0.12), Vector3(0.12, 1.25, 0.22), Vector3(-15, 0, 10))
	var bow := L.part(_held(b, h), L.torus(0.55, 0.6, 12), Color(0.35, 0.22, 0.1), h["left"] + Vector3(-0.05, 0.45, -0.2), Vector3(0, 0, 90))
	bow.scale = Vector3(1, 1, 0.35)


static func _eyes(b: Node3D, y: float, z: float, spread: float, col: Color = RED_EYE) -> void:
	L.part(b, L.ball(0.035, 4, 2), col, Vector3(-spread, y, z), Vector3.ZERO, 0.0, col)
	L.part(b, L.ball(0.035, 4, 2), col, Vector3(spread, y, z), Vector3.ZERO, 0.0, col)


static func _ghoul(b: Node3D, c: Color) -> void:
	L.part(b, L.box(0.17, 0.6, 0.2), c.darkened(0.2), Vector3(-0.16, 0.3, 0))
	L.part(b, L.box(0.17, 0.6, 0.2), c.darkened(0.2), Vector3(0.16, 0.3, 0))
	L.part(b, L.cyl(0.32, 0.22, 0.7, 6), c, Vector3(0, 0.9, -0.15), Vector3(-35, 0, 0))
	L.part(b, L.ball(0.2, 5, 4), c.lightened(0.1), Vector3(0, 1.2, -0.45))
	_eyes(b, 1.24, -0.62, 0.08)
	for s in [-1, 1]:
		L.part(b, L.box(0.11, 0.85, 0.12), c.darkened(0.1), Vector3(0.42 * s, 0.75, -0.35), Vector3(-30, 0, 10 * s))
		L.part(b, L.prism(0.14, 0.22, 0.05), BONE, Vector3(0.45 * s, 0.33, -0.6), Vector3(180, 0, 0))


static func _skeleton(b: Node3D, c: Color, armored: bool) -> void:
	var bulk := 1.25 if armored else 0.8
	for s in [-1, 1]:
		L.part(b, L.cyl(0.05, 0.05, 0.78, 5), c, Vector3(0.13 * s * bulk, 0.4, 0))
		L.part(b, L.cyl(0.04, 0.04, 0.62, 5), c, Vector3(0.36 * s * bulk, 1.08, 0), Vector3(0, 0, 8 * s))
	L.part(b, L.cyl(0.05, 0.05, 0.55, 5), c, Vector3(0, 1.05, 0))
	for i in 3:
		L.part(b, L.torus(0.12 * bulk, 0.17 * bulk, 8), c, Vector3(0, 0.95 + i * 0.12, 0))
	L.part(b, L.ball(0.18, 6, 4), c.lightened(0.1), Vector3(0, 1.58, 0))
	_eyes(b, 1.6, -0.15, 0.065, Color(0.3, 0.9, 1.0))
	if armored:
		L.part(b, L.box(0.75, 0.5, 0.4), Color(0.25, 0.24, 0.26), Vector3(0, 1.15, 0), Vector3.ZERO, 0.6)
		L.part(b, L.cyl(0.2, 0.22, 0.24, 6), Color(0.25, 0.24, 0.26), Vector3(0, 1.72, 0), Vector3.ZERO, 0.6)
		L.part(b, L.box(0.12, 1.5, 0.04), STEEL, Vector3(0.55, 1.3, -0.2), Vector3(-10, 0, -10), 0.8)
	else:
		var bow := L.part(b, L.torus(0.5, 0.54, 10), Color(0.3, 0.25, 0.2), Vector3(-0.42, 1.1, -0.15), Vector3(0, 0, 90))
		bow.scale = Vector3(1, 1, 0.35)


static func _cultist(b: Node3D, c: Color) -> void:
	L.part(b, L.cyl(0.2, 0.5, 1.4, 6), c, Vector3(0, 0.7, 0))
	L.part(b, L.cyl(0.02, 0.3, 0.7, 6), c.darkened(0.3), Vector3(0, 1.65, 0))
	L.part(b, L.ball(0.12, 5, 3), DARK, Vector3(0, 1.55, -0.12))
	_eyes(b, 1.57, -0.24, 0.05, Color(0.8, 0.3, 1.0))
	for s in [-1, 1]:
		L.part(b, L.box(0.12, 0.55, 0.14), c.darkened(0.2), Vector3(0.32 * s, 1.1, -0.15), Vector3(-50, 0, 0))
		L.part(b, L.ball(0.08, 5, 3), Color(0.7, 0.2, 1.0), Vector3(0.32 * s, 1.05, -0.45), Vector3.ZERO, 0.0, Color(0.6, 0.15, 1.0))


static func _wraith(b: Node3D, c: Color) -> void:
	var em := c * 0.6
	L.part(b, L.cyl(0.25, 0.04, 1.3, 5), c, Vector3(0, 0.95, 0), Vector3(180, 0, 0), 0.0, em)
	L.part(b, L.cyl(0.02, 0.32, 0.6, 5), c.darkened(0.3), Vector3(0, 1.75, 0))
	_eyes(b, 1.65, -0.22, 0.07, Color(0.6, 1.0, 1.0))
	for s in [-1, 1]:
		L.part(b, L.prism(0.1, 0.8, 0.06), c, Vector3(0.38 * s, 1.15, -0.2), Vector3(-60, 0, 20 * s), 0.0, em)
	b.position.y = 0.3


static func _king(b: Node3D, c: Color) -> void:
	L.part(b, L.cyl(0.32, 0.62, 1.6, 7), c, Vector3(0, 0.8, 0))
	L.part(b, L.cyl(0.36, 0.34, 0.45, 7), c.lightened(0.1), Vector3(0, 1.75, 0))
	L.part(b, L.box(1.1, 0.16, 0.4), Color(0.3, 0.05, 0.06), Vector3(0, 1.95, 0))
	L.part(b, L.ball(0.22, 6, 4), BONE, Vector3(0, 2.2, 0))
	_eyes(b, 2.22, -0.18, 0.08, Color(1.0, 0.75, 0.2))
	L.part(b, L.cyl(0.2, 0.2, 0.12, 8), Color(0.75, 0.6, 0.2), Vector3(0, 2.4, 0), Vector3.ZERO, 0.9)
	for i in 5:
		var a := TAU * i / 5.0
		L.part(b, L.prism(0.08, 0.2, 0.04), Color(0.75, 0.6, 0.2), Vector3(cos(a) * 0.18, 2.55, sin(a) * 0.18), Vector3(0, -rad_to_deg(a) + 90, 0), 0.9)
	L.part(b, L.box(0.14, 2.0, 0.05), STEEL.darkened(0.3), Vector3(0.65, 1.2, -0.25), Vector3(-5, 0, -5), 0.7)
	L.part(b, L.box(0.5, 0.06, 0.08), Color(0.75, 0.6, 0.2), Vector3(0.65, 0.55, -0.25), Vector3.ZERO, 0.9)


## 통곡의 왕비: 바닥까지 끌리는 상복, 얼굴을 덮은 검은 베일과 긴 머리, 은빛 관, 푸르게 빛나는 눈물.
static func _queen(b: Node3D, c: Color) -> void:
	var silver := Color(0.7, 0.72, 0.8)
	var tear := Color(0.45, 0.75, 1.0)
	L.part(b, L.cyl(0.2, 0.72, 1.35, 8), c.darkened(0.35), Vector3(0, 0.68, 0))
	L.part(b, L.cyl(0.24, 0.2, 0.5, 7), c, Vector3(0, 1.5, 0))
	L.part(b, L.ball(0.19, 6, 4), c.lightened(0.35), Vector3(0, 1.93, 0))
	L.part(b, L.box(0.36, 1.1, 0.08), DARK, Vector3(0, 1.5, 0.2), Vector3(8, 0, 0))
	L.part(b, L.cyl(0.05, 0.25, 0.34, 7), DARK, Vector3(0, 2.05, 0.04))
	_eyes(b, 1.95, -0.18, 0.075, tear)
	L.part(b, L.torus(0.17, 0.21, 10), silver, Vector3(0, 2.14, 0), Vector3.ZERO, 0.9)
	for i in 5:
		L.part(b, L.prism(0.05, 0.26 if i == 2 else 0.17, 0.03), silver, Vector3(-0.16 + i * 0.08, 2.27, -0.13), Vector3.ZERO, 0.9)
	for s in [-1, 1]:
		L.part(b, L.box(0.03, 0.24, 0.02), tear, Vector3(0.075 * s, 1.81, -0.19), Vector3.ZERO, 0.0, tear)
		L.part(b, L.box(0.11, 0.75, 0.12), c.darkened(0.15), Vector3(0.28 * s, 1.5, -0.25), Vector3(-65, 0, 0))
		L.part(b, L.prism(0.12, 0.24, 0.05), BONE, Vector3(0.28 * s, 1.69, -0.66), Vector3(-65, 0, 0))


## 미믹: 이빨 달린 보물 상자. 벌어진 뚜껑 안에서 붉은 눈과 혀가 보인다.
static func _mimic(b: Node3D, c: Color) -> void:
	L.part(b, L.box(1.0, 0.55, 0.7), c, Vector3(0, 0.3, 0))
	L.part(b, L.box(1.04, 0.08, 0.74), Color(0.55, 0.45, 0.2), Vector3(0, 0.58, 0), Vector3.ZERO, 0.6)
	L.part(b, L.box(1.0, 0.25, 0.7), c.darkened(0.1), Vector3(0, 0.95, 0.12), Vector3(-38, 0, 0))
	L.part(b, L.box(0.8, 0.05, 0.5), Color(0.35, 0.02, 0.03), Vector3(0, 0.62, -0.05))
	for i in 7:
		var x := -0.42 + i * 0.14
		L.part(b, L.prism(0.09, 0.16, 0.05), BONE, Vector3(x, 0.68, -0.33))
		L.part(b, L.prism(0.09, 0.16, 0.05), BONE, Vector3(x, 0.86, -0.22), Vector3(180, 0, 0))
	L.part(b, L.box(0.18, 0.04, 0.45), Color(0.7, 0.1, 0.12), Vector3(0.1, 0.62, -0.45), Vector3(0, 15, 0))
	_eyes(b, 0.78, -0.3, 0.2)


## 통곡하는 시체: 길게 늘어진 팔, 젖혀진 머리, 벌어진 입.
static func _weeper(b: Node3D, c: Color) -> void:
	L.part(b, L.box(0.16, 0.7, 0.18), c.darkened(0.25), Vector3(-0.14, 0.35, 0))
	L.part(b, L.box(0.16, 0.7, 0.18), c.darkened(0.25), Vector3(0.14, 0.35, 0))
	L.part(b, L.cyl(0.22, 0.28, 0.75, 6), c, Vector3(0, 1.05, 0), Vector3(10, 0, 0))
	L.part(b, L.ball(0.2, 5, 4), c.lightened(0.15), Vector3(0, 1.62, 0.05))
	L.part(b, L.cyl(0.07, 0.05, 0.12, 6), DARK, Vector3(0, 1.55, -0.14), Vector3(90, 0, 0))
	_eyes(b, 1.68, -0.15, 0.07, Color(0.6, 0.8, 1.0))
	for s in [-1, 1]:
		L.part(b, L.box(0.08, 1.1, 0.09), c.darkened(0.1), Vector3(0.33 * s, 0.85, -0.05), Vector3(0, 0, 8 * s))


## 장례 종지기: 두건 쓴 굽은 몸, 긴 장대 끝에 매단 구리 종(은은하게 빛남). 다른 적을 지키는 적이라 종을 눈에 띄게 둔다.
static func _bell_warden(b: Node3D, c: Color) -> void:
	L.part(b, L.cyl(0.18, 0.45, 1.3, 6), c, Vector3(0, 0.65, 0))
	L.part(b, L.cyl(0.03, 0.28, 0.6, 6), c.darkened(0.35), Vector3(0, 1.55, -0.05), Vector3(-12, 0, 0))
	L.part(b, L.ball(0.12, 5, 3), DARK, Vector3(0, 1.45, -0.15))
	_eyes(b, 1.47, -0.26, 0.05, Color(1.0, 0.75, 0.35))
	L.part(b, L.box(0.06, 2.1, 0.06), Color(0.3, 0.22, 0.15), Vector3(0.42, 1.05, -0.2), Vector3(0, 0, -6))
	L.part(b, L.box(0.5, 0.05, 0.05), Color(0.3, 0.22, 0.15), Vector3(0.6, 2.05, -0.2))
	L.part(b, L.cyl(0.08, 0.2, 0.28, 8), Color(0.72, 0.45, 0.2), Vector3(0.8, 1.85, -0.2), Vector3.ZERO, 0.8, Color(0.5, 0.3, 0.1))
	L.part(b, L.ball(0.05, 5, 3), Color(0.9, 0.7, 0.35), Vector3(0.8, 1.68, -0.2), Vector3.ZERO, 0.8)
