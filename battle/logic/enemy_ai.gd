extends RefCounted
## 적 AI(단순 규칙). 라운드제: 내 턴이 시작될 때 각 적의 "의도"(다음 적 턴에 쓸 스킬·노릴 대상)를 정해 보여 주고,
## 적 턴에 순서대로 그 의도를 실행한다(enemy_director).
## 노릴 대상: 도발 중인 아군 > 가장 가까운 아군.
## ai 종류: melee = 붙어서 침 / kite = 아군이 keep_away 안이면 물러남 / skirmish = 공격 뒤 retreat_dist만큼 물러남.
## 가려짐(covers): 적 → 대상 일직선(폭 COVER_WIDTH) 위, 대상보다 앞에 탱커가 있음. 방패 막기(formation.gd)에 쓴다.

const COVER_WIDTH := 0.9


static func pick_target(actor, state):
	var best = null
	for u in state.opponents_of(actor):
		if not u.is_alive():
			continue
		if u.statuses.get("taunt", false):
			return u
		if best == null or u.pos.distance_to(actor.pos) < best.pos.distance_to(actor.pos):
			best = u
	return best


## 다음 적 턴 의도: {skill: id 또는 "", target: Unit 또는 null}. 소환이 가능하면 우선, 아니면 대기 끝난 공격 스킬 중 무작위.
static func plan_intent(actor, state, rng: RandomNumberGenerator) -> Dictionary:
	var target = pick_target(actor, state)
	if target == null:
		return {"skill": "", "target": null}
	for id in actor.skills:
		if state.skill(id).get("effect", "") == "summon" and state.can_use(actor, id):
			return {"skill": id, "target": null}
	var usable: Array = actor.skills.filter(func(id): return state.skill(id).get("effect", "damage") == "damage" and float(actor.cooldowns.get(id, 0)) <= 0.0)
	if usable.is_empty():
		return {"skill": "", "target": target}
	return {"skill": usable[rng.randi() % usable.size()], "target": target}


## 적 턴에 걸어갈 목적지(move_dist 한도). kite는 너무 가까우면 물러난다.
static func destination(actor, target, state, skill_id: String) -> Vector2:
	if target == null:
		return actor.pos
	var reach: float = state.reach_of(skill_id) if skill_id != "" else 1.5
	var to: Vector2 = target.pos - actor.pos
	var dist := to.length()
	var dir: Vector2 = to / dist if dist > 0.01 else Vector2.LEFT
	if actor.ai == "kite" and dist < actor.keep_away:
		return actor.pos - dir * minf(actor.move_dist, actor.keep_away - dist + 0.5)
	return actor.pos + dir * minf(maxf(0.0, dist - reach * 0.85), actor.move_dist)


## target이 actor 시점에서 탱커 뒤에 숨어 있는가.
static func is_covered(actor, target, state) -> bool:
	for u in state.opponents_of(actor):
		if u != target and u.is_alive() and u.role == "tank" and covers(actor, target, u):
			return true
	return false


## tank가 actor → target 일직선(폭 COVER_WIDTH) 위, target보다 앞에 서 있는가.
static func covers(actor, target, tank) -> bool:
	var d: Vector2 = target.pos - actor.pos
	var dist := d.length()
	if dist < 0.01:
		return false
	var dir := d / dist
	var rel: Vector2 = tank.pos - actor.pos
	var t := rel.dot(dir)
	return t > 0.0 and t < dist and absf(rel.cross(dir)) <= COVER_WIDTH
