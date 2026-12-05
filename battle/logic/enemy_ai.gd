extends RefCounted
## 적 AI(단순 규칙): 쓸 수 있는 스킬 중 무작위, 도발 중인 대상 우선,
## 아니면 front_bias 확률로 가장 앞 슬롯, 나머지는 무작위.


## 반환: {"skill": id, "targets": [Unit]} 또는 {}(행동 불가)
static func choose(actor, state, rng: RandomNumberGenerator) -> Dictionary:
	var usable: Array = []
	for s in actor.skills:
		if state.can_use(actor, s):
			usable.append(s)
	if usable.is_empty():
		return {}
	var skill_id: String = usable[rng.randi() % usable.size()]
	var targets: Array = state.valid_targets(actor, skill_id)
	if state.skill(skill_id).get("aoe", false):
		return {"skill": skill_id, "targets": targets}
	for t in targets:
		if t.statuses.get("taunt", false):
			return {"skill": skill_id, "targets": [t]}
	var bias := float(state.config.get("enemy_ai", {}).get("front_bias", 0.6))
	if rng.randf() < bias:
		var front = targets[0]
		for t in targets:
			if t.slot < front.slot:
				front = t
		return {"skill": skill_id, "targets": [front]}
	return {"skill": skill_id, "targets": [targets[rng.randi() % targets.size()]]}
