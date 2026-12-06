extends RefCounted

const MapGen = preload("res://map/map_generator.gd")
## 던전 1회 도전(런)의 진행 상태. 순수 데이터 + 규칙.
## 등불 탐색: 복도로 이어진 방은 어디로든(되돌아가기 포함) 갈 수 있다. 한 번 이동할 때마다 기름 1.
## 등불 밝기 = 기름 양 → 보이는 방 범위와 전투 조건(light_mods)을 정한다. 기름이 0이면 어둠: 이동마다 파티 피해.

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
var oil := 0
var max_oil := 0
var revealed := {}           # 방 종류가 보이는 방 id
var note := ""               # 맵 화면에 한 번 띄울 알림
var _lantern: Dictionary


func _init(dungeon_map: Dictionary, party_uids: Array, max_hps: Dictionary, lantern: Dictionary = {}) -> void:
	map = dungeon_map
	party = party_uids.duplicate()
	max_hp = max_hps.duplicate()
	for uid in party:
		hp[uid] = int(max_hp.get(uid, 1))
	_lantern = lantern
	max_oil = int(lantern.get("max_oil", 12))
	oil = max_oil
	revealed[map.get("boss", "")] = true
	if map.has("start"):
		for id in MapGen.within(map["nodes"], map["start"], light_radius() - 1):
			revealed[id] = true


## 런 도중 합류한 동료.
func add_member(uid: String, member_max_hp: int) -> void:
	party.append(uid)
	hp[uid] = member_max_hp
	max_hp[uid] = member_max_hp


func node(id: String) -> Dictionary:
	return map["nodes"].get(id, {})


func next_choices() -> Array:
	if current == "":
		return [map["start"]]
	return node(current).get("next", []).duplicate()


## 이동. 반환: {node, fresh(처음 들어감), dark_damage}. 다시 들른 방은 아무 일도 없다.
func move_to(id: String) -> Dictionary:
	assert(id in next_choices())
	var dark_damage := 0
	if current != "":
		if oil <= 0:
			dark_damage = int(_lantern.get("dark_damage", 5))
			change_hp_all(-dark_damage)
		oil = maxi(0, oil - 1)
	var fresh := not id in visited
	current = id
	if fresh:
		visited.append(id)
	reveal()
	return {"node": node(id), "fresh": fresh, "dark_damage": dark_damage}


## 밝기: "bright"(기름 bright_ratio 이상) / "dim" / "dark"(0).
func light() -> String:
	if oil <= 0:
		return "dark"
	return "bright" if oil >= ceili(max_oil * float(_lantern.get("bright_ratio", 0.6))) else "dim"


func light_radius() -> int:
	return {"bright": 2, "dim": 1, "dark": 0}[light()]


func reveal() -> void:
	if current == "":
		return
	for id in MapGen.within(map["nodes"], current, light_radius()):
		revealed[id] = true


func add_oil(amount: int) -> void:
	oil = clampi(oil + amount, 0, max_oil)
	reveal()


## 지금 밝기가 전투에 주는 효과(유물 mods에 더한다).
func light_mods() -> Dictionary:
	var m: Dictionary = _lantern.get("effects", {}).get(light(), {})
	return m.duplicate()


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
