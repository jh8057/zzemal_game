extends RefCounted

const MapGen = preload("res://map/map_generator.gd")
## 던전 1회 도전(런)의 진행 상태. 순수 데이터 + 규칙.
## 복도로 이어진 방은 어디로든(되돌아가기 포함) 갈 수 있다. 다시 들른 방은 비어 있다.
## 시야: 현재 방에서 sight 칸 안의 방만 종류가 보인다.

var map: Dictionary
var current := ""            # 현재 노드 id. "" = 입구
var visited: Array = []
var party: Array = []        # 출정 멤버 uid (슬롯 순서)
var hp: Dictionary = {}      # uid → 현재 HP
var max_hp: Dictionary = {}  # uid → 최대 HP
var gold_earned := 0
var relics_gained: Array = []
var fallen: Array = []       # 이번 런에서 쓰러진 동료 uid
var curse := 0               # 이벤트 저주 횟수(적 공격력 증가)
var revealed := {}           # 방 종류가 보이는 방 id
var note := ""               # 맵 화면에 한 번 띄울 알림
var sight := 1
var members := {}            # 이번 출정에서 만난 동료 uid → {uid, class_id, name, equip}
var _next_uid := 1


func _init(dungeon_map: Dictionary, party_uids: Array, max_hps: Dictionary, map_sight: int = 1) -> void:
	map = dungeon_map
	party = party_uids.duplicate()
	max_hp = max_hps.duplicate()
	for uid in party:
		hp[uid] = int(max_hp.get(uid, 1))
	sight = map_sight
	revealed[map.get("boss", "")] = true
	if map.has("start"):
		revealed[map["start"]] = true


## 런 도중 합류한 동료.
func add_member(uid: String, member_max_hp: int) -> void:
	party.append(uid)
	hp[uid] = member_max_hp
	max_hp[uid] = member_max_hp


## 던전에서 만난 동료(런 한정) 등록. uid를 돌려준다. 파티 합류는 add_member로.
func new_companion(class_id: String, member_name: String) -> String:
	var uid := "r%d" % _next_uid
	_next_uid += 1
	members[uid] = {"uid": uid, "class_id": class_id, "name": member_name, "equip": {}}
	return uid


func remove_member(uid: String) -> void:
	party.erase(uid)
	hp.erase(uid)
	max_hp.erase(uid)
	members.erase(uid)


func node(id: String) -> Dictionary:
	return map["nodes"].get(id, {})


func next_choices() -> Array:
	if current == "":
		return [map["start"]]
	return node(current).get("next", []).duplicate()


## 이동. 반환: {node, fresh(처음 들어감)}. 다시 들른 방은 아무 일도 없다.
func move_to(id: String) -> Dictionary:
	assert(id in next_choices())
	var fresh := not id in visited
	current = id
	if fresh:
		visited.append(id)
	for r in MapGen.within(map["nodes"], current, sight):
		revealed[r] = true
	return {"node": node(id), "fresh": fresh}


func is_boss_node() -> bool:
	return node(current).get("type", "") == "boss"


func living() -> Array:
	return party.filter(func(uid): return int(hp.get(uid, 0)) > 0)


## 생존자 HP를 amount만큼 회복(음수면 피해, 최소 1). 쓰러진 사람은 그대로.
func change_hp_all(amount: int) -> void:
	for uid in living():
		hp[uid] = clampi(int(hp[uid]) + amount, 1, int(max_hp.get(uid, 1)))


func heal_pct(pct: float) -> void:
	for uid in living():
		var m := int(max_hp.get(uid, 1))
		hp[uid] = mini(m, int(hp[uid]) + roundi(m * pct))


## 전투 결과 반영. hero_uid는 쓰러져도 승리 시 1 HP로 일어난다(임시 규칙).
func apply_battle(hp_after: Dictionary, hero_uid: String) -> void:
	for uid in hp_after:
		hp[uid] = int(hp_after[uid])
		if hp[uid] <= 0:
			if uid == hero_uid:
				hp[uid] = 1
			elif not uid in fallen:
				fallen.append(uid)
	party = party.filter(func(uid): return int(hp.get(uid, 0)) > 0)
