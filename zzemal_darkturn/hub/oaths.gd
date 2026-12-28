extends RefCounted
## 맹세: 정복한 뒤 거점에서 스스로 거는 제약. 여러 개를 함께 걸 수 있고, 지킨 채 정복하면 정해진 골드를 받는다.
## 순수 규칙. 내용은 data/oaths.json {name, desc, clears(열리는 정복 횟수), gold(정복 보상), effects(유물과 같은 형식)}.


static func unlocked(table: Dictionary, clears: int) -> Array:
	return table.keys().filter(func(id): return clears >= int(table[id].get("clears", 0)))


## 지금 걸 수 있는 것만 남긴다(데이터에서 빠졌거나 아직 안 열린 맹세 제외).
static func active(sworn: Array, table: Dictionary, clears: int) -> Array:
	return unlocked(table, clears).filter(func(id): return id in sworn)


static func gold(ids: Array, table: Dictionary) -> int:
	var total := 0
	for id in ids:
		total += int(table[id].get("gold", 0))
	return total


static func names(ids: Array, table: Dictionary) -> String:
	return ", ".join(ids.map(func(id): return table[id]["name"]))
