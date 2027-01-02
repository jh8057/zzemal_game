extends RefCounted
## 아군이 이 스킬을 쓰면 고른 적이 입을 예상 피해(화면 표시용).
## 유닛을 복사한 모의 전투에서 실제 규칙(battle_state.resolve)을 그대로 돌린다. 연타 중에 바뀌는 비틀거림·표식·처형·박자와
## 다른 적의 죽음 폭발까지 실제와 같게 나오고, 진짜 전투 상태는 바뀌지 않는다.

const BattleState = preload("res://battle/logic/battle_state.gd")
const Combo = preload("res://battle/logic/combo.gd")
const TimingRing = preload("res://battle/logic/timing_ring.gd")


## 모든 타격을 같은 판정(timing)으로 맞혔을 때의 결과. 반환: {unit, amount, kill}. 피해 스킬이 아니거나 대상이 없으면 {}.
## unit = 실제로 맞을 적(도발한 적이 있으면 고른 적과 다를 수 있다).
static func run(st, actor, skill_id: String, focus, timing: String) -> Dictionary:
	var s: Dictionary = st.skill(skill_id)
	if s.get("effect", "damage") != "damage" or s.get("target", "enemy") != "enemy":
		return {}
	var first: Array = st.targets_for(actor, skill_id, focus)
	if first.is_empty():
		return {}
	var unit = focus if focus in first else first[0]
	var copies := {}
	var sim = _copy_state(st, copies)
	var me = copies[actor]
	var target = copies[unit]
	for i in (Combo.max_hits(s) if Combo.is_basic(s) else 1):
		if not target.is_alive():
			break
		var targets: Array = sim.targets_for(me, skill_id, target)
		var crits := {}
		if timing == TimingRing.PERFECT:
			for t in targets:
				crits[t] = true
		sim.resolve(me, skill_id, targets, crits, timing)
	return {"unit": unit, "amount": unit.hp - target.hp, "kill": not target.is_alive()}


## copies에 원본 유닛 → 복사본을 채운다.
static func _copy_state(st, copies: Dictionary):
	for u in st.all_units():
		copies[u] = u.copy()
	for c in copies.values():
		# 표식은 건 유닛을 가리키므로 복사본으로 바꾼다(건 유닛 자신은 표식 보너스를 못 받는다)
		if c.statuses.has("marked"):
			c.statuses["marked"] = copies.get(c.statuses["marked"], c.statuses["marked"])
	# 전투 시작 효과(자리·순서·비틀거림)가 다시 걸리지 않게 빈 전투를 만든 뒤 유닛을 넣는다
	var sim = BattleState.new([], [], st.skills, st.config, st.mods)
	sim.allies = st.allies.map(func(u): return copies[u])
	sim.enemies = st.enemies.map(func(u): return copies[u])
	sim.tide.level = st.tide.level
	sim.perfect_chain = st.perfect_chain
	for u in st.crown_used:
		sim.crown_used[copies[u]] = true
	sim.last_stand_used = st.last_stand_used
	return sim
