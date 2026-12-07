extends RefCounted
## 아군 차례의 제한 시간. 첫 움직임(또는 첫 행동) 때부터 흐른다. 시각은 ms로 받는다.

var total_ms: float
var started := false
var start_ms := 0.0


func _init(total: float) -> void:
	total_ms = total


func start(now_ms: float) -> void:
	if not started:
		started = true
		start_ms = now_ms


func remaining(now_ms: float) -> float:
	if not started:
		return total_ms
	return maxf(0.0, total_ms - (now_ms - start_ms))


func expired(now_ms: float) -> bool:
	return started and remaining(now_ms) <= 0.0
