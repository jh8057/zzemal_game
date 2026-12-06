extends RefCounted
## 전투 1회의 상태와 규칙(위치·지형·사거리·재사용 대기·상태·피해). 노드/화면/실제 시간에 의존하지 않는다.
## 시간은 tick(ms)로 흘려 준다(battle_flow가 매 프레임 호출). 결과는 반환값과 자체 시그널로 알린다.
## 상태: taunt·staggered·barrier·rooted = config.status_ms 동안 / blessed·marked = 다음 타격에 소모.

const Arena = preload("res://battle/logic/arena.gd")
const FX = preload("res://battle/logic/skill_effects.gd")
const Combo = preload("res://battle/logic/combo.gd")

signal unit_damaged(unit, amount: int, crit: bool)
signal unit_healed(unit, amount: int)
signal unit_died(unit)
signal status_changed(unit)

var allies: Array = []        # allies[0] = 플레이어가 조작하는 주인공
var enemies: Array = []
var skills: Dictionary
var config: Dictionary
var mods: Dictionary          # 유물 효과 합계 (relic_effects.gd)
var arena
var guard_hits := {}          # 이번 적 공격에서 방패 막기로 대신 맞는 유닛 {unit: true}


func _init(ally_units: Array, enemy_units: Array, skill_table: Dictionary, cfg: Dictionary, relic_mods: Dictionary = {}) -> void:
	allies = ally_units
	enemies = enemy_units
	skills = skill_table
	config = cfg
	mods = relic_mods
	arena = Arena.new(cfg)
	_place(allies, float(cfg.get("spawn", {}).get("ally_x", -4.5)))
	_place(enemies, float(cfg.get("spawn", {}).get("enemy_x", 4.5)))
	for a in allies:
		a.move_speed *= 1.0 + float(mods.get("move_speed_pct", 0))
	var scale := float(cfg.get("enemy_ai", {}).get("speed_scale", 0.8))
	for e in enemies:
		e.move_speed = e.move_dist * scale
	if float(mods.get("open_stagger", 0)) > 0:
		for e in enemies:
			add_status(e, "staggered", true)


func _place(units: Array, x: float) -> void:
	var zs: Array = config.get("spawn", {}).get("z", [0.0, -1.9, 1.9])
	for i in units.size():
		units[i].pos = arena.clamp_pos(Vector2(x + signf(x) * 0.8 * floorf(float(i) / zs.size()), float(zs[i % zs.size()])))


func generate_terrain(rng: RandomNumberGenerator) -> void:
	arena.generate_terrain(config, rng)


func hero():
	return allies[0] if not allies.is_empty() else null


func all_units() -> Array:
	return allies + enemies


func opponents_of(u) -> Array:
	return enemies if u.is_ally else allies


## 전투 중 합류(소환). 가까운 빈자리에 놓는다.
func add_enemy(u, near: Vector2) -> void:
	u.move_speed = u.move_dist * float(config.get("enemy_ai", {}).get("speed_scale", 0.8))
	u.pos = arena.resolve_overlap(arena.clamp_pos(near + Vector2(0.9, 0)), u, all_units())
	enemies.append(u)


func alive_count(units: Array) -> int:
	return units.filter(func(u): return u.is_alive()).size()


## 시간 경과: 재사용 대기·상태 시간·무적·연타·적 공격 간격·불씨 웅덩이.
func tick(ms: float) -> void:
	var tick_ms := float(config.get("terrain", {}).get("hazard_tick_ms", 1000))
	for u in all_units():
		if not u.is_alive():
			continue
		for id in u.cooldowns.keys():
			u.cooldowns[id] = float(u.cooldowns[id]) - ms
			if u.cooldowns[id] <= 0.0:
				u.cooldowns.erase(id)
		for st in u.status_ms.keys():
			u.status_ms[st] = float(u.status_ms[st]) - ms
			if u.status_ms[st] <= 0.0:
				u.status_ms.erase(st)
				if u.statuses.erase(st):
					status_changed.emit(u)
		u.busy_ms = maxf(0.0, u.busy_ms - ms)
		u.invuln_ms = maxf(0.0, u.invuln_ms - ms)
		u.attack_gap_ms = maxf(0.0, u.attack_gap_ms - ms)
		u.retreat_ms = maxf(0.0, u.retreat_ms - ms)
		Combo.tick(u, ms, config.get("combo", {}))
		if arena.in_hazard(u.pos) and not (u.is_ally and float(mods.get("hazard_immune", 0)) > 0):
			u.hazard_ms += ms
			if u.hazard_ms >= tick_ms:
				u.hazard_ms -= tick_ms
				apply_damage(u, int(config.get("terrain", {}).get("hazard_damage", 8)), false)
		else:
			u.hazard_ms = 0.0


## 상태 부여. config.status_ms에 시간이 있으면 그 시간 뒤 풀린다.
func add_status(u, status: String, value) -> void:
	u.statuses[status] = value
	var dur := float(config.get("status_ms", {}).get(status, 0))
	if dur > 0.0:
		u.status_ms[status] = dur
	status_changed.emit(u)


func skill(skill_id: String) -> Dictionary:
	return skills.get(skill_id, {})


## 이동(입력 / AI 공통). 경계·겹침·기둥을 처리하고 바라보는 방향을 바꾼다.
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


## 재사용 대기(ms). 아군은 유물 cooldown_pct 적용.
func cooldown_ms(actor, s: Dictionary) -> float:
	var ms := float(s.get("cooldown_s", 0)) * 1000.0
	if actor.is_ally:
		ms *= maxf(0.1, 1.0 + float(mods.get("cooldown_pct", 0)))
	return ms


## 쓸 수 없으면 이유 문자열, 쓸 수 있으면 "". (공격 가능 단계인지는 battle_flow가 본다)
func use_block_reason(actor, skill_id: String) -> String:
	var s := skill(skill_id)
	if s.is_empty():
		return "없는 스킬"
	if float(actor.cooldowns.get(skill_id, 0)) > 0.0:
		return "%.1f초 뒤" % (float(actor.cooldowns[skill_id]) / 1000.0)
	if s.get("effect", "") == "summon" and alive_count(enemies) >= int(s.get("max_enemies", 4)):
		return "자리가 없음"
	if s.get("target", "enemy") != "self" and not s.has("dash") and targets_for(actor, skill_id).is_empty():
		return "사거리 밖"
	return ""


func can_use(actor, skill_id: String) -> bool:
	return use_block_reason(actor, skill_id) == ""


## 대상: self / area(주변 반경 전부) / 돌진 경로 / aoe(사거리 안 전부) / 연타 마무리 sweep /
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
	var sweep: bool = actor.is_ally and Combo.next_is_finisher(actor, s) and s.get("finisher", {}).get("sweep", false)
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


## 스킬 실행(명중 순간). crits: {unit: true} 치명타 대상.
## 반환: [{unit, amount, kind, crit, back, …}]
## kind = damage/heal/blessed/taunt/barrier/rooted/haste/summon/retreat/dodge/reflect
func resolve(actor, skill_id: String, targets: Array, crits: Dictionary = {}) -> Array:
	var prep := Combo.prepare(self, actor, skill(skill_id))
	var s: Dictionary = prep["skill"]
	var results: Array = []
	var cd := cooldown_ms(actor, s)
	if cd > 0.0:
		actor.cooldowns[skill_id] = cd
	if s.has("dash"):
		var end: Vector2 = actor.pos + actor.facing * float(s["dash"])
		actor.pos = arena.resolve_overlap(arena.clamp_pos(end), actor, all_units())
	match s.get("effect", "damage"):
		"damage":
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


## 적의 예고 공격이 떨어지는 순간: center 반경 radius 안의 상대 전부가 맞는다. 구르기 무적이면 회피.
## guard: 방패 막기로 대신 맞는 유닛(피해 배율 config.formation.guard_mult).
func strike(actor, skill_id: String, center: Vector2, radius: float, guard = null) -> Array:
	var s := skill(skill_id)
	var results: Array = []
	var cd := cooldown_ms(actor, s)
	if cd > 0.0:
		actor.cooldowns[skill_id] = cd
	var body := float(config.get("arena", {}).get("unit_radius", 0.5)) * 0.6
	guard_hits = {guard: true} if guard != null else {}
	for t in opponents_of(actor):
		if not t.is_alive() or t.pos.distance_to(center) > radius + body:
			continue
		if t.invuln_ms > 0.0:
			results.append({"unit": t, "amount": 0, "kind": "dodge", "crit": false, "back": false})
		else:
			results.append_array(FX.hit(self, actor, t, s, false))
	guard_hits = {}
	return results


## 끝났으면 true/false(아군 승리 여부), 진행 중이면 null. 주인공이 쓰러지면 패배.
func outcome():
	if hero() != null and not hero().is_alive():
		return false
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
