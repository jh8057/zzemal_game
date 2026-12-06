extends SceneTree
## 순수 로직 테스트(화면 없음). 실행: godot --headless --path . -s res://tests/run_tests.gd

const Unit = preload("res://actors/unit.gd")
const UnitFactory = preload("res://actors/unit_factory.gd")
const Arena = preload("res://battle/logic/arena.gd")
const PhaseClock = preload("res://battle/logic/phase_clock.gd")
const WeakPoint = preload("res://battle/logic/weak_point.gd")
const Damage = preload("res://battle/logic/damage.gd")
const BattleState = preload("res://battle/logic/battle_state.gd")
const EnemyAI = preload("res://battle/logic/enemy_ai.gd")
const AllyAI = preload("res://battle/logic/ally_ai.gd")
const RelicEffects = preload("res://battle/logic/relic_effects.gd")
const Formation = preload("res://battle/logic/formation.gd")
const MapGenerator = preload("res://map/map_generator.gd")
const DungeonRun = preload("res://map/dungeon_run.gd")
const Rewards = preload("res://map/rewards.gd")
const MetaState = preload("res://hub/meta_state.gd")
const SaveSystem = preload("res://hub/save_system.gd")
const DataDBScript = preload("res://core/data_db.gd")

var _fails := 0
var _count := 0
var D := {}   # 고정 수치 테스트용: 평타 연타·진형 효과를 끈 데이터(구울 HP 55, 평타 1회 = 위력 1.0)
var R := {}   # 실제 데이터


func _init() -> void:
	for n in DataDBScript.FILES:
		R[n] = DataDBScript.load_json("res://data/%s.json" % n)
		D[n] = R[n].duplicate(true)
	for id in D["skills"]:
		D["skills"][id].erase("combo")
		D["skills"][id].erase("finisher")
	D["skills"]["shot"]["mark"] = true
	D["config"]["formation"] = {"guard_mult": 1.0, "back_dmg_mult": 1.0, "back_heal_mult": 1.0, "flank_mult": 1.0}
	D["enemies"]["ghoul"]["hp"] = 55
	test_damage()
	test_phase_clock()
	test_weak()
	test_movement()
	test_targeting_and_cooldown()
	test_status_time()
	test_dash_and_taunt()
	test_relics()
	test_enemy_ai()
	test_strike_and_guard()
	test_terrain()
	test_marks_and_barrier()
	test_combo()
	test_formation()
	test_ally_ai()
	test_summon_and_loadout()
	test_map()
	test_sight()
	test_run()
	test_meta_and_save()
	test_data_refs()
	print("\n%d checks, %d failed" % [_count, _fails])
	quit(1 if _fails > 0 else 0)


func check(cond: bool, msg: String) -> void:
	_count += 1
	if not cond:
		_fails += 1
		print("FAIL: ", msg)


func _rng(s := 1) -> RandomNumberGenerator:
	var r := RandomNumberGenerator.new()
	r.seed = s
	return r


## 상태를 만든 뒤(시작 자리 배치) 유닛을 지정한 자리로 되돌린다. real = 실제 데이터 사용.
func _state(allies: Array, enemies: Array, mods := {}, real := false):
	var keep := {}
	for u in allies + enemies:
		keep[u] = u.pos
	var T: Dictionary = R if real else D
	var st = BattleState.new(allies, enemies, T["skills"], T["config"], mods)
	for u in keep:
		u.pos = keep[u]
	return st


func _unit(id: String, table: String, ally: bool, pos: Vector2, real := false):
	var u = Unit.from_data(id, (R if real else D)[table][id], ally, 1)
	u.pos = pos
	return u


func test_damage() -> void:
	check(Damage.calc(12, 1.0, 2, 1.5) == 15, "기본 10 x1.5 = 15")
	check(Damage.calc(12, 1.0, 2, 0.0) == 0, "배율 0이면 0")
	check(Damage.calc(1, 1.0, 50, 1.0) == 1, "최소 1")


func test_phase_clock() -> void:
	var c = PhaseClock.new({"attack_ms": 5000, "danger_ms": 4000, "warn_ms": 700, "first": "attack"})
	check(c.is_attack() and c.remaining == 5000.0, "공격 시간으로 시작")
	check(not c.tick(4900.0) and c.warning(), "끝나기 직전 예고")
	check(c.tick(200.0) and c.phase == "danger" and is_equal_approx(c.remaining, 3900.0), "공격 → 회피 (넘친 시간 이월)")
	c.extend(1000.0)
	check(is_equal_approx(c.remaining, 3900.0), "회피 시간은 늘어나지 않음")
	c.tick(3900.0)
	check(c.is_attack(), "회피 → 공격")
	c.extend(1500.0)
	check(is_equal_approx(c.remaining, 6500.0), "질풍 걸음: 공격 시간 연장")
	var b = PhaseClock.new({"attack_ms": 5000}, 1000.0)
	check(b.remaining == 6000.0, "유물: 공격 시간 +1초")


func test_weak() -> void:
	var e = Unit.from_data("e", {"name": "e", "hp": 10}, false)
	e.weak_period = 2000.0
	e.weak_phase = 0.0
	check(WeakPoint.exposed(e, 100.0, 400.0) and not WeakPoint.exposed(e, 500.0, 400.0), "약점 노출 구간")
	check(WeakPoint.exposed(e, 2100.0, 400.0), "주기 반복")
	check(is_equal_approx(WeakPoint.window_ms(D["config"], {"weak_window_pct": 0.5}), 750.0), "매의 눈: 노출 시간 +50%")


func test_movement() -> void:
	var a = _unit("hero", "units", true, Vector2.ZERO)
	var b = _unit("ghoul", "enemies", false, Vector2.ZERO)
	var st = BattleState.new([a], [b], D["skills"], D["config"], {})
	check(a.pos.x < 0 and b.pos.x > 0, "시작 위치: 아군 왼쪽, 적 오른쪽")
	check(is_equal_approx(b.move_speed, 3.5 * 0.8), "적 이동 속도 = move × speed_scale")
	a.pos = Vector2(0, 0)
	b.pos = Vector2(1.5, 0)
	st.move(a, Vector2(1.2, 0))
	check(a.pos.distance_to(b.pos) >= 0.99, "다른 유닛과 겹치지 않음 (거리 %.2f)" % a.pos.distance_to(b.pos))
	check(a.facing == Vector2.RIGHT, "이동 방향을 바라봄")
	st.move(a, Vector2(-50, -50))
	check(a.pos == st.arena.min_p, "전장 경계에서 멈춤")


func test_targeting_and_cooldown() -> void:
	var hero = _unit("hero", "units", true, Vector2(0, 0))
	var archer = _unit("archer", "units", true, Vector2(-5, 0))
	var priest = _unit("priest", "units", true, Vector2(-1, 2))
	var g1 = _unit("ghoul", "enemies", false, Vector2(1.5, 0))
	var g2 = _unit("ghoul", "enemies", false, Vector2(4, 0))
	var st = _state([hero, archer, priest], [g1, g2])
	check(st.hero() == hero, "allies[0] = 주인공")
	check(st.targets_for(hero, "slash") == [g1], "근접: 사거리 안 가장 가까운 적")
	check(st.targets_for(archer, "volley").size() == 1, "화살비: 사거리 안 적 전부")
	g1.pos = Vector2(3, 0)
	check(st.use_block_reason(hero, "slash") == "사거리 밖", "근접 사거리 밖")
	g1.pos = Vector2(1.5, 0)
	var res: Array = st.resolve(hero, "slash", [g1], {g1: true})
	check(res[0]["crit"] and g1.hp == 55 - roundi(11 * 1.8), "치명타 1.8배 (실제 %d)" % (55 - g1.hp))
	st.resolve(hero, "slash", [g1], {})
	check(g1.hp == 55 - 20 - 11, "일반 피해 (실제 %d)" % (55 - g1.hp))
	st.resolve(hero, "heavy_strike", [g1])
	check(is_equal_approx(float(hero.cooldowns["heavy_strike"]), 6000.0), "처형 재사용 대기 6초")
	st.tick(2000.0)
	check(st.use_block_reason(hero, "heavy_strike") == "4.0초 뒤", "시간이 흐르면 대기 감소")
	st.tick(4000.0)
	check(not hero.cooldowns.has("heavy_strike"), "대기 끝나면 다시 사용")
	hero.hp = 40
	check(st.targets_for(priest, "heal") == [hero], "치유: HP 비율 낮은 아군")
	st.resolve(priest, "heal", [hero])
	check(hero.hp == 72, "치유 8*4=32 (실제 %d)" % hero.hp)
	st.resolve(priest, "bless", [hero])
	var hp0: int = g2.hp
	g2.pos = Vector2(1.2, 1.0)
	var r2: Array = st.resolve(hero, "slash", [g2], {})
	check(r2[0]["crit"] and hp0 - g2.hp == roundi(11 * 1.8) and not hero.statuses.has("blessed"), "축복: 다음 공격 치명타 후 소모")


func test_status_time() -> void:
	var a = _unit("hero", "units", true, Vector2(-2, 0))
	var g = _unit("ghoul", "enemies", false, Vector2(2, 0))
	var st = _state([a], [g])
	st.add_status(g, "rooted", true)
	st.move(g, Vector2(-1, 0))
	check(g.pos == Vector2(2, 0), "속박: 움직이지 못함")
	st.tick(2999.0)
	check(g.statuses.has("rooted"), "속박 3초 유지")
	st.tick(2.0)
	check(not g.statuses.has("rooted"), "3초 뒤 풀림")
	st.add_status(g, "marked", a)
	st.tick(99999.0)
	check(g.statuses.has("marked"), "표식은 시간으로 안 풀림(맞으면 소모)")


func test_dash_and_taunt() -> void:
	var hero = _unit("hero", "units", true, Vector2(-2, 0))
	var shield = _unit("shieldbearer", "units", true, Vector2(-2, 3))
	var g1 = _unit("ghoul", "enemies", false, Vector2(-0.5, 0.3))
	var g2 = _unit("ghoul", "enemies", false, Vector2(1, 3))
	var st = _state([hero, shield], [g1, g2])
	hero.facing = Vector2.RIGHT
	var path: Array = st.targets_for(hero, "dash")
	check(path == [g1], "돌진 경로의 적")
	st.resolve(hero, "dash", path)
	check(hero.pos.x > g1.pos.x and g1.hp < 55, "돌진: 적을 지나쳐 가며 벰")
	check(not st.can_use(hero, "dash"), "돌진 재사용 대기")
	var before: float = g2.pos.distance_to(shield.pos)
	st.resolve(shield, "taunt", [shield])
	check(shield.statuses.get("taunt", false) and g2.pos.distance_to(shield.pos) < before, "도발: 끌어당김")
	check(EnemyAI.pick_target(g2, st) == shield, "적은 도발한 아군을 노림")
	st.tick(4001.0)
	check(not shield.statuses.has("taunt"), "도발 4초 뒤 해제")


func test_relics() -> void:
	var mods := RelicEffects.compute(["bloodied_sigil", "ember_heart", "whetstone", "mirror_ward", "warding_bell", "quick_bones"], D["relics"])
	check(int(mods["atk"]) == 2 and is_equal_approx(float(mods["turn_time_s"]), 1.0), "유물 효과 합산")
	var member := {"uid": "hero", "class_id": "hero", "name": "", "equip": {"weapon": "rusty_blade"}}
	var u = UnitFactory.build_ally(member, D["units"], D["items"], mods, 1, -1)
	check(u.atk == 13 + 2 + 2, "장비+유물 공격력 (실제 %d)" % u.atk)
	var e = _unit("ghoul", "enemies", false, Vector2(0.5, 0))
	u.pos = Vector2(-0.5, 0)
	var st = _state([u], [e], mods)
	st.resolve(u, "slash", [e], {e: true})
	check(e.hp == 55 - roundi((17 - 2) * 2.1), "숫돌: 치명타 2.1배 (실제 %d)" % (55 - e.hp))
	st.resolve(u, "heavy_strike", [e])
	check(is_equal_approx(float(u.cooldowns["heavy_strike"]), 6000.0 * 0.85), "가벼운 뼈: 재사용 대기 -15%")
	e.hp = 55
	var hp_before: int = e.hp
	var res: Array = st.strike(e, "claw", u.pos, 1.0)
	check(int(res[0]["amount"]) == roundi((15 - 4) * 0.85), "수호의 종: 받는 피해 15%% 감소")
	check(e.hp < hp_before, "거울 결계: 근접 피해 반사")


func test_enemy_ai() -> void:
	var a = _unit("hero", "units", true, Vector2(-1, 0))
	var b = _unit("archer", "units", true, Vector2(-5, 0))
	var g = _unit("ghoul", "enemies", false, Vector2(4, 0))
	var s = _unit("skeleton", "enemies", false, Vector2(4, 2))
	var st = _state([a, b], [g, s])
	check(EnemyAI.pick_target(g, st) == a, "가장 가까운 아군을 노림")
	var fast: Vector2 = EnemyAI.step(g, st, true, 0.5)
	var slow: Vector2 = EnemyAI.step(g, st, false, 0.5)
	check(fast.x < 0 and is_equal_approx(fast.length(), g.move_speed * 0.5), "회피 시간: 제 속도로 다가감")
	check(slow.length() < fast.length() * 0.5, "공격 시간: 천천히 다가오기만")
	check(EnemyAI.choose_skill(g, st, _rng()) == "", "닿지 않으면 공격 안 함")
	g.pos = Vector2(0.2, 0)
	check(EnemyAI.choose_skill(g, st, _rng()) == "claw", "닿으면 공격 스킬")
	check(EnemyAI.step(g, st, true, 0.5) == Vector2.ZERO, "사거리 안이면 멈춤")
	s.pos = Vector2(1, 0)
	check(EnemyAI.step(s, st, true, 0.5).x > 0, "카이팅: 가까우면 물러남")
	s.pos = Vector2(4, 2)
	s.retreat_ms = 500.0
	check(EnemyAI.step(s, st, true, 0.5).x > 0, "공격 뒤 물러나기")


func test_strike_and_guard() -> void:
	var hero = _unit("hero", "units", true, Vector2(-1, 0))
	var archer = _unit("archer", "units", true, Vector2(-1, 2.5))
	var g = _unit("ghoul", "enemies", false, Vector2(1, 0))
	var st = _state([hero, archer], [g])
	var res: Array = st.strike(g, "claw", hero.pos, 1.25)
	check(res.size() == 1 and res[0]["unit"] == hero and hero.hp == hero.max_hp - (15 - 4), "예고 원 안의 아군만 맞음")
	hero.invuln_ms = 200.0
	var r2: Array = st.strike(g, "claw", hero.pos, 1.25)
	check(r2[0]["kind"] == "dodge" and hero.hp == hero.max_hp - 11, "구르기 무적 → 회피")
	hero.invuln_ms = 0.0
	hero.pos = Vector2(-3, 0)
	var r3: Array = st.strike(g, "claw", Vector2(-1, 0), 1.25)
	check(r3.is_empty(), "원 밖으로 벗어나면 안 맞음")
	check(is_equal_approx(float(g.cooldowns.get("claw", 0)), 0.0), "할퀴기: 재사용 대기 없음")


func test_terrain() -> void:
	var a = _unit("hero", "units", true, Vector2.ZERO)
	var e = _unit("ghoul", "enemies", false, Vector2(5, 0))
	var st = _state([a], [e])
	st.generate_terrain(_rng(5))
	check(st.arena.pillars.size() >= 1 and st.arena.pillars.size() <= 3, "기둥 1~3개")
	var pl: Dictionary = st.arena.pillars[0]
	a.pos = pl["pos"] + Vector2(1.5, 0)
	st.move(a, Vector2(-1.5, 0))
	check(a.pos.distance_to(pl["pos"]) >= float(pl["r"]) + 0.49, "기둥은 통과 불가")
	st.arena.hazards = [{"pos": Vector2(-3, 0), "r": 1.0}]
	a.pos = Vector2(-3, 0.2)
	st.tick(999.0)
	check(a.hp == a.max_hp, "웅덩이: 1초 전에는 피해 없음")
	st.tick(2.0)
	check(a.hp == a.max_hp - 8, "웅덩이에 1초 서 있으면 피해 8")
	st.mods["hazard_immune"] = 1
	st.tick(1000.0)
	check(a.hp == a.max_hp - 8, "불씨 장화: 웅덩이 피해 없음")


func test_marks_and_barrier() -> void:
	var hero = _unit("hero", "units", true, Vector2(-1, 0))
	var archer = _unit("archer", "units", true, Vector2(-5, 0))
	var shield = _unit("shieldbearer", "units", true, Vector2(-1, 2))
	var g = _unit("ghoul", "enemies", false, Vector2(0.5, 0))
	var st = _state([hero, archer, shield], [g])
	g.facing = Vector2.LEFT
	st.resolve(shield, "bash", [g], {g: true})
	check(g.statuses.has("staggered") and WeakPoint.exposed(g, 99999.0, 1.0), "약점 방패 치기 → 비틀거림 = 약점 계속 열림")
	st.tick(2501.0)
	check(not g.statuses.has("staggered"), "비틀거림 2.5초 뒤 풀림")
	g.hp = 55
	st.resolve(archer, "shot", [g], {})
	check(g.statuses.get("marked") == archer, "사격 → 표식")
	var before: int = g.hp
	st.resolve(hero, "slash", [g], {})
	check(before - g.hp == roundi(11 * 1.3) and not g.statuses.has("marked"), "표식: 다른 아군 피해 +30%% 후 소모")
	hero.pos = Vector2(1.6, 0)
	before = g.hp
	var r: Array = st.resolve(hero, "slash", [g], {})
	check(r[0]["back"] and before - g.hp == roundi(11 * 1.3), "배후 공격 +30%")
	hero.pos = Vector2(-0.5, 0.8)
	st.resolve(shield, "barrier", st.targets_for(shield, "barrier"))
	check(shield.statuses.has("barrier") and hero.statuses.has("barrier"), "방벽: 주변 아군")
	var dmg: Array = st.strike(g, "claw", hero.pos, 0.3)
	check(int(dmg[0]["amount"]) == roundi((15 - 4) * 0.6), "방벽: 받는 피해 40% 감소")


func test_combo() -> void:
	var hero = _unit("hero", "units", true, Vector2(0, 0), true)
	var g1 = _unit("ghoul", "enemies", false, Vector2(1.4, 0), true)
	var g2 = _unit("ghoul", "enemies", false, Vector2(0.8, 1.2), true)
	g1.facing = Vector2.LEFT
	g2.facing = Vector2(-0.6, -0.8)
	var st = _state([hero], [g1, g2], {}, true)
	var r1: Array = st.resolve(hero, "slash", [g1])
	check(int(r1[0]["combo"]) == 1 and g1.max_hp - g1.hp == roundi(13 * 0.6 - 2), "1타 0.6배 (실제 %d)" % (g1.max_hp - g1.hp))
	st.tick(1600.0)
	check(hero.combo_step == 0, "평타를 쉬면 연타 끊김(1.5초)")
	st.resolve(hero, "slash", [g1])
	st.tick(500.0)
	st.resolve(hero, "slash", [g1])
	check(st.targets_for(hero, "slash").size() == 2, "3타 마무리: 사거리 안 적 전부(휩쓸기)")
	var r3: Array = st.resolve(hero, "slash", st.targets_for(hero, "slash"))
	check(r3[0].get("finisher", false) and g2.hp < g2.max_hp and hero.combo_step == 0, "마무리 → 다시 1타부터")
	var before: int = g1.hp
	var rs: Array = st.resolve(hero, "heavy_strike", [g1])
	check(rs[0].get("chain", false) and before - g1.hp == roundi(13 * 2.2 * 1.25 - 2), "마무리 뒤 스킬 = 연계 +25%% (실제 %d)" % (before - g1.hp))
	var shield = _unit("shieldbearer", "units", true, Vector2(0, -1), true)
	var priest = _unit("priest", "units", true, Vector2(-3, 1), true)
	var g = _unit("ghoul", "enemies", false, Vector2(1.0, -1), true)
	var st2 = _state([shield, priest], [g], {}, true)
	for i in 3:
		st2.resolve(shield, "bash", [g])
	check(g.statuses.has("staggered"), "방패 치기 마무리 → 비틀거림")
	priest.hp = 50
	for i in 3:
		st2.resolve(priest, "smite", [g])
	check(priest.hp > 50, "징벌 마무리 → 가장 다친 아군 회복")


func test_formation() -> void:
	var shield = _unit("shieldbearer", "units", true, Vector2(-1, 0), true)
	var priest = _unit("priest", "units", true, Vector2(-4, 0), true)
	var archer = _unit("archer", "units", true, Vector2(-4, 3), true)
	var hero = _unit("hero", "units", true, Vector2(2, 1), true)
	var g = _unit("ghoul", "enemies", false, Vector2(2, 0), true)
	var st = _state([hero, shield, priest, archer], [g], {}, true)
	check(Formation.guard_for(st, g, priest) == shield, "방패병이 적-아군 일직선 위 → 대신 막음")
	check(Formation.guard_for(st, g, archer) == null, "일직선 밖 아군은 못 막음")
	var r: Array = st.strike(g, "claw", shield.pos, 0.5, shield)
	check(r[0]["guard"] and int(r[0]["amount"]) == roundi((15 - 7) * 0.5), "방패 막기: 피해 절반 (실제 %d)" % int(r[0]["amount"]))
	check(Formation.backline_safe(st, archer) and not Formation.backline_safe(st, shield), "후열: 적이 멀면 궁수 안전, 방패병은 전열")
	g.pos = Vector2(-4, 2.2)
	check(not Formation.backline_safe(st, archer), "적이 붙으면 후열 효과 없음")
	g.pos = Vector2(3, 0)
	g.facing = Vector2.LEFT
	hero.pos = Vector2(1.6, 0)
	shield.pos = Vector2(3, 1.4)
	var before: int = g.hp
	var rh: Array = st.resolve(hero, "slash", [g])
	check(rh[0]["flank"] and before - g.hp == roundi((13 * 0.6 - 2) * 1.2), "협공 +20%% (실제 %d)" % (before - g.hp))


func test_ally_ai() -> void:
	var hero = _unit("hero", "units", true, Vector2(-2, 0), true)
	var shield = _unit("shieldbearer", "units", true, Vector2(-4, 2), true)
	var archer = _unit("archer", "units", true, Vector2(-4, -2), true)
	var g = _unit("ghoul", "enemies", false, Vector2(3, 0), true)
	var st = _state([hero, shield, archer], [g], {}, true)
	shield.skills = ["bash", "taunt", "charge"]
	archer.skills = ["shot", "volley", "retreat"]
	var spot: Vector2 = AllyAI.desired_pos(shield, st)
	check(spot.x > hero.pos.x and absf(spot.y) < 0.1, "방패병: 주인공과 적 사이에 선다 (%s)" % [spot])
	check(AllyAI.desired_pos(archer, st).distance_to(g.pos) >= 4.4, "궁수: 적에게서 거리를 둔다")
	check(AllyAI.step(shield, st, 0.1).x > 0, "방패병은 자리로 이동")
	g.pos = Vector2(2, 0)
	check(AllyAI.choose_skill(archer, st) != "", "궁수: 사거리 안이면 공격")
	g.pos = Vector2(-1.5, 0.5)
	check(AllyAI.choose_skill(shield, st) == "taunt", "주인공 근처에 적 → 방패병 도발")


func test_summon_and_loadout() -> void:
	var a = _unit("hero", "units", true, Vector2(-4, 0))
	var c = _unit("cultist", "enemies", false, Vector2(4, 0))
	var st = _state([a], [c])
	check(EnemyAI.choose_skill(c, st, _rng()) == "summon", "광신도: 소환 우선")
	var res: Array = st.resolve(c, "summon", [c])
	check(res[0]["kind"] == "summon" and res[0]["id"] == "ghoul" and float(c.cooldowns["summon"]) == 10000.0, "소환 결과·대기 10초")
	var g = UnitFactory.build_enemy("ghoul", D["enemies"], 2, {"enemy_hp_mult": 1.5, "enemy_atk_mult": 1.2})
	check(g.max_hp == roundi(55 * 1.5) and g.atk == 18, "층 깊이 보정 (hp %d atk %d)" % [g.max_hp, g.atk])
	st.add_enemy(g, c.pos)
	check(g in st.enemies and g.move_speed > 0.0 and g.pos.distance_to(c.pos) >= 0.99, "소환된 적 합류")
	var member := {"uid": "hero", "class_id": "hero", "loadout": {"q": "whirlwind"}}
	var skills := UnitFactory.loadout_skills(member, D["units"]["hero"])
	check(skills == ["slash", "whirlwind", "dash"], "스킬 편성 반영 (%s)" % [skills])
	member["loadout"]["e"] = "nope"
	check(UnitFactory.loadout_skills(member, D["units"]["hero"])[2] == "dash", "잘못된 편성은 기본값")


func test_map() -> void:
	var cfg: Dictionary = D["config"]["map"]
	for s in 20:
		var m := MapGenerator.generate(cfg, _rng(s))
		var nodes: Dictionary = m["nodes"]
		check(nodes.size() == int(cfg["cols"]) * int(cfg["rows"]) + 1, "방 수 = 격자 + 보스")
		check(nodes["boss"]["type"] == "boss" and not nodes["boss"]["next"].is_empty(), "보스 방이 이어짐")
		check(nodes[m["start"]]["type"] == "battle" and int(nodes[m["start"]]["col"]) == 0, "시작 방은 왼쪽 열 전투")
		var ok := true
		var two_way := true
		for id in nodes:
			if MapGenerator.distance(nodes, m["start"], id) < 0:
				ok = false
			for n in nodes[id]["next"]:
				if not id in nodes[n]["next"]:
					two_way = false
		check(ok, "모든 방에 갈 수 있음 (seed %d)" % s)
		check(two_way, "복도는 양방향 (seed %d)" % s)
		var gate_rest := false
		for g in nodes["boss"]["next"]:
			gate_rest = gate_rest or nodes[g]["type"] == "rest"
		check(gate_rest, "보스 앞 모닥불")


func test_sight() -> void:
	var m := MapGenerator.generate(D["config"]["map"], _rng(5))
	var run = DungeonRun.new(m, ["hero"], {"hero": 100}, 1)
	check(run.next_choices() == [m["start"]], "입구 → 시작 방")
	var r: Dictionary = run.move_to(m["start"])
	check(r["fresh"], "처음 들어간 방")
	for n in m["nodes"][m["start"]]["next"]:
		check(run.revealed.has(n), "옆 방은 보임")
	var nxt: String = run.next_choices()[0]
	run.move_to(nxt)
	var back: Dictionary = run.move_to(m["start"])
	check(not back["fresh"], "되돌아가기: 다시 들른 방은 빈 방")


func test_run() -> void:
	var m := MapGenerator.generate(D["config"]["map"], _rng(3))
	var run = DungeonRun.new(m, ["hero"], {"hero": 100}, 1)
	var first: String = run.next_choices()[0]
	run.move_to(first)
	check(run.current == first and not run.next_choices().is_empty(), "방 이동")
	var uid: String = run.new_companion("archer", "궁수")
	run.add_member(uid, 80)
	check(run.party == ["hero", uid] and run.members[uid]["class_id"] == "archer", "던전 동료 합류")
	run.apply_battle({"hero": 50, uid: 0}, "hero")
	check(uid in run.fallen and not uid in run.party, "동료 사망 → 파티 이탈")
	var u2: String = run.new_companion("shieldbearer", "방패")
	run.add_member(u2, 130)
	run.remove_member(u2)
	check(run.party == ["hero"] and not run.members.has(u2), "동료 교대: 떠남")
	run.heal_pct(1.0)
	check(int(run.hp["hero"]) == 100, "휴식 회복 상한")
	check(Rewards.encounter_key("battle", 5) == "normal_2", "깊은 층 일반전")
	var choices := Rewards.roll_relic_choices("elite", ["whetstone"], D["relics"], D["config"]["rewards"], _rng())
	check(choices.size() == 3 and not "whetstone" in choices, "유물 후보 3개, 보유분 제외")
	var types := {}
	for s in 10:
		for n in MapGenerator.generate(D["config"]["map"], _rng(s))["nodes"].values():
			if n["type"] == "companion" and int(n["col"]) == 1:
				types[s] = true
	check(types.size() == 10, "두 번째 열에 생존자 방 보장")


func test_meta_and_save() -> void:
	var meta = MetaState.new_game(D["config"]["hub"], D["units"], _rng())
	check(meta.party == ["hero"] and meta.members.size() == 1, "새 게임: 주인공 혼자")
	check(not "priest" in MetaState.hireable(D["units"]) and "archer" in MetaState.hireable(D["units"]), "사제는 동료 후보에서 빠짐")
	var old = MetaState.new_game(D["config"]["hub"], D["units"], _rng())
	var a_uid: String = old.add_member("archer", "궁수")
	old.members[a_uid]["equip"] = {"weapon": "rusty_blade"}
	old.party = ["hero", a_uid]
	old.dismiss_companions()
	check(old.party == ["hero"] and old.members.size() == 1 and "rusty_blade" in old.inventory, "예전 저장: 거점 동료는 장비를 남기고 떠남")
	check(meta.buy("rusty_blade", 30) and meta.gold == 90, "구매")
	check(meta.equip("hero", "rusty_blade", D["items"]) and meta.inventory.is_empty(), "장착")
	var path := "user://test_save.json"
	SaveSystem.save(path, meta.to_dict())
	var back = MetaState.from_dict(SaveSystem.load_meta(path))
	check(back.gold == meta.gold and back.members.size() == meta.members.size(), "저장/불러오기 왕복")
	check(back.members["hero"]["equip"].get("weapon", "") == "rusty_blade", "장비 저장")
	SaveSystem.delete(path)


func test_data_refs() -> void:
	for table in ["units", "enemies"]:
		for id in D[table]:
			var all: Array = D[table][id].get("skills", []).duplicate()
			for key in D[table][id].get("skill_pool", {}):
				all.append_array(D[table][id]["skill_pool"][key])
			for s in all:
				check(D["skills"].has(s), "%s.%s 스킬 %s 존재" % [table, id, s])
	for id in D["skills"]:
		if D["skills"][id].has("summon"):
			check(D["enemies"].has(D["skills"][id]["summon"]), "소환 대상 %s 존재" % id)
	for key in D["encounters"]:
		for group in D["encounters"][key]:
			for e in group:
				check(D["enemies"].has(e), "encounters.%s 적 %s 존재" % [key, e])
