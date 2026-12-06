extends RefCounted
## 적 턴 진행. battle_flow가 begin()으로 시작하고 매 프레임 update를 부른다. done()이면 내 턴으로 돌아간다.
## 적은 속도 순서대로 한 명씩: 걸어가기(move 한도) → 의도한 스킬 예고(바닥 붉은 원) → 다 차면 원 안의 아군 피해 → 다음 적.
## 예고 자리는 시작 순간 고정(근접·원거리 = 대상 발밑, 주변 범위 = 자기 둘레). 방패병이 일직선으로 가리면 방패병 발밑.
## 도발 중인 아군이 있으면 그쪽으로 바뀐다. 비틀거리는 적은 이번 턴을 쉰다.

const EnemyAI = preload("res://battle/logic/enemy_ai.gd")
const Formation = preload("res://battle/logic/formation.gd")
const WeakPoint = preload("res://battle/logic/weak_point.gd")
const UnitFactory = preload("res://actors/unit_factory.gd")

var flow
var _queue: Array = []
var _cur = null
var _stage := ""             # walk / wait / retreat
var _dest := Vector2.ZERO
var _until := 0.0
var _attacked := false
var _tele: Array = []        # [{id, actor, skill, center, radius, hit_at, guard}]
var _next_id := 1


func _init(battle_flow) -> void:
	flow = battle_flow


func pending() -> Array:
	return _tele


func current():
	return _cur


func left() -> int:
	return _queue.size() + (1 if _cur != null else 0)


func begin(now: float) -> void:
	_queue = flow.state.enemies.filter(func(e): return e.is_alive())
	_queue.sort_custom(func(a, b): return a.speed > b.speed)
	_cur = null
	_next(now)


func done() -> bool:
	return _cur == null and _queue.is_empty() and _tele.is_empty()


func _cfg() -> Dictionary:
	return flow.state.config.get("enemy_ai", {})


func _next(now: float) -> void:
	_cur = null
	while not _queue.is_empty():
		var e = _queue.pop_front()
		if e.is_alive():
			_cur = e
			break
	if _cur == null:
		return
	_attacked = false
	if _cur.statuses.has("staggered"):
		EventBus.enemy_waited.emit(_cur)
		_stage = "wait"
		_until = now + 300.0
		return
	var intent: Dictionary = _cur.intent
	var target = _target_of(_cur, intent)
	_dest = EnemyAI.destination(_cur, target, flow.state, String(intent.get("skill", "")))
	_stage = "walk"
	_until = now + 1500.0


## 의도한 대상. 도발이 걸렸으면 도발한 아군, 대상이 쓰러졌으면 다시 고른다.
func _target_of(e, intent: Dictionary):
	var t = intent.get("target")
	var taunt = EnemyAI.pick_target(e, flow.state)
	if taunt != null and taunt.statuses.get("taunt", false):
		return taunt
	if t == null or not t.is_alive():
		return taunt
	return t


func update(delta: float, now: float) -> void:
	_resolve(now)
	if _cur == null:
		return
	if not _cur.is_alive():
		_next(now)
		return
	var st = flow.state
	match _stage:
		"walk", "retreat":
			var to: Vector2 = _dest - _cur.pos
			var step: float = _cur.move_speed * delta
			if to.length() <= step or now >= _until or _cur.statuses.has("rooted"):
				st.move(_cur, to.limit_length(step))
				if _stage == "walk":
					_act(now)
				else:
					_next(now)
			else:
				var before: Vector2 = _cur.pos
				st.move(_cur, to.normalized() * step)
				if before.distance_to(_cur.pos) < step * 0.2:
					_until = minf(_until, now + 150.0)
		"wait":
			if now >= _until and not _tele.any(func(t): return t["actor"] == _cur):
				_after(now)


func _act(now: float) -> void:
	var st = flow.state
	var e = _cur
	var id: String = e.intent.get("skill", "")
	var s: Dictionary = st.skill(id)
	_stage = "wait"
	if s.get("effect", "") == "summon":
		var cast := float(_cfg().get("cast_ms", 600))
		_until = now + cast
		EventBus.action_started.emit(e, id, [e], cast, {})
		var res: Array = st.resolve(e, id, [e])
		_spawn(String(res[0]["id"]), e.pos)
		EventBus.action_resolved.emit(e, id, res)
		return
	var target = _target_of(e, e.intent)
	if id == "" or target == null or target.pos.distance_to(e.pos) > st.reach_of(id) + 0.3:
		EventBus.enemy_waited.emit(e)
		_until = now + 250.0
		return
	var guard = null
	var center: Vector2 = e.pos
	var radius := float(s.get("area", s.get("range", 2.0)))
	if not s.has("area") and not s.get("aoe", false):
		guard = Formation.guard_for(st, e, target)
		center = (guard if guard != null else target).pos
		radius = float(_cfg().get("melee_radius", 1.25)) if st.reach_of(id) <= 2.5 else float(_cfg().get("ranged_radius", 1.0))
	st.face(e, target)
	var ms := float(e.telegraph_ms) + float(st.mods.get("telegraph_bonus_ms", 0))
	_until = now + ms + float(_cfg().get("gap_ms", 250))
	_attacked = true
	var t := {"id": _next_id, "actor": e, "skill": id, "center": center, "radius": radius, "hit_at": now + ms, "guard": guard}
	_next_id += 1
	_tele.append(t)
	EventBus.action_started.emit(e, id, [target], ms, {})
	EventBus.telegraph_started.emit(t["id"], e, center, radius, ms)


## 공격을 마친 뒤: 치고 빠지는 적은 물러나고, 아니면 다음 적.
func _after(now: float) -> void:
	if _attacked and _cur.ai == "skirmish" and _cur.retreat_dist > 0.0:
		var target = _target_of(_cur, _cur.intent)
		var away: Vector2 = (_cur.pos - target.pos).normalized() if target != null else Vector2.RIGHT
		_dest = _cur.pos + away * _cur.retreat_dist
		_stage = "retreat"
		_until = now + 1000.0
		return
	_next(now)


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
		EventBus.action_resolved.emit(e, t["skill"], res)
		EventBus.telegraph_ended.emit(t["id"])


func _spawn(enemy_id: String, near: Vector2) -> void:
	var st = flow.state
	var u = UnitFactory.build_enemy(enemy_id, DataDB.table("enemies"), st.enemies.size() + 1, st.mods)
	st.add_enemy(u, near)
	WeakPoint.assign(u, st.config, flow.rng)
	EventBus.unit_spawned.emit(u)
