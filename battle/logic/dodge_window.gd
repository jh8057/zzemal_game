extends RefCounted
## 적 공격 회피 판정. 명중 시각(hit_ms) 직전 before_ms 안에 누르면 성공.
## 그보다 일찍 누르면 lockout_ms 동안 다시 눌러도 무효(연타 방지). 시각은 ms.

const PENDING := "pending"
const SUCCESS := "success"
const EARLY := "early"
const LOCKED := "locked"

var hit_ms: float
var before_ms: float
var lockout_ms: float
var result := PENDING
var _locked_until := -INF


func _init(hit: float, before: float, lockout: float) -> void:
	hit_ms = hit
	before_ms = before
	lockout_ms = lockout


func press(now_ms: float) -> String:
	if result != PENDING:
		return result
	if now_ms < _locked_until:
		return LOCKED
	if now_ms >= hit_ms - before_ms and now_ms <= hit_ms:
		result = SUCCESS
		return SUCCESS
	if now_ms < hit_ms - before_ms:
		_locked_until = now_ms + lockout_ms
		return EARLY
	return PENDING


func succeeded() -> bool:
	return result == SUCCESS
