extends RefCounted
## 지하묘지 방 격자 생성(순수 로직). cols × rows 격자의 방을 복도로 잇는다(무작위 미로 + 고리 몇 개).
## 오른쪽 끝 밖에 보스 방이 있고, 마지막 열의 방 1~2개와 이어진다. 오가는 방향 제한이 없다.
## 반환: {"cols", "rows", "start", "boss", "nodes": {id: {id, col, row, depth, type, next:[id…]}}}

const TYPES := ["battle", "elite", "event", "rest", "treasure", "companion"]


static func generate(cfg: Dictionary, rng: RandomNumberGenerator) -> Dictionary:
	var cols := int(cfg.get("cols", 7))
	var rows := int(cfg.get("rows", 4))
	var nodes := {}
	for c in cols:
		for r in rows:
			var id := _id(c, r)
			nodes[id] = {"id": id, "col": c, "row": r, "depth": c, "type": "", "next": []}
	_carve(nodes, cols, rows, rng)
	_add_loops(nodes, cols, rows, float(cfg.get("loop_chance", 0.22)), rng)
	var start := _id(0, rng.randi_range(0, rows - 1))
	var boss_row := (rows - 1) / 2.0
	nodes["boss"] = {"id": "boss", "col": cols, "row": boss_row, "depth": cols, "type": "boss", "next": []}
	var last: Array = []
	for r in rows:
		last.append(_id(cols - 1, r))
	last.sort_custom(func(a, b): return absf(nodes[a]["row"] - boss_row) < absf(nodes[b]["row"] - boss_row))
	var gates: Array = last.slice(0, 1 + int(rng.randf() < 0.6))
	for g in gates:
		_link(nodes, g, "boss")
	_assign_types(nodes, cols, rows, start, gates, cfg, rng)
	for id in nodes:
		nodes[id]["next"].sort()
	return {"cols": cols, "rows": rows, "start": start, "boss": "boss", "nodes": nodes}


static func _id(c: int, r: int) -> String:
	return "%d_%d" % [c, r]


static func _link(nodes: Dictionary, a: String, b: String) -> void:
	if not b in nodes[a]["next"]:
		nodes[a]["next"].append(b)
		nodes[b]["next"].append(a)


static func _neighbors(c: int, r: int, cols: int, rows: int) -> Array:
	var out: Array = []
	for d in [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]:
		var n: Vector2i = Vector2i(c, r) + d
		if n.x >= 0 and n.x < cols and n.y >= 0 and n.y < rows:
			out.append(_id(n.x, n.y))
	return out


## 무작위 깊이 우선 미로: 모든 방이 하나로 이어진다.
static func _carve(nodes: Dictionary, cols: int, rows: int, rng: RandomNumberGenerator) -> void:
	var seen := {}
	var stack: Array = [_id(0, 0)]
	seen[stack[0]] = true
	while not stack.is_empty():
		var cur: String = stack.back()
		var n: Dictionary = nodes[cur]
		var options: Array = _neighbors(n["col"], n["row"], cols, rows).filter(func(x): return not seen.has(x))
		if options.is_empty():
			stack.pop_back()
			continue
		var nxt: String = options[rng.randi() % options.size()]
		_link(nodes, cur, nxt)
		seen[nxt] = true
		stack.append(nxt)


static func _add_loops(nodes: Dictionary, cols: int, rows: int, chance: float, rng: RandomNumberGenerator) -> void:
	for c in cols:
		for r in rows:
			for nb in _neighbors(c, r, cols, rows):
				if rng.randf() < chance * 0.5:
					_link(nodes, _id(c, r), nb)


## 시작 = 전투, 보스 앞 = 휴식 하나, 두 번째 열에 생존자(동료) 하나 보장, 나머지는 가중치.
static func _assign_types(nodes: Dictionary, _cols: int, _rows: int, start: String, gates: Array, cfg: Dictionary, rng: RandomNumberGenerator) -> void:
	nodes[start]["type"] = "battle"
	nodes[gates[0]]["type"] = "rest"
	var early: Array = nodes.keys().filter(func(id): return int(nodes[id]["col"]) == 1 and nodes[id]["type"] == "")
	if not early.is_empty():
		nodes[early[rng.randi() % early.size()]]["type"] = "companion"
	for id in nodes:
		if nodes[id]["type"] == "":
			nodes[id]["type"] = _pick_type(int(nodes[id]["col"]), cfg, rng)


static func _pick_type(col: int, cfg: Dictionary, rng: RandomNumberGenerator) -> String:
	var weights: Dictionary = cfg.get("weights", {})
	var total := 0.0
	var allowed: Array = []
	for t in TYPES:
		if t == "elite" and col < int(cfg.get("elite_min_depth", 2)):
			continue
		if t == "rest" and col < 2:
			continue
		allowed.append(t)
		total += float(weights.get(t, 0))
	var roll := rng.randf() * total
	for t in allowed:
		roll -= float(weights.get(t, 0))
		if roll <= 0.0:
			return t
	return "battle"


## a에서 b까지 최단 복도 수(BFS). 이어지지 않으면 -1.
static func distance(nodes: Dictionary, a: String, b: String) -> int:
	var dist := {a: 0}
	var queue: Array = [a]
	while not queue.is_empty():
		var cur: String = queue.pop_front()
		if cur == b:
			return int(dist[cur])
		for n in nodes[cur]["next"]:
			if not dist.has(n):
				dist[n] = int(dist[cur]) + 1
				queue.append(n)
	return -1


## a에서 radius 복도 안에 있는 방 id 전부.
static func within(nodes: Dictionary, a: String, radius: int) -> Array:
	var dist := {a: 0}
	var queue: Array = [a]
	while not queue.is_empty():
		var cur: String = queue.pop_front()
		if int(dist[cur]) >= radius:
			continue
		for n in nodes[cur]["next"]:
			if not dist.has(n):
				dist[n] = int(dist[cur]) + 1
				queue.append(n)
	return dist.keys()
