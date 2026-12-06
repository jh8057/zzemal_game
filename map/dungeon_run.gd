extends RefCounted
## 던전 1회 도전(런)의 진행 상태. 순수 데이터 + 규칙.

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


func _init(dungeon_map: Dictionary, party_uids: Array, max_hps: Dictionary) -> void:
	map = dungeon_map
	party = party_uids.duplicate()
	max_hp = max_hps.duplicate()
	for uid in party:
		hp[uid] = int(max_hp.get(uid, 1))


## 런 도중 합류한 동료.
func add_member(uid: String, member_max_hp: int) -> void:
	party.append(uid)
	hp[uid] = member_max_hp
	max_hp[uid] = member_max_hp


func node(id: String) -> Dictionary:
	return map["nodes"].get(id, {})


func next_choices() -> Array:
	if current == "":
		return map["rows"][0].duplicate()
	return node(current).get("next", []).duplicate()


func move_to(id: String) -> Dictionary:
	assert(id in next_choices())
	current = id
	visited.append(id)
	return node(id)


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
