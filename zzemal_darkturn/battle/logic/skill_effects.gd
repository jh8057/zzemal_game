extends RefCounted
## 스킬 효과 계산(battle_state.resolve가 호출). 피해 배율, 흡혈, 처치 회복(유물), 죽음 폭발, 상태 부여.
## 피해 배율 순서: 타이밍(빗나감) × 치명타 × 비틀거림 × 처형(유물) × 표식 × 방벽 × 방어 × 종의 가호(장례 종지기) × 유물 피해 감소 × 차오르는 물.
## 죽음 폭발(burst)은 고정 피해라 위 배율을 받지 않는다(종의 가호도 무시).
## 회피 자세(evade)인 대상은 다음 한 번의 타격을 피한다(kind = dodge).
## 결과 항목: {unit, amount, kind, crit}

const Damage = preload("res://battle/logic/damage.gd")


## actor → target 한 번의 타격. 반사·흡혈 결과까지 포함해 배열로 돌려준다. timing_mult = 타이밍 판정 배율.
static func hit(st, actor, target, s: Dictionary, crit: bool, timing_mult: float = 1.0) -> Array:
	var mods: Dictionary = st.mods
	if target.statuses.erase("evade"):
		st.status_changed.emit(target)
		return [{"unit": target, "amount": 0, "kind": "dodge", "crit": false}]
	var parts := damage_parts(st, actor, target, s, crit, timing_mult)
	var dmg: int = parts["amount"]
	if parts["marked"]:
		target.statuses.erase("marked")
		st.status_changed.emit(target)
	var out: Array = [{"unit": target, "amount": st.apply_damage(target, dmg, crit), "kind": "damage", "crit": crit, "guard": parts["guard"], "execute": parts["execute"], "warded": parts["warded"]}]
	if not target.is_alive():
		out.append_array(burst(st, target))
	if target.is_alive():
		if s.get("stagger", false) or (s.get("stagger_on_crit", false) and crit):
			_add_status(st, target, "staggered", true)
		if s.get("mark", false):
			_add_status(st, target, "marked", actor)
	var melee := float(s.get("range", 1.8)) <= 2.5
	if not actor.is_ally and melee and float(mods.get("thorns", 0)) > 0:
		var back_dmg := maxi(1, roundi(dmg * float(mods["thorns"])))
		out.append({"unit": actor, "amount": st.apply_damage(actor, back_dmg, false), "kind": "reflect", "crit": false})
	# 흡혈(drain): 실제로 깎은 체력의 일부만큼 시전자가 회복한다
	var drain := float(s.get("drain", 0))
	if drain > 0.0 and int(out[0]["amount"]) > 0:
		var drained: int = actor.heal(maxi(1, roundi(int(out[0]["amount"]) * drain)))
		if drained > 0:
			st.unit_healed.emit(actor, drained)
	if actor.is_ally and crit and float(mods.get("crit_heal", 0)) > 0:
		out.append_array(heal(st, actor, int(mods["crit_heal"])))
	# 거두는 잔(kill_heal): 이 타격으로 적을 쓰러뜨린 아군이 HP를 회복한다(폭발 연쇄로 쓰러진 적은 세지 않음)
	if actor.is_ally and not target.is_alive() and float(mods.get("kill_heal", 0)) > 0:
		out.append_array(heal(st, actor, int(mods["kill_heal"])))
	return out


## 아군 회복. 왕비의 눈물(heal_spite): 실제로 회복한 양의 일부만큼 HP가 가장 낮은 적에게 고정 피해(kind = "tear").
## 방어력·배율을 받지 않는다. 눈물로 쓰러진 적도 죽음 폭발을 일으킨다. 회복한 양이 0이면 아무 일도 없다.
static func heal(st, u, amount: int) -> Array:
	var healed: int = u.heal(amount)
	if healed <= 0:
		return []
	st.unit_healed.emit(u, healed)
	var spite := float(st.mods.get("heal_spite", 0))
	var foes: Array = st.alive(st.enemies)
	if spite <= 0.0 or foes.is_empty():
		return []
	var weakest = foes[0]
	for e in foes:
		if e.hp < weakest.hp:
			weakest = e
	var out: Array = [{"unit": weakest, "amount": st.apply_damage(weakest, maxi(1, roundi(healed * spite)), false), "kind": "tear", "crit": false}]
	if not weakest.is_alive():
		out.append_array(burst(st, weakest))
	return out


## 한 번의 타격이 줄 피해와 걸린 배율. 상태를 바꾸지 않는다(실제 타격 hit과 예상 피해 preview_hits가 함께 쓴다).
## 반환: {amount, marked, guard, execute, warded}
static func damage_parts(st, actor, target, s: Dictionary, crit: bool, timing_mult: float = 1.0) -> Dictionary:
	var cfg: Dictionary = st.config
	var mods: Dictionary = st.mods
	var mult: float = timing_mult * (st.crit_mult() if crit else 1.0) * st.tide.power_mult()
	if target.statuses.has("staggered"):
		mult *= float(cfg.get("stagger_mult", 1.3)) + (float(mods.get("stagger_bonus", 0)) if actor.is_ally else 0.0)
	# 처형인의 갈고리(execute_bonus): 맞기 전 HP가 execute_hp_ratio 이하인 적에게 아군이 주는 피해 증가
	var execute: bool = actor.is_ally and float(mods.get("execute_bonus", 0)) > 0 \
		and target.hp <= target.max_hp * float(cfg.get("execute_hp_ratio", 0.3))
	if execute:
		mult *= 1.0 + float(mods["execute_bonus"])
	var marker = target.statuses.get("marked")
	var marked: bool = marker != null and marker != actor
	if marked:
		mult *= float(cfg.get("mark_mult", 1.3))
	if target.statuses.has("barrier"):
		mult *= float(cfg.get("barrier_mult", 0.6))
	var guarded: bool = target.statuses.has("guard")
	if guarded:
		mult *= maxf(0.0, float(cfg.get("guard_mult", 0.5)) - float(mods.get("guard_bonus", 0)))
	var ward := ward_mult(st, target)
	mult *= ward
	if not actor.is_ally:
		mult *= maxf(0.0, 1.0 - float(mods.get("damage_reduction", 0)))
	var amount := Damage.calc(actor.atk, float(s.get("power", 1.0)), st.def_of(target), mult)
	return {"amount": amount, "marked": marked, "guard": guarded, "execute": execute, "warded": ward < 1.0}


## 적이 지금 이 스킬로 targets를 차례로 치면 입을 피해 예상(화면 표시용, 상태를 바꾸지 않음).
## 적 공격에는 치명타·편차가 없어 지금 상태가 그대로면 실제 피해와 같다.
## 꺼지지 않는 불씨는 파티가 한 번만 쓰므로, 앞 대상이 쓰면 뒤 대상은 버티지 못한다. 반환: [{amount, dodge, lethal}]
static func preview_hits(st, actor, targets: Array, s: Dictionary) -> Array:
	var out: Array = []
	var ember_spent := false
	for target in targets:
		if target.statuses.has("evade"):
			out.append({"amount": 0, "dodge": true, "lethal": false})
			continue
		var dmg: int = damage_parts(st, actor, target, s, false)["amount"]
		if not ember_spent and st.will_last_stand(target, dmg):
			ember_spent = true
			dmg = target.hp - 1
		out.append({"amount": dmg, "dodge": false, "lethal": dmg >= target.hp})
	return out


## 장례 종지기(ward): 살아 있는 다른 적이 ward를 가졌으면 이 적이 받는 피해 배율(여럿이면 가장 큰 것 하나만, 겹치지 않음).
## 종지기 자신과 아군에게는 걸리지 않는다. 없으면 1.0. 화면 표시(머리 위·툴팁)도 이 값을 쓴다.
static func ward_mult(st, target) -> float:
	if target.is_ally:
		return 1.0
	var best := 0.0
	for e in st.enemies:
		if e != target and e.is_alive():
			best = maxf(best, e.ward)
	return 1.0 - best


## 쓰러진 u가 burst_damage를 가졌으면 burst_radius 안의 살아 있는 유닛(아군·적 모두)에게 고정 피해.
## 폭발로 쓰러진 다른 폭발 유닛도 이어서 터진다(연쇄). 결과 kind = "burst".
static func burst(st, u) -> Array:
	var out: Array = []
	if u.burst_damage <= 0 or u.is_alive():
		return out
	for v in st.all_units():
		if v == u or not v.is_alive() or v.pos.distance_to(u.pos) > u.burst_radius:
			continue
		out.append({"unit": v, "amount": st.apply_damage(v, u.burst_damage, false), "kind": "burst", "crit": false})
		if not v.is_alive():
			out.append_array(burst(st, v))
	return out


static func add_status_all(st, targets: Array, status: String, value) -> Array:
	var out: Array = []
	for t in targets:
		_add_status(st, t, status, value)
		out.append({"unit": t, "amount": 0, "kind": status, "crit": false})
	return out


static func _add_status(st, u, status: String, value) -> void:
	u.statuses[status] = value
	st.status_changed.emit(u)
