extends RefCounted
## 멤버(저장 데이터) + 장비 + 유물 보정 → 전투용 Unit.

const Unit = preload("res://actors/unit.gd")

const STATS := ["hp", "atk", "def", "speed"]


## member: {uid, class_id, name, equip:{slot:item_id}}. hp_now < 0 이면 최대 HP로 시작.
static func build_ally(member: Dictionary, units: Dictionary, items: Dictionary, mods: Dictionary, slot: int, hp_now: int = -1):
	var base: Dictionary = units.get(member.get("class_id", ""), {}).duplicate(true)
	var bonus := equipment_bonus(member.get("equip", {}), items)
	for stat in STATS:
		base[stat] = float(base.get(stat, 0)) + float(bonus.get(stat, 0)) + float(mods.get(stat, 0))
	if member.get("name", "") != "":
		base["name"] = member["name"]
	base["skills"] = loadout_skills(member, base, items)
	var u = Unit.from_data(member.get("class_id", ""), base, true, slot)
	u.uid = member.get("uid", "")
	u.weapon = member.get("equip", {}).get("weapon", "")
	u.heal_mult = heal_mult_of(member, items)
	if hp_now >= 0:
		u.hp = clampi(hp_now, 0, u.max_hp)
	return u


## 평타 + 편성한 Q/E 스킬(없으면 후보 첫 번째). 반환 순서 = [confirm, skill_1, skill_2] 키 순서.
## 평타는 직업의 기본 공격이고, 낀 무기에 "attack"이 있으면 그 무기의 공격으로 바뀐다.
static func loadout_skills(member: Dictionary, base: Dictionary, items: Dictionary) -> Array:
	var out: Array = base.get("skills", []).duplicate()
	var attack: String = items.get(member.get("equip", {}).get("weapon", ""), {}).get("attack", "")
	if attack != "":
		out[0] = attack
	var pool: Dictionary = base.get("skill_pool", {})
	var chosen: Dictionary = member.get("loadout", {})
	for key in ["q", "e"]:
		var options: Array = pool.get(key, [])
		if options.is_empty():
			continue
		var pick: String = chosen.get(key, options[0])
		out.append(pick if pick in options else options[0])
	return out


## mods의 enemy_hp_mult / enemy_atk_mult(층 깊이·저주)를 적용한다.
static func build_enemy(enemy_id: String, enemies: Dictionary, slot: int, mods: Dictionary = {}):
	var u = Unit.from_data(enemy_id, enemies.get(enemy_id, {}), false, slot)
	u.max_hp = roundi(u.max_hp * float(mods.get("enemy_hp_mult", 1.0)))
	u.hp = u.max_hp
	u.atk = roundi(u.atk * float(mods.get("enemy_atk_mult", 1.0)))
	return u


## 장착 장비의 스탯 합.
static func equipment_bonus(equip: Dictionary, items: Dictionary) -> Dictionary:
	var out := {}
	for slot_name in equip:
		var item: Dictionary = items.get(equip[slot_name], {})
		var m: Dictionary = item.get("mods", {})
		for stat in m:
			out[stat] = float(out.get(stat, 0)) + float(m[stat])
	return out


## 장비가 정하는 받는 회복 배율. 전투 밖 회복(모닥불 등)에도 쓴다.
static func heal_mult_of(member: Dictionary, items: Dictionary) -> float:
	var out := 1.0
	var equip: Dictionary = member.get("equip", {})
	for slot_name in equip:
		out *= float(items.get(equip[slot_name], {}).get("heal_mult", 1.0))
	return out


## 멤버의 최대 HP(장비·유물 포함). 런 중 HP 관리용.
static func max_hp_of(member: Dictionary, units: Dictionary, items: Dictionary, mods: Dictionary) -> int:
	var base := float(units.get(member.get("class_id", ""), {}).get("hp", 1))
	var bonus := equipment_bonus(member.get("equip", {}), items)
	return int(base + float(bonus.get("hp", 0)) + float(mods.get("hp", 0)))
