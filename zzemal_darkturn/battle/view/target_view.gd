extends Node3D
## 바닥 표시(순수 턴제): 지금 행동하는 아군 발밑 금색 고리, 고른 대상 적 발밑 붉은 고리 + 머리 위 화살표,
## 적 공격 예고(맞을 아군 발밑에 붉은 원판이 차오름 → 다 차면 명중).
## flow: battle_flow (조회만 한다).

const Vfx = preload("res://fx/vfx.gd")
const L = preload("res://fx/lowpoly.gd")

var flow
var _actor_ring: MeshInstance3D
var _focus_ring: MeshInstance3D
var _focus_arrow := Node3D.new()
var _tele: Array = []        # [{fill: MeshInstance3D, ring: MeshInstance3D}]
var _tele_start := 0.0
var _tele_ms := 1.0
var _t := 0.0


func setup(battle_flow) -> void:
	flow = battle_flow
	_actor_ring = Vfx.ground_ring(self, Color(1, 0.75, 0.3, 0.85), 0.06)
	_focus_ring = Vfx.ground_ring(self, Color(1, 0.2, 0.12, 0.95), 0.08)
	add_child(_focus_arrow)
	L.part(_focus_arrow, L.prism(0.35, 0.4, 0.08), Color(1, 0.3, 0.2), Vector3.ZERO, Vector3(180, 0, 0), 0.0, Color(1, 0.25, 0.15))
	EventBus.action_started.connect(_on_action_started)
	EventBus.action_resolved.connect(func(_a, _s, _r): _clear_tele())
	EventBus.turn_started.connect(func(_a, _p): _clear_tele())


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


## 적 공격 예고: 맞을 아군마다 발밑 원판이 차오른다.
func _on_action_started(actor, skill_id: String, targets: Array, windup_ms: float, _crits) -> void:
	if actor.is_ally:
		return
	_clear_tele()
	if flow.state.skill(skill_id).get("effect", "damage") != "damage":
		return
	for t in targets:
		var pos := Vector3(t.pos.x, 0.04, t.pos.y)
		var r: float = 0.85 * t.scale
		var fill := _disc(r, Color(0.95, 0.12, 0.08, 0.45))
		fill.position = pos
		fill.scale = Vector3(0.01, 1, 0.01)
		var ring := Vfx.ground_ring(self, Color(1, 0.25, 0.15, 1.0), 0.06)
		Vfx.set_ring_radius(ring, r, 0.06)
		ring.position = pos
		_tele.append({"fill": fill, "ring": ring})
	_tele_start = flow.now_ms()
	_tele_ms = maxf(windup_ms, 1.0)


func _clear_tele() -> void:
	for t in _tele:
		t["fill"].queue_free()
		t["ring"].queue_free()
	_tele.clear()


func _process(delta: float) -> void:
	_t += delta
	var k := clampf((flow.now_ms() - _tele_start) / _tele_ms, 0.01, 1.0)
	for t in _tele:
		t["fill"].scale = Vector3(k, 1, k)
	var a = flow.actor
	var mine: bool = a != null and a.is_ally and a.is_alive() and flow.phase in [flow.Phase.SELECT, flow.Phase.ACTING]
	_actor_ring.visible = mine
	if mine:
		_actor_ring.position = Vector3(a.pos.x, 0.03, a.pos.y)
		Vfx.set_ring_radius(_actor_ring, 0.9 * a.scale, 0.06)
	var f = flow.focus
	var show_focus: bool = flow.my_turn() and f != null and f.is_alive()
	_focus_ring.visible = show_focus
	_focus_arrow.visible = show_focus
	if show_focus:
		var pulse := 1.0 + 0.08 * sin(_t * 6.0)
		_focus_ring.position = Vector3(f.pos.x, 0.035, f.pos.y)
		Vfx.set_ring_radius(_focus_ring, 0.95 * f.scale * pulse, 0.08)
		_focus_arrow.position = Vector3(f.pos.x, 2.9 * f.scale + 0.15 * sin(_t * 4.0), f.pos.y)

