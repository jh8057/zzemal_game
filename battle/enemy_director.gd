extends RefCounted
## 적 행동(실시간). battle_flow가 매 프레임 update를 부른다.
## 공격 시간: 천천히 다가오기만 한다. 회피 시간: 다가가 예고(바닥 붉은 원)를 띄우고, 다 차면 그 자리에 있는 아군이 맞는다.
## 예고 자리는 시작 순간 고정(근접·원거리 = 대상 발밑, 주변 범위 = 자기 둘레). 방패병이 일직선으로 가리면 방패병 발밑.
## 비틀거리는 적은 공격을 시작하지 않는다. 회피 시간이 예고보다 짧게 남으면 새 공격을 하지 않는다.

const EnemyAI = preload("res://battle/logic/enemy_ai.gd")
const Formation = preload("res://battle/logic/formation.gd")

var flow
var _tele: Array = []    # [{id, actor, skill, center, radius, hit_at, guard}]
var _next_id := 1


func _init(battle_flow) -> void:
	flow = battle_flow


func pending() -> Array:
	return _tele


func update(delta: float, now: float) -> void:
	var st = flow.state
	var danger: bool = not flow.clock.is_attack()
	for e in st.enemies:
		if not e.is_alive() or e.busy_ms > 0.0:
			continue
		st.move(e, EnemyAI.step(e, st, danger, delta))
		if danger and e.attack_gap_ms <= 0.0 and not e.statuses.has("staggered") and flow.clock.remaining > _tele_ms(e) + 150.0:
			_try_attack(e, now)
	_resolve(now)


func _cfg() -> Dictionary:
	return flow.state.config.get("enemy_ai", {})


func _tele_ms(e) -> float:
	return float(e.telegraph_ms) + float(flow.state.mods.get("telegraph_bonus_ms", 0))


func _try_attack(e, now: float) -> void:
	var st = flow.state
	var id: String = EnemyAI.choose_skill(e, st, flow.rng)
	if id == "":
		return
	var s: Dictionary = st.skill(id)
	var gap := float(_cfg().get("attack_gap_ms", 900))
	if s.get("effect", "") == "summon":
		var cast := float(_cfg().get("cast_ms", 600))
		e.busy_ms = cast
		e.attack_gap_ms = gap + cast
		EventBus.action_started.emit(e, id, [e], cast, {})
		var res: Array = st.resolve(e, id, [e])
		flow.spawn(String(res[0]["id"]), e.pos)
		EventBus.action_resolved.emit(e, id, res)
		return
	var target = EnemyAI.pick_target(e, st)
	var guard = null
	var center: Vector2 = e.pos
	var radius := float(s.get("area", s.get("range", 2.0)))
	if not s.has("area") and not s.get("aoe", false):
		guard = Formation.guard_for(st, e, target)
		var hit_unit = guard if guard != null else target
		center = hit_unit.pos
		radius = float(_cfg().get("melee_radius", 1.25)) if st.reach_of(id) <= 2.5 else float(_cfg().get("ranged_radius", 1.0))
	st.face(e, target)
	var ms := _tele_ms(e)
	e.busy_ms = ms + 250.0
	e.attack_gap_ms = gap + ms
	var t := {"id": _next_id, "actor": e, "skill": id, "center": center, "radius": radius, "hit_at": now + ms, "guard": guard}
	_next_id += 1
	_tele.append(t)
	EventBus.action_started.emit(e, id, [target], ms, {})
	EventBus.telegraph_started.emit(t["id"], e, center, radius, ms)


func _resolve(now: float) -> void:
	var st = flow.state
	for t in _tele.duplicate():
		var e = t["actor"]
		if not e.is_alive():
			_tele.erase(t)
			EventBus.telegraph_ended.emit(t["id"])
			continue
		if now < float(t["hit_at"]):
			continue
		_tele.erase(t)
		var res: Array = st.strike(e, t["skill"], t["center"], float(t["radius"]), t["guard"])
		for r in res:
			if r["kind"] == "dodge":
				EventBus.dodge_result.emit([r["unit"]], "success")
				if float(st.mods.get("dodge_bless", 0)) > 0:
					st.add_status(r["unit"], "blessed", true)
		if e.ai == "skirmish":
			e.retreat_ms = float(_cfg().get("retreat_ms", 700))
		EventBus.action_resolved.emit(e, t["skill"], res)
		EventBus.telegraph_ended.emit(t["id"])
