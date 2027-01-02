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
	var pool := relic_pool(owned, relic_table)
	var out: Array = []
	var count := int(cfg.get("relic_choices", 3))
	while not pool.is_empty() and out.size() < count:
		out.append(pool.pop_at(rng.randi() % pool.size()))
	return out


## 아직 없는 보통 유물. 보스 전용 유물(relics.json의 boss)은 그 보스를 이겼을 때만 나온다.
static func relic_pool(owned: Array, relic_table: Dictionary) -> Array:
	return relic_table.keys().filter(func(k): return not k in owned and not relic_table[k].has("boss"))


## 이 보스의 전용 유물 id(없으면 ""). 맵에서 미리 보여 줄 때도 쓴다.
static func boss_relic(boss_id: String, relic_table: Dictionary) -> String:
	for k in relic_table:
		if relic_table[k].get("boss", "") == boss_id:
			return k
	return ""


## 보스 보상 후보: 첫 칸은 그 보스의 전용 유물, 나머지는 보통 유물. 이미 가졌으면 보통 유물로 채운다.
static func with_boss_relic(choices: Array, boss_id: String, owned: Array, relic_table: Dictionary, cfg: Dictionary) -> Array:
	var rid := boss_relic(boss_id, relic_table)
	if rid == "" or rid in owned:
		return choices
	return ([rid] + choices).slice(0, int(cfg.get("relic_choices", 3)))


static func encounter_key(kind: String, depth: int, normal2_from: int = 3) -> String:
	match kind:
		"elite":
			return "elite"
		"boss":
			return "boss"
		"mimic":
			return "mimic"
	return "normal_1" if depth < normal2_from else "normal_2"


## 전투·정예·보스 방마다 만날 적 묶음을 미리 정해 node["group"]에 넣는다(맵에서 미리 보여 주기 위함).
## 보스는 뽑지 않고 정복 횟수(clears)로 정한다(boss_group).
## 봉지 방식: 묶음 종류별 목록을 섞어 하나씩 꺼내고, 다 쓰면 다시 섞는다(한 출정에 같은 구성만 이어지지 않게).
static func assign_encounters(nodes: Dictionary, encounters: Dictionary, normal2_from: int, rng: RandomNumberGenerator, clears: int = 0) -> void:
	var bags := {}
	for id in nodes:
		var n: Dictionary = nodes[id]
		if n["type"] == "boss":
			n["group"] = boss_group(encounters, clears)
			continue
		if not n["type"] in ["battle", "elite"]:
			continue
		var key := encounter_key(n["type"], int(n["depth"]), normal2_from)
		if bags.get(key, []).is_empty():
			bags[key] = encounters.get(key, [["ghoul"]]).duplicate()
		var bag: Array = bags[key]
		n["group"] = bag.pop_at(rng.randi() % bag.size())


## 이번 출정의 보스 묶음(첫 번째가 보스). 정복할 때마다 다음 보스로 바뀌고 끝나면 처음으로 돌아간다.
## 무작위가 아니라서 지면 같은 보스에게 다시 도전한다.
static func boss_group(encounters: Dictionary, clears: int) -> Array:
	var pool: Array = encounters.get("boss", [["ghoul"]])
	return pool[clears % pool.size()].duplicate()


## 적 묶음을 "구울 ×2, 해골 궁수"처럼 적는다.
static func group_text(group: Array, enemy_table: Dictionary) -> String:
	var counts := {}
	for e in group:
		counts[e] = int(counts.get(e, 0)) + 1
	var parts: Array = []
	for e in counts:
		var enemy_name: String = enemy_table.get(e, {}).get("name", e)
		parts.append(enemy_name if counts[e] == 1 else "%s ×%d" % [enemy_name, counts[e]])
	return ", ".join(parts)
