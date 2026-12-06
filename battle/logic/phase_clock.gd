extends RefCounted
## 전투 단계 시계. "attack"(평소 빛: 공격 가능)과 "danger"(붉은 빛: 적이 공격, 회피만)를 번갈아 돈다.
## 시간은 ms로 받는다(노드·실제 시간에 의존하지 않음).

const ATTACK := "attack"
const DANGER := "danger"

var phase := ATTACK
var remaining := 0.0
var total := 0.0
var _attack_ms := 5000.0
var _danger_ms := 4000.0
var _warn_ms := 700.0


func _init(cfg: Dictionary, attack_bonus_ms: float = 0.0) -> void:
	_attack_ms = float(cfg.get("attack_ms", 5000)) + attack_bonus_ms
	_danger_ms = float(cfg.get("danger_ms", 4000))
	_warn_ms = float(cfg.get("warn_ms", 700))
	start(String(cfg.get("first", ATTACK)))


func start(p: String) -> void:
	phase = p
	total = _attack_ms if p == ATTACK else _danger_ms
	remaining = total


## 시간을 보낸다. 단계가 바뀌었으면 true.
func tick(ms: float) -> bool:
	remaining -= ms
	if remaining > 0.0:
		return false
	var over := -remaining
	start(DANGER if phase == ATTACK else ATTACK)
	remaining -= over
	return true


func is_attack() -> bool:
	return phase == ATTACK


## 곧 단계가 바뀌는가(화면 예고용).
func warning() -> bool:
	return remaining <= _warn_ms


## 공격 시간 연장(질풍 걸음·유물). 회피 시간에는 효과 없음.
func extend(ms: float) -> void:
	if phase == ATTACK:
		remaining += ms
		total += ms
