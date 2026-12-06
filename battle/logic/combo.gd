extends RefCounted
## 평타 연타. 기본 공격 스킬에 "combo": [배율…]이 있으면 이어서 칠 때마다 다음 단계로 간다.
## 마지막 타는 마무리: "finisher"의 효과를 더한다(sweep = 사거리 안 적 전부, stagger, mark, heal_ally = 가장 다친 아군 회복 배율).
## 마무리 뒤 chain_window_ms 안에 쓰는 공격 스킬은 연계 피해(config.combo.chain_mult).
## 마지막 평타 뒤 reset_ms가 지나면 1타부터 다시.


static func is_basic(s: Dictionary) -> bool:
	return s.has("combo")


static func max_hits(s: Dictionary) -> int:
	return s.get("combo", []).size()


## 다음 타가 마무리인가.
static func next_is_finisher(actor, s: Dictionary) -> bool:
	return is_basic(s) and actor.combo_step == max_hits(s) - 1


## resolve 직전: 이번 타에 맞게 스킬 사본을 만든다. 반환: {skill, tags}
static func prepare(st, actor, s: Dictionary) -> Dictionary:
	var out := s.duplicate(true)
	var tags := {}
	if not actor.is_ally:
		return {"skill": out, "tags": tags}
	var cfg: Dictionary = st.config.get("combo", {})
	if is_basic(s):
		var step: int = actor.combo_step
		out["power"] = float(s.get("power", 1.0)) * float(s["combo"][mini(step, max_hits(s) - 1)])
		tags["combo"] = step + 1
		actor.combo_step = step + 1
		actor.combo_idle_ms = 0.0
		if actor.combo_step >= max_hits(s):
			out.merge(s.get("finisher", {}), true)
			tags["finisher"] = true
			actor.combo_step = 0
			actor.chain_ms = float(cfg.get("chain_window_ms", 2500))
	elif s.get("effect", "damage") == "damage" and actor.chain_ms > 0.0:
		out["power"] = float(s.get("power", 1.0)) * float(cfg.get("chain_mult", 1.25))
		tags["chain"] = true
		actor.chain_ms = 0.0
	return {"skill": out, "tags": tags}


## 시간 경과: 평타를 쉬면 연타가 끊기고, 연계 가능 시간이 줄어든다.
static func tick(actor, ms: float, cfg: Dictionary) -> void:
	actor.chain_ms = maxf(0.0, actor.chain_ms - ms)
	if actor.combo_step > 0:
		actor.combo_idle_ms += ms
		if actor.combo_idle_ms > float(cfg.get("reset_ms", 1300)):
			actor.combo_step = 0
