extends RefCounted
## 보상 굴림(순수 로직).


static func roll_gold(kind: String, cfg: Dictionary, rng: RandomNumberGenerator) -> int:
	var r: Array = cfg.get("gold", {}).get(kind, [0, 0])
	return rng.randi_range(int(r[0]), int(r[1]))


## 이 보상에서 유물이 나올 확률. 확률로 나오는 보상(0~1 사이)에서 연달아 dry번 못 받았고
## dry가 relic_pity 이상이면 이번엔 확정(1.0). 운 설계 원칙: 연속 실패 보정으로 "끝없이 안 나옴"을 막는다.
static func relic_chance(kind: String, cfg: Dictionary, dry: int = 0) -> float:
	var chance := float(cfg.get("relic_chance", {}).get(kind, 0))
	var pity := int(cfg.get("relic_pity", 0))
	if chance > 0.0 and pity > 0 and dry >= pity:
		return 1.0
	return chance


## 확률로 나오는 보상인지(실패가 연속 실패 횟수에 쌓이는지).
static func relic_is_chancy(kind: String, cfg: Dictionary) -> bool:
	var chance := float(cfg.get("relic_chance", {}).get(kind, 0))
	return chance > 0.0 and chance < 1.0


## 아직 없는 유물 중 최대 relic_choices개. 확률에 실패하면 빈 배열. dry: 확률 보상에서 연달아 못 받은 횟수.
static func roll_relic_choices(kind: String, owned: Array, relic_table: Dictionary, cfg: Dictionary, rng: RandomNumberGenerator, dry: int = 0) -> Array:
	if rng.randf() >= relic_chance(kind, cfg, dry):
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
