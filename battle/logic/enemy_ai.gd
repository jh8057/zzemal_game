extends RefCounted
## 적 AI(단순 규칙). 노릴 대상: 도발 중인 아군 > 탱커에게 가려지지 않은 힐러 > 가장 가까운 아군.
## 가려짐: 적 → 힐러 일직선(폭 COVER_WIDTH) 위, 힐러보다 앞에 살아 있는 탱커가 있으면 힐러를 노리지 못한다.
## ai 종류: melee = 스킬이 닿을 때까지 다가감 / kite = 아군이 keep_away 안이면 물러난 뒤 쏨 /
##          skirmish = 다가가 치고 retreat_dist만큼 물러남(물러나기는 flow가 처리).
## 소환 스킬은 쓸 수 있으면 우선(자리에서 시전).

const COVER_WIDTH := 0.9


## 반환: {"dest": Vector2, "skill": id 또는 "", "target": Unit 또는 null, "retreat": float}
static func plan(actor, state, rng: RandomNumberGenerator) -> Dictionary:
	var target = _pick_target(actor, state)
	var out := {"dest": actor.pos, "skill": "", "target": target, "retreat": 0.0}
	if target == null:
		return out
	for id in actor.skills:
		if state.skill(id).get("effect", "") == "summon" and state.can_use(actor, id):
			out["skill"] = id
			return out
	var usable: Array = actor.skills.filter(func(id): return int(actor.cooldowns.get(id, 0)) <= 0 and state.skill(id).get("effect", "damage") == "damage")
	if usable.is_empty():
		return out
	var skill_id: String = usable[rng.randi() % usable.size()]
	out["skill"] = skill_id
	var reach: float = state.reach_of(skill_id)
	var to_target: Vector2 = target.pos - actor.pos
	var dist := to_target.length()
	var dir: Vector2 = to_target / dist if dist > 0.01 else Vector2.LEFT
	if actor.ai == "kite" and dist < actor.keep_away:
		var back := minf(actor.move_dist, actor.keep_away - dist + 0.5)
		out["dest"] = actor.pos - dir * back
	else:
		var travel := minf(maxf(0.0, dist - reach * 0.85), actor.move_dist)
		out["dest"] = actor.pos + dir * travel
	if actor.ai == "skirmish":
		out["retreat"] = actor.retreat_dist
	return out


static func _pick_target(actor, state):
	var best = null
	var healer = null
	for u in state.opponents_of(actor):
		if not u.is_alive():
			continue
		if u.statuses.get("taunt", false):
			return u
		if u.role == "healer" and not is_covered(actor, u, state):
			healer = u
		if best == null or u.pos.distance_to(actor.pos) < best.pos.distance_to(actor.pos):
			best = u
	return healer if healer != null else best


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
