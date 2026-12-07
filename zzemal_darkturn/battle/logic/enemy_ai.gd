extends RefCounted
## 적 AI(단순 규칙). 노릴 대상: 도발 중인 아군 > 가장 가까운 아군.
## 가려짐(is_covered/covers): 적 → 대상 일직선(폭 COVER_WIDTH) 위, 대상보다 앞에 탱커가 있음. 방패 막기(formation.gd)에 쓴다.
## ai 종류: melee = 스킬이 닿을 때까지 다가감 / kite = 아군이 keep_away 안이면 물러난 뒤 쏨 /
##          skirmish = 다가가 치고 retreat_dist만큼 물러남(물러나기는 flow가 처리).
## 소환 스킬은 쓸 수 있으면 우선(자리에서 시전).
## 의도(intent): 적 차례가 오기 전에 미리 정해 두는 {skill, target}. 아군 차례에 머리 위 글자와 바닥 선으로 보여 주고,
## 적 차례에 그대로 실행한다(대상이 죽었거나 스킬을 못 쓰게 됐으면 다시 고름). 도발은 언제나 대상을 덮어쓴다.

const COVER_WIDTH := 0.9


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
	var target = _pick_target(actor, state)
	if target == null:
		return {"skill": "", "target": null}
	for id in actor.skills:
		if state.skill(id).get("effect", "") == "summon" and _ready(actor, id, ahead) and _summon_room(state, id):
			return {"skill": id, "target": null}
	var usable: Array = actor.skills.filter(func(id): return _ready(actor, id, ahead) and state.skill(id).get("effect", "damage") == "damage")
	if usable.is_empty():
		return {"skill": "", "target": target}
	return {"skill": usable[rng.randi() % usable.size()], "target": target}


## 지금 차례에 할 일. 미리 정한 의도가 맞으면 그대로, 아니면 새로 정한다.
## 반환: {"dest": Vector2, "skill": id 또는 "", "target": Unit 또는 null, "retreat": float}
static func plan(actor, state, rng: RandomNumberGenerator) -> Dictionary:
	var intent: Dictionary = actor.intent if _intent_valid(actor, state, 0) else plan_intent(actor, state, rng)
	var target = intent["target"]
	var skill_id: String = intent["skill"]
	var taunter = _taunter(actor, state)
	if taunter != null:
		target = taunter
	if target == null:
		target = _pick_target(actor, state)
	var out := {"dest": actor.pos, "skill": skill_id, "target": target, "retreat": 0.0}
	if target == null or skill_id == "" or state.skill(skill_id).get("effect", "") == "summon":
		out["skill"] = skill_id if target != null else ""
		return out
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


static func _ready(actor, skill_id: String, ahead: int) -> bool:
	return int(actor.cooldowns.get(skill_id, 0)) <= ahead


static func _summon_room(state, skill_id: String) -> bool:
	return state.alive_count(state.enemies) < int(state.skill(skill_id).get("max_enemies", 4))


## 의도가 아직 유효한가: 스킬을 가지고 있고 대기가 끝났으며(ahead 허용), 대상이 살아 있음.
static func _intent_valid(actor, state, ahead: int) -> bool:
	if not actor.intent.has("skill"):
		return false
	var id: String = actor.intent["skill"]
	if id == "":
		return false
	if not (id in actor.skills) or not _ready(actor, id, ahead):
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
