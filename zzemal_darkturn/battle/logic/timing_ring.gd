extends RefCounted
## 타이밍 입력: 전투의 유일한 액션 요소.
## 아군이 피해를 주는 행동을 하면 타격마다 바깥 고리가 lead_ms 동안 좁혀져 hit_ms에 금빛 원과 겹친다.
## 겹치는 순간 confirm(또는 마우스 클릭)을 누르면 판정한다.
##   perfect = |차이| ≤ perfect_ms → 치명타 / good = ≤ good_ms → 보통 피해 / miss = 그 밖이거나 안 누름 → 약한 피해.
## 한 타격에 한 번만 누를 수 있다(너무 일찍 누르면 그대로 miss). 시각은 ms 인자로 받는다.

const PERFECT := "perfect"
const GOOD := "good"
const MISS := "miss"
const PENDING := ""

const EARLY := "early"
const LATE := "late"

var start_ms: float
var hit_ms: float
var perfect_ms: float
var good_ms: float
var result := PENDING
var offset_ms := 0.0      # 누른 순간 - 겹치는 순간(음수 = 빨랐다). 안 누르면 good 구간의 끝


func _init(now_ms: float, lead_ms: float, perfect: float, good: float) -> void:
	start_ms = now_ms
	hit_ms = now_ms + lead_ms
	perfect_ms = perfect
	good_ms = maxf(good, perfect)


## config.timing + 유물(timing_window_pct: 판정 창 배율, ring_slow_ms: 고리가 좁혀지는 시간 추가)로 만든다.
## shape: 스킬의 "ring" {lead: 좁혀지는 시간 배율, window: 판정 창 배율}.
static func from_config(now_ms: float, cfg: Dictionary, mods: Dictionary, rng: RandomNumberGenerator, shape: Dictionary = {}):
	var t: Dictionary = cfg.get("timing", {})
	var lead: Array = t.get("lead_ms", [650, 900])
	var pct := maxf(0.2, 1.0 + float(mods.get("timing_window_pct", 0))) * float(shape.get("window", 1.0))
	var ms := rng.randf_range(float(lead[0]), float(lead[1])) * float(shape.get("lead", 1.0)) + float(mods.get("ring_slow_ms", 0))
	return new(now_ms, ms, float(t.get("perfect_ms", 70)) * pct, float(t.get("good_ms", 160)) * pct)


func press(now_ms: float) -> String:
	if result != PENDING:
		return result
	offset_ms = now_ms - hit_ms
	var d := absf(offset_ms)
	result = PERFECT if d <= perfect_ms else (GOOD if d <= good_ms else MISS)
	return result


## 판정이 났는가. 안 누르고 good 구간을 지나면 miss로 끝난다.
func finished(now_ms: float) -> bool:
	if result == PENDING and now_ms > hit_ms + good_ms:
		result = MISS
		offset_ms = good_ms
	return result != PENDING


## 완벽이 아닐 때 어느 쪽으로 어긋났는지. 안 누르고 지나간 것도 늦은 것으로 본다. 완벽이거나 판정 전이면 "".
func lean() -> String:
	if result == PENDING or result == PERFECT:
		return ""
	return EARLY if offset_ms < 0.0 else LATE


## 0 = 시작, 1 = 겹치는 순간. 지나면 1보다 커진다(연출용).
func progress(now_ms: float) -> float:
	return (now_ms - start_ms) / maxf(hit_ms - start_ms, 1.0)


## 판정별 피해 배율(치명타는 battle_state.crit_mult가 따로 곱한다).
static func power_mult(result_name: String, cfg: Dictionary, mods: Dictionary, s: Dictionary = {}) -> float:
	if result_name == MISS and float(mods.get("miss_forgive", 0)) <= 0:
		return float(s.get("miss_mult", cfg.get("timing", {}).get("miss_mult", 0.5)))
	return 1.0
