extends RefCounted
## 속도 기반 타임라인(CTB). next_time이 가장 작은 유닛이 행동한다.
## 행동 후 next_time += action_cost / speed.

var action_cost: float
var _units: Array = []


func _init(cost: float = 100.0) -> void:
	action_cost = cost


func setup(units: Array) -> void:
	_units = units.duplicate()
	for u in _units:
		u.next_time = action_cost / u.speed


## 다음 행동 유닛(제거하지 않음). 동률이면 setup 순서가 앞선 쪽.
func peek_next():
	var best = null
	for u in _units:
		if not u.is_alive():
			continue
		if best == null or u.next_time < best.next_time:
			best = u
	return best


## 전투 중 합류한 유닛(소환 등). 지금 가장 이른 시각 뒤에 첫 행동을 예약한다.
func add(unit) -> void:
	var now := INF
	for u in _units:
		if u.is_alive():
			now = minf(now, u.next_time)
	unit.next_time = (0.0 if now == INF else now) + action_cost / unit.speed
	_units.append(unit)


## 행동이 끝난 유닛의 다음 시간을 예약한다. mult < 1이면 다음 차례가 빨리 온다(질풍 걸음·사신의 낫).
func advance(unit, mult: float = 1.0) -> void:
	unit.next_time += action_cost / unit.speed * mult


## 전투 시작 때 한쪽의 첫 차례를 늦추거나(>1) 당긴다(<1). 매복당함·선제공격.
func delay(units: Array, mult: float) -> void:
	for u in units:
		u.next_time *= mult


## 이미 예약된 다음 차례를 차례 간격의 ratio만큼 늦춘다(종 망치).
func push_back(unit, ratio: float) -> void:
	unit.next_time += action_cost / unit.speed * ratio


## 다음 count번의 행동 순서를 시뮬레이션해 돌려준다(상태 변경 없음).
func preview(count: int) -> Array:
	var times := {}
	for u in _units:
		if u.is_alive():
			times[u] = u.next_time
	var order: Array = []
	if times.is_empty():
		return order
	for i in count:
		var best = null
		for u in _units:
			if times.has(u) and (best == null or times[u] < times[best]):
				best = u
		order.append(best)
		times[best] += action_cost / best.speed
	return order
