extends RefCounted
## 적 AI(실시간, 단순 규칙). 노릴 대상: 도발 중인 아군 > 가장 가까운 아군.
## 이동: 공격 시간(평소 빛)에는 천천히 다가가기만 하고, 회피 시간(붉은 빛)에는 사거리까지 다가가 예고 공격.
## ai 종류: melee = 붙어서 침 / kite = 아군이 keep_away 안이면 물러남 / skirmish = 공격 뒤 retreat_ms 동안 물러남.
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


## 이번 프레임 이동량. danger = 회피 시간(공격하러 다가감).
static func step(actor, state, danger: bool, delta_s: float) -> Vector2:
	var target = pick_target(actor, state)
	if target == null:
		return Vector2.ZERO
	var to: Vector2 = target.pos - actor.pos
	var dist := to.length()
	var dir: Vector2 = to / dist if dist > 0.01 else Vector2.LEFT
	var speed: float = actor.move_speed * delta_s
	if actor.retreat_ms > 0.0 or (actor.ai == "kite" and dist < actor.keep_away):
		return -dir * speed
	var stop := _reach(actor, state) * 0.8
	if not danger:
		stop += 1.2
		speed *= float(state.config.get("enemy_ai", {}).get("calm_mult", 0.3))
	if dist <= stop:
		return Vector2.ZERO
	return dir * minf(speed, dist - stop)


static func _reach(actor, state) -> float:
	var r := 1.5
	for id in actor.skills:
		if state.skill(id).get("effect", "damage") == "damage":
			r = maxf(r, state.reach_of(id))
	return r


## 지금 쓸 스킬(없으면 ""). 소환이 가능하면 우선, 아니면 대상이 닿는 공격 스킬 중 무작위.
static func choose_skill(actor, state, rng: RandomNumberGenerator) -> String:
	for id in actor.skills:
		if state.skill(id).get("effect", "") == "summon" and state.can_use(actor, id):
			return id
	var target = pick_target(actor, state)
	if target == null:
		return ""
	var d: float = target.pos.distance_to(actor.pos)
	var usable: Array = actor.skills.filter(func(id):
		var s: Dictionary = state.skill(id)
		return s.get("effect", "damage") == "damage" and float(actor.cooldowns.get(id, 0)) <= 0.0 and d <= state.reach_of(id) + 0.3)
	if usable.is_empty():
		return ""
	return usable[rng.randi() % usable.size()]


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
