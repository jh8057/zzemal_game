extends RefCounted
## 보유 유물 → 효과 합계(mods). 효과 type별로 value를 더한다.
## 사용처: atk/def/speed/hp(스탯), crit_mult_bonus, crit_heal, thorns, damage_reduction, post_battle_heal,
##        timing_window_pct·ring_slow_ms·miss_forgive(타이밍), guard_bonus, guard_bless, stagger_bonus,
##        open_stagger, first_strike, ambush_stagger, kill_again, perfect_chain(battle_state._chain_mult),
##        last_stand(battle_state._last_stand), execute_bonus(skill_effects.hit, config.execute_hp_ratio),
##        kill_heal(skill_effects.hit), guard_heal(battle_state.resolve),
##        first_skill_free·first_skill_power(battle_state._crown_free), heal_spite(skill_effects.heal)


static func compute(relic_ids: Array, relic_table: Dictionary) -> Dictionary:
	var mods := {}
	for rid in relic_ids:
		for e in relic_table.get(rid, {}).get("effects", []):
			var t: String = e.get("type", "")
			mods[t] = float(mods.get(t, 0)) + float(e.get("value", 0))
	return mods
