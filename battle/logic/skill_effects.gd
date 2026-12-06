extends RefCounted
## 스킬 효과 계산(battle_state.resolve가 호출). 피해 배율(치명타·배후·표식·방벽·축복), 상태 부여, 끌어당기기, 후퇴.
## 결과 항목: {unit, amount, kind, crit, back}

const Damage = preload("res://battle/logic/damage.gd")
const Arena = preload("res://battle/logic/arena.gd")
const Formation = preload("res://battle/logic/formation.gd")


## actor → target 한 번의 타격. 반사·흡혈 결과까지 포함해 배열로 돌려준다.
static func hit(st, actor, target, s: Dictionary, crit: bool) -> Array:
	var cfg: Dictionary = st.config
	var mods: Dictionary = st.mods
	var mult: float = st.crit_mult() if crit else 1.0
	var back: bool = Arena.is_behind(target, actor)
	if back:
		mult *= float(cfg.get("back_mult", 1.3)) + (float(mods.get("back_bonus", 0)) if actor.is_ally else 0.0)
	var marker = target.statuses.get("marked")
	if marker != null and marker != actor:
		mult *= float(cfg.get("mark_mult", 1.3))
		target.statuses.erase("marked")
		st.status_changed.emit(target)
	if target.statuses.has("barrier"):
		mult *= float(cfg.get("barrier_mult", 0.6))
	if not actor.is_ally:
		mult *= maxf(0.0, 1.0 - float(mods.get("damage_reduction", 0)))
	var fc: Dictionary = Formation.cfg(st)
	var flank: bool = Formation.flanking(st, actor, target)
	if flank:
		mult *= float(fc.get("flank_mult", 1.2))
	var backline: bool = Formation.backline_safe(st, actor)
	if backline:
		mult *= float(fc.get("back_dmg_mult", 1.25))
	var guard: bool = st.guard_hits.has(target)
	if guard:
		mult *= float(fc.get("guard_mult", 0.5))
	var dmg := Damage.calc(actor.atk, float(s.get("power", 1.0)), st.def_of(target), mult)
	var out: Array = [{"unit": target, "amount": st.apply_damage(target, dmg, crit), "kind": "damage", "crit": crit, "back": back,
		"flank": flank, "backline": backline, "guard": guard}]
	if target.is_alive():
		if s.get("stagger", false) or (s.get("stagger_on_crit", false) and crit):
			_add_status(st, target, "staggered", true)
		if s.get("mark", false):
			_add_status(st, target, "marked", actor)
	var melee := float(s.get("range", s.get("area", 1.8))) <= 2.5
	if not actor.is_ally and melee and float(mods.get("thorns", 0)) > 0:
		var back_dmg := maxi(1, roundi(dmg * float(mods["thorns"])))
		out.append({"unit": actor, "amount": st.apply_damage(actor, back_dmg, false), "kind": "reflect", "crit": false, "back": false})
	if actor.is_ally and crit and float(mods.get("crit_heal", 0)) > 0:
		var healed: int = actor.heal(int(mods["crit_heal"]))
		st.unit_healed.emit(actor, healed)
	return out


static func heal(st, actor, targets: Array, s: Dictionary) -> Array:
	var out: Array = []
	var backline: bool = Formation.backline_safe(st, actor)
	var mult: float = float(Formation.cfg(st).get("back_heal_mult", 1.3)) if backline else 1.0
	var amount := roundi(actor.atk * float(s.get("power", 1.0)) * mult)
	for t in targets:
		var healed: int = t.heal(amount)
		st.unit_healed.emit(t, healed)
		var r := _res(t, healed, "heal")
		r["backline"] = backline
		out.append(r)
	return out


## 사거리 안에서 HP 비율이 가장 낮은 아군(자신 포함)을 atk × power 회복.
static func heal_lowest(st, actor, power: float, reach: float) -> Array:
	var pool: Array = (st.allies if actor.is_ally else st.enemies).filter(func(u): return u.is_alive() and u.pos.distance_to(actor.pos) <= reach)
	if pool.is_empty():
		return []
	pool.sort_custom(func(a, b): return float(a.hp) / a.max_hp < float(b.hp) / b.max_hp)
	return heal(st, actor, [pool[0]], {"power": power})


static func add_status_all(st, targets: Array, status: String, value) -> Array:
	var out: Array = []
	for t in targets:
		_add_status(st, t, status, value)
		out.append(_res(t, 0, status))
	return out


static func _add_status(st, u, status: String, value) -> void:
	u.statuses[status] = value
	st.status_changed.emit(u)


## 반경 안 적을 actor 쪽으로 끌어당긴다.
static func pull(st, actor, radius: float, dist: float) -> void:
	for e in st.opponents_of(actor):
		if not e.is_alive() or e.pos.distance_to(actor.pos) > radius:
			continue
		var d: Vector2 = actor.pos - e.pos
		var step := minf(dist, maxf(0.0, d.length() - st.arena.radius * 2.2))
		e.pos = st.arena.resolve_overlap(st.arena.clamp_pos(e.pos + d.normalized() * step), e, st.all_units())
		st.face(e, actor)


## 가장 가까운 적의 반대 방향으로 dist만큼 물러난다(적이 없으면 바라보는 반대 방향).
static func retreat(st, u, dist: float) -> void:
	var near = null
	for e in st.opponents_of(u):
		if e.is_alive() and (near == null or e.pos.distance_to(u.pos) < near.pos.distance_to(u.pos)):
			near = e
	var dir: Vector2 = (u.pos - near.pos).normalized() if near != null else -u.facing
	u.pos = st.arena.resolve_overlap(st.arena.clamp_pos(u.pos + dir * dist), u, st.all_units())
	if near != null:
		st.face(u, near)


static func _res(u, amount: int, kind: String) -> Dictionary:
	return {"unit": u, "amount": amount, "kind": kind, "crit": false, "back": false}
