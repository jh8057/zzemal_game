extends Node3D
## 바닥 표시: 현재 아군의 공격 사거리(금색 원)와 바라보는 방향.
## 적 위협 범위(붉은 원)는 지금 서 있는 자리에 다음 차례 닿을 수 있는 적의 것만 보여 준다.
## flow: battle_flow (actor, phase, attack_range, state 조회만 한다).

const Vfx = preload("res://fx/vfx.gd")
const L = preload("res://fx/lowpoly.gd")

var flow
var _range_ring: MeshInstance3D
var _arrow := Node3D.new()
var _threat := {}


func setup(battle_flow) -> void:
	flow = battle_flow
	_range_ring = Vfx.ground_ring(self, Color(1, 0.75, 0.3, 0.8))
	add_child(_arrow)
	L.part(_arrow, L.prism(0.4, 0.35, 0.04), Color(1, 0.8, 0.4), Vector3.ZERO, Vector3(-90, 0, 0), 0.0, Color(1, 0.7, 0.3))
	for e in flow.state.enemies:
		_threat[e] = Vfx.ground_ring(self, Color(0.95, 0.2, 0.12, 0.35), 0.05)


func _process(_delta: float) -> void:
	var a = flow.actor
	var mine: bool = a != null and a.is_ally and a.is_alive() and flow.phase in [flow.Phase.MOVE, flow.Phase.WINDUP, flow.Phase.RECOVER]
	_range_ring.visible = mine
	_arrow.visible = mine
	if mine:
		_range_ring.position = Vector3(a.pos.x, 0.03, a.pos.y)
		Vfx.set_ring_radius(_range_ring, flow.attack_range(a), 0.05)
		var f: Vector2 = a.facing
		_arrow.position = Vector3(a.pos.x + f.x * 0.95, 0.06, a.pos.y + f.y * 0.95)
		_arrow.rotation.y = atan2(-f.x, -f.y)
	for e in _threat:
		var ring: MeshInstance3D = _threat[e]
		ring.visible = mine and e.is_alive() and flow.threatens(e, a)
		if ring.visible:
			ring.position = Vector3(e.pos.x, 0.025, e.pos.y)
			Vfx.set_ring_radius(ring, flow.threat_radius(e), 0.05)
