extends RefCounted
## 출정지(던전) 규칙. 데이터는 data/dungeons.json. 순수 함수.
## clears = 열리는 데 필요한 정복 수, encounters = 공용 적 묶음(encounters.json) 가운데 이 던전에서 바꿔 쓸 것, tide = 차오르는 물(battle/logic/tide.gd).

const Tide = preload("res://battle/logic/tide.gd")
const FIRST := "catacomb"


static func unlocked(table: Dictionary, clears: int) -> Array:
	return table.keys().filter(func(id): return clears >= int(table[id].get("clears", 0)))


## 이 던전에서 쓰는 적 묶음 표. 던전이 적지 않은 종류(매복·미믹 등)는 공용 묶음을 쓴다.
static func encounters(base: Dictionary, dungeon: Dictionary) -> Dictionary:
	return base.merged(dungeon.get("encounters", {}), true)


## 이 던전에서 나올 수 있는 이벤트. 이벤트에 dungeon을 적으면 그 던전에서만 나온다.
static func events(table: Dictionary, id: String) -> Array:
	return table.keys().filter(func(k): return table[k].get("dungeon", id) == id)


## 고르는 화면과 맵에 적는 고유 규칙. 없으면 "".
static func rule_text(dungeon: Dictionary) -> String:
	return Tide.rule_text(dungeon.get("tide", {}))
