extends RefCounted
## 런을 넘어 유지되는 진행 상태(골드·장비·동료·묘지·유물). 순수 데이터 + 규칙.

const HERO_UID := "hero"
const EQUIP_SLOTS := ["weapon", "armor", "trinket"]

var gold := 0
var inventory: Array = []      # 미장착 장비 id
var members: Dictionary = {}   # uid → {uid, class_id, name, equip}
var party: Array = []          # 출정 uid (슬롯 순서)
var graveyard: Array = []      # {name, class_id, run, node}
var relics: Array = []         # 전멸 전까지 유지되는 유물(임시 규칙)
var runs := 0
var clears := 0
var next_uid := 1


static func new_game(hub_cfg: Dictionary, units: Dictionary, rng: RandomNumberGenerator):
	var m = new()
	m.gold = int(hub_cfg.get("start_gold", 100))
	m.members[HERO_UID] = {"uid": HERO_UID, "class_id": "hero", "name": units.get("hero", {}).get("name", "Hero"), "equip": {}}
	m.party = [HERO_UID]
	var names: Array = hub_cfg.get("names", ["무명"])
	for cls in hub_cfg.get("start_party", []):
		var uid: String = m.add_member(cls, names[rng.randi() % names.size()])
		m.party.append(uid)
	return m


func add_member(class_id: String, member_name: String) -> String:
	var uid := "m%d" % next_uid
	next_uid += 1
	members[uid] = {"uid": uid, "class_id": class_id, "name": member_name, "equip": {}}
	return uid


func set_skill(uid: String, key: String, skill_id: String) -> void:
	if not members[uid].has("loadout") or typeof(members[uid]["loadout"]) != TYPE_DICTIONARY:
		members[uid]["loadout"] = {}
	members[uid]["loadout"][key] = skill_id


func companions() -> Array:
	return members.keys().filter(func(uid): return uid != HERO_UID)


## 고용·합류 가능한 직업(주인공·숨긴 직업 제외).
static func hireable(units: Dictionary) -> Array:
	return units.keys().filter(func(k): return k != "hero" and not units[k].get("hidden", false))


## 동료는 이제 던전에서만 만난다(런 한정). 예전 저장 파일의 거점 동료는 장비를 창고로 돌려받고 떠난다.
func dismiss_companions() -> void:
	for uid in companions():
		for slot in members[uid].get("equip", {}):
			inventory.append(members[uid]["equip"][slot])
		members.erase(uid)
	party = [HERO_UID]


func buy(item_id: String, price: int) -> bool:
	if gold < price:
		return false
	gold -= price
	inventory.append(item_id)
	return true


## 인벤토리의 장비를 장착. 같은 부위 장비는 인벤토리로 돌아간다.
func equip(uid: String, item_id: String, items: Dictionary) -> bool:
	if not members.has(uid) or not item_id in inventory:
		return false
	var slot_name: String = items.get(item_id, {}).get("slot", "")
	if slot_name == "":
		return false
	unequip(uid, slot_name)
	inventory.erase(item_id)
	members[uid]["equip"][slot_name] = item_id
	return true


func unequip(uid: String, slot_name: String) -> void:
	var equip: Dictionary = members[uid]["equip"]
	if equip.get(slot_name, "") != "":
		inventory.append(equip[slot_name])
	equip.erase(slot_name)


## 동료 영구사망: 장비는 인벤토리로 회수하고 묘지에 기록.
func bury(uid: String, run_no: int, place: String) -> void:
	if uid == HERO_UID or not members.has(uid):
		return
	for slot_name in EQUIP_SLOTS:
		unequip(uid, slot_name)
	var m: Dictionary = members[uid]
	graveyard.append({"name": m["name"], "class_id": m["class_id"], "run": run_no, "place": place})
	members.erase(uid)
	party.erase(uid)


func to_dict() -> Dictionary:
	return {"gold": gold, "inventory": inventory, "members": members, "party": party, "graveyard": graveyard,
		"relics": relics, "runs": runs, "clears": clears, "next_uid": next_uid}


static func from_dict(d: Dictionary):
	var m = new()
	m.gold = int(d.get("gold", 0))
	m.inventory = d.get("inventory", [])
	m.members = d.get("members", {})
	m.party = d.get("party", [HERO_UID])
	m.graveyard = d.get("graveyard", [])
	m.relics = d.get("relics", [])
	m.runs = int(d.get("runs", 0))
	m.clears = int(d.get("clears", 0))
	m.next_uid = int(d.get("next_uid", 1))
	for uid in m.members:
		if typeof(m.members[uid].get("equip")) != TYPE_DICTIONARY:
			m.members[uid]["equip"] = {}
	return m
