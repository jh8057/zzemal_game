extends RefCounted
## 차오르는 물(가라앉은 예배당). 모두의 차례를 합쳐 every번 지날 때마다 한 단계 오른다(최대 max).
## 단계마다 아군·적이 주는 피해가 모두 power만큼 늘고, drain_from 단계부터는 자기 차례가 올 때 HP를 drain 잃는다(1 아래로는 안 내려감).
## 운 요소 없음: 오르는 때가 정해져 있고 화면에 미리 보인다. 규칙이 비어 있으면(다른 던전) 아무 일도 없다.

var rule: Dictionary
var level := 0
var turns := 0   # 지난 차례 수(아군·적 합계)


func _init(tide_rule: Dictionary = {}) -> void:
	rule = tide_rule


func active() -> bool:
	return not rule.is_empty()


## 차례 하나가 끝났다. 물이 올랐으면 true.
func tick() -> bool:
	if not active() or level >= int(rule["max"]):
		return false
	turns += 1
	if turns % int(rule["every"]) != 0:
		return false
	level += 1
	return true


## 다음에 오르기까지 남은 차례. 다 찼으면 0.
func left() -> int:
	return 0 if not active() or level >= int(rule["max"]) else int(rule["every"]) - turns % int(rule["every"])


func power_mult() -> float:
	return 1.0 + float(rule.get("power", 0)) * level


func drain() -> int:
	return int(rule["drain"]) if active() and level >= int(rule["drain_from"]) else 0


## 전투 화면 위쪽에 띄울 한 줄.
func text() -> String:
	var parts: Array = ["물 %d단계" % level]
	if level > 0:
		parts.append("모두의 피해 +%d%%" % roundi(float(rule["power"]) * level * 100))
	if drain() > 0:
		parts.append("차례마다 HP −%d" % drain())
	if left() > 0:
		parts.append("%d차례 뒤 차오름" % left())
	return "  ·  ".join(parts)


static func rule_text(r: Dictionary) -> String:
	if r.is_empty():
		return ""
	return "차오르는 물: 전투에서 %d차례마다 물이 오른다. 단계마다 아군과 적이 주는 피해 +%d%%, %d단계에는 모두 차례마다 HP −%d." % [
		int(r["every"]), roundi(float(r["power"]) * 100), int(r["drain_from"]), int(r["drain"])]
