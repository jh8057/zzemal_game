extends RefCounted
## 매복(의외성): 전투가 시작되고 몇 차례가 지나거나, 적이 하나만 남았을 때 어둠 속에서 적이 새로 튀어나온다. 순수 함수.
## config.ambush = {chance: {전투 종류: 확률}, after_turns: [최소, 최대], max_enemies}
## 나올 적 묶음은 encounters.json의 "ambush"(일반) / "ambush_deep"(깊은 층) / "ambush_boss"(보스).
## 반환: {} = 매복 없음 / {"at": 전체 차례 수, "group": [적 id…]}


static func roll(kind: String, depth: int, cfg: Dictionary, encounters: Dictionary, rng: RandomNumberGenerator) -> Dictionary:
	var a: Dictionary = cfg.get("ambush", {})
	if rng.randf() >= float(a.get("chance", {}).get(kind, 0)):
		return {}
	var key := "ambush_boss" if kind == "boss" else ("ambush_deep" if depth >= int(a.get("deep_from", 3)) else "ambush")
	var pool: Array = encounters.get(key, encounters.get("ambush", []))
	if pool.is_empty():
		return {}
	var turns: Array = a.get("after_turns", [3, 6])
	return {"at": rng.randi_range(int(turns[0]), int(turns[1])), "group": pool[rng.randi() % pool.size()].duplicate()}


## 지금 튀어나올 때인가. 정해진 차례 수가 되었거나, 적이 하나만 남아 "거의 이겼다" 싶을 때(min_turns 이후).
static func due(plan: Dictionary, turns_taken: int, alive_enemies: int = 99, cfg: Dictionary = {}) -> bool:
	if plan.is_empty():
		return false
	var a: Dictionary = cfg.get("ambush", {})
	var near_win: bool = alive_enemies <= int(a.get("near_win_left", 1)) and turns_taken >= int(a.get("min_turns", 2))
	return turns_taken >= int(plan.get("at", 0)) or near_win


## 자리 한도(max_enemies)를 넘지 않게 자른 묶음.
static func fit(group: Array, alive_enemies: int, cfg: Dictionary) -> Array:
	var room := maxi(0, int(cfg.get("ambush", {}).get("max_enemies", 5)) - alive_enemies)
	return group.slice(0, room)
