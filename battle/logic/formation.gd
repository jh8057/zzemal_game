extends RefCounted
## 진형(자리 배치) 효과. 순수 함수. 수치는 config.formation.
## - 방패 막기: 적의 단일 공격 대상과 적 사이 일직선(폭 COVER_WIDTH)에 방패병이 서 있으면 방패병이 대신 막는다(피해 guard_mult배).
## - 후열: 후열 직업(궁수·사제, line = "back")은 back_safe_dist 안에 적이 없으면 피해 back_dmg_mult배, 회복 back_heal_mult배.
## - 협공: 전열 직업(line = "front")이 칠 때 다른 아군이 대상 flank_dist 안에 붙어 있으면 피해 flank_mult배.

const EnemyAI = preload("res://battle/logic/enemy_ai.gd")


static func cfg(st) -> Dictionary:
	return st.config.get("formation", {})


## attacker가 target을 칠 때 대신 막아 줄 탱커(없으면 null). 탱커 자신이 대상이면 없음.
static func guard_for(st, attacker, target):
	if target.role == "tank":
		return null
	var best = null
	for u in st.opponents_of(attacker):
		if u == target or not u.is_alive() or u.role != "tank" or u.statuses.has("staggered"):
			continue
		if EnemyAI.covers(attacker, target, u) and (best == null or u.pos.distance_to(attacker.pos) < best.pos.distance_to(attacker.pos)):
			best = u
	return best


static func backline_safe(st, u) -> bool:
	if u.line != "back":
		return false
	var d := float(cfg(st).get("back_safe_dist", 3.5))
	for e in st.opponents_of(u):
		if e.is_alive() and e.pos.distance_to(u.pos) < d:
			return false
	return true


static func flanking(st, actor, target) -> bool:
	if actor.line != "front":
		return false
	var d := float(cfg(st).get("flank_dist", 2.0))
	for a in (st.allies if actor.is_ally else st.enemies):
		if a != actor and a.is_alive() and a.pos.distance_to(target.pos) <= d:
			return true
	return false
