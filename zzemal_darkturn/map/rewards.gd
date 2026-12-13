extends RefCounted
## 보상 굴림(순수 로직).


static func roll_gold(kind: String, cfg: Dictionary, rng: RandomNumberGenerator) -> int:
	var r: Array = cfg.get("gold", {}).get(kind, [0, 0])
	return rng.randi_range(int(r[0]), int(r[1]))


## 아직 없는 유물 중 최대 relic_choices개. 확률에 실패하면 빈 배열.
static func roll_relic_choices(kind: String, owned: Array, relic_table: Dictionary, cfg: Dictionary, rng: RandomNumberGenerator) -> Array:
	if rng.randf() >= float(cfg.get("relic_chance", {}).get(kind, 0)):
		return []
	var pool: Array = relic_table.keys().filter(func(k): return not k in owned)
	var out: Array = []
	var count := int(cfg.get("relic_choices", 3))
	while not pool.is_empty() and out.size() < count:
		out.append(pool.pop_at(rng.randi() % pool.size()))
	return out


static func encounter_key(kind: String, depth: int, normal2_from: int = 3) -> String:
	match kind:
		"elite":
			return "elite"
		"boss":
			return "boss"
		"mimic":
			return "mimic"
	return "normal_1" if depth < normal2_from else "normal_2"
