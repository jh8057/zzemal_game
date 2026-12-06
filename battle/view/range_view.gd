extends Node3D
## 바닥 표시: 주인공 평타 사거리(금색 원, 회피 시간엔 흐림)와 바라보는 방향, 지형(기둥·불씨 웅덩이),
## 적 공격 예고(차오르는 붉은 원판 → 다 차면 그 안에 있는 아군이 맞음, 여러 개 동시),
## 내 턴에는 적 의도 선(적 → 다음 적 턴에 노릴 아군, 붉은 선),
## 방패병 엄호 구역(가장 가까운 적 기준, 방패병 뒤 푸른 부채꼴: 이 안의 아군은 방패병이 대신 막는다).
## flow: battle_flow (조회만 한다).

const Vfx = preload("res://fx/vfx.gd")
const L = preload("res://fx/lowpoly.gd")
const DungeonSet = preload("res://fx/dungeon_set.gd")
const EnemyAI = preload("res://battle/logic/enemy_ai.gd")
const COVER_LEN := 5.0

var flow
var _range_ring: MeshInstance3D
var _arrow := Node3D.new()
var _tele := {}              # id → {fill, ring, start, ms}
var _cover := MeshInstance3D.new()
var _cover_mesh := ImmediateMesh.new()
var _intent := MeshInstance3D.new()
var _intent_mesh := ImmediateMesh.new()


func setup(battle_flow) -> void:
	flow = battle_flow
	_range_ring = Vfx.ground_ring(self, Color(1, 0.75, 0.3, 0.8))
	add_child(_arrow)
	L.part(_arrow, L.prism(0.4, 0.35, 0.04), Color(1, 0.8, 0.4), Vector3.ZERO, Vector3(-90, 0, 0), 0.0, Color(1, 0.7, 0.3))
	_build_terrain()
	_cover.mesh = _cover_mesh
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	m.albedo_color = Color(0.4, 0.7, 1.0, 0.16)
	_cover.material_override = m
	add_child(_cover)
	_intent.mesh = _intent_mesh
	var im := m.duplicate()
	im.albedo_color = Color(1, 0.25, 0.15, 0.45)
	_intent.material_override = im
	add_child(_intent)
	EventBus.telegraph_started.connect(_on_telegraph)
	EventBus.telegraph_ended.connect(_end_tele)
	EventBus.battle_ended.connect(func(_v):
		for id in _tele.keys():
			_end_tele(id))


func _build_terrain() -> void:
	for p in flow.state.arena.pillars:
		var pos := Vector3(p["pos"].x, 0, p["pos"].y)
		var r := float(p["r"])
		L.part(self, L.cyl(r * 0.8, r, 1.6 + randf() * 0.8, 6), Color(0.2, 0.19, 0.19), pos + Vector3(0, 0.9, 0), Vector3(0, randf() * 60, 0))
		L.part(self, L.box(r * 2.2, 0.25, r * 2.2), Color(0.17, 0.16, 0.16), pos + Vector3(0, 0.12, 0), Vector3(0, randf() * 90, 0))
	for h in flow.state.arena.hazards:
		var pos := Vector3(h["pos"].x, 0.02, h["pos"].y)
		var disc := _disc(float(h["r"]), Color(1, 0.6, 0.1, 0.22))
		disc.position = pos
		var ring := Vfx.ground_ring(self, Color(1, 0.7, 0.2, 0.7), 0.04)
		Vfx.set_ring_radius(ring, float(h["r"]), 0.04)
		ring.position = pos
		DungeonSet._embers(self, pos, float(h["r"]))
		var light := OmniLight3D.new()
		light.light_color = Color(1, 0.45, 0.15)
		light.light_energy = 1.2
		light.omni_range = 2.5
		light.position = pos + Vector3(0, 0.6, 0)
		add_child(light)


func _disc(r: float, color: Color) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var c := CylinderMesh.new()
	c.top_radius = r
	c.bottom_radius = r
	c.height = 0.01
	c.radial_segments = 40
	mi.mesh = c
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color = color
	mi.material_override = m
	add_child(mi)
	return mi


## 적 공격 예고: 정해진 자리에 원판이 예고 시간 동안 차오른다.
func _on_telegraph(id: int, _actor, center: Vector2, radius: float, ms: float) -> void:
	var pos := Vector3(center.x, 0.04, center.y)
	var fill := _disc(radius, Color(0.95, 0.12, 0.08, 0.45))
	fill.position = pos
	fill.scale = Vector3(0.01, 1, 0.01)
	var ring := Vfx.ground_ring(self, Color(1, 0.25, 0.15, 1.0), 0.06)
	Vfx.set_ring_radius(ring, radius, 0.06)
	ring.position = pos
	_tele[id] = {"fill": fill, "ring": ring, "start": flow.now_ms(), "ms": maxf(ms, 1.0)}


func _end_tele(id: int) -> void:
	if not _tele.has(id):
		return
	_tele[id]["fill"].queue_free()
	_tele[id]["ring"].queue_free()
	_tele.erase(id)


func _process(_delta: float) -> void:
	var now: float = flow.now_ms()
	for id in _tele:
		var t: Dictionary = _tele[id]
		var k := clampf((now - float(t["start"])) / float(t["ms"]), 0.01, 1.0)
		t["fill"].scale = Vector3(k, 1, k)
	var a = flow.hero
	var show: bool = a != null and a.is_alive() and not flow.ended
	_range_ring.visible = show
	_arrow.visible = show
	if show:
		_range_ring.position = Vector3(a.pos.x, 0.03, a.pos.y)
		Vfx.set_ring_radius(_range_ring, flow.attack_range(a), 0.05)
		_range_ring.transparency = 0.0 if flow.can_attack() else 0.75
		var f: Vector2 = a.facing
		_arrow.position = Vector3(a.pos.x + f.x * 0.95, 0.06, a.pos.y + f.y * 0.95)
		_arrow.rotation.y = atan2(-f.x, -f.y)
	_draw_cover(show)
	_draw_intents(show and flow.can_attack())


## 가장 가까운 적 → 방패병 직선 뒤쪽 부채꼴(EnemyAI.covers와 같은 기하).
func _draw_cover(show: bool) -> void:
	_cover_mesh.clear_surfaces()
	if not show:
		return
	for tank in flow.state.allies:
		if tank.role != "tank" or not tank.is_alive():
			continue
		var near = null
		for e in flow.state.enemies:
			if e.is_alive() and (near == null or e.pos.distance_to(tank.pos) < near.pos.distance_to(tank.pos)):
				near = e
		if near == null:
			return
		var rel: Vector2 = tank.pos - near.pos
		var dist := rel.length()
		if dist < 0.5:
			continue
		var dir := rel / dist
		var perp := Vector2(-dir.y, dir.x)
		var w_near := EnemyAI.COVER_WIDTH
		var w_far := EnemyAI.COVER_WIDTH * (dist + COVER_LEN) / dist
		var pts := [tank.pos + perp * w_near, tank.pos - perp * w_near,
			tank.pos + dir * COVER_LEN - perp * w_far, tank.pos + dir * COVER_LEN + perp * w_far]
		_cover_mesh.surface_begin(Mesh.PRIMITIVE_TRIANGLES)
		for i in [0, 1, 2, 0, 2, 3]:
			_cover_mesh.surface_add_vertex(Vector3(pts[i].x, 0.035, pts[i].y))
		_cover_mesh.surface_end()


## 적 → 의도한 대상 붉은 띠(폭 0.07).
func _draw_intents(show: bool) -> void:
	_intent_mesh.clear_surfaces()
	if not show:
		return
	var any := false
	for e in flow.state.enemies:
		var t = e.intent.get("target") if e.is_alive() and e.intent.get("skill", "") != "" else null
		if t == null or not t.is_alive():
			continue
		if not any:
			_intent_mesh.surface_begin(Mesh.PRIMITIVE_TRIANGLES)
			any = true
		var a: Vector2 = e.pos
		var b: Vector2 = t.pos
		var side: Vector2 = (b - a).normalized().orthogonal() * 0.07
		var pts := [a + side, a - side, b - side, b + side]
		for i in [0, 1, 2, 0, 2, 3]:
			_intent_mesh.surface_add_vertex(Vector3(pts[i].x, 0.045, pts[i].y))
	if any:
		_intent_mesh.surface_end()
