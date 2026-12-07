extends RefCounted
## 적의 약점 노출 주기. 유닛마다 주기와 위상이 달라 반짝이는 때가 어긋난다.


static func assign(u, cfg: Dictionary, rng: RandomNumberGenerator) -> void:
	var p: Array = cfg.get("weak", {}).get("period_ms", [1500, 2300])
	u.weak_period = rng.randf_range(float(p[0]), float(p[1]))
	u.weak_phase = rng.randf() * u.weak_period


static func window_ms(cfg: Dictionary, mods: Dictionary) -> float:
	return float(cfg.get("weak", {}).get("window_ms", 420)) * (1.0 + float(mods.get("weak_window_pct", 0)))


## now_ms에 약점이 드러나 있는가. 비틀거리는 적은 항상 열려 있다.
static func exposed(u, now_ms: float, window: float) -> bool:
	if u.statuses.has("staggered"):
		return true
	return fposmod(now_ms + u.weak_phase, u.weak_period) < window


## 0 = 닫힘, 1 = 곧 열림(warn_ms 이내), 2 = 열림.
static func state(u, now_ms: float, window: float, warn: float) -> int:
	if exposed(u, now_ms, window):
		return 2
	var t := fposmod(now_ms + u.weak_phase, u.weak_period)
	return 1 if t > u.weak_period - warn else 0


## 0~1: 노출 구간 안에서의 진행도(연출용). 노출 아니면 -1.
static func progress(u, now_ms: float, window: float) -> float:
	var t := fposmod(now_ms + u.weak_phase, u.weak_period)
	return t / window if t < window else -1.0
