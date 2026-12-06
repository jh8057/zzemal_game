extends Node3D
## 공격 연출: 원거리 스킬은 투사체(화살·저주 구슬), 근접은 휘두름 궤적, 주변 범위는 퍼지는 고리.
## 명중 순간(action_resolved)에 짧게 재생한다. 위치는 unit.pos에서 읽는다.

const Vfx = preload("res://fx/vfx.gd")
const L = preload("res://fx/lowpoly.gd")

var state


func setup(battle_state) -> void:
	state = battle_state
	EventBus.action_resolved.connect(_on_resolved)


func _on_resolved(actor, skill_id: String, results: Array) -> void:
	var s: Dictionary = state.skill(skill_id)
	if s.get("effect", "damage") != "damage":
		return
	var from := _p(actor) + Vector3(0, 1.1 * actor.scale, 0)
	if s.has("area"):
		var r := float(s["area"])
		for i in 2:
			var ring := Vfx.ground_ring(get_parent(), Color(1, 0.6, 0.3, 0.9) if actor.is_ally else Color(1, 0.2, 0.15, 0.9), 0.12)
			ring.position = _p(actor) + Vector3(0, 0.1, 0)
			Vfx.set_ring_radius(ring, 0.3, 0.12)
			var tw := ring.create_tween()
			tw.tween_method(func(v): Vfx.set_ring_radius(ring, v, 0.12), 0.3, r, 0.18 + i * 0.08)
			tw.tween_callback(ring.queue_free)
		return
	for res in results:
		if res["kind"] != "damage" and res["kind"] != "dodge":
			continue
		var to := _p(res["unit"]) + Vector3(0, 1.0 * res["unit"].scale, 0)
		if float(s.get("range", 1.8)) > 2.5:
			_projectile(from, to, actor)
		else:
			_swing(actor, to)


func _p(u) -> Vector3:
	return Vector3(u.pos.x, 0, u.pos.y)


func _projectile(from: Vector3, to: Vector3, actor) -> void:
	var color := Color(0.9, 0.85, 0.7) if actor.model == "archer" or actor.model == "skeleton" else Color(0.8, 0.3, 1.0)
	var mi: MeshInstance3D
	if actor.model == "archer" or actor.model == "skeleton":
		mi = L.part(get_parent(), L.box(0.04, 0.04, 0.7), color, from, Vector3.ZERO, 0.0, color * 0.6)
	else:
		mi = L.part(get_parent(), L.ball(0.14, 6, 4), color, from, Vector3.ZERO, 0.0, color)
	mi.look_at_from_position(from, to, Vector3.UP)
	var tw := mi.create_tween()
	tw.tween_property(mi, "position", to, clampf(from.distance_to(to) / 40.0, 0.05, 0.18))
	tw.tween_callback(mi.queue_free)


## 근접: 대상 앞에 빛나는 호(얇은 막대)가 빠르게 쓸고 지나간다.
func _swing(actor, to: Vector3) -> void:
	var pivot := Node3D.new()
	get_parent().add_child(pivot)
	pivot.position = to
	var c := Color(1, 0.85, 0.6) if actor.is_ally else Color(1, 0.3, 0.2)
	L.part(pivot, L.box(1.1, 0.05, 0.06), c, Vector3(0.55, 0, 0), Vector3.ZERO, 0.0, c)
	pivot.rotation_degrees = Vector3(randf_range(-30, 30), randf() * 360.0, randf_range(-20, 20))
	var tw := pivot.create_tween()
	tw.tween_property(pivot, "rotation_degrees:y", pivot.rotation_degrees.y + 140.0, 0.12)
	tw.tween_callback(pivot.queue_free)
