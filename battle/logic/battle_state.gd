extends RefCounted
## 전투 1회의 상태와 규칙(위치·지형·사거리·쿨다운·상태·피해). 노드/화면/시간에 의존하지 않는다.
## 결과는 반환값과 자체 시그널로 알리고, EventBus 중계는 battle_flow가 한다.
## 상태: taunt·staggered·barrier = 자기 차례 시작에 해제 / rooted = 자기 차례 끝에 해제 / blessed·marked = 다음 타격에 소모.

const Timeline = preload("res://battle/logic/timeline.gd")
const Arena = preload("res://battle/logic/arena.gd")
const FX = preload("res://battle/logic/skill_effects.gd")
const Combo = preload("res://battle/logic/combo.gd")

const CLEAR_ON_TURN := ["taunt", "staggered", "barrier"]

signal unit_damaged(unit, amount: int, crit: bool)
signal unit_healed(unit, amount: int)
signal unit_died(unit)
signal status_changed(unit)

var allies: Array = []
var enemies: Array = []
var skills: Dictionary
var config: Dictionary
var mods: Dictionary          # 유물 효과 합계 (relic_effects.gd)
var timeline
var arena
var action_used := false      # 이번 차례에 공격/스킬을 썼는가
var extra_used := false       # 이번 차례에 추가 행동(돌진 등)을 썼는가
var combo := 0                # 이번 차례에 친 평타 수
var guard_hits := {}          # 이번 공격에서 방패 막기로 대신 맞는 유닛 {unit: true} (flow가 채우고 resolve 후 비움)


func _init(ally_units: Array, enemy_units: Array, skill_table: Dictionary, cfg: Dictionary, relic_mods: Dictionary = {}) -> void:
	allies = ally_units
	enemies = enemy_units
	skills = skill_table
	config = cfg
	mods = relic_mods
	arena = Arena.new(cfg)
	timeline = Timeline.new(float(cfg.get("timeline", {}).get("action_cost", 100)))
	timeline.setup(allies + enemies)
	_place(allies, float(cfg.get("spawn", {}).get("ally_x", -4.5)))
	_place(enemies, float(cfg.get("spawn", {}).get("enemy_x", 4.5)))
	for a in allies:
		a.move_speed *= 1.0 + float(mods.get("move_speed_pct", 0))
	if float(mods.get("open_stagger", 0)) > 0:
		for e in enemies:
			e.statuses["staggered"] = true


func _place(units: Array, x: float) -> void:
	var zs: Array = config.get("spawn", {}).get("z", [0.0, -1.9, 1.9])
	for i in units.size():
		units[i].pos = arena.clamp_pos(Vector2(x + signf(x) * 0.8 * floorf(float(i) / zs.size()), float(zs[i % zs.size()])))


func generate_terrain(rng: RandomNumberGenerator) -> void:
	arena.generate_terrain(config, rng)


func all_units() -> Array:
	return allies + enemies


func opponents_of(u) -> Array:
	return enemies if u.is_ally else allies


func next_actor():
	return timeline.peek_next()


## 전투 중 합류(소환). 가까운 빈자리에 놓고 타임라인에 넣는다.
func add_enemy(u, near: Vector2) -> void:
	u.pos = arena.resolve_overlap(arena.clamp_pos(near + Vector2(0.9, 0)), u, all_units())
	enemies.append(u)
	timeline.add(u)


func alive_count(units: Array) -> int:
	return units.filter(func(u): return u.is_alive()).size()


## 자기 차례 시작: 상태 해제, 쿨다운 1 감소, 행동권 초기화.
func begin_turn(actor) -> void:
	for st in CLEAR_ON_TURN:
		if actor.statuses.erase(st):
			status_changed.emit(actor)
	for id in actor.cooldowns.keys():
		actor.cooldowns[id] = int(actor.cooldowns[id]) - 1
		if actor.cooldowns[id] <= 0:
			actor.cooldowns.erase(id)
	action_used = false
	extra_used = false
	combo = 0


## 자기 차례 끝: 속박 해제, 불씨 웅덩이 피해, 타임라인 진행.
func end_turn(actor) -> void:
	if actor.statuses.erase("rooted"):
		status_changed.emit(actor)
	if actor.is_alive() and arena.in_hazard(actor.pos) and not (actor.is_ally and float(mods.get("hazard_immune", 0)) > 0):
		apply_damage(actor, int(config.get("terrain", {}).get("hazard_damage", 8)), false)
	timeline.advance(actor)


func preview() -> Array:
	return timeline.preview(int(config.get("timeline", {}).get("preview_turns", 8)))


func skill(skill_id: String) -> Dictionary:
	return skills.get(skill_id, {})


func turn_time_ms() -> float:
	return (float(config.get("turn", {}).get("time_s", 3.0)) + float(mods.get("turn_time_s", 0))) * 1000.0


## 이동(아군 입력 / 적 AI 공통). 경계·겹침·기둥을 처리하고 바라보는 방향을 바꾼다.
func move(u, delta: Vector2) -> void:
	if delta.length() < 0.0001 or u.statuses.has("rooted"):
		return
	u.facing = delta.normalized()
	u.pos = arena.step(u, delta, all_units())


func face(u, target) -> void:
	var d: Vector2 = target.pos - u.pos
	if d.length() > 0.01:
		u.facing = d.normalized()


## 스킬이 닿는 거리(사거리 또는 주변 반경). 화면 표시·AI용.
func reach_of(skill_id: String) -> float:
	var s := skill(skill_id)
	return float(s.get("range", s.get("area", s.get("dash", 1.8))))


## 쓸 수 없으면 이유 문자열, 쓸 수 있으면 "".
func use_block_reason(actor, skill_id: String) -> String:
	var s := skill(skill_id)
	if s.is_empty():
		return "없는 스킬"
	if int(actor.cooldowns.get(skill_id, 0)) > 0:
		return "%d턴 뒤 사용 가능" % int(actor.cooldowns[skill_id])
	if actor.is_ally:
		if Combo.is_basic(s):
			if combo >= Combo.max_hits(s):
				return "연타를 다 씀"
		elif s.get("extra", false) and extra_used:
			return "이미 사용함"
		elif not s.get("extra", false) and action_used:
			return "이번 차례 행동을 이미 씀"
	if s.get("effect", "") == "summon" and alive_count(enemies) >= int(s.get("max_enemies", 4)):
		return "자리가 없음"
	if s.get("target", "enemy") != "self" and not s.has("dash") and targets_for(actor, skill_id).is_empty():
		return "사거리 안에 대상 없음"
	return ""


func can_use(actor, skill_id: String) -> bool:
	return use_block_reason(actor, skill_id) == ""


## 대상: self / area(주변 반경 전부) / 돌진 경로 / aoe(사거리 안 전부) /
## 아군 단일(치유: HP 비율 최저, 축복: 자신 제외 공격력 최고) / 적 단일(도발 우선, 가장 가까운 1명).
func targets_for(actor, skill_id: String) -> Array:
	var s := skill(skill_id)
	var kind: String = s.get("target", "enemy")
	if kind == "self":
		return [actor]
	if s.has("dash"):
		return Arena.along_path(actor.pos, actor.facing, float(s["dash"]), float(s.get("width", 0.9)), opponents_of(actor))
	var pool: Array = (allies if actor.is_ally else enemies) if kind == "ally" else opponents_of(actor)
	var reach := float(s.get("area", s.get("range", 1.8)))
	var out: Array = pool.filter(func(u): return u.is_alive() and Arena.in_range(actor, u, reach))
	var sweep: bool = actor.is_ally and Combo.next_is_finisher(self, s) and s.get("finisher", {}).get("sweep", false)
	if out.is_empty() or s.get("aoe", false) or s.has("area") or sweep:
		return out
	if s.get("effect", "") == "bless":
		out = out.filter(func(u): return u != actor)
		out.sort_custom(func(a, b): return a.atk > b.atk)
		return [] if out.is_empty() else [out[0]]
	if kind == "ally":
		out.sort_custom(func(a, b): return float(a.hp) / a.max_hp < float(b.hp) / b.max_hp)
		return [out[0]]
	for u in out:
		if u.statuses.get("taunt", false):
			return [u]
	out.sort_custom(func(a, b): return a.pos.distance_to(actor.pos) < b.pos.distance_to(actor.pos))
	return [out[0]]


## 스킬 실행. crits: {unit: true} 치명타 대상. dodged: 적 공격을 회피했으면 피해 0.
## 반환: [{unit, amount, kind, crit, back}]
## kind = damage/heal/blessed/taunt/barrier/rooted/haste/summon/retreat/dodge/reflect
func resolve(actor, skill_id: String, targets: Array, crits: Dictionary = {}, dodged: bool = false) -> Array:
	var prep := Combo.prepare(self, actor, skill(skill_id))
	var s: Dictionary = prep["skill"]
	var results: Array = []
	if int(s.get("cooldown", 0)) > 0:
		actor.cooldowns[skill_id] = int(s["cooldown"])
	if actor.is_ally and not Combo.is_basic(s):
		if s.get("extra", false):
			extra_used = true
		else:
			action_used = true
	if s.has("dash"):
		var end: Vector2 = actor.pos + actor.facing * float(s["dash"])
		actor.pos = arena.resolve_overlap(arena.clamp_pos(end), actor, all_units())
	match s.get("effect", "damage"):
		"damage":
			if dodged:
				for t in targets:
					results.append({"unit": t, "amount": 0, "kind": "dodge", "crit": false, "back": false})
				return results
			if actor.statuses.erase("blessed"):
				status_changed.emit(actor)
				for t in targets:
					crits[t] = true
			for t in targets:
				if t.is_alive():
					results.append_array(FX.hit(self, actor, t, s, crits.get(t, false)))
			if s.has("heal_ally"):
				results.append_array(FX.heal_lowest(self, actor, float(s["heal_ally"]), float(s.get("range", 6.5))))
			for r in results:
				r.merge(prep["tags"])
		"heal":
			results = FX.heal(self, actor, targets, s)
		"bless":
			results = FX.add_status_all(self, targets, "blessed", true)
		"status":
			results = FX.add_status_all(self, targets, String(s.get("status", "")), true)
		"taunt":
			results = FX.add_status_all(self, [actor], "taunt", true)
			FX.pull(self, actor, float(s.get("radius", 4.0)), float(s.get("pull", 1.5)))
		"retreat":
			FX.retreat(self, actor, float(s.get("retreat", 2.5)))
			results.append({"unit": actor, "amount": 0, "kind": "retreat", "crit": false, "back": false})
		"haste":
			results.append({"unit": actor, "amount": int(s.get("time_bonus_ms", 0)), "kind": "haste", "crit": false, "back": false})
		"summon":
			results.append({"unit": actor, "amount": 0, "kind": "summon", "id": s.get("summon", "ghoul"), "crit": false, "back": false})
	return results


## 이번 차례에 평타 연타를 끝까지 쳤는가.
func combo_done(actor) -> bool:
	return not actor.skills.is_empty() and Combo.is_basic(skill(actor.skills[0])) and combo >= Combo.max_hits(skill(actor.skills[0]))


## 끝났으면 true/false(아군 승리 여부), 진행 중이면 null.
func outcome():
	if alive_count(enemies) == 0:
		return true
	if alive_count(allies) == 0:
		return false
	return null


func crit_mult() -> float:
	return float(config.get("crit_mult", 1.8)) + float(mods.get("crit_mult_bonus", 0))


func def_of(u) -> int:
	var bonus := int(config.get("status", {}).get("taunt_def", 0)) if u.statuses.get("taunt", false) else 0
	return u.def + bonus


func apply_damage(target, dmg: int, crit: bool) -> int:
	var was_alive: bool = target.is_alive()
	var dealt: int = target.take_damage(dmg)
	unit_damaged.emit(target, dealt, crit)
	if was_alive and not target.is_alive():
		unit_died.emit(target)
	return dealt
