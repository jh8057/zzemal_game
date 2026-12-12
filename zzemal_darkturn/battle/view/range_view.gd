extends Node3D
## 바닥 표시: 현재 아군의 공격 사거리(금색 원)와 바라보는 방향, 지형(기둥·불씨 웅덩이),
## 나를 노릴 수 있는 적의 위협 범위(붉은 원), 적 공격 예고 범위(차오르는 붉은 원판 → 다 차면 명중),
## 아군 차례에는 적 의도 선(적 → 다음 차례에 노릴 아군, 붉은 띠. 지금 조작 중인 아군을 노리면 더 진하게),
## 방패병 엄호 구역(가장 가까운 적 기준, 방패병 뒤 푸른 부채꼴: 이 안의 아군은 방패병이 대신 막는다),
## 쓰러지면 터지는 적(부푼 시체)의 폭발 범위(늘 보이는 연두색 원)와 폭발 효과.
## flow: battle_flow (조회만 한다).

const Vfx = preload("res://fx/vfx.gd")
const L = preload("res://fx/lowpoly.gd")
const DungeonSet = preload("res://fx/dungeon_set.gd")
const EnemyAI = preload("res://battle/logic/enemy_ai.gd")
const COVER_LEN := 5.0

var flow
var _range_ring: MeshInstance3D
var _arrow := Node3D.new()
var _threat := {}
var _burst_rings := {}        # 폭발 적 → 폭발 범위 원
var _tele: Array = []        # [{fill: MeshInstance3D, ring: MeshInstance3D}]
var _tele_start := 0.0
var _tele_ms := 1.0
var _cover := MeshInstance3D.new()
var _cover_mesh := ImmediateMesh.new()
var _intent_meshes: Array = []   # [나를 노림(진함), 다른 아군을 노림(옅음)] ImmediateMesh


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
	for col in [Color(1, 0.22, 0.12, 0.75), Color(1, 0.4, 0.25, 0.45)]:
		var mi := MeshInstance3D.new()
		mi.mesh = ImmediateMesh.new()
		var im: StandardMaterial3D = m.duplicate()
		im.albedo_color = col
		mi.material_override = im
		add_child(mi)
		_intent_meshes.append(mi.mesh)
	EventBus.action_started.connect(_on_action_started)
	EventBus.action_resolved.connect(func(_a, _s, _r): _clear_tele())
	EventBus.turn_started.connect(func(_a, _p): _clear_tele())
	EventBus.unit_died.connect(_on_unit_died)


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


## 적 공격 예고: 맞을 자리마다 원판이 차오른다(단일 = 대상 발밑, 주변 범위 = 시전자 둘레).
func _on_action_started(actor, skill_id: String, targets: Array, windup_ms: float, _crits) -> void:
	if actor.is_ally:
		return
	_clear_tele()
	var s: Dictionary = flow.state.skill(skill_id)
	if s.get("effect", "damage") != "damage":
		return
	var spots: Array = []
	if s.has("area"):
		spots.append([actor.pos, float(s["area"])])
	else:
		for t in targets:
			spots.append([t.pos, 0.85 * t.scale])
	for sp in spots:
		var pos := Vector3(sp[0].x, 0.04, sp[0].y)
		var fill := _disc(float(sp[1]), Color(0.95, 0.12, 0.08, 0.45))
		fill.position = pos
		fill.scale = Vector3(0.01, 1, 0.01)
		var ring := Vfx.ground_ring(self, Color(1, 0.25, 0.15, 1.0), 0.06)
		Vfx.set_ring_radius(ring, float(sp[1]), 0.06)
		ring.position = pos
		_tele.append({"fill": fill, "ring": ring})
	_tele_start = flow.now_ms()
	_tele_ms = maxf(windup_ms, 1.0)


func _clear_tele() -> void:
	for t in _tele:
		t["fill"].queue_free()
		t["ring"].queue_free()
	_tele.clear()


func _process(_delta: float) -> void:
	var k := clampf((flow.now_ms() - _tele_start) / _tele_ms, 0.01, 1.0)
	for t in _tele:
		t["fill"].scale = Vector3(k, 1, k)
	var a = flow.actor
	var mine: bool = flow.my_turn() and a.is_alive()
	_range_ring.visible = mine
	_arrow.visible = mine
	if mine:
		_range_ring.position = Vector3(a.pos.x, 0.03, a.pos.y)
		Vfx.set_ring_radius(_range_ring, flow.attack_range(a), 0.05)
		var f: Vector2 = a.facing
		_arrow.position = Vector3(a.pos.x + f.x * 0.95, 0.06, a.pos.y + f.y * 0.95)
		_arrow.rotation.y = atan2(-f.x, -f.y)
	_draw_cover(mine)
	_draw_intents(mine)
	for e in flow.state.enemies:
		if not _threat.has(e):
			_threat[e] = Vfx.ground_ring(self, Color(0.95, 0.2, 0.12, 0.35), 0.05)
		var ring: MeshInstance3D = _threat[e]
		ring.visible = mine and flow.threatens(e, a)
		if ring.visible:
			ring.position = Vector3(e.pos.x, 0.025, e.pos.y)
			Vfx.set_ring_radius(ring, flow.threat_radius(e), 0.05)
		_draw_burst_ring(e)


## 폭발 적은 살아 있는 동안 발밑에 폭발 범위를 늘 보여 준다(누가 맞을지 보고 어디서 잡을지 고르게).
func _draw_burst_ring(e) -> void:
	if e.burst_damage <= 0:
		return
	if not _burst_rings.has(e):
		_burst_rings[e] = Vfx.ground_ring(self, Color(0.6, 0.85, 0.25, 0.6), 0.04)
	var ring: MeshInstance3D = _burst_rings[e]
	ring.visible = e.is_alive()
	if ring.visible:
		ring.position = Vector3(e.pos.x, 0.028, e.pos.y)
		Vfx.set_ring_radius(ring, e.burst_radius, 0.04)


## 폭발 적이 쓰러지면 폭발 범위만큼 퍼지는 불꽃 고리와 파편.
func _on_unit_died(u) -> void:
	if u.burst_damage <= 0:
		return
	var pos := Vector3(u.pos.x, 0.5, u.pos.y)
	Vfx.burst(self, pos, Color(1.0, 0.75, 0.25), 48, 7.0)
	Vfx.burst(self, pos, Color(0.6, 0.75, 0.2), 24, 4.0)
	var blast := _disc(u.burst_radius, Color(1.0, 0.6, 0.15, 0.5))
	blast.position = Vector3(u.pos.x, 0.05, u.pos.y)
	var tw := blast.create_tween()
	tw.tween_property(blast, "scale", Vector3.ONE, 0.25).from(Vector3(0.1, 1, 0.1))
	tw.tween_property(blast.material_override, "albedo_color:a", 0.0, 0.35)
	tw.tween_callback(blast.queue_free)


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


## 적 → 의도한 대상 붉은 띠(폭 0.1). 지금 조작 중인 아군을 노리는 띠는 진하게.
func _draw_intents(show: bool) -> void:
	for mesh in _intent_meshes:
		mesh.clear_surfaces()
	if not show:
		return
	var open := [false, false]
	for e in flow.state.enemies:
		var t = e.intent.get("target") if e.is_alive() and e.intent.get("skill", "") != "" else null
		if t == null or not t.is_alive():
			continue
		var k := 0 if t == flow.actor else 1
		var mesh: ImmediateMesh = _intent_meshes[k]
		if not open[k]:
			mesh.surface_begin(Mesh.PRIMITIVE_TRIANGLES)
			open[k] = true
		var a: Vector2 = e.pos
		var b: Vector2 = t.pos
		var side: Vector2 = (b - a).normalized().orthogonal() * 0.1
		var pts := [a + side, a - side, b - side, b + side]
		for i in [0, 1, 2, 0, 2, 3]:
			mesh.surface_add_vertex(Vector3(pts[i].x, 0.045, pts[i].y))
	for k in 2:
		if open[k]:
			_intent_meshes[k].surface_end()
