extends SceneTree
## 로직 단위 테스트. 실행: godot --headless --path . -s res://tests/run_tests.gd
## (노드·화면 없이 순수 로직만 검사한다.)

const Unit = preload("res://actors/unit.gd")
const UnitFactory = preload("res://actors/unit_factory.gd")
const Timeline = preload("res://battle/logic/timeline.gd")
const Arena = preload("res://battle/logic/arena.gd")
const TurnClock = preload("res://battle/logic/turn_clock.gd")
const WeakPoint = preload("res://battle/logic/weak_point.gd")
const DodgeWindow = preload("res://battle/logic/dodge_window.gd")
const Damage = preload("res://battle/logic/damage.gd")
const BattleState = preload("res://battle/logic/battle_state.gd")
const EnemyAI = preload("res://battle/logic/enemy_ai.gd")
const RelicEffects = preload("res://battle/logic/relic_effects.gd")
const MapGenerator = preload("res://map/map_generator.gd")
const DungeonRun = preload("res://map/dungeon_run.gd")
const Rewards = preload("res://map/rewards.gd")
const Formation = preload("res://battle/logic/formation.gd")
const MetaState = preload("res://hub/meta_state.gd")
const SaveSystem = preload("res://hub/save_system.gd")
const DataDBScript = preload("res://core/data_db.gd")

var _fails := 0
var _count := 0
var D := {}   # 기존 테스트용: 평타 연타·진형 효과를 끈 고정 수치(구울 HP 55, 평타 1회 = 위력 1.0)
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
	test_timeline()
	test_damage()
	test_clock_and_weak()
	test_movement()
	test_targeting_and_skills()
	test_dash_and_taunt()
	test_relics()
	test_enemy_ai()
	test_combos()
	test_terrain_and_dodge()
	test_summon_and_loadout()
	test_blood_ghoul()
	test_bloater()
	test_dodge_counter()
	test_enemy_targeting()
	test_map()
	test_sight()
	test_combo()
	test_formation()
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


func _u(id: String, speed: float, ally: bool, slot := 1, hp := 100):
	return Unit.from_data(id, {"name": id, "hp": hp, "atk": 10, "def": 2, "speed": speed, "skills": ["slash"], "telegraph_ms": 700}, ally, slot)


func _rng(s := 1) -> RandomNumberGenerator:
	var r := RandomNumberGenerator.new()
	r.seed = s
	return r


func test_timeline() -> void:
	var fast = _u("fast", 10, true)
	var slow = _u("slow", 5, false)
	var tl = Timeline.new(100)
	tl.setup([fast, slow])
	var names := []
	for u in tl.preview(6):
		names.append(u.id)
	check(names == ["fast", "fast", "slow", "fast", "fast", "slow"], "CTB 미리보기 순서: %s" % [names])
	tl.advance(fast)
	check(tl.peek_next() == fast, "동률이면 setup 순서 우선")
	fast.hp = 0
	check(tl.peek_next() == slow, "죽은 유닛은 건너뜀")


func test_damage() -> void:
	check(Damage.calc(12, 1.0, 2, 1.5) == 15, "기본 10 x1.5 = 15")
	check(Damage.calc(12, 1.0, 2, 0.0) == 0, "배율 0이면 0")
	check(Damage.calc(1, 1.0, 50, 1.0) == 1, "최소 1")


func _state(allies: Array, enemies: Array, mods := {}):
	return BattleState.new(allies, enemies, D["skills"], D["config"], mods)


func _unit(id: String, table: String, ally: bool, pos: Vector2):
	var u = Unit.from_data(id, D[table][id], ally, 1)
	u.pos = pos
	return u


func test_clock_and_weak() -> void:
	var c = TurnClock.new(5000.0)
	check(c.remaining(100.0) == 5000.0 and not c.expired(9999.0), "움직이기 전에는 시간 안 흐름")
	c.start(1000.0)
	c.start(3000.0)
	check(c.remaining(3000.0) == 3000.0, "첫 시작 시각 기준 (두 번째 start 무시)")
	check(c.expired(6000.0), "5초 뒤 만료")
	var e = _u("e", 10, false)
	e.weak_period = 2000.0
	e.weak_phase = 0.0
	check(WeakPoint.exposed(e, 100.0, 400.0) and not WeakPoint.exposed(e, 500.0, 400.0), "약점 노출 구간")
	check(WeakPoint.exposed(e, 2100.0, 400.0), "주기 반복")
	check(is_equal_approx(WeakPoint.window_ms(D["config"], {"weak_window_pct": 0.5}), 750.0), "매의 눈: 노출 시간 +50%")


func test_movement() -> void:
	var a = _unit("hero", "units", true, Vector2.ZERO)
	var b = _unit("ghoul", "enemies", false, Vector2.ZERO)
	var st = _state([a], [b])
	check(a.pos.x < 0 and b.pos.x > 0, "시작 위치: 아군 왼쪽, 적 오른쪽")
	a.pos = Vector2(0, 0)
	b.pos = Vector2(1.5, 0)
	st.move(a, Vector2(1.2, 0))
	check(a.pos.distance_to(b.pos) >= 0.99, "다른 유닛과 겹치지 않음 (거리 %.2f)" % a.pos.distance_to(b.pos))
	check(a.facing == Vector2.RIGHT, "이동 방향을 바라봄")
	st.move(a, Vector2(-50, -50))
	check(a.pos == st.arena.min_p, "전장 경계에서 멈춤")


func test_targeting_and_skills() -> void:
	var hero = _unit("hero", "units", true, Vector2.ZERO)
	var archer = _unit("archer", "units", true, Vector2.ZERO)
	var g1 = _unit("ghoul", "enemies", false, Vector2.ZERO)
	var g2 = _unit("ghoul", "enemies", false, Vector2.ZERO)
	var st = _state([hero, archer], [g1, g2])
	hero.pos = Vector2(0, 0)
	archer.pos = Vector2(-5, 0)
	g1.pos = Vector2(1.5, 0)
	g2.pos = Vector2(4, 0)
	check(st.targets_for(hero, "slash") == [g1], "근접: 사거리 안 가장 가까운 적")
	check(st.use_block_reason(archer, "shot") == "", "원거리: 6.5m 적도 사격 가능")
	check(st.targets_for(archer, "volley").size() == 1, "화살비: 사거리 안 적 전부 (g1만 7m 안)")
	g1.pos = Vector2(3, 0)
	check(st.use_block_reason(hero, "slash") == "사거리 안에 대상 없음", "근접 사거리 밖")
	g1.pos = Vector2(1.5, 0)
	var res: Array = st.resolve(hero, "slash", [g1], {g1: true})
	check(res[0]["crit"] and g1.hp == 55 - roundi(11 * 1.8), "치명타 1.8배 (실제 %d)" % (55 - g1.hp))
	check(st.action_used and not st.can_use(hero, "heavy_strike"), "한 차례에 행동 1번")
	st.resolve(hero, "slash", [g1], {})
	check(g1.hp == 55 - 20 - 11, "일반 피해 (실제 %d)" % (55 - g1.hp))
	st.begin_turn(hero)
	st.resolve(hero, "heavy_strike", [g1])
	check(int(hero.cooldowns.get("heavy_strike", 0)) == 3, "처형 쿨다운 3")
	st.begin_turn(hero)
	check(int(hero.cooldowns["heavy_strike"]) == 2 and st.use_block_reason(hero, "heavy_strike").contains("2턴"), "자기 턴마다 쿨다운 감소")
	hero.statuses["blessed"] = true  # 잿빛 망토(회피 후 축복) 유물이 거는 상태
	var hp0: int = g2.hp
	g2.pos = Vector2(1.2, 1.0)
	st.begin_turn(hero)
	var r2: Array = st.resolve(hero, "slash", [g2], {})
	check(r2[0]["crit"] and hp0 - g2.hp == roundi(11 * 1.8) and not hero.statuses.has("blessed"), "축복: 다음 공격 치명타 후 소모")


func test_dash_and_taunt() -> void:
	var hero = _unit("hero", "units", true, Vector2.ZERO)
	var shield = _unit("shieldbearer", "units", true, Vector2.ZERO)
	var g1 = _unit("ghoul", "enemies", false, Vector2.ZERO)
	var g2 = _unit("ghoul", "enemies", false, Vector2.ZERO)
	var st = _state([hero, shield], [g1, g2])
	hero.pos = Vector2(-2, 0)
	hero.facing = Vector2.RIGHT
	shield.pos = Vector2(-2, 3)
	g1.pos = Vector2(-0.5, 0.3)
	g2.pos = Vector2(5, -3)
	st.begin_turn(hero)
	st.resolve(hero, "slash", [g1])
	check(st.can_use(hero, "dash"), "공격 후에도 돌진은 추가로 가능")
	var path: Array = st.targets_for(hero, "dash")
	check(path == [g1], "돌진 경로의 적")
	st.resolve(hero, "dash", path)
	check(hero.pos.x > g1.pos.x and g1.hp < 55 - 11, "돌진: 적을 지나쳐 가며 벰 (x %.1f)" % hero.pos.x)
	check(not st.can_use(hero, "dash"), "돌진은 한 차례 1번")
	g2.pos = Vector2(1, 3)
	var before: float = g2.pos.distance_to(shield.pos)
	st.begin_turn(shield)
	st.resolve(shield, "taunt", [shield])
	check(shield.statuses.get("taunt", false) and g2.pos.distance_to(shield.pos) < before, "도발: 끌어당김")
	var plan := EnemyAI.plan(g2, st, _rng())
	check(plan["target"] == shield, "적은 도발한 아군을 노림")
	st.begin_turn(shield)
	check(not shield.statuses.has("taunt"), "자기 턴 시작 시 도발 해제")


func test_relics() -> void:
	var mods := RelicEffects.compute(["bloodied_sigil", "ember_heart", "whetstone", "mirror_ward", "warding_bell"], D["relics"])
	check(int(mods["atk"]) == 2 and is_equal_approx(float(mods["turn_time_s"]), 1.0), "유물 효과 합산")
	var member := {"uid": "hero", "class_id": "hero", "name": "", "equip": {"weapon": "rusty_blade"}}
	var u = UnitFactory.build_ally(member, D["units"], D["items"], mods, 1, -1)
	check(u.atk == 13 + 2 + 2, "장비+유물 공격력 (실제 %d)" % u.atk)
	var e = _unit("ghoul", "enemies", false, Vector2.ZERO)
	var st = _state([u], [e], mods)
	check(st.turn_time_ms() == 4000.0, "잿불 심장: 차례 시간 +1초 (3+1)")
	st.resolve(u, "slash", [e], {e: true})
	check(e.hp == 55 - roundi((17 - 2) * 2.1), "숫돌: 치명타 2.1배 (실제 %d)" % (55 - e.hp))
	var hp_before: int = e.hp
	var res: Array = st.resolve(e, "claw", [u])
	check(int(res[0]["amount"]) == roundi((15 - 4) * 0.85), "수호의 종: 받는 피해 15%% 감소")
	check(e.hp < hp_before, "거울 결계: 근접 피해 반사")
	_test_tradeoff_relics()


## 대가가 있는 유물(2026-12-11, 임시): 사신의 낫·유리 심장
func _test_tradeoff_relics() -> void:
	var mods := RelicEffects.compute(["reaper_scythe", "glass_heart"], D["relics"])
	var member := {"uid": "hero", "class_id": "hero", "name": "", "equip": {"weapon": "rusty_blade"}}
	var u = UnitFactory.build_ally(member, D["units"], D["items"], mods, 1, -1)
	check(u.atk == 13 + 2 + 5, "유리 심장: 공격력 +5 (실제 %d)" % u.atk)
	var e = _unit("ghoul", "enemies", false, Vector2.ZERO)
	var e2 = _unit("ghoul", "enemies", false, Vector2.ZERO)
	var st = _state([u], [e, e2], mods)
	check(st.turn_time_ms() == 2000.0, "사신의 낫: 차례 시간 −1초 (3−1)")
	var res: Array = st.resolve(e, "claw", [u])
	check(int(res[0]["amount"]) == roundi((15 - 4) * 1.25), "유리 심장: 받는 피해 25%% 증가 (실제 %d)" % int(res[0]["amount"]))
	# 쓰러뜨리지 못한 타격은 시간 보너스 없음
	var hit: Array = st.resolve(u, "slash", [e2], {})
	check(e2.is_alive() and RelicEffects.kill_bonus_ms(mods, hit) == 0.0, "사신의 낫: 처치 없으면 보너스 없음")
	# 같은 적이 결과에 두 번 있어도 한 번만 센다
	e.hp = 1
	e2.hp = 1
	var kill: Array = st.resolve(u, "slash", [e, e2], {})
	kill.append(kill[0])
	check(not e.is_alive() and not e2.is_alive() and RelicEffects.kill_bonus_ms(mods, kill) == 3000.0, "사신의 낫: 쓰러뜨린 적마다 +1.5초 (실제 %.0f)" % RelicEffects.kill_bonus_ms(mods, kill))
	check(RelicEffects.kill_bonus_ms({}, kill) == 0.0, "사신의 낫 없으면 처치 보너스 없음")


func test_enemy_ai() -> void:
	var a = _unit("hero", "units", true, Vector2.ZERO)
	var b = _unit("archer", "units", true, Vector2.ZERO)
	var g = _unit("ghoul", "enemies", false, Vector2.ZERO)
	var s = _unit("skeleton", "enemies", false, Vector2.ZERO)
	var st = _state([a, b], [g, s])
	a.pos = Vector2(-1, 0)
	b.pos = Vector2(-5, 0)
	g.pos = Vector2(4, 0)
	s.pos = Vector2(4, 2)
	var p := EnemyAI.plan(g, st, _rng())
	check(p["target"] == a, "가장 가까운 아군을 노림")
	check(is_equal_approx(p["dest"].distance_to(g.pos), g.move_dist), "이동 거리 한도만큼 다가감")
	var p2 := EnemyAI.plan(s, st, _rng())
	check(p2["dest"].distance_to(s.pos) < 0.5, "원거리 적은 사거리 안이면 거의 제자리")
	g.pos = Vector2(1, 0)
	var p3 := EnemyAI.plan(g, st, _rng())
	st.move(g, p3["dest"] - g.pos)
	check(st.can_use(g, p3["skill"]), "근접 적: 붙어 있으면 바로 공격 가능")
	# 의도: 아군 차례에 미리 정한 대상·스킬을 적 차례에 그대로 쓴다
	g.pos = Vector2(4, 0)
	g.intent = {}
	EnemyAI.refresh_intent(g, st, _rng())
	check(g.intent["target"] == a and g.intent["skill"] != "", "의도: 가장 가까운 아군을 미리 정함")
	b.pos = Vector2(3, 0)
	EnemyAI.refresh_intent(g, st, _rng())
	check(g.intent["target"] == a, "의도: 다른 아군이 다가와도 정한 대상 유지")
	check(EnemyAI.plan(g, st, _rng())["target"] == a, "의도: 적 차례에 정한 대상을 노림")
	b.statuses["taunt"] = true
	EnemyAI.refresh_intent(g, st, _rng())
	check(g.intent["target"] == b and EnemyAI.plan(g, st, _rng())["target"] == b, "의도: 도발은 대상을 덮어씀")
	b.statuses.erase("taunt")
	a.hp = 0
	EnemyAI.refresh_intent(g, st, _rng())
	check(g.intent["target"] == b, "의도: 대상이 죽으면 다시 고름")
	a.hp = a.max_hp
	g.intent = {"skill": g.skills[0], "target": a}
	g.cooldowns[g.skills[0]] = 1
	EnemyAI.refresh_intent(g, st, _rng())
	check(g.intent["skill"] == g.skills[0], "의도: 다음 차례 시작에 대기가 끝나는 스킬은 유지")
	g.cooldowns.erase(g.skills[0])


func test_combos() -> void:
	var hero = _unit("hero", "units", true, Vector2(-1, 0))
	var archer = _unit("archer", "units", true, Vector2(-5, 0))
	var shield = _unit("shieldbearer", "units", true, Vector2(-1, 2))
	var g = _unit("ghoul", "enemies", false, Vector2(0.5, 0))
	var st = _state([hero, archer, shield], [g])
	hero.pos = Vector2(-1, 0)
	archer.pos = Vector2(-5, 0)
	shield.pos = Vector2(-1, 2)
	g.pos = Vector2(0.5, 0)
	g.facing = Vector2.LEFT
	st.resolve(shield, "bash", [g], {})
	check(not g.statuses.has("staggered"), "방패 치기: 약점 아니면 비틀거림 없음")
	st.resolve(shield, "bash", [g], {g: true})
	check(g.statuses.has("staggered") and WeakPoint.exposed(g, 99999.0, 1.0), "약점 방패 치기 → 비틀거림 = 약점 계속 열림")
	st.begin_turn(g)
	check(not g.statuses.has("staggered"), "비틀거림은 그 적의 차례에 풀림")
	g.hp = 55
	st.resolve(archer, "shot", [g], {})
	check(g.statuses.get("marked") == archer, "사격 → 표식")
	var before: int = g.hp
	st.resolve(hero, "slash", [g], {})
	check(before - g.hp == roundi(11 * 1.3) and not g.statuses.has("marked"), "표식: 다른 아군 피해 +30%% 후 소모 (실제 %d)" % (before - g.hp))
	g.hp = 55
	hero.pos = Vector2(1.6, 0)
	before = g.hp
	var r: Array = st.resolve(hero, "slash", [g], {})
	check(r[0]["back"] and before - g.hp == roundi(11 * 1.3), "배후 공격 +30%")
	hero.pos = Vector2(-0.5, 0.8)
	st.resolve(shield, "barrier", st.targets_for(shield, "barrier"))
	check(shield.statuses.has("barrier") and hero.statuses.has("barrier"), "방벽: 주변 아군")
	var dmg: Array = st.resolve(g, "claw", [hero])
	check(int(dmg[0]["amount"]) == roundi((15 - 4) * 0.6), "방벽: 받는 피해 40% 감소")
	g.statuses["rooted"] = true
	g.pos = Vector2(0.5, 0)
	st.move(g, Vector2(-1, 0))
	check(g.pos == Vector2(0.5, 0), "속박: 움직이지 못함")
	st.end_turn(g)
	check(not g.statuses.has("rooted"), "속박은 그 적의 차례 끝에 풀림")
	archer.pos = Vector2(-0.5, 0)
	g.pos = Vector2(0.5, 0)
	st.resolve(archer, "retreat", [archer])
	check(archer.pos.distance_to(g.pos) > 3.0, "도약 후퇴: 적에게서 멀어짐")
	var res2: Array = st.resolve(hero, "haste", [hero])
	check(res2[0]["kind"] == "haste" and int(res2[0]["amount"]) == 1500, "질풍 걸음: 시간 +1.5초 결과")
	g.hp = 55
	hero.pos = Vector2(-0.5, 0.5)
	var hit: Array = st.targets_for(hero, "whirlwind")
	check(hit == [g], "회전 베기: 주변 반경 적")


func test_terrain_and_dodge() -> void:
	var a = _unit("hero", "units", true, Vector2.ZERO)
	var e = _unit("ghoul", "enemies", false, Vector2.ZERO)
	var st = _state([a], [e])
	st.generate_terrain(_rng(5))
	check(st.arena.pillars.size() >= 1 and st.arena.pillars.size() <= 3, "기둥 1~3개")
	var pl: Dictionary = st.arena.pillars[0]
	a.pos = pl["pos"] + Vector2(1.5, 0)
	st.move(a, Vector2(-1.5, 0))
	check(a.pos.distance_to(pl["pos"]) >= float(pl["r"]) + 0.49, "기둥은 통과 불가")
	st.arena.hazards = [{"pos": Vector2(-3, 0), "r": 1.0}]
	a.pos = Vector2(-3, 0.2)
	st.end_turn(a)
	check(a.hp == a.max_hp - 8, "불씨 웅덩이에서 차례 끝 → 피해 8")
	st.mods["hazard_immune"] = 1
	st.end_turn(a)
	check(a.hp == a.max_hp - 8, "불씨 장화: 웅덩이 피해 없음")
	var d = DodgeWindow.new(1000.0, 260.0, 450.0)
	check(d.press(500.0) == DodgeWindow.EARLY, "너무 이른 회피")
	check(d.press(800.0) == DodgeWindow.LOCKED, "이른 입력 뒤 잠금")
	var d2 = DodgeWindow.new(1000.0, 260.0, 450.0)
	check(d2.press(850.0) == DodgeWindow.SUCCESS and d2.succeeded(), "명중 직전 회피 성공")
	var r: Array = st.resolve(e, "claw", [a], {}, true)
	check(r[0]["kind"] == "dodge" and a.hp == a.max_hp - 8, "회피 성공 → 피해 0")


func test_summon_and_loadout() -> void:
	var a = _unit("hero", "units", true, Vector2(-4, 0))
	var c = _unit("cultist", "enemies", false, Vector2(4, 0))
	var st = _state([a], [c])
	check(EnemyAI.plan(c, st, _rng())["skill"] == "summon", "광신도: 소환 우선")
	var res: Array = st.resolve(c, "summon", [c])
	check(res[0]["kind"] == "summon" and res[0]["id"] == "ghoul", "소환 결과")
	var g = UnitFactory.build_enemy("ghoul", D["enemies"], 2, {"enemy_hp_mult": 1.5, "enemy_atk_mult": 1.2})
	check(g.max_hp == roundi(55 * 1.5) and g.atk == 18, "층 깊이 보정 (hp %d atk %d)" % [g.max_hp, g.atk])
	st.add_enemy(g, c.pos)
	check(g in st.enemies and g.next_time > 0.0 and g.pos.distance_to(c.pos) >= 0.99, "소환된 적 합류")
	a.pos = Vector2(2.5, 0)
	c.pos = Vector2(4, 0)
	c.cooldowns["summon"] = 3
	var p := EnemyAI.plan(c, st, _rng())
	check(p["dest"].x > c.pos.x, "카이팅: 가까우면 물러남")
	var w = _unit("wraith", "enemies", false, Vector2(4, 0))
	check(EnemyAI.plan(w, st, _rng())["retreat"] == 2.5, "망령: 치고 빠지기")
	var member := {"uid": "hero", "class_id": "hero", "loadout": {"q": "whirlwind"}}
	var skills := UnitFactory.loadout_skills(member, D["units"]["hero"])
	check(skills == ["slash", "whirlwind", "dash"], "스킬 편성 반영 (%s)" % [skills])
	member["loadout"]["e"] = "nope"
	check(UnitFactory.loadout_skills(member, D["units"]["hero"])[2] == "dash", "잘못된 편성은 기본값")


## 피 빠는 구울(2026-12-12, 임시): 피 빨기는 깎은 체력의 60%를 되찾는다
func test_blood_ghoul() -> void:
	var a = _unit("hero", "units", true, Vector2.ZERO)
	var bg = _unit("blood_ghoul", "enemies", false, Vector2(1, 0))
	var st = _state([a], [bg])
	bg.hp = 40
	var res: Array = st.resolve(bg, "blood_bite", [a])
	var dealt := int(res[0]["amount"])
	check(dealt > 0 and bg.hp == 40 + roundi(dealt * 0.6), "피 빨기: 깎은 %d의 60%% 회복 (체력 %d)" % [dealt, bg.hp])
	bg.hp = bg.max_hp
	st.resolve(bg, "blood_bite", [a])
	check(bg.hp == bg.max_hp, "피 빨기: 최대 체력을 넘지 않음")
	bg.hp = 40
	var hp_a: int = a.hp
	st.resolve(bg, "blood_bite", [a], {}, true)
	check(bg.hp == 40 and a.hp == hp_a, "피 빨기: 회피하면 회복도 없음")
	var hp_before: int = bg.hp
	st.resolve(bg, "claw", [a])
	check(bg.hp == hp_before, "흡혈 없는 스킬은 회복 없음")
	a.pos = Vector2(3, 0)
	bg.pos = Vector2(4, 0)
	check(EnemyAI.plan(bg, st, _rng())["retreat"] == 2.0, "피 빠는 구울: 치고 빠지기")


## 부푼 시체(2026-12-12, 임시): 쓰러지면 주변 모두에게 고정 피해, 폭발 유닛끼리 연쇄
func test_bloater() -> void:
	var a = _unit("hero", "units", true, Vector2.ZERO)
	var far = _unit("archer", "units", true, Vector2(8, 0))
	var b = _unit("bloater", "enemies", false, Vector2(1, 0))
	var g = _unit("ghoul", "enemies", false, Vector2(2, 0.5))
	var b2 = _unit("bloater", "enemies", false, Vector2(3, 0))
	var st = _state([a, far], [b, g, b2])
	for u in [[a, Vector2.ZERO], [far, Vector2(8, 0)], [b, Vector2(1, 0)], [g, Vector2(2, 0.5)], [b2, Vector2(3, 0)]]:
		u[0].pos = u[1]  # 전투 시작 배치를 덮어쓴다
	var dmg: int = b.burst_damage
	check(dmg > 0 and b.burst_radius > 0.0, "부푼 시체: 폭발 수치 읽음")
	b.hp = 1
	b2.hp = 1
	var hp_a: int = a.hp
	var hp_g: int = g.hp
	var hp_far: int = far.hp
	var res: Array = st.resolve(a, "slash", [b])
	check(not b.is_alive(), "부푼 시체: 처치")
	check(a.hp == hp_a - dmg, "폭발: 곁의 아군 %d 피해 (체력 %d)" % [dmg, a.hp])
	check(g.hp == hp_g - dmg * 2, "폭발: 곁의 적도 피해(두 폭발 모두 맞음)")
	check(far.hp == hp_far, "폭발: 반경 밖은 무사")
	check(not b2.is_alive(), "폭발: 다른 부푼 시체도 터짐(연쇄)")
	check(res.filter(func(r): return r["kind"] == "burst").size() >= 3, "폭발 결과가 행동 결과에 담김")
	var c = _unit("ghoul", "enemies", false, Vector2(1, 0))
	var st2 = _state([a], [c])
	a.pos = Vector2.ZERO
	c.pos = Vector2(1, 0)
	c.hp = 1
	hp_a = a.hp
	st2.resolve(a, "slash", [c])
	check(a.hp == hp_a, "보통 적은 쓰러져도 터지지 않음")


## 회피 반격(2026-12-12, 임시): 회피에 성공하면 헛친 적이 비틀거려 약점이 다음 차례까지 열린다
func test_dodge_counter() -> void:
	var a = _unit("hero", "units", true, Vector2.ZERO)
	var g = _unit("ghoul", "enemies", false, Vector2(1, 0))
	var st = _state([a], [g])
	st.resolve(g, "claw", [a], {}, true)
	check(g.statuses.has("staggered"), "회피 성공: 헛친 적이 비틀거림")
	g.weak_phase = 0.0
	g.weak_period = 2000.0
	check(WeakPoint.exposed(g, 1000.0, 420.0), "비틀거리는 동안 약점이 늘 열림")
	var g2 = _unit("ghoul", "enemies", false, Vector2(1, 0))
	var st2 = _state([a], [g2])
	st2.resolve(g2, "claw", [a])
	check(not g2.statuses.has("staggered"), "맞으면 비틀거림 없음")
	var cfg: Dictionary = D["config"].duplicate(true)
	cfg["dodge"]["counter_stagger"] = false
	var g3 = _unit("ghoul", "enemies", false, Vector2(1, 0))
	var st3 = BattleState.new([a], [g3], D["skills"], cfg, {})
	st3.resolve(g3, "claw", [a], {}, true)
	check(not g3.statuses.has("staggered"), "설정을 끄면 반격 없음")


func test_enemy_targeting() -> void:
	var hero = _unit("hero", "units", true, Vector2.ZERO)
	var shield = _unit("shieldbearer", "units", true, Vector2.ZERO)
	var archer = _unit("archer", "units", true, Vector2.ZERO)
	var g = _unit("ghoul", "enemies", false, Vector2.ZERO)
	var st = _state([hero, shield, archer], [g])
	g.pos = Vector2(4, 0)
	hero.pos = Vector2(2, 2)
	archer.pos = Vector2(-3, -2)
	shield.pos = Vector2(-2, 2.5)
	check(EnemyAI.plan(g, st, _rng())["target"] == hero, "가장 가까운 아군을 노림")
	shield.pos = Vector2(0.5, -0.9)
	check(EnemyAI.is_covered(g, archer, st), "적-궁수 일직선 위 방패병 = 엄호")
	shield.statuses["taunt"] = true
	check(EnemyAI.plan(g, st, _rng())["target"] == shield, "도발이 가장 우선")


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


## 상태를 만든 뒤(시작 자리 배치) 유닛을 원래 지정한 자리로 되돌린다.
func _rstate(allies: Array, enemies: Array):
	var keep := {}
	for u in allies + enemies:
		keep[u] = u.pos
	var st = BattleState.new(allies, enemies, R["skills"], R["config"], {})
	for u in keep:
		u.pos = keep[u]
	return st


func _runit(id: String, table: String, ally: bool, pos: Vector2):
	var u = Unit.from_data(id, R[table][id], ally, 1)
	u.pos = pos
	return u


func test_combo() -> void:
	var hero = _runit("hero", "units", true, Vector2(0, 0))
	var g1 = _runit("ghoul", "enemies", false, Vector2(1.4, 0))
	var g2 = _runit("ghoul", "enemies", false, Vector2(0.8, 1.2))
	g1.facing = Vector2.LEFT
	g2.facing = Vector2(-0.6, -0.8)
	var st = _rstate([hero], [g1, g2])
	st.begin_turn(hero)
	check(st.targets_for(hero, "slash") == [g2] or st.targets_for(hero, "slash") == [g1], "1타: 단일 대상")
	var r1: Array = st.resolve(hero, "slash", [g1])
	check(int(r1[0]["combo"]) == 1 and g1.max_hp - g1.hp == roundi(13 * 0.6 - 2), "1타 0.6배 (실제 %d)" % (g1.max_hp - g1.hp))
	check(not st.action_used and st.can_use(hero, "heavy_strike"), "평타는 스킬 행동권을 쓰지 않음")
	st.resolve(hero, "slash", [g1])
	check(st.targets_for(hero, "slash").size() == 2, "3타 마무리: 사거리 안 적 전부(휩쓸기)")
	var r3: Array = st.resolve(hero, "slash", st.targets_for(hero, "slash"))
	check(r3[0].get("finisher", false) and g2.hp < g2.max_hp, "마무리 타 결과·두 번째 적도 맞음")
	check(st.use_block_reason(hero, "slash") == "연타를 다 씀", "한 차례 3타까지")
	var before: int = g1.hp
	var rs: Array = st.resolve(hero, "heavy_strike", [g1])
	check(rs[0].get("chain", false) and before - g1.hp == roundi(13 * 2.2 * 1.25 - 2), "연타 뒤 스킬 = 연계 +25%% (실제 %d)" % (before - g1.hp))
	st.begin_turn(hero)
	check(st.combo == 0 and st.can_use(hero, "slash"), "차례가 바뀌면 연타 초기화")
	var shield = _runit("shieldbearer", "units", true, Vector2(0, -1))
	var g = _runit("ghoul", "enemies", false, Vector2(1.0, -1))
	var st2 = _rstate([shield], [g])
	for i in 3:
		st2.resolve(shield, "bash", [g])
	check(g.statuses.has("staggered"), "방패 치기 마무리 → 비틀거림")


func test_formation() -> void:
	var shield = _runit("shieldbearer", "units", true, Vector2(-1, 0))
	var archer = _runit("archer", "units", true, Vector2(-4, 0))
	var hero = _runit("hero", "units", true, Vector2(2, 1))
	var g = _runit("ghoul", "enemies", false, Vector2(2, 0))
	var st = _rstate([shield, archer, hero], [g])
	check(Formation.guard_for(st, g, archer) == shield, "방패병이 적-궁수 일직선 위 → 대신 막음")
	archer.pos = Vector2(-4, 3)
	check(Formation.guard_for(st, g, archer) == null, "일직선 밖 아군은 못 막음")
	archer.pos = Vector2(-4, 0)
	st.guard_hits = {shield: true}
	var r: Array = st.resolve(g, "claw", [shield])
	check(r[0]["guard"] and int(r[0]["amount"]) == roundi((15 - 7) * 0.5), "방패 막기: 피해 절반 (실제 %d)" % int(r[0]["amount"]))
	st.guard_hits = {}
	check(Formation.backline_safe(st, archer) and not Formation.backline_safe(st, shield), "후열: 적이 멀면 궁수 안전, 방패병은 전열")
	g.pos = Vector2(-3, 0.5)
	check(not Formation.backline_safe(st, archer), "적이 붙으면 후열 효과 없음")
	g.pos = Vector2(3, 0)
	g.facing = Vector2.LEFT
	hero.pos = Vector2(1.6, 0)
	shield.pos = Vector2(3, 1.4)
	var before: int = g.hp
	var rh: Array = st.resolve(hero, "slash", [g])
	check(rh[0]["flank"] and before - g.hp == roundi((13 * 0.6 - 2) * 1.2), "협공: 다른 아군이 대상 옆 → +20%% (실제 %d)" % (before - g.hp))


func test_run() -> void:
	var m := MapGenerator.generate(D["config"]["map"], _rng(3))
	var run = DungeonRun.new(m, ["hero", "m1", "m2"], {"hero": 100, "m1": 80, "m2": 60}, 1)
	var first: String = run.next_choices()[0]
	run.move_to(first)
	check(run.current == first and not run.next_choices().is_empty(), "노드 이동")
	run.apply_battle({"hero": 0, "m1": 0, "m2": 30}, "hero")
	check(int(run.hp["hero"]) == 1, "주인공은 승리 시 1HP로 일어남")
	check("m1" in run.fallen and not "m1" in run.party, "동료 사망 → 파티 이탈")
	run.heal_pct(0.5)
	check(int(run.hp["m2"]) == 60, "휴식 회복 상한")
	check(Rewards.encounter_key("battle", 5) == "normal_2", "깊은 층 일반전")
	var choices := Rewards.roll_relic_choices("elite", ["whetstone"], D["relics"], D["config"]["rewards"], _rng())
	check(choices.size() == 3 and not "whetstone" in choices, "유물 후보 3개, 보유분 제외")


func test_meta_and_save() -> void:
	var meta = MetaState.new_game(D["config"]["hub"], D["units"], _rng())
	check(meta.party.size() == 2 and meta.party[0] == "hero", "시작 파티 2명")
	check(not "priest" in MetaState.hireable(D["units"]) and "archer" in MetaState.hireable(D["units"]), "사제는 고용 후보에 없음")
	var old = MetaState.new_game(D["config"]["hub"], D["units"], _rng())
	var p_uid: String = old.add_member("priest", "옛 사제")
	var a_uid: String = old.add_member("archer", "궁수")
	old.inventory.append("padded_coat")
	old.equip(p_uid, "padded_coat", D["items"])
	old.party = ["hero", p_uid, a_uid]
	old.sanitize_party(D["units"], 2)
	check(old.party == ["hero", a_uid] and not old.members.has(p_uid), "예전 저장: 없어진 사제는 명단에서 빠짐 (%s)" % [old.party])
	check("padded_coat" in old.inventory, "예전 저장: 사제 장비는 창고로")
	check(meta.buy("rusty_blade", 30) and meta.gold == 90, "구매")
	check(meta.equip("hero", "rusty_blade", D["items"]) and meta.inventory.is_empty(), "장착")
	var uid: String = meta.party[1]
	meta.buy("padded_coat", 30)
	meta.equip(uid, "padded_coat", D["items"])
	meta.bury(uid, 1, "3층")
	check(not meta.members.has(uid) and "padded_coat" in meta.inventory, "영구사망: 장비 회수")
	check(meta.graveyard.size() == 1, "묘지 기록")
	check(meta.hire("archer", "에린", 70) == "" , "골드 부족이면 고용 실패")
	var path := "user://test_save.json"
	SaveSystem.save(path, meta.to_dict())
	var back = MetaState.from_dict(SaveSystem.load_meta(path))
	check(back.gold == meta.gold and back.members.size() == meta.members.size() and back.graveyard.size() == 1, "저장/불러오기 왕복")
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
