extends RefCounted
## 노드식 던전 맵 생성(순수 로직). 열(row) 0..depth-1 + 마지막 보스 열.
## 반환: {"rows": [[id…]…], "nodes": {id: {id,row,col,type,next:[id…]}}}

const TYPES := ["battle", "elite", "event", "rest", "treasure"]


static func generate(cfg: Dictionary, rng: RandomNumberGenerator) -> Dictionary:
	var depth := int(cfg.get("depth", 10))
	var wmin := int(cfg.get("width_min", 2))
	var wmax := int(cfg.get("width_max", 3))
	var rows: Array = []
	var nodes := {}
	for r in depth + 1:
		var width := 1 if r == depth else rng.randi_range(wmin, wmax)
		var row: Array = []
		for c in width:
			var id := "%d_%d" % [r, c]
			nodes[id] = {"id": id, "row": r, "col": c, "type": _pick_type(r, depth, cfg, rng), "next": []}
			row.append(id)
		rows.append(row)
	for r in depth:
		_connect(rows[r], rows[r + 1], nodes, rng)
	return {"rows": rows, "nodes": nodes}


static func _pick_type(r: int, depth: int, cfg: Dictionary, rng: RandomNumberGenerator) -> String:
	if r == depth:
		return "boss"
	if r == 0:
		return "battle"
	if r == depth - 1:
		return "rest"
	var weights: Dictionary = cfg.get("weights", {})
	var total := 0.0
	var allowed: Array = []
	for t in TYPES:
		if t == "elite" and r < int(cfg.get("elite_min_depth", 3)):
			continue
		if t == "rest" and r < 2:
			continue
		allowed.append(t)
		total += float(weights.get(t, 0))
	var roll := rng.randf() * total
	for t in allowed:
		roll -= float(weights.get(t, 0))
		if roll <= 0.0:
			return t
	return "battle"


## 비례 위치로 잇고, 가끔 옆 노드도 잇는다. 들어오는 길이 없는 노드는 가장 가까운 노드와 잇는다.
static func _connect(row_a: Array, row_b: Array, nodes: Dictionary, rng: RandomNumberGenerator) -> void:
	var n := row_a.size()
	var m := row_b.size()
	var incoming := {}
	for i in n:
		var j := _proportional(i, n, m)
		var targets := [j]
		var side := j + (1 if rng.randf() < 0.5 else -1)
		if rng.randf() < 0.45 and side >= 0 and side < m:
			targets.append(side)
		for t in targets:
			nodes[row_a[i]]["next"].append(row_b[t])
			incoming[t] = true
	for j in m:
		if not incoming.has(j):
			var i := _proportional(j, m, n)
			nodes[row_a[i]]["next"].append(row_b[j])
	for id in row_a:
		nodes[id]["next"].sort()


static func _proportional(i: int, n: int, m: int) -> int:
	if n <= 1 or m <= 1:
		return 0 if m <= 1 else int(m / 2)
	return roundi(float(i) * (m - 1) / (n - 1))
