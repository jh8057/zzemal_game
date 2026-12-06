extends RefCounted
## 전장 기하: 경계, 유닛 겹침 해소, 사거리, 돌진 경로. 위치는 Vector2(x, z).


var min_p := Vector2(-7, -3.4)
var max_p := Vector2(7, 3.2)
var radius := 0.5


func _init(cfg: Dictionary = {}) -> void:
	var a: Dictionary = cfg.get("arena", {})
	var mn: Array = a.get("min", [-7, -3.4])
	var mx: Array = a.get("max", [7, 3.2])
	min_p = Vector2(float(mn[0]), float(mn[1]))
	max_p = Vector2(float(mx[0]), float(mx[1]))
	radius = float(a.get("unit_radius", 0.5))


func clamp_pos(p: Vector2) -> Vector2:
	return Vector2(clampf(p.x, min_p.x, max_p.x), clampf(p.y, min_p.y, max_p.y))


## 다른 유닛과 겹치지 않게 밀어낸 위치(경계 안).
func resolve_overlap(p: Vector2, self_unit, units: Array) -> Vector2:
	for _i in 3:
		for u in units:
			if u == self_unit or not u.is_alive():
				continue
			var min_d: float = radius * (self_unit.scale + u.scale)
			var d: Vector2 = p - u.pos
			var len: float = d.length()
			if len < min_d:
				var n: Vector2 = d / len if len > 0.001 else Vector2.LEFT if self_unit.is_ally else Vector2.RIGHT
				p = u.pos + n * min_d
		p = clamp_pos(p)
	return p


## 실제 이동 후 위치.
func step(u, delta: Vector2, units: Array) -> Vector2:
	return resolve_overlap(clamp_pos(u.pos + delta), u, units)


static func in_range(a, b, rng: float) -> bool:
	return a.pos.distance_to(b.pos) <= rng + 0.001


## a에서 dir 방향으로 dist만큼 돌진할 때 경로 폭(width) 안에 드는 유닛들(가까운 순).
static func along_path(start: Vector2, dir: Vector2, dist: float, width: float, pool: Array) -> Array:
	var out: Array = []
	for u in pool:
		if not u.is_alive():
			continue
		var rel: Vector2 = u.pos - start
		var t: float = rel.dot(dir)
		if t < 0.0 or t > dist + width:
			continue
		if absf(rel.cross(dir)) <= width:
			out.append(u)
	out.sort_custom(func(x, y): return x.pos.distance_to(start) < y.pos.distance_to(start))
	return out
