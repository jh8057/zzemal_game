extends RefCounted
## 런을 넘어 유지되는 진행 상태(골드·장비·동료·묘지·유물). 순수 데이터 + 규칙.

const HERO_UID := "hero"
const EQUIP_SLOTS := ["weapon", "armor", "trinket"]

var gold := 0
var inventory: Array = []      # 미장착 장비 id
var members: Dictionary = {}   # uid → {uid, class_id, name, equip, battles?, clears?}
var party: Array = []          # 출정 uid (슬롯 순서)
var graveyard: Array = []      # {name, class_id, run, place, battles, clears}
var relics: Array = []         # 전멸 전까지 유지되는 유물(임시 규칙)
var runs := 0
var clears := 0
var dungeon_clears: Dictionary = {}  # 출정지 id → 그곳을 정복한 횟수(보스 교대 순서도 이것으로 정한다)
var oaths: Array = []          # 다음 출정에 걸어 둔 맹세 id
var oath_clears: Dictionary = {}  # 맹세 id → 그 맹세를 지키고 정복한 횟수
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


func hire(class_id: String, member_name: String, cost: int) -> String:
	if gold < cost:
		return ""
	gold -= cost
	return add_member(class_id, member_name)


## 고용·합류 가능한 직업(주인공 제외).
static func hireable(units: Dictionary) -> Array:
	return units.keys().filter(func(k): return k != "hero")


## 예전 저장 파일 대응: 없어진 직업(예: 사제) 동료는 장비를 창고에 두고 떠난다. 파티는 max_party로 자른다.
func sanitize_party(units: Dictionary, max_party: int) -> void:
	for uid in companions():
		if not units.has(members[uid]["class_id"]):
			for slot_name in EQUIP_SLOTS:
				unequip(uid, slot_name)
			members.erase(uid)
	party = party.filter(func(uid): return members.has(uid))
	if not HERO_UID in party:
		party.push_front(HERO_UID)
	party = party.slice(0, max_party)


func roll_candidates(rng: RandomNumberGenerator, units: Dictionary, names: Array, count: int) -> Array:
	var classes: Array = hireable(units)
	var out: Array = []
	for i in count:
		var cls: String = classes[rng.randi() % classes.size()]
		out.append({"class_id": cls, "name": names[rng.randi() % names.size()], "cost": int(units[cls].get("hire_cost", 50))})
	return out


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


## 파티 넣기/빼기. 주인공은 뺄 수 없다.
func toggle_party(uid: String, max_party: int) -> bool:
	if uid == HERO_UID:
		return false
	if uid in party:
		party.erase(uid)
		return true
	if party.size() >= max_party:
		return false
	party.append(uid)
	return true


func move_in_party(uid: String, delta: int) -> void:
	var i := party.find(uid)
	var j := i + delta
	if i < 0 or j < 0 or j >= party.size():
		return
	party[i] = party[j]
	party[j] = uid


## 이 출정지를 정복한 횟수.
func clears_in(dungeon: String) -> int:
	return int(dungeon_clears.get(dungeon, 0))


func add_clear(dungeon: String) -> void:
	clears += 1
	dungeon_clears[dungeon] = clears_in(dungeon) + 1


## 맹세 걸기/풀기.
func toggle_oath(id: String) -> void:
	if id in oaths:
		oaths.erase(id)
	else:
		oaths.append(id)


## 맹세를 지키고 정복했다: 골드를 받고 맹세마다 횟수를 남긴다.
func fulfil_oaths(ids: Array, reward: int) -> void:
	gold += reward
	for id in ids:
		oath_clears[id] = int(oath_clears.get(id, 0)) + 1


## 함께한 기록: key = "battles"(함께 싸운 전투) 또는 "clears"(함께한 정복).
func add_service(uids: Array, key: String) -> void:
	for uid in uids:
		if members.has(uid):
			members[uid][key] = int(members[uid].get(key, 0)) + 1


## 동료·묘비의 함께한 기록 한 줄. 기록이 없으면(기록 전에 만든 저장 포함) 빈 글.
static func service_text(d: Dictionary) -> String:
	var parts: Array = []
	if int(d.get("battles", 0)) > 0:
		parts.append("함께 싸운 전투 %d번" % int(d["battles"]))
	if int(d.get("clears", 0)) > 0:
		parts.append("함께한 정복 %d번" % int(d["clears"]))
	return " · ".join(parts)


## 동료 영구사망: 장비는 인벤토리로 회수하고 묘지에 기록.
func bury(uid: String, run_no: int, place: String) -> void:
	if uid == HERO_UID or not members.has(uid):
		return
	for slot_name in EQUIP_SLOTS:
		unequip(uid, slot_name)
	var m: Dictionary = members[uid]
	graveyard.append({"name": m["name"], "class_id": m["class_id"], "run": run_no, "place": place,
		"battles": int(m.get("battles", 0)), "clears": int(m.get("clears", 0))})
	members.erase(uid)
	party.erase(uid)


func to_dict() -> Dictionary:
	return {"gold": gold, "inventory": inventory, "members": members, "party": party, "graveyard": graveyard,
		"relics": relics, "runs": runs, "clears": clears, "dungeon_clears": dungeon_clears, "oaths": oaths, "oath_clears": oath_clears, "next_uid": next_uid}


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
	# 출정지가 하나뿐이던 때의 저장은 모두 지하묘지 정복이다
	m.dungeon_clears = d.get("dungeon_clears", {"catacomb": m.clears})
	m.oaths = d.get("oaths", [])
	m.oath_clears = d.get("oath_clears", {})
	m.next_uid = int(d.get("next_uid", 1))
	for uid in m.members:
		if typeof(m.members[uid].get("equip")) != TYPE_DICTIONARY:
			m.members[uid]["equip"] = {}
	return m
