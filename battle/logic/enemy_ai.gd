extends RefCounted
## 적 AI(단순 규칙): 도발 중인 아군 > 가장 가까운 아군을 노린다.
## 쓸 수 있는 스킬 중 무작위를 고르고, 그 사거리까지 이동 거리 안에서 다가간 뒤 닿으면 공격한다.

const Arena = preload("res://battle/logic/arena.gd")


## 반환: {"dest": Vector2, "skill": id 또는 "", "target": Unit 또는 null}
static func plan(actor, state, rng: RandomNumberGenerator) -> Dictionary:
	var target = _pick_target(actor, state)
	if target == null:
		return {"dest": actor.pos, "skill": "", "target": null}
	var usable: Array = actor.skills.filter(func(id): return int(actor.cooldowns.get(id, 0)) <= 0)
	if usable.is_empty():
		usable = actor.skills.duplicate()
	var skill_id: String = usable[rng.randi() % usable.size()]
	var rng_dist := float(state.skill(skill_id).get("range", 1.7))
	var to_target: Vector2 = target.pos - actor.pos
	var dist := to_target.length()
	var want := maxf(0.0, dist - rng_dist * 0.85)
	var travel := minf(want, actor.move_dist)
	var dest: Vector2 = actor.pos + (to_target.normalized() * travel if dist > 0.01 else Vector2.ZERO)
	return {"dest": dest, "skill": skill_id, "target": target}


static func _pick_target(actor, state):
	var best = null
	for u in state.opponents_of(actor):
		if not u.is_alive():
			continue
		if u.statuses.get("taunt", false):
			return u
		if best == null or u.pos.distance_to(actor.pos) < best.pos.distance_to(actor.pos):
			best = u
	return best
