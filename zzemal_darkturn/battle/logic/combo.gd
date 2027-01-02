extends RefCounted
## 평타 연타. 기본 공격 스킬에 "combo": [배율…]이 있으면 평타 한 번에 그 횟수만큼 친다(타격마다 타이밍 판정).
## 마지막 타는 마무리: "finisher"가 있으면 그 효과를 더한다(sweep = 적 전부, stagger, mark). 마지막 타를 빗나가면 마무리 효과 없음.


## 무기 공격은 스킬에 "ring"(고리 빠르기·판정 폭), "miss_mult", "perfect_heal", "perfect_delay"를 더 가질 수 있다.
static func is_basic(s: Dictionary) -> bool:
	return s.has("combo")


static func max_hits(s: Dictionary) -> int:
	return s.get("combo", []).size()


## 다음 타가 마무리인가.
static func next_is_finisher(st, s: Dictionary) -> bool:
	return is_basic(s) and st.combo == max_hits(s) - 1


## resolve 직전: 이번 타에 맞게 스킬 사본을 만든다. 반환: {skill, tags}
static func prepare(st, actor, s: Dictionary, timing: String = "") -> Dictionary:
	var out := s.duplicate(true)
	var tags := {}
	if not actor.is_ally or not is_basic(s):
		return {"skill": out, "tags": tags}
	var step: int = st.combo
	st.combo += 1
	out["power"] = float(s.get("power", 1.0)) * float(s["combo"][mini(step, max_hits(s) - 1)])
	tags["combo"] = step + 1
	if st.combo >= max_hits(s) and timing != "miss" and s.has("finisher"):
		out.merge(s.get("finisher", {}), true)
		tags["finisher"] = true
	return {"skill": out, "tags": tags}
