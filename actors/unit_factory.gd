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
	var u = Unit.from_data(member.get("class_id", ""), base, true, slot)
	u.uid = member.get("uid", "")
	if hp_now >= 0:
		u.hp = clampi(hp_now, 0, u.max_hp)
	return u


static func build_enemy(enemy_id: String, enemies: Dictionary, slot: int):
	return Unit.from_data(enemy_id, enemies.get(enemy_id, {}), false, slot)


## 장착 장비의 스탯 합.
static func equipment_bonus(equip: Dictionary, items: Dictionary) -> Dictionary:
	var out := {}
	for slot_name in equip:
		var item: Dictionary = items.get(equip[slot_name], {})
		var m: Dictionary = item.get("mods", {})
		for stat in m:
			out[stat] = float(out.get(stat, 0)) + float(m[stat])
	return out


## 멤버의 최대 HP(장비·유물 포함). 런 중 HP 관리용.
static func max_hp_of(member: Dictionary, units: Dictionary, items: Dictionary, mods: Dictionary) -> int:
	var base := float(units.get(member.get("class_id", ""), {}).get("hp", 1))
	var bonus := equipment_bonus(member.get("equip", {}), items)
	return int(base + float(bonus.get("hp", 0)) + float(mods.get("hp", 0)))
