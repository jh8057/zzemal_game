extends RefCounted
## 보유 유물 → 효과 합계(mods). 효과 type별로 value를 더한다.
## 사용처: atk/def/speed/hp(스탯), start_gauge, gauge_bonus_perfect, perfect_mult_bonus,
##        parry_reflect, good_parry_bonus, post_battle_heal


static func compute(relic_ids: Array, relic_table: Dictionary) -> Dictionary:
	var mods := {}
	for rid in relic_ids:
		for e in relic_table.get(rid, {}).get("effects", []):
			var t: String = e.get("type", "")
			mods[t] = float(mods.get(t, 0)) + float(e.get("value", 0))
	return mods
