extends RefCounted
## 전장 기하: 경계, 지형(기둥 = 통과 불가, 불씨 웅덩이 = 차례 끝에 피해), 유닛 겹침 해소, 사거리, 돌진 경로.
## 위치는 Vector2(x, z).

var min_p := Vector2(-7, -3.4)
var max_p := Vector2(7, 3.2)
var radius := 0.5
var pillars: Array = []   # [{pos: Vector2, r: float}]
var hazards: Array = []   # [{pos: Vector2, r: float}]


func _init(cfg: Dictionary = {}) -> void:
	var a: Dictionary = cfg.get("arena", {})
	var mn: Array = a.get("min", [-7, -3.4])
	var mx: Array = a.get("max", [7, 3.2])
	min_p = Vector2(float(mn[0]), float(mn[1]))
	max_p = Vector2(float(mx[0]), float(mx[1]))
	radius = float(a.get("unit_radius", 0.5))


## 가운데 지역에 기둥과 웅덩이를 무작위로 놓는다. 서로 겹치지 않게.
func generate_terrain(cfg: Dictionary, rng: RandomNumberGenerator) -> void:
	var t: Dictionary = cfg.get("terrain", {})
	var amin: Array = t.get("area_min", [-2.8, -2.6])
	var amax: Array = t.get("area_max", [2.8, 2.4])
	var pc: Array = t.get("pillars", [1, 3])
	var hc: Array = t.get("hazards", [0, 2])
	var placed: Array = []
	for kind in ["pillar", "hazard"]:
		var count: int = rng.randi_range(int(pc[0]), int(pc[1])) if kind == "pillar" else rng.randi_range(int(hc[0]), int(hc[1]))
		var r := float(t.get("pillar_radius" if kind == "pillar" else "hazard_radius", 0.6))
		for _i in count:
			for _try in 20:
				var p := Vector2(rng.randf_range(float(amin[0]), float(amax[0])), rng.randf_range(float(amin[1]), float(amax[1])))
				if placed.all(func(q): return p.distance_to(q["pos"]) > r + q["r"] + 1.2):
					var item := {"pos": p, "r": r}
					placed.append(item)
					(pillars if kind == "pillar" else hazards).append(item)
					break


func clamp_pos(p: Vector2) -> Vector2:
	return Vector2(clampf(p.x, min_p.x, max_p.x), clampf(p.y, min_p.y, max_p.y))


## 다른 유닛·기둥과 겹치지 않게 밀어낸 위치(경계 안).
func resolve_overlap(p: Vector2, self_unit, units: Array) -> Vector2:
	for _i in 4:
		for u in units:
			if u == self_unit or not u.is_alive():
				continue
			p = _push(p, u.pos, radius * (self_unit.scale + u.scale), self_unit.is_ally)
		for pl in pillars:
			p = _push(p, pl["pos"], float(pl["r"]) + radius * self_unit.scale, self_unit.is_ally)
		p = clamp_pos(p)
	return p


func _push(p: Vector2, center: Vector2, min_d: float, ally: bool) -> Vector2:
	var d: Vector2 = p - center
	var len: float = d.length()
	if len >= min_d:
		return p
	var n: Vector2 = d / len if len > 0.001 else (Vector2.LEFT if ally else Vector2.RIGHT)
	return center + n * min_d


## 실제 이동 후 위치.
func step(u, delta: Vector2, units: Array) -> Vector2:
	return resolve_overlap(clamp_pos(u.pos + delta), u, units)


func in_hazard(p: Vector2) -> bool:
	for h in hazards:
		if p.distance_to(h["pos"]) <= float(h["r"]):
			return true
	return false


static func in_range(a, b, rng: float) -> bool:
	return a.pos.distance_to(b.pos) <= rng + 0.001


## start에서 dir 방향으로 dist만큼 돌진할 때 경로 폭(width) 안에 드는 유닛들(가까운 순).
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


## b가 a의 등 뒤에 있는가(a가 바라보는 방향의 반대편).
static func is_behind(a, b) -> bool:
	var d: Vector2 = b.pos - a.pos
	return d.length() > 0.01 and d.normalized().dot(a.facing) < -0.35
