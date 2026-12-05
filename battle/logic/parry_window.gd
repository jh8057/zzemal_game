extends RefCounted
## 적 공격 1회에 대한 패링 판정 상태. 시간은 호출자가 ms로 넘긴다(순수 로직).
## press()/update()가 최종 판정을 돌려주면 끝난 것이다.

const TimingJudge = preload("res://battle/logic/timing_judge.gd")

const FAIL := "fail"
const EARLY := "early"     # 판정 구간 밖 입력 → 잠금
const LOCKED := "locked"   # 잠금 중 입력 → 무시
const PENDING := ""

var hit_ms: float
var windows: Dictionary
var lockout_ms: float
var _locked_until: float = -INF
var _done := false


func _init(hit_time_ms: float, judge_windows: Dictionary, lockout: float) -> void:
	hit_ms = hit_time_ms
	windows = judge_windows
	lockout_ms = lockout


func is_done() -> bool:
	return _done


## parry 입력. perfect/good이면 확정, 아니면 EARLY/LOCKED/PENDING.
func press(now_ms: float) -> String:
	if _done:
		return PENDING
	if now_ms < _locked_until:
		return LOCKED
	var result := TimingJudge.judge(now_ms - hit_ms, windows)
	if result == TimingJudge.MISS:
		_locked_until = now_ms + lockout_ms
		return EARLY
	_done = true
	return result


## 매 프레임 호출. 판정 구간이 지나면 FAIL 확정.
func update(now_ms: float) -> String:
	if _done:
		return PENDING
	if now_ms > TimingJudge.expire_time(hit_ms, windows):
		_done = true
		return FAIL
	return PENDING
