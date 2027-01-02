extends RefCounted

const MapGen = preload("res://map/map_generator.gd")
## 던전 1회 도전(런)의 진행 상태. 순수 데이터 + 규칙.
## 복도로 이어진 방은 어디로든(되돌아가기 포함) 갈 수 있다. 다시 들른 방은 비어 있다.
## 시야: 현재 방에서 sight 칸 안의 방만 종류가 보인다.

var map: Dictionary
var dungeon := "catacomb"    # 출정지 id (dungeons.json)
var current := ""            # 현재 노드 id. "" = 입구
var visited: Array = []
var party: Array = []        # 출정 멤버 uid (슬롯 순서)
var hp: Dictionary = {}      # uid → 현재 HP
var max_hp: Dictionary = {}  # uid → 최대 HP
var heal_mult: Dictionary = {}  # uid → 받는 회복 배율(적지 않으면 1)
var gold_earned := 0
var relics_gained: Array = []
var relic_dry := 0           # 확률 보상(일반 전투 등)에서 연달아 유물을 못 받은 횟수
var fallen: Array = []       # 이번 런에서 쓰러진 동료 uid
var curse := 0               # 이벤트 저주 횟수(적 공격력 증가)
var oaths: Array = []        # 이번 출정에 걸고 온 맹세 id
var conquest := ""           # 보스를 이긴 뒤 보상 화면 다음에 띄울 정복 글("" = 아직 못 이김)
var revealed := {}           # 방 종류가 보이는 방 id
var note := ""               # 맵 화면에 한 번 띄울 알림
var sight := 1
var forged: Array = []       # 모닥불에서 벼린 스킬 [{uid, skill}]. 출정이 끝나면 사라진다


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


## 지금 방에서 steps칸 안의 방을 모두 보이게 한다(불침번). 새로 보인 방 수를 돌려준다.
func scout(steps: int) -> int:
	var before := revealed.size()
	for r in MapGen.within(map["nodes"], current, steps):
		revealed[r] = true
	return revealed.size() - before


func living() -> Array:
	return party.filter(func(uid): return int(hp.get(uid, 0)) > 0)


## 생존자 HP를 amount만큼 회복(음수면 피해, 최소 1). 쓰러진 사람은 그대로.
func change_hp_all(amount: int) -> void:
	for uid in living():
		var change := roundi(amount * float(heal_mult.get(uid, 1.0))) if amount > 0 else amount
		hp[uid] = clampi(int(hp[uid]) + change, 1, int(max_hp.get(uid, 1)))


func heal_pct(pct: float) -> void:
	for uid in living():
		var m := int(max_hp.get(uid, 1))
		hp[uid] = mini(m, int(hp[uid]) + roundi(m * pct * float(heal_mult.get(uid, 1.0))))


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
