extends RefCounted
## 적 AI(단순 규칙). 이동 없음(순수 턴제).
## 노릴 대상: 도발 중인 아군 > (focus_weak 확률로) HP 비율이 가장 낮은 아군 > 무작위 아군.
## 소환 스킬은 쓸 수 있으면 우선.
## 의도(intent): 적 차례가 오기 전에 미리 정해 두는 {skill, target}. 아군 차례에 머리 위 글자와 바닥 선으로 보여 주고,
## 적 차례에 그대로 실행한다(대상이 죽었거나 스킬을 못 쓰게 됐으면 다시 고름). 도발은 언제나 대상을 덮어쓴다.


## 의도가 없거나 더는 맞지 않으면 새로 정한다. 아군 차례 시작마다 부른다.
## 적의 재사용 대기는 자기 차례 시작에 1 줄어드므로, 미리 고를 때는 1 남은 스킬도 쓸 수 있는 것으로 본다(ahead).
static func refresh_intent(actor, state, rng: RandomNumberGenerator) -> void:
	if not actor.is_alive():
		actor.intent = {}
		return
	var taunter = _taunter(actor, state)
	if not _intent_valid(actor, state, 1):
		actor.intent = plan_intent(actor, state, rng, 1)
	elif taunter != null and state.skill(actor.intent["skill"]).get("effect", "") != "summon":
		actor.intent["target"] = taunter


## 새 의도: {skill: id 또는 "", target: Unit 또는 null}. 소환 가능하면 우선, 아니면 대기 끝난 공격 스킬 중 무작위.
static func plan_intent(actor, state, rng: RandomNumberGenerator, ahead: int = 0) -> Dictionary:
	var target = _pick_target(actor, state, rng)
	if target == null:
		return {"skill": "", "target": null}
	for id in actor.skills:
		if state.skill(id).get("effect", "") == "summon" and _ready(actor, id, ahead) and _summon_room(state, id):
			return {"skill": id, "target": null}
	var usable: Array = actor.skills.filter(func(id): return _ready(actor, id, ahead) and state.skill(id).get("effect", "damage") == "damage")
	if usable.is_empty():
		return {"skill": "", "target": target}
	return {"skill": usable[rng.randi() % usable.size()], "target": target}


## 지금 차례에 할 일. 미리 정한 의도가 맞으면 그대로, 아니면 새로 정한다. 반환: {skill: id 또는 "", target}
static func plan(actor, state, rng: RandomNumberGenerator) -> Dictionary:
	var intent: Dictionary = actor.intent if _intent_valid(actor, state, 0) else plan_intent(actor, state, rng)
	var target = intent["target"]
	var taunter = _taunter(actor, state)
	if taunter != null:
		target = taunter
	if target == null:
		target = _pick_target(actor, state, rng)
	return {"skill": String(intent["skill"]) if target != null else "", "target": target}


static func _ready(actor, skill_id: String, ahead: int) -> bool:
	return int(actor.cooldowns.get(skill_id, 0)) <= ahead


static func _summon_room(state, skill_id: String) -> bool:
	return state.alive_count(state.enemies) < int(state.skill(skill_id).get("max_enemies", 4))


## 의도가 아직 유효한가: 스킬을 가지고 있고 대기가 끝났으며(ahead 허용), 대상이 살아 있음.
static func _intent_valid(actor, state, ahead: int) -> bool:
	if not actor.intent.has("skill"):
		return false
	var id: String = actor.intent["skill"]
	if id == "" or not (id in actor.skills) or not _ready(actor, id, ahead):
		return false
	if state.skill(id).get("effect", "") == "summon":
		return _summon_room(state, id)
	var t = actor.intent.get("target")
	return t != null and t.is_alive()


static func _taunter(actor, state):
	for u in state.opponents_of(actor):
		if u.is_alive() and u.statuses.get("taunt", false):
			return u
	return null


static func _pick_target(actor, state, rng: RandomNumberGenerator):
	var pool: Array = state.alive(state.opponents_of(actor))
	if pool.is_empty():
		return null
	var taunter = _taunter(actor, state)
	if taunter != null:
		return taunter
	if rng.randf() < float(state.config.get("enemy_ai", {}).get("focus_weak", 0.6)):
		pool.sort_custom(func(a, b): return float(a.hp) / a.max_hp < float(b.hp) / b.max_hp)
		return pool[0]
	return pool[rng.randi() % pool.size()]
