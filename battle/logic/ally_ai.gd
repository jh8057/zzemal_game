extends RefCounted
## 동료 AI(정해진 행동). 플레이어는 주인공만 조작하고, 동료는 역할대로 움직인다.
## - 탱커(role tank): 주인공과 가장 가까운 적 사이(주인공 앞 GUARD_DIST)에 서서 막는다.
## - 후열(line back): 주인공 뒤쪽, 가장 가까운 적에게서 BACK_DIST 이상 떨어진 곳.
## - 그 밖: 가장 가까운 적에게 붙는다.
## 공격 시간에만 스킬을 쓴다(Q·E 조건이 맞으면 먼저, 아니면 평타).

const GUARD_DIST := 1.6
const BACK_DIST := 4.5


static func nearest_enemy(u, state):
	var best = null
	for e in state.enemies:
		if e.is_alive() and (best == null or e.pos.distance_to(u.pos) < best.pos.distance_to(u.pos)):
			best = e
	return best


## 가고 싶은 자리.
static func desired_pos(u, state) -> Vector2:
	var leader = state.hero()
	var foe = nearest_enemy(leader if leader != null else u, state)
	if foe == null or leader == null:
		return u.pos
	var dir: Vector2 = (foe.pos - leader.pos).normalized()
	if u.role == "tank":
		return leader.pos + dir * GUARD_DIST
	if u.line == "back":
		var spot: Vector2 = leader.pos - dir * 2.0
		var away: Vector2 = spot - foe.pos
		if away.length() < BACK_DIST:
			spot = foe.pos + away.normalized() * BACK_DIST
		return state.arena.clamp_pos(spot)
	return foe.pos - dir * 1.2


## 이번 프레임 이동량.
static func step(u, state, delta_s: float) -> Vector2:
	var to: Vector2 = desired_pos(u, state) - u.pos
	if to.length() < 0.3:
		return Vector2.ZERO
	return to.normalized() * minf(u.move_speed * delta_s, to.length())


## 쓸 스킬(없으면 ""). 조건: 도발·방벽 = 주인공 근처에 적, 후퇴 = 적이 너무 가까움, 돌진 = 경로에 적.
static func choose_skill(u, state) -> String:
	var foe = nearest_enemy(u, state)
	if foe == null:
		return ""
	var near_leader: bool = state.hero() != null and foe.pos.distance_to(state.hero().pos) < 3.5
	var order: Array = u.skills.slice(1) + u.skills.slice(0, 1)
	for id in order:
		if not state.can_use(u, id):
			continue
		var s: Dictionary = state.skill(id)
		match s.get("effect", "damage"):
			"taunt", "status":
				if not near_leader:
					continue
			"retreat":
				if foe.pos.distance_to(u.pos) > 2.5:
					continue
			"damage":
				if s.has("dash") and state.targets_for(u, id).is_empty():
					continue
		return id
	return ""
