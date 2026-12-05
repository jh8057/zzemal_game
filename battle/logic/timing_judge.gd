extends RefCounted
## 입력 시각과 목표 시각의 오차(ms)로 판정한다. 공격 타이밍·패링 공용.

const PERFECT := "perfect"
const GOOD := "good"
const MISS := "miss"


## windows: {"perfect": ms, "good": ms}. 오차가 good 밖이면 MISS.
static func judge(offset_ms: float, windows: Dictionary) -> String:
	var off := absf(offset_ms)
	if off <= float(windows.get("perfect", 0)):
		return PERFECT
	if off <= float(windows.get("good", 0)):
		return GOOD
	return MISS


## 입력 없이 이 시각을 넘기면 판정 불가(=miss)로 처리한다.
static func expire_time(target_ms: float, windows: Dictionary) -> float:
	return target_ms + float(windows.get("good", 0))
