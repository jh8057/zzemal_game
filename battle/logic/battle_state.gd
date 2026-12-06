extends RefCounted
## 전투 1회의 상태와 규칙(위치·사거리·쿨다운·피해). 노드/화면/시간에 의존하지 않는다.
## 결과는 반환값과 자체 시그널로 알리고, EventBus 중계는 battle_flow가 한다.

const Timeline = preload("res://battle/logic/timeline.gd")
const Damage = preload("res://battle/logic/damage.gd")
const Arena = preload("res://battle/logic/arena.gd")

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
var extra_used := false       # 이번 차례에 추가 행동(돌진)을 썼는가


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


func _place(units: Array, x: float) -> void:
	var zs: Array = config.get("spawn", {}).get("z", [0.0, -1.9, 1.9])
	for i in units.size():
		var u = units[i]
		u.pos = arena.clamp_pos(Vector2(x + signf(x) * 0.8 * floorf(float(i) / zs.size()), float(zs[i % zs.size()])))


func all_units() -> Array:
	return allies + enemies


func opponents_of(u) -> Array:
	return enemies if u.is_ally else allies


func next_actor():
	return timeline.peek_next()


## 자기 차례 시작: 도발 해제, 쿨다운 1 감소, 행동권 초기화.
func begin_turn(actor) -> void:
	if actor.statuses.erase("taunt"):
		status_changed.emit(actor)
	for id in actor.cooldowns.keys():
		actor.cooldowns[id] = int(actor.cooldowns[id]) - 1
		if actor.cooldowns[id] <= 0:
			actor.cooldowns.erase(id)
	action_used = false
	extra_used = false


func end_turn(actor) -> void:
	timeline.advance(actor)


func preview() -> Array:
	return timeline.preview(int(config.get("timeline", {}).get("preview_turns", 8)))


func skill(skill_id: String) -> Dictionary:
	return skills.get(skill_id, {})


func turn_time_ms() -> float:
	return (float(config.get("turn", {}).get("time_s", 5.0)) + float(mods.get("turn_time_s", 0))) * 1000.0


## 이동(아군 입력 / 적 AI 공통). 경계·겹침을 처리하고 바라보는 방향을 바꾼다.
func move(u, delta: Vector2) -> void:
	if delta.length() < 0.0001:
		return
	u.facing = delta.normalized()
	u.pos = arena.step(u, delta, all_units())


func face(u, target) -> void:
	var d: Vector2 = target.pos - u.pos
	if d.length() > 0.01:
		u.facing = d.normalized()


## 쓸 수 없으면 이유 문자열, 쓸 수 있으면 "".
func use_block_reason(actor, skill_id: String) -> String:
	var s := skill(skill_id)
	if s.is_empty():
		return "없는 스킬"
	if int(actor.cooldowns.get(skill_id, 0)) > 0:
		return "%d턴 뒤 사용 가능" % int(actor.cooldowns[skill_id])
	if actor.is_ally:
		if s.get("extra", false) and extra_used:
			return "이미 사용함"
		if not s.get("extra", false) and action_used:
			return "이번 차례 행동을 이미 씀"
	if targets_for(actor, skill_id).is_empty() and s.get("target", "enemy") != "self" and not s.has("dash"):
		return "사거리 안에 대상 없음"
	return ""


func can_use(actor, skill_id: String) -> bool:
	return use_block_reason(actor, skill_id) == ""


## 대상: self / ally(HP 비율 낮은 순 1명) / enemy(aoe면 사거리 안 전부, 아니면 가장 가까운 1명, 도발 우선).
func targets_for(actor, skill_id: String) -> Array:
	var s := skill(skill_id)
	var kind: String = s.get("target", "enemy")
	if kind == "self":
		return [actor]
	if s.has("dash"):
		return Arena.along_path(actor.pos, actor.facing, float(s["dash"]), float(s.get("width", 0.9)), opponents_of(actor))
	var rng := float(s.get("range", 1.8))
	var pool: Array = (allies if actor.is_ally else enemies) if kind == "ally" else opponents_of(actor)
	var out: Array = pool.filter(func(u): return u.is_alive() and Arena.in_range(actor, u, rng))
	if out.is_empty() or s.get("aoe", false):
		return out
	if kind == "ally" and s.get("effect", "") == "bless":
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


## 스킬 실행. crits: {unit: true} 치명타 대상. 반환: [{unit, amount, kind, crit}]
## kind = damage/heal/bless/taunt/reflect. 축복받은 유닛의 다음 피해 스킬은 전부 치명타.
func resolve(actor, skill_id: String, targets: Array, crits: Dictionary = {}) -> Array:
	var s := skill(skill_id)
	var results: Array = []
	if int(s.get("cooldown", 0)) > 0:
		actor.cooldowns[skill_id] = int(s["cooldown"])
	if actor.is_ally:
		if s.get("extra", false):
			extra_used = true
		else:
			action_used = true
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
					results.append_array(_hit(actor, t, float(s.get("power", 1.0)), crits.get(t, false), float(s.get("range", 1.8)) <= 2.5))
		"heal":
			var amount := roundi(actor.atk * float(s.get("power", 1.0)))
			for t in targets:
				var healed: int = t.heal(amount)
				unit_healed.emit(t, healed)
				results.append({"unit": t, "amount": healed, "kind": "heal", "crit": false})
		"bless":
			for t in targets:
				t.statuses["blessed"] = true
				status_changed.emit(t)
				results.append({"unit": t, "amount": 0, "kind": "bless", "crit": false})
		"taunt":
			actor.statuses["taunt"] = true
			status_changed.emit(actor)
			_pull(actor, float(s.get("radius", 4.0)), float(s.get("pull", 1.5)))
			results.append({"unit": actor, "amount": 0, "kind": "taunt", "crit": false})
	return results


## 끝났으면 true/false(아군 승리 여부), 진행 중이면 null.
func outcome():
	if not _any_alive(enemies):
		return true
	if not _any_alive(allies):
		return false
	return null


func crit_mult() -> float:
	return float(config.get("crit_mult", 1.8)) + float(mods.get("crit_mult_bonus", 0))


# --- 내부 ---

func _hit(actor, target, power: float, crit: bool, melee: bool) -> Array:
	var mult := crit_mult() if crit else 1.0
	if not actor.is_ally:
		mult *= maxf(0.0, 1.0 - float(mods.get("damage_reduction", 0)))
	var dmg := Damage.calc(actor.atk, power, _def_of(target), mult)
	var out: Array = [{"unit": target, "amount": _apply_damage(target, dmg, crit), "kind": "damage", "crit": crit}]
	if not actor.is_ally and melee and float(mods.get("thorns", 0)) > 0:
		var back := maxi(1, roundi(dmg * float(mods["thorns"])))
		out.append({"unit": actor, "amount": _apply_damage(actor, back, false), "kind": "reflect", "crit": false})
	return out


func _def_of(u) -> int:
	var bonus := int(config.get("status", {}).get("taunt_def", 0)) if u.statuses.get("taunt", false) else 0
	return u.def + bonus


func _apply_damage(target, dmg: int, crit: bool) -> int:
	var was_alive: bool = target.is_alive()
	var dealt: int = target.take_damage(dmg)
	unit_damaged.emit(target, dealt, crit)
	if was_alive and not target.is_alive():
		unit_died.emit(target)
	return dealt


## 반경 안 적을 actor 쪽으로 끌어당긴다.
func _pull(actor, radius: float, dist: float) -> void:
	for e in opponents_of(actor):
		if not e.is_alive() or e.pos.distance_to(actor.pos) > radius:
			continue
		var d: Vector2 = actor.pos - e.pos
		var step := minf(dist, maxf(0.0, d.length() - arena.radius * 2.2))
		e.pos = arena.resolve_overlap(arena.clamp_pos(e.pos + d.normalized() * step), e, all_units())
		face(e, actor)


func _any_alive(units: Array) -> bool:
	for u in units:
		if u.is_alive():
			return true
	return false
