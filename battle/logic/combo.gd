extends RefCounted
## 평타 연타. 기본 공격 스킬에 "combo": [배율…]이 있으면 한 차례에 그 횟수만큼 칠 수 있다(행동권과 별개).
## 마지막 타는 마무리: "finisher"의 효과를 더한다(sweep = 사거리 안 적 전부, stagger, mark, heal_ally = 가장 다친 아군 회복 배율).
## 연타를 끝까지 친 뒤 같은 차례에 쓰는 공격 스킬은 연계 피해(config.combo.chain_mult).


static func is_basic(s: Dictionary) -> bool:
	return s.has("combo")


static func max_hits(s: Dictionary) -> int:
	return s.get("combo", []).size()


## 다음 타가 마무리인가.
static func next_is_finisher(st, s: Dictionary) -> bool:
	return is_basic(s) and st.combo == max_hits(s) - 1


## resolve 직전: 이번 타에 맞게 스킬 사본을 만든다. 반환: {skill, tags}
static func prepare(st, actor, s: Dictionary) -> Dictionary:
	var out := s.duplicate(true)
	var tags := {}
	if not actor.is_ally:
		return {"skill": out, "tags": tags}
	if is_basic(s):
		var step: int = st.combo
		st.combo += 1
		out["power"] = float(s.get("power", 1.0)) * float(s["combo"][mini(step, max_hits(s) - 1)])
		tags["combo"] = step + 1
		if st.combo >= max_hits(s):
			out.merge(s.get("finisher", {}), true)
			tags["finisher"] = true
	elif not s.get("extra", false) and s.get("effect", "damage") == "damage" and st.combo > 0 and st.combo_done(actor):
		out["power"] = float(s.get("power", 1.0)) * float(st.config.get("combo", {}).get("chain_mult", 1.25))
		tags["chain"] = true
	return {"skill": out, "tags": tags}
