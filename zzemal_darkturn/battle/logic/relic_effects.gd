extends RefCounted
## 보유 유물 → 효과 합계(mods). 효과 type별로 value를 더한다.
## 사용처: atk/def/speed/hp(스탯), start_gauge, gauge_bonus_perfect, perfect_mult_bonus,
##        parry_reflect, good_parry_bonus, post_battle_heal, kill_time_ms(kill_bonus_ms)


static func compute(relic_ids: Array, relic_table: Dictionary) -> Dictionary:
	var mods := {}
	for rid in relic_ids:
		for e in relic_table.get(rid, {}).get("effects", []):
			var t: String = e.get("type", "")
			mods[t] = float(mods.get(t, 0)) + float(e.get("value", 0))
	return mods


## 아군 한 번의 행동 결과에서 쓰러뜨린 적 수 × kill_time_ms(유물 '사신의 낫'). 같은 적은 한 번만 센다.
static func kill_bonus_ms(mods: Dictionary, results: Array) -> float:
	var per := float(mods.get("kill_time_ms", 0))
	if per <= 0:
		return 0.0
	var dead: Array = []
	for r in results:
		var u = r.get("unit")
		if r.get("kind", "") == "damage" and u != null and not u.is_ally and not u.is_alive() and not u in dead:
			dead.append(u)
	return per * dead.size()
