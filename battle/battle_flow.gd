extends Node
## 전투 진행(라운드제 + 빛). 내 턴(흰 빛) ↔ 적 턴(붉은 빛)을 번갈아 한다.
## 내 턴: 처음 움직이거나 행동할 때까지 시간이 멈춰 있고(적 의도를 보고 계획), 그 뒤 turn.player_ms 동안
##   주인공(allies[0])만 조작: 이동 move_*, 평타 confirm(연타), 스킬 skill_1·skill_2, end_turn으로 일찍 끝내기. 동료는 ally_ai.
##   시간이 끝날 때 명중 전인 행동은 무산.
## 적 턴: enemy_director가 적을 속도 순으로 한 명씩 움직여 의도를 실행. 나는 이동·구르기(dodge)만.
## 화면 노드는 참조하지 않고 EventBus로만 알린다.

const EnemyAI = preload("res://battle/logic/enemy_ai.gd")
const WeakPoint = preload("res://battle/logic/weak_point.gd")
const AllyAI = preload("res://battle/logic/ally_ai.gd")
const EnemyDirector = preload("res://battle/enemy_director.gd")

const SKILL_ACTIONS := ["confirm", "skill_1", "skill_2"]
const DODGE_KEY := "dodge"     # 구르기 재사용 대기를 unit.cooldowns에 이 이름으로 둔다

var state
var hero
var turn := "wait"             # wait(내 턴, 시간 멈춤) / player(내 턴 진행) / enemy(적 턴)
var time_left := 0.0
var time_total := 0.0
var rng := RandomNumberGenerator.new()
var started := false
var ended := false
var enemies_ai
var _actions := {}             # unit → {skill, targets, crits, impact_at}
var _queued := ""
var _queued_at := 0.0
var _dash_dir := Vector2.ZERO
var _dash_ms := 0.0
var _weak_window := 500.0
var _weak_warn := 350.0


func setup(battle_state) -> void:
	state = battle_state
	rng.randomize()
	state.generate_terrain(rng)
	for e in state.enemies:
		WeakPoint.assign(e, state.config, rng)
	_weak_window = WeakPoint.window_ms(state.config, state.mods)
	_weak_warn = float(state.config.get("weak", {}).get("warn_ms", 350))
	hero = state.hero()
	enemies_ai = EnemyDirector.new(self)
	state.unit_damaged.connect(func(u, a, c): EventBus.unit_damaged.emit(u, a, c))
	state.unit_healed.connect(func(u, a): EventBus.unit_healed.emit(u, a))
	state.unit_died.connect(func(u): EventBus.unit_died.emit(u))
	state.status_changed.connect(func(u): EventBus.status_changed.emit(u))


func start() -> void:
	EventBus.battle_started.emit(state.allies, state.enemies)
	started = true
	_begin_player_turn()


func now_ms() -> float:
	return float(Time.get_ticks_msec())


func can_attack() -> bool:
	return started and not ended and turn != "enemy"


## 화면용 약점 상태: 0 닫힘 / 1 곧 열림 / 2 열림. 내 턴 + 주인공 평타 사거리 근처의 적만.
func weak_state(u) -> int:
	if u.is_ally or not u.is_alive() or not can_attack() or hero == null or u.pos.distance_to(hero.pos) > attack_range(hero) + 0.5:
		return 0
	return WeakPoint.state(u, now_ms(), _weak_window, _weak_warn)


func attack_range(u) -> float:
	return state.reach_of(u.skills[0]) if not u.skills.is_empty() else 1.8


## 구르기 남은 재사용 대기(ms). 0이면 바로 쓸 수 있다.
func dodge_wait() -> float:
	return float(hero.cooldowns.get(DODGE_KEY, 0))


func _physics_process(delta: float) -> void:
	if not started or ended:
		return
	var ms := delta * 1000.0
	var now := now_ms()
	if turn == "wait":
		EventBus.phase_time.emit("wait", time_total, time_total)
		if Input.get_vector("move_left", "move_right", "move_up", "move_down").length() > 0.1:
			_start_clock()
		else:
			return
	state.tick(ms)
	if turn == "player":
		time_left -= ms
		EventBus.phase_time.emit("attack", time_left, time_total)
		if time_left <= 0.0:
			_end_player_turn()
	elif turn == "enemy":
		enemies_ai.update(delta, now)
		EventBus.phase_time.emit("danger", float(enemies_ai.left()), float(maxi(1, state.alive_count(state.enemies))))
		if enemies_ai.done():
			_begin_player_turn()
	_move_hero(delta)
	_update_actions(now)
	_companions(delta)
	var result = state.outcome()
	if result != null:
		ended = true
		EventBus.battle_ended.emit(result)


# --- 턴 ---

## 내 턴 시작: 적 의도를 새로 정하고, 움직이기 전까지 시간을 멈춘다.
func _begin_player_turn() -> void:
	turn = "wait"
	_queued = ""
	time_total = float(state.config.get("turn", {}).get("player_ms", 4000)) + float(state.mods.get("turn_time_s", 0)) * 1000.0
	time_left = time_total
	for e in state.enemies:
		if e.is_alive():
			e.intent = EnemyAI.plan_intent(e, state, rng)
	EventBus.intents_changed.emit()
	EventBus.phase_changed.emit("attack", time_total)


func _start_clock() -> void:
	if turn == "wait":
		turn = "player"


## 내 턴 끝(시간 끝 또는 end_turn): 명중 전 행동은 무산, 적 턴 시작.
func end_player_turn() -> void:
	if turn == "wait" or turn == "player":
		_end_player_turn()


func _end_player_turn() -> void:
	for u in _actions.keys():
		EventBus.action_cancelled.emit(u, "시간 초과")
	_actions.clear()
	_queued = ""
	turn = "enemy"
	EventBus.phase_changed.emit("danger", 0.0)
	enemies_ai.begin(now_ms())


# --- 주인공 ---

func _move_hero(delta: float) -> void:
	if not hero.is_alive():
		return
	if _dash_ms > 0.0:
		_dash_ms -= delta * 1000.0
		var d: Dictionary = state.config.get("dodge", {})
		var speed := float(d.get("dist", 2.4)) / (float(d.get("dash_ms", 170)) / 1000.0)
		state.move(hero, _dash_dir * speed * delta)
		return
	if _actions.has(hero):
		return
	var dir := Input.get_vector("move_left", "move_right", "move_up", "move_down")
	if dir.length() > 0.1:
		state.move(hero, dir * hero.move_speed * delta)


func _unhandled_input(event: InputEvent) -> void:
	if not started or ended or event.is_echo():
		return
	if event.is_action_pressed("dodge"):
		get_viewport().set_input_as_handled()
		dodge()
		return
	if event.is_action_pressed("end_turn"):
		get_viewport().set_input_as_handled()
		end_player_turn()
		return
	for i in SKILL_ACTIONS.size():
		if event.is_action_pressed(SKILL_ACTIONS[i]):
			get_viewport().set_input_as_handled()
			if i < hero.skills.size():
				request_skill(hero.skills[i])
			return


## 주인공 스킬 입력. 회피 시간이면 막고, 행동 중이면 잠깐 맡아 뒀다가(입력 버퍼) 끝나는 대로 쓴다.
func request_skill(skill_id: String) -> void:
	if not can_attack():
		EventBus.action_denied.emit(hero, "적 턴 · 피하기만!")
		return
	if not state.can_use(hero, skill_id) and not (hero.busy_ms > 0.0 or _actions.has(hero)):
		EventBus.action_denied.emit(hero, state.use_block_reason(hero, skill_id))
		return
	_start_clock()
	if hero.busy_ms > 0.0 or _actions.has(hero) or _dash_ms > 0.0:
		_queued = skill_id
		_queued_at = now_ms()
		return
	use_skill(hero, skill_id)


## 구르기: 입력 방향(없으면 바라보는 방향)으로 짧게 돌진, 그동안 무적. 하던 공격은 취소된다.
func dodge() -> void:
	if not hero.is_alive() or hero.statuses.has("rooted") or dodge_wait() > 0.0:
		return
	_start_clock()
	var d: Dictionary = state.config.get("dodge", {})
	var dir := Input.get_vector("move_left", "move_right", "move_up", "move_down")
	_dash_dir = dir.normalized() if dir.length() > 0.1 else hero.facing
	_dash_ms = float(d.get("dash_ms", 170))
	hero.invuln_ms = float(d.get("iframe_ms", 380))
	hero.cooldowns[DODGE_KEY] = float(d.get("cooldown_ms", 900))
	hero.busy_ms = 0.0
	_queued = ""
	if _actions.erase(hero):
		EventBus.action_cancelled.emit(hero, "구르기")
	EventBus.dashed.emit(hero)


## 스킬 사용 시작(주인공·동료 공통). 약점 판정은 시작 순간 기준.
func use_skill(u, skill_id: String) -> bool:
	var reason: String = state.use_block_reason(u, skill_id)
	if reason != "":
		if u == hero:
			EventBus.action_denied.emit(u, reason)
		return false
	var now := now_ms()
	var targets: Array = state.targets_for(u, skill_id)
	var crits := _weak_crits(targets, now)
	var s: Dictionary = state.skill(skill_id)
	if not targets.is_empty() and targets[0] != u and not s.has("dash") and not s.has("area"):
		state.face(u, targets[0])
	var windup := float(s.get("windup_ms", 300))
	u.busy_ms = windup + float(s.get("recover_ms", 250))
	_actions[u] = {"skill": skill_id, "targets": targets, "crits": crits, "impact_at": now + windup}
	EventBus.action_started.emit(u, skill_id, targets, windup, crits)
	return true


func _weak_crits(targets: Array, now: float) -> Dictionary:
	var out := {}
	for t in targets:
		if not t.is_ally and WeakPoint.exposed(t, now, _weak_window):
			out[t] = true
	return out


func _update_actions(now: float) -> void:
	for u in _actions.keys():
		if not u.is_alive():
			_actions.erase(u)
		elif now >= float(_actions[u]["impact_at"]):
			var a: Dictionary = _actions[u]
			_actions.erase(u)
			_impact(u, a, now)
	if _queued != "" and hero.busy_ms <= 0.0 and not _actions.has(hero) and _dash_ms <= 0.0:
		var id := _queued
		_queued = ""
		if now - _queued_at < float(state.config.get("combo", {}).get("buffer_ms", 250)) + 400.0 and can_attack():
			use_skill(hero, id)


func _impact(u, a: Dictionary, now: float) -> void:
	var skill_id: String = a["skill"]
	var targets: Array = a["targets"]
	var crits: Dictionary = a["crits"]
	if state.skill(skill_id).has("dash"):
		targets = state.targets_for(u, skill_id)
		crits.merge(_weak_crits(targets, now))
	var results: Array = state.resolve(u, skill_id, targets, crits)
	for r in results:
		if r["kind"] == "haste":
			_extend(float(r["amount"]))
	var crit_ms := float(state.mods.get("crit_time_ms", 0))
	if crit_ms > 0 and results.any(func(r): return r.get("crit", false) and r["kind"] == "damage"):
		_extend(crit_ms)
	EventBus.action_resolved.emit(u, skill_id, results)
	EventBus.skills_changed.emit(u)


func _extend(ms: float) -> void:
	if turn == "player":
		time_left += ms
		time_total += ms
		EventBus.phase_extended.emit(ms)


# --- 동료 ---

func _companions(delta: float) -> void:
	for u in state.allies.slice(1):
		if not u.is_alive() or _actions.has(u):
			continue
		state.move(u, AllyAI.step(u, state, delta))
		if turn == "player" and u.busy_ms <= 0.0:
			var foe = AllyAI.nearest_enemy(u, state)
			if foe != null:
				state.face(u, foe)
			var id: String = AllyAI.choose_skill(u, state)
			if id != "":
				use_skill(u, id)
