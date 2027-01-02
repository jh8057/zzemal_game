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
	if results.any(func(r): return r["kind"] == "delay"):
		_bell_wave(_p(results[0]["unit"]))
	for res in results:
		if res["kind"] != "damage" and res["kind"] != "dodge":
			continue
		var to := _p(res["unit"]) + Vector3(0, 1.0 * res["unit"].scale, 0)
		if float(s.get("range", 1.8)) > 2.5:
			_projectile(from, to, actor)
		else:
			_swing(actor, to, skill_id)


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
## 무기마다 궤적이 다르다: 창은 뒤까지 꿰뚫는 찌르기, 도끼·종 망치는 위에서 내려찍기, 단검·톱은 색과 길이.
func _swing(actor, to: Vector3, skill_id: String) -> void:
	if skill_id == "spear_thrust":
		_thrust(_p(actor) + Vector3(0, to.y, 0), to)
		return
	var pivot := Node3D.new()
	get_parent().add_child(pivot)
	pivot.position = to
	var c := Color(1, 0.85, 0.6) if actor.is_ally else Color(1, 0.3, 0.2)
	if skill_id == "axe_chop" or skill_id == "bell_toll":
		var heavy := Color(1, 0.8, 0.45)
		L.part(pivot, L.box(0.16, 1.5, 0.1), heavy, Vector3(0, 0.75, 0), Vector3.ZERO, 0.0, heavy)
		pivot.rotation_degrees = Vector3(0, randf() * 360.0, -70)
		var down := pivot.create_tween()
		down.tween_property(pivot, "rotation_degrees:z", 70.0, 0.14).set_ease(Tween.EASE_IN).set_trans(Tween.TRANS_QUAD)
		down.tween_callback(pivot.queue_free)
		return
	var reach := 1.1
	if skill_id == "dagger_flurry":
		c = Color(0.8, 0.45, 1.0)
		reach = 0.7
	elif skill_id == "saw_rip":
		c = Color(1, 0.2, 0.18)
	L.part(pivot, L.box(reach, 0.05, 0.06), c, Vector3(reach / 2.0, 0, 0), Vector3.ZERO, 0.0, c)
	pivot.rotation_degrees = Vector3(randf_range(-30, 30), randf() * 360.0, randf_range(-20, 20))
	var tw := pivot.create_tween()
	tw.tween_property(pivot, "rotation_degrees:y", pivot.rotation_degrees.y + 140.0, 0.12)
	tw.tween_callback(pivot.queue_free)


## 창: 곧은 빛줄기가 대상을 지나 뒤까지 뻗는다.
func _thrust(from: Vector3, to: Vector3) -> void:
	var dir := (to - from).normalized() if from.distance_to(to) > 0.01 else Vector3.FORWARD
	var c := Color(1, 0.92, 0.75)
	var mi := L.part(get_parent(), L.box(0.07, 0.07, 1.8), c, from, Vector3.ZERO, 0.0, c)
	mi.look_at_from_position(to - dir * 0.9, to + dir, Vector3.UP)
	var tw := mi.create_tween()
	tw.tween_property(mi, "position", to + dir * 1.2, 0.12)
	tw.tween_callback(mi.queue_free)


## 종 망치의 완벽: 맞은 적에게서 구릿빛 소리 고리가 퍼져 나간다.
func _bell_wave(at: Vector3) -> void:
	for i in 3:
		var ring := Vfx.ground_ring(get_parent(), Color(1, 0.7, 0.3, 0.8), 0.14)
		ring.position = at + Vector3(0, 0.1, 0)
		Vfx.set_ring_radius(ring, 0.3, 0.14)
		var tw := ring.create_tween()
		tw.tween_method(func(v): Vfx.set_ring_radius(ring, v, 0.14), 0.3, 7.0, 0.45 + i * 0.15)
		tw.tween_callback(ring.queue_free)
