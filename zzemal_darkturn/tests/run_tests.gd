extends SceneTree
## 로직 단위 테스트. 실행: godot --headless --path . -s res://tests/run_tests.gd
## (노드·화면 없이 순수 로직만 검사한다.) 전투는 2026-12-13 순수 턴제 + 타이밍 고리 기준.

const Unit = preload("res://actors/unit.gd")
const UnitFactory = preload("res://actors/unit_factory.gd")
const Timeline = preload("res://battle/logic/timeline.gd")
const TimingRing = preload("res://battle/logic/timing_ring.gd")
const Ambush = preload("res://battle/logic/ambush.gd")
const Damage = preload("res://battle/logic/damage.gd")
const BattleState = preload("res://battle/logic/battle_state.gd")
const Forge = preload("res://battle/logic/forge.gd")
const EnemyAI = preload("res://battle/logic/enemy_ai.gd")
const RelicEffects = preload("res://battle/logic/relic_effects.gd")
const FX = preload("res://battle/logic/skill_effects.gd")
const AttackPreview = preload("res://battle/logic/attack_preview.gd")
const MapGenerator = preload("res://map/map_generator.gd")
const DungeonRun = preload("res://map/dungeon_run.gd")
const Dungeons = preload("res://map/dungeons.gd")
const Tide = preload("res://battle/logic/tide.gd")
const Rewards = preload("res://map/rewards.gd")
const MetaState = preload("res://hub/meta_state.gd")
const SaveSystem = preload("res://hub/save_system.gd")
const DataDBScript = preload("res://core/data_db.gd")

var _fails := 0
var _count := 0
var D := {}   # 기존 테스트용: 평타 연타를 끈 고정 수치(구울 HP 55, 평타 1회 = 위력 1.0)
var R := {}   # 실제 데이터


func _init() -> void:
	for n in DataDBScript.FILES:
		R[n] = DataDBScript.load_json("res://data/%s.json" % n)
		D[n] = R[n].duplicate(true)
	for id in D["skills"]:
		D["skills"][id].erase("combo")
		D["skills"][id].erase("finisher")
	D["enemies"]["ghoul"]["hp"] = 55
	test_timeline()
	test_damage()
	test_timing_ring()
	test_slots_and_targets()
	test_resolve_and_status()
	test_haste_and_cooldown()
	test_relics()
	test_enemy_ai()
	test_enrage()
	test_weeping_queen()
	test_ambush()
	test_summon_and_loadout()
	test_combo()
	test_weapon_attacks()
	test_blood_ghoul()
	test_bloater()
	test_bell_warden()
	test_preview_hit()
	test_attack_preview()
	test_map()
	test_sight()
	test_run()
	test_meta_and_save()
	test_forge()
	test_dungeons()
	test_tide()
	test_data_refs()
	print("%d checks, %d failed" % [_count, _fails])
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


func _unit(id: String, table: String, ally: bool):
	return Unit.from_data(id, D[table][id], ally, 1)


func test_timing_ring() -> void:
	var r = TimingRing.new(0.0, 800.0, 70.0, 160.0)
	check(not r.finished(500.0) and r.press(790.0) == TimingRing.PERFECT, "겹치는 순간 = 완벽")
	check(r.press(800.0) == TimingRing.PERFECT, "한 번 판정하면 바뀌지 않음")
	var g = TimingRing.new(0.0, 800.0, 70.0, 160.0)
	check(g.press(920.0) == TimingRing.GOOD, "조금 늦으면 좋음")
	var e = TimingRing.new(0.0, 800.0, 70.0, 160.0)
	check(e.press(300.0) == TimingRing.MISS, "너무 이르면 빗나감")
	var n = TimingRing.new(0.0, 800.0, 70.0, 160.0)
	check(not n.finished(950.0) and n.finished(961.0) and n.result == TimingRing.MISS, "안 누르면 빗나감으로 끝남")
	check([r.lean(), g.lean(), e.lean(), n.lean()] == ["", "late", "early", "late"], "어긋난 쪽: 완벽은 없음, 늦음, 이름, 안 누르면 늦음")
	var early = TimingRing.new(0.0, 800.0, 70.0, 160.0)
	check(early.lean() == "" and early.press(700.0) == TimingRing.GOOD and early.lean() == "early" and early.offset_ms == -100.0, "어긋난 쪽: 판정 전에는 없음, 조금 이른 좋음은 빨랐다")
	var w = TimingRing.from_config(0.0, D["config"], {"timing_window_pct": 0.5, "ring_slow_ms": 200}, _rng())
	check(is_equal_approx(w.perfect_ms, 105.0) and w.hit_ms >= 820.0, "매의 눈 +50%%·모래시계 +0.2초 (%.0f, %.0f)" % [w.perfect_ms, w.hit_ms])
	check(TimingRing.power_mult("miss", D["config"], {}) == 0.5 and TimingRing.power_mult("miss", D["config"], {"miss_forgive": 1}) == 1.0, "빗나감 절반, 사냥꾼의 맥박이면 보통")


func test_slots_and_targets() -> void:
	var a = _unit("hero", "units", true)
	var b = _unit("archer", "units", true)
	var g1 = _unit("ghoul", "enemies", false)
	var g2 = _unit("ghoul", "enemies", false)
	var g3 = _unit("skeleton", "enemies", false)
	var st = _state([a, b], [g1, g2, g3])
	check(a.pos.x < 0 and g1.pos.x > 0 and a.pos != b.pos and g1.pos != g2.pos and g2.pos != g3.pos, "고정 자리: 아군 왼쪽, 적 오른쪽, 겹치지 않음")
	check(st.targets_for(a, "slash", g2) == [g2], "고른 대상(focus)을 친다")
	check(st.targets_for(a, "slash") == [g1], "고른 대상이 없으면 첫 번째 적")
	check(st.targets_for(a, "whirlwind", g2).size() == 3, "aoe = 적 전부")
	var pierce: Array = st.targets_for(a, "dash", g3)
	check(pierce.size() == 2 and pierce[0] == g3, "관통 = 고른 적 + 하나 더")
	check(st.targets_for(a, "barrier").size() == 2 and st.targets_for(a, "guard") == [a], "방벽 = 아군 전원, 방어 = 자신")
	g2.statuses["taunt"] = true
	check(st.targets_for(a, "slash", g3) == [g2], "적이 도발하면 도발이 우선")
	g2.statuses.erase("taunt")
	g1.hp = 0
	check(st.targets_for(a, "whirlwind").size() == 2 and st.targets_for(a, "slash", g1) == [g2], "죽은 적은 대상에서 빠짐")
	var g4 = _unit("wraith", "enemies", false)
	st.add_enemy(g4)
	check(g4.pos == g1.pos and g4 in st.enemies and g4.next_time > 0.0, "합류한 적은 빈 자리(쓰러진 적 자리)에 선다")


func test_resolve_and_status() -> void:
	var a = _unit("hero", "units", true)
	var g = _unit("ghoul", "enemies", false)
	var st = _state([a], [g])
	st.resolve(a, "slash", [g], {}, TimingRing.GOOD)
	check(g.max_hp - g.hp == 13 - 2, "좋음 = 기본 피해 11 (실제 %d)" % (g.max_hp - g.hp))
	g.hp = g.max_hp
	st.resolve(a, "slash", [g], {}, TimingRing.MISS)
	check(g.max_hp - g.hp == roundi(11 * 0.5), "빗나감 = 절반 (실제 %d)" % (g.max_hp - g.hp))
	g.hp = g.max_hp
	st.resolve(a, "slash", [g], {g: true}, TimingRing.PERFECT)
	check(g.max_hp - g.hp == roundi(11 * 1.8), "완벽 = 치명타 1.8배 (실제 %d)" % (g.max_hp - g.hp))
	g.hp = g.max_hp
	g.statuses["staggered"] = true
	st.resolve(a, "slash", [g], {}, TimingRing.GOOD)
	check(g.max_hp - g.hp == roundi(11 * 1.3), "비틀거림 = 받는 피해 +30%% (실제 %d)" % (g.max_hp - g.hp))
	st.resolve(a, "guard", [a])
	var r: Array = st.resolve(g, "claw", [a])
	check(a.statuses.has("guard") and int(r[0]["amount"]) == roundi((15 - 4) * 0.5) and r[0]["guard"], "방어 = 받는 피해 절반 (실제 %d)" % int(r[0]["amount"]))
	st.begin_turn(a)
	check(not a.statuses.has("guard"), "방어는 자기 차례 시작에 풀림")
	st.resolve(a, "retreat", [a])
	var hp: int = a.hp
	var rd: Array = st.resolve(g, "claw", [a])
	check(rd[0]["kind"] == "dodge" and a.hp == hp and not a.statuses.has("evade"), "그림자 숨기: 다음 공격 한 번 회피")
	st.resolve(a, "barrier", [a])
	var rb: Array = st.resolve(g, "claw", [a])
	check(int(rb[0]["amount"]) == roundi(11 * 0.6), "방벽 = 피해 40%% 감소")
	var b = _unit("archer", "units", true)
	var st2 = _state([a, b], [g])
	st2.resolve(b, "shot", [g])
	g.statuses.erase("staggered")
	g.statuses["marked"] = b
	var before: int = g.hp
	st2.resolve(a, "slash", [g], {}, TimingRing.GOOD)
	check(before - g.hp == roundi(11 * 1.3) and not g.statuses.has("marked"), "표식: 다른 아군의 다음 공격 +30%%")


func test_haste_and_cooldown() -> void:
	var a = _unit("hero", "units", true)
	var g = _unit("ghoul", "enemies", false)
	var st = _state([a], [g])
	var t0: float = a.next_time
	st.begin_turn(a)
	st.resolve(a, "haste", [a])
	st.end_turn(a)
	check(is_equal_approx(a.next_time - t0, 10.0 * 0.35), "질풍 걸음: 다음 차례까지 35%%만 (실제 %.2f)" % (a.next_time - t0))
	check(st.use_block_reason(a, "haste") == "3턴 뒤 사용 가능", "쓰고 나면 재사용 대기")
	st.begin_turn(a)
	check(int(a.cooldowns["haste"]) == 2, "자기 차례마다 대기 1 감소")
	st.begin_turn(a)
	check(st.cost_mult == 1.0, "차례가 바뀌면 간격 배율 초기화")


func test_relics() -> void:
	var mods := RelicEffects.compute(["bloodied_sigil", "ember_heart", "whetstone", "mirror_ward", "warding_bell"], D["relics"])
	check(int(mods["atk"]) == 2 and int(mods["first_strike"]) == 1, "유물 효과 합산")
	var member := {"uid": "hero", "class_id": "hero", "name": "", "equip": {"weapon": "rusty_blade"}}
	var u = UnitFactory.build_ally(member, D["units"], D["items"], mods, 1, -1)
	check(u.atk == 13 + 2 + 2, "장비+유물 공격력 (실제 %d)" % u.atk)
	var e = _unit("ghoul", "enemies", false)
	var e_time: float = 100.0 / e.speed
	var st = _state([u], [e], mods)
	check(is_equal_approx(u.next_time, 100.0 / u.speed * 0.5) and is_equal_approx(e.next_time, e_time), "잿불 심장: 파티 첫 차례가 절반 시간에")
	st.resolve(u, "slash", [e], {e: true}, TimingRing.PERFECT)
	check(e.hp == 55 - roundi((17 - 2) * 2.1), "숫돌: 치명타 2.1배 (실제 %d)" % (55 - e.hp))
	var hp_before: int = e.hp
	var res: Array = st.resolve(e, "claw", [u])
	check(int(res[0]["amount"]) == roundi((15 - 4) * 0.85), "수호의 종: 받는 피해 15%% 감소")
	check(e.hp < hp_before, "거울 결계: 근접 피해 반사")
	var amb = _unit("hero", "units", true)
	var en = _unit("ghoul", "enemies", false)
	_state([amb], [en], {"enemy_first": 1})
	check(amb.next_time > en.next_time * 1.5, "매복당함: 적이 먼저 움직인다")
	var cr = _unit("ghoul", "enemies", false)
	_state([_unit("hero", "units", true)], [cr], {"open_stagger": 1})
	check(cr.statuses.has("staggered"), "금 간 왕관: 시작 시 비틀거림")
	_test_tradeoff_relics()
	_test_perfect_chain()
	_test_last_stand()
	_test_execute()
	_test_kill_heal()
	_test_guard_heal()


## 대가가 있는 유물: 사신의 낫(처치하면 곧바로 다시 행동, 판정 구간 −30%)·유리 심장
func _test_tradeoff_relics() -> void:
	var mods := RelicEffects.compute(["reaper_scythe", "glass_heart"], D["relics"])
	var member := {"uid": "hero", "class_id": "hero", "name": "", "equip": {"weapon": "rusty_blade"}}
	var u = UnitFactory.build_ally(member, D["units"], D["items"], mods, 1, -1)
	check(u.atk == 13 + 2 + 5, "유리 심장: 공격력 +5 (실제 %d)" % u.atk)
	var e = _unit("ghoul", "enemies", false)
	var e2 = _unit("ghoul", "enemies", false)
	var st = _state([u], [e, e2], mods)
	var res: Array = st.resolve(e, "claw", [u])
	check(int(res[0]["amount"]) == roundi((15 - 4) * 1.25), "유리 심장: 받는 피해 25%% 증가 (실제 %d)" % int(res[0]["amount"]))
	var ring = TimingRing.from_config(0.0, D["config"], mods, _rng())
	check(is_equal_approx(ring.perfect_ms, 70.0 * 0.7), "사신의 낫: 판정 구간 −30%%")
	st.begin_turn(u)
	st.resolve(u, "slash", [e2], {}, TimingRing.GOOD)
	check(e2.is_alive() and st.cost_mult == 1.0, "처치 없으면 그대로")
	e.hp = 1
	st.resolve(u, "slash", [e], {}, TimingRing.GOOD)
	var t: float = u.next_time
	st.end_turn(u)
	check(not e.is_alive() and u.next_time == t and st.next_actor() == u, "사신의 낫: 처치하면 곧바로 다시 행동")


## 장인의 박자: 완벽 판정을 이어 갈수록 피해 +10%씩(최대 +40%), 완벽이 아니면 처음부터.
func _test_perfect_chain() -> void:
	var mods := RelicEffects.compute(["rhythm_chain"], D["relics"])
	var u = _unit("hero", "units", true)
	var e = _unit("ghoul", "enemies", false)
	e.max_hp = 9999
	e.hp = 9999
	var st = _state([u], [e], mods)
	var base: int = int(st.resolve(u, "slash", [e], {}, TimingRing.GOOD)[0]["amount"])
	check(st.perfect_chain == 0, "좋음 판정은 박자를 잇지 않음")
	var crit := 0
	var got: Array = []
	for i in 6:
		var res: Array = st.resolve(u, "slash", [e], {e: true}, TimingRing.PERFECT)
		got.append(int(res[0]["amount"]))
		if i == 0:
			crit = int(res[0]["amount"])
			check(int(res[0].get("chain", 0)) == 1, "결과에 이어 온 수 표시")
		st.combo = 0
	check(got[1] > got[0] and got[3] > got[2], "완벽을 이어 가면 피해가 커진다 (%s)" % str(got))
	check(got[4] == got[5] and got[3] == got[4], "최대 +40%%에서 멈춘다 (%s)" % str(got))
	st.resolve(u, "slash", [e], {}, TimingRing.MISS)
	check(st.perfect_chain == 0, "빗나가면 처음부터")
	st.resolve(u, "guard", [u])
	check(st.perfect_chain == 0, "판정 없는 행동은 그대로")
	check(crit > base, "완벽 첫 타는 치명타 + 10%%")
	var pu = _unit("hero", "units", true)
	var pe = _unit("ghoul", "enemies", false)
	pe.max_hp = 9999
	pe.hp = 9999
	var plain = _state([pu], [pe])
	var a: int = int(plain.resolve(pu, "slash", [pe], {pe: true}, TimingRing.PERFECT)[0]["amount"])
	plain.combo = 0
	var b: int = int(plain.resolve(pu, "slash", [pe], {pe: true}, TimingRing.PERFECT)[0]["amount"])
	check(a == b and a < got[3], "유물 없으면 피해가 쌓이지 않음 (%d, %d)" % [a, b])


## 꺼지지 않는 불씨: 전투마다 한 번, 쓰러질 피해를 받은 아군이 HP 1로 버틴다.
func _test_last_stand() -> void:
	var mods := RelicEffects.compute(["undying_ember"], D["relics"])
	var a = _unit("hero", "units", true)
	var b = _unit("archer", "units", true)
	var e = _unit("ghoul", "enemies", false)
	var st = _state([a, b], [e], mods)
	a.hp = 10
	var dealt: int = st.apply_damage(a, 50, false)
	check(a.is_alive() and a.hp == 1 and dealt == 9, "불씨: 쓰러질 피해를 HP 1로 버팀 (hp %d, 피해 %d)" % [a.hp, dealt])
	check(a.statuses.has("last_stand"), "불씨: 버텼다 표시 상태")
	st.begin_turn(a)
	check(not a.statuses.has("last_stand"), "불씨: 자기 차례에 표시 해제")
	b.hp = 10
	st.apply_damage(b, 50, false)
	check(not b.is_alive(), "불씨: 전투마다 한 번만(다른 아군도 두 번째는 쓰러짐)")
	st.apply_damage(e, 9999, false)
	check(not e.is_alive(), "불씨: 적에게는 걸리지 않음")
	var c = _unit("hero", "units", true)
	var st2 = _state([c], [_unit("ghoul", "enemies", false)], mods)
	c.hp = 30
	st2.apply_damage(c, 10, false)
	check(c.hp == 20 and not st2.last_stand_used, "불씨: 쓰러지지 않는 피해에는 쓰지 않음")
	c.hp = 1
	st2.apply_damage(c, 5, false)
	check(not c.is_alive(), "불씨: 이미 HP 1이면 막지 않음")
	var d = _unit("hero", "units", true)
	d.hp = 10
	_state([d], [_unit("ghoul", "enemies", false)]).apply_damage(d, 50, false)
	check(not d.is_alive(), "불씨 없으면 그대로 쓰러짐")


## 처형인의 갈고리: 맞기 전 HP가 30% 이하인 적에게 아군이 주는 피해 +40%.
func _test_execute() -> void:
	var mods := RelicEffects.compute(["executioner_hook"], D["relics"])
	var u = _unit("hero", "units", true)
	var e = _unit("ghoul", "enemies", false)
	e.max_hp = 1000
	var st = _state([u], [e], mods)
	var hit := func(hp: int) -> Dictionary:
		e.hp = hp
		st.combo = 0
		return st.resolve(u, "slash", [e], {}, TimingRing.GOOD)[0]
	var high: Dictionary = hit.call(301)
	var low: Dictionary = hit.call(300)
	check(not high.get("execute", false) and low.get("execute", false), "처형: HP 30%% 이하에서만 걸림")
	# 배율은 반올림 전 기본 피해에 곱하므로 반올림 차이 1까지 허용
	check(absf(int(low["amount"]) - int(high["amount"]) * 1.4) <= 1.0,
		"처형: 피해 +40%% (%d → %d)" % [int(high["amount"]), int(low["amount"])])
	var ally = _unit("archer", "units", true)
	ally.hp = 1
	ally.max_hp = 100
	var r: Array = _state([ally], [_unit("ghoul", "enemies", false)], mods).resolve(_unit("ghoul", "enemies", false), "claw", [ally])
	check(not r[0].get("execute", false), "처형: 적이 아군을 칠 때는 걸리지 않음")
	var pu = _unit("hero", "units", true)
	var pe = _unit("ghoul", "enemies", false)
	pe.max_hp = 1000
	pe.hp = 100
	var plain: Dictionary = _state([pu], [pe]).resolve(pu, "slash", [pe], {}, TimingRing.GOOD)[0]
	check(not plain.get("execute", false) and int(plain["amount"]) == int(high["amount"]), "유물 없으면 그대로 (%d)" % int(plain["amount"]))


## 거두는 잔: 이 타격으로 적을 쓰러뜨린 아군이 HP 8 회복. 못 쓰러뜨리면, 적이 칠 때는, 유물이 없으면 회복 없음.
func _test_kill_heal() -> void:
	var mods := RelicEffects.compute(["harvest_cup"], D["relics"])
	var u = _unit("hero", "units", true)
	u.max_hp = 100
	u.hp = 50
	var e = _unit("ghoul", "enemies", false)
	e.hp = 1
	_state([u], [e], mods).resolve(u, "slash", [e], {}, TimingRing.GOOD)
	check(not e.is_alive() and u.hp == 58, "거두는 잔: 처치하면 HP 8 회복 (%d)" % u.hp)
	var tough = _unit("ghoul", "enemies", false)
	tough.max_hp = 1000
	tough.hp = 1000
	u.hp = 50
	_state([u], [tough], mods).resolve(u, "slash", [tough], {}, TimingRing.GOOD)
	check(tough.is_alive() and u.hp == 50, "거두는 잔: 못 쓰러뜨리면 회복 없음")
	var foe = _unit("ghoul", "enemies", false)
	var victim = _unit("archer", "units", true)
	victim.hp = 1
	foe.max_hp = 100
	foe.hp = 40
	_state([victim], [foe], mods).resolve(foe, "claw", [victim])
	check(not victim.is_alive() and foe.hp == 40, "거두는 잔: 적이 아군을 쓰러뜨릴 때는 안 걸림")
	var pu = _unit("hero", "units", true)
	pu.max_hp = 100
	pu.hp = 50
	var pe = _unit("ghoul", "enemies", false)
	pe.hp = 1
	_state([pu], [pe]).resolve(pu, "slash", [pe], {}, TimingRing.GOOD)
	check(pu.hp == 50, "유물 없으면 처치해도 회복 없음")


## 망자의 기도문: 방어를 고른 아군이 HP 6 회복. 가득 차 있으면 그대로, 유물이 없으면 회복 없음.
func _test_guard_heal() -> void:
	var mods := RelicEffects.compute(["grave_prayer"], D["relics"])
	var u = _unit("hero", "units", true)
	u.max_hp = 100
	u.hp = 50
	var e = _unit("ghoul", "enemies", false)
	_state([u], [e], mods).resolve(u, "guard", [u])
	check(u.hp == 56 and u.statuses.has("guard"), "망자의 기도문: 방어하면 HP 6 회복 (%d)" % u.hp)
	u.hp = 98
	_state([u], [e], mods).resolve(u, "guard", [u])
	check(u.hp == 100, "망자의 기도문: 최대 HP를 넘지 않음 (%d)" % u.hp)
	var p = _unit("hero", "units", true)
	p.max_hp = 100
	p.hp = 50
	_state([p], [e]).resolve(p, "guard", [p])
	check(p.hp == 50 and p.statuses.has("guard"), "유물 없으면 방어해도 회복 없음")


func test_enemy_ai() -> void:
	var a = _unit("hero", "units", true)
	var b = _unit("archer", "units", true)
	var g = _unit("ghoul", "enemies", false)
	var st = _state([a, b], [g])
	st.config = st.config.duplicate(true)
	st.config["enemy_ai"] = {"focus_weak": 1.0}
	b.hp = 10
	var p := EnemyAI.plan(g, st, _rng())
	check(p["skill"] == "claw" and p["target"] == b, "약한 아군(HP 비율 최저)을 노림")
	EnemyAI.refresh_intent(g, st, _rng())
	check(g.intent["target"] == b, "의도 = 미리 정한 대상")
	b.hp = b.max_hp
	EnemyAI.refresh_intent(g, st, _rng(5))
	check(g.intent["target"] == b, "대상이 살아 있으면 의도 유지")
	a.statuses["taunt"] = true
	EnemyAI.refresh_intent(g, st, _rng())
	check(g.intent["target"] == a and EnemyAI.plan(g, st, _rng())["target"] == a, "도발이 의도를 덮어씀")
	a.statuses.erase("taunt")
	b.hp = 0
	check(EnemyAI.plan(g, st, _rng())["target"] == a, "죽은 대상 대신 다시 고름")
	var k = _unit("hollow_king", "enemies", false)
	var st2 = _state([a], [k])
	check(st2.targets_for(k, "dark_nova").size() == 1 and st2.targets_for(k, "sweep", a) == [a], "적 전체기·단일기 대상")


## 통곡의 왕비: 입맞춤으로 깎은 만큼 회복하고, 방어하면 피해와 회복이 함께 준다.
func test_weeping_queen() -> void:
	var healed: Array = []
	for guarded in [false, true]:
		var a = _unit("hero", "units", true)
		var q = _unit("weeping_queen", "enemies", false)
		var st = _state([a], [q])
		if guarded:
			a.statuses["guard"] = true
		q.hp = 100
		var r: Array = st.resolve(q, "soul_kiss", [a])
		check(int(r[0]["amount"]) > 0 and q.hp == 100 + int(r[0]["amount"]), "왕비: 준 피해만큼 회복 (방어 %s)" % guarded)
		healed.append(q.hp - 100)
	check(healed[1] < healed[0], "왕비: 방어하면 덜 회복")


func test_enrage() -> void:
	var a = _unit("hero", "units", true)
	var k = _unit("bone_knight", "enemies", false)
	var st = _state([a], [k])
	var atk: int = k.atk
	st.apply_damage(k, k.max_hp - roundi(k.max_hp * 0.5), false)
	check(k.atk == atk and not k.statuses.has("enraged"), "HP 50%%에서는 아직")
	st.apply_damage(k, roundi(k.max_hp * 0.15), false)
	check(k.statuses.has("enraged") and k.atk == roundi(atk * 1.3), "HP 40%% 아래 = 광폭(공격 1.3배)")
	st.apply_damage(k, 1, false)
	check(k.atk == roundi(atk * 1.3), "광폭은 한 번만")
	var g = _unit("ghoul", "enemies", false)
	_state([a], [g]).apply_damage(g, 50, false)
	check(not g.statuses.has("enraged"), "enrage 없는 적은 광폭하지 않음")


func test_ambush() -> void:
	var cfg: Dictionary = D["config"].duplicate(true)
	cfg["ambush"]["chance"] = {"battle": 1.0, "boss": 1.0}
	var plan := Ambush.roll("battle", 0, cfg, D["encounters"], _rng())
	var turns: Array = cfg["ambush"]["after_turns"]
	check(int(plan["at"]) >= int(turns[0]) and int(plan["at"]) <= int(turns[1]) and plan["group"] in D["encounters"]["ambush"], "매복 계획: 차례 수 범위·일반 묶음")
	check(Ambush.roll("boss", 0, cfg, D["encounters"], _rng())["group"] in D["encounters"]["ambush_boss"], "보스전은 보스 매복 묶음")
	check(Ambush.roll("battle", 4, cfg, D["encounters"], _rng())["group"] in D["encounters"]["ambush_deep"], "깊은 층은 깊은 매복 묶음")
	check(Ambush.roll("elite", 0, cfg, D["encounters"], _rng()).is_empty(), "확률 0 = 매복 없음")
	check(not Ambush.due(plan, int(plan["at"]) - 1, 3, cfg) and Ambush.due(plan, int(plan["at"]), 3, cfg) and not Ambush.due({}, 99), "정해진 차례 수가 되면 튀어나옴")
	check(Ambush.due(plan, 2, 1, cfg) and not Ambush.due(plan, 1, 1, cfg), "적이 하나만 남으면(2차례 이후) 바로 튀어나옴")
	check(Ambush.fit(["a", "b", "c"], 3, cfg).size() == 2 and Ambush.fit(["a"], 5, cfg).is_empty(), "자리 한도만큼만")


func test_summon_and_loadout() -> void:
	var a = _unit("hero", "units", true)
	var c = _unit("cultist", "enemies", false)
	var st = _state([a], [c])
	check(EnemyAI.plan(c, st, _rng())["skill"] == "summon", "광신도: 소환 우선")
	var res: Array = st.resolve(c, "summon", [c])
	check(res[0]["kind"] == "summon" and res[0]["id"] == "risen", "소환 결과")
	var g = UnitFactory.build_enemy("ghoul", D["enemies"], 2, {"enemy_hp_mult": 1.5, "enemy_atk_mult": 1.2})
	check(g.max_hp == roundi(55 * 1.5) and g.atk == 18, "층 깊이 보정 (hp %d atk %d)" % [g.max_hp, g.atk])
	st.add_enemy(g)
	check(g in st.enemies and g.pos != c.pos, "소환된 적은 다른 자리에 합류")
	var member := {"uid": "hero", "class_id": "hero", "loadout": {"q": "whirlwind"}}
	var skills := UnitFactory.loadout_skills(member, D["units"]["hero"], D["items"])
	check(skills == ["slash", "whirlwind", "dash"], "스킬 편성 반영 (%s)" % [skills])
	member["loadout"]["e"] = "nope"
	check(UnitFactory.loadout_skills(member, D["units"]["hero"], D["items"])[2] == "dash", "잘못된 편성은 기본값")


func _runit(id: String, table: String, ally: bool):
	return Unit.from_data(id, R[table][id], ally, 1)


func _rstate(allies: Array, enemies: Array, mods: Dictionary = {}):
	return BattleState.new(allies, enemies, R["skills"], R["config"], mods)


## 실제 데이터의 평타 3연타: 타격마다 배율, 3타째를 맞히면 마무리, 빗나가면 마무리 없음.
func test_combo() -> void:
	var hero = _runit("hero", "units", true)
	var g1 = _runit("ghoul", "enemies", false)
	var g2 = _runit("ghoul", "enemies", false)
	var st = _rstate([hero], [g1, g2])
	st.begin_turn(hero)
	check(st.targets_for(hero, "slash", g1) == [g1], "1타: 고른 적 하나")
	var r1: Array = st.resolve(hero, "slash", [g1], {}, TimingRing.GOOD)
	check(int(r1[0]["combo"]) == 1 and g1.max_hp - g1.hp == roundi(13 * 0.8 - 2), "1타 0.8배 (실제 %d)" % (g1.max_hp - g1.hp))
	st.resolve(hero, "slash", [g1], {}, TimingRing.GOOD)
	check(st.targets_for(hero, "slash", g1).size() == 2, "3타 마무리: 적 전부(전체 베기)")
	var all: Array = st.targets_for(hero, "slash", g1)
	check(st.targets_after_timing(hero, "slash", all, g1, TimingRing.MISS) == [g1] and st.targets_after_timing(hero, "slash", all, g1, TimingRing.GOOD).size() == 2, "마무리를 빗나가면 전체 베기 없이 고른 적만")
	var r3: Array = st.resolve(hero, "slash", st.targets_for(hero, "slash", g1), {}, TimingRing.GOOD)
	check(r3[0].get("finisher", false) and g2.hp < g2.max_hp, "마무리 타 결과·두 번째 적도 맞음")
	st.begin_turn(hero)
	check(st.combo == 0, "차례가 바뀌면 연타 초기화")
	var shield = _runit("shieldbearer", "units", true)
	var g = _runit("ghoul", "enemies", false)
	var st2 = _rstate([shield], [g])
	for i in 3:
		st2.resolve(shield, "bash", [g], {}, TimingRing.MISS if i == 2 else TimingRing.GOOD)
	check(not g.statuses.has("staggered"), "3타째를 빗나가면 마무리 없음")
	st2.begin_turn(shield)
	for i in 3:
		st2.resolve(shield, "bash", [g], {}, TimingRing.GOOD)
	check(g.statuses.has("staggered"), "방패 치기 마무리 → 비틀거림")
	var archer = _runit("archer", "units", true)
	var g3 = _runit("ghoul", "enemies", false)
	var st3 = _rstate([archer], [g3])
	st3.resolve(archer, "shot", [g3], {g3: true}, TimingRing.PERFECT)
	check(not g3.statuses.has("marked"), "1타에는 표식 없음")
	st3.resolve(archer, "shot", [g3], {}, TimingRing.GOOD)
	st3.resolve(archer, "shot", [g3], {}, TimingRing.GOOD)
	check(g3.statuses.get("marked") == archer, "사격 마무리 → 표식")


## 무기가 평타를 정한다(T-02): 편성, 고리, 관통, 완벽 보너스, 빗나감, 회복 절반.
func test_weapon_attacks() -> void:
	for id in R["items"]:
		var attack: String = R["items"][id].get("attack", "")
		if attack != "":
			check(R["items"][id]["slot"] == "weapon" and R["skills"][attack].has("combo") and R["skills"][attack].has("short"), "%s의 평타 %s 존재" % [id, attack])
	var member := {"uid": "hero", "class_id": "archer", "equip": {"weapon": "war_axe"}}
	var u = UnitFactory.build_ally(member, R["units"], R["items"], {}, 1, -1)
	check(u.skills[0] == "axe_chop" and u.weapon == "war_axe" and u.heal_mult == 1.0, "낀 무기의 평타를 쓴다")
	member["equip"] = {"weapon": "rusty_blade"}
	check(UnitFactory.build_ally(member, R["units"], R["items"], {}, 1, -1).skills[0] == "shot", "녹슨 검은 직업의 평타 그대로")
	member["equip"] = {}
	check(UnitFactory.build_ally(member, R["units"], R["items"], {}, 1, -1).skills[0] == "shot", "무기가 없어도 직업의 평타")
	var cfg: Dictionary = R["config"]
	var plain = TimingRing.from_config(0.0, cfg, {}, _rng(4))
	var axe = TimingRing.from_config(0.0, cfg, {}, _rng(4), R["skills"]["axe_chop"]["ring"])
	var dagger = TimingRing.from_config(0.0, cfg, {}, _rng(4), R["skills"]["dagger_flurry"]["ring"])
	check(axe.hit_ms > plain.hit_ms and axe.perfect_ms < plain.perfect_ms, "도끼: 고리가 느리고 판정이 좁다")
	check(dagger.hit_ms < plain.hit_ms and is_equal_approx(dagger.perfect_ms, plain.perfect_ms), "단검: 고리가 빠르고 판정 폭은 같다")

	var hero = _runit("hero", "units", true)
	var g1 = _runit("ghoul", "enemies", false)
	var g2 = _runit("ghoul", "enemies", false)
	var g3 = _runit("ghoul", "enemies", false)
	var st = _rstate([hero], [g1, g2, g3])
	st.begin_turn(hero)
	var two: Array = st.targets_for(hero, "spear_thrust", g2)
	check(two.size() == 2 and g2 in two, "창: 고른 적과 다른 적 하나")
	st.resolve(hero, "spear_thrust", two, {}, TimingRing.GOOD)
	two = st.targets_for(hero, "spear_thrust", g2)
	check(st.targets_after_timing(hero, "spear_thrust", two, g2, TimingRing.MISS).size() == 2, "창: 마지막 타를 빗나가도 둘 다 스친다")
	var last: Array = st.resolve(hero, "spear_thrust", two, {}, TimingRing.GOOD)
	check(not last[0].get("finisher", false), "마무리가 없는 무기는 마무리로 치지 않는다")

	st.begin_turn(hero)
	var hp: int = g1.hp
	st.resolve(hero, "bell_toll", [g1], {}, TimingRing.GOOD)
	var good: int = hp - g1.hp
	g1.hp = g1.max_hp
	st.begin_turn(hero)
	st.resolve(hero, "bell_toll", [g1], {}, TimingRing.MISS)
	check(absi((g1.max_hp - g1.hp) - roundi(good * 0.33)) <= 1, "종 망치: 빗나가면 3분의 1 (%d / %d)" % [g1.max_hp - g1.hp, good])
	g1.hp = g1.max_hp
	g3.hp = 0
	var times := [g1.next_time, g2.next_time, g3.next_time, hero.next_time]
	st.begin_turn(hero)
	st.resolve(hero, "bell_toll", [g1], {}, TimingRing.PERFECT)
	var late: float = st.timeline.action_cost / g2.speed * float(R["skills"]["bell_toll"]["perfect_delay"])
	check(is_equal_approx(g1.next_time, times[0] + late) and is_equal_approx(g2.next_time, times[1] + late) and g3.next_time == times[2] and hero.next_time == times[3], "종 망치 완벽: 살아 있는 적 모두만 늦어진다")

	hero.hp = 50
	hero.heal_mult = 0.5
	st.begin_turn(hero)
	st.resolve(hero, "saw_rip", [g2], {}, TimingRing.PERFECT)
	check(hero.hp == 53, "톱: 완벽마다 HP 3(절반으로 줄지 않는다)")
	st.resolve(hero, "saw_rip", [g2], {}, TimingRing.GOOD)
	check(hero.hp == 53, "톱: 좋음은 회복 없음")
	check(hero.heal(10) == 5 and hero.hp == 58, "톱: 다른 회복은 절반")
	var map := MapGenerator.generate(D["config"]["map"], _rng(3))
	var run = DungeonRun.new(map, ["hero", "m1"], {"hero": 100, "m1": 100}, 1)
	run.hp = {"hero": 20, "m1": 20}
	run.heal_mult = {"hero": UnitFactory.heal_mult_of({"equip": {"weapon": "blood_saw"}}, R["items"])}
	run.heal_pct(0.4)
	check(int(run.hp["hero"]) == 40 and int(run.hp["m1"]) == 60, "톱: 모닥불 회복도 절반")


## 피 빠는 구울(2026-12-12, 임시): 피 빨기는 깎은 체력의 60%를 되찾는다
func test_blood_ghoul() -> void:
	var a = _runit("hero", "units", true)
	var bg = _runit("blood_ghoul", "enemies", false)
	var st = _rstate([a], [bg])
	bg.hp = 40
	var res: Array = st.resolve(bg, "blood_bite", [a])
	var dealt := int(res[0]["amount"])
	check(dealt > 0 and bg.hp == 40 + roundi(dealt * 0.6), "피 빨기: 깎은 %d의 60%% 회복 (체력 %d)" % [dealt, bg.hp])
	bg.hp = bg.max_hp
	st.resolve(bg, "blood_bite", [a])
	check(bg.hp == bg.max_hp, "피 빨기: 최대 체력을 넘지 않음")
	bg.hp = 40
	var hp_before: int = bg.hp
	st.resolve(bg, "claw", [a])
	check(bg.hp == hp_before, "흡혈 없는 스킬은 회복 없음")


## 부푼 시체(2026-12-12, 임시): 쓰러지면 반경 안 모두에게 고정 피해, 폭발 유닛끼리 연쇄.
## 순수 턴제(고정 자리)에서는 아군과 멀어 곁의 적만 맞는다.
func test_bloater() -> void:
	var a = _runit("hero", "units", true)
	var b = _runit("bloater", "enemies", false)
	var g = _runit("ghoul", "enemies", false)
	var b2 = _runit("bloater", "enemies", false)
	var far = _runit("ghoul", "enemies", false)
	var st = _rstate([a], [b, g, b2, far])
	for u in [[a, Vector2(1, 0)], [b, Vector2(2, 0)], [g, Vector2(3, 0.5)], [b2, Vector2(4, 0)], [far, Vector2(9, 0)]]:
		u[0].pos = u[1]  # 전투 시작 배치를 덮어쓴다
	var dmg: int = b.burst_damage
	check(dmg > 0 and b.burst_radius > 0.0, "부푼 시체: 폭발 수치 읽음")
	b.hp = 1
	b2.hp = 1
	var hp_a: int = a.hp
	var hp_g: int = g.hp
	var hp_far: int = far.hp
	var res: Array = st.resolve(a, "slash", [b], {}, TimingRing.GOOD)
	check(not b.is_alive(), "부푼 시체: 처치")
	check(a.hp == hp_a - dmg, "폭발: 반경 안 아군도 피해 (체력 %d)" % a.hp)
	check(g.hp == hp_g - dmg * 2, "폭발: 곁의 적도 피해(두 폭발 모두 맞음)")
	check(far.hp == hp_far, "폭발: 반경 밖은 무사")
	check(not b2.is_alive(), "폭발: 다른 부푼 시체도 터짐(연쇄)")
	check(res.filter(func(r): return r["kind"] == "burst").size() >= 3, "폭발 결과가 행동 결과에 담김")
	var c = _runit("ghoul", "enemies", false)
	var st2 = _rstate([a], [c])
	a.pos = Vector2.ZERO
	c.pos = Vector2(1, 0)
	c.hp = 1
	hp_a = a.hp
	st2.resolve(a, "slash", [c], {}, TimingRing.GOOD)
	check(a.hp == hp_a, "보통 적은 쓰러져도 터지지 않음")


## 장례 종지기(2026-12-22, 임시): 살아 있는 동안 다른 적이 받는 피해 -30%. 자신·아군·폭발에는 안 걸리고, 여럿이어도 겹치지 않는다.
func test_bell_warden() -> void:
	var a = _runit("hero", "units", true)
	var w = _runit("bell_warden", "enemies", false)
	var g = _runit("ghoul", "enemies", false)
	check(w.ward > 0.0, "종지기: 가호 수치 읽음")
	var plain = _runit("ghoul", "enemies", false)
	var st0 = _rstate([a], [plain])
	var hp0: int = plain.hp
	st0.resolve(a, "heavy_strike", [plain], {}, TimingRing.GOOD)
	var base: int = hp0 - plain.hp
	var st = _rstate([a], [w, g])
	check(is_equal_approx(FX.ward_mult(st, g), 1.0 - w.ward), "종지기가 살아 있으면 다른 적에게 가호")
	check(FX.ward_mult(st, w) == 1.0 and FX.ward_mult(st, a) == 1.0, "가호: 종지기 자신과 아군에게는 없음")
	var hp_g: int = g.hp
	var res: Array = st.resolve(a, "heavy_strike", [g], {}, TimingRing.GOOD)
	var got: int = hp_g - g.hp
	check(got < base and got == maxi(1, roundi(base * (1.0 - w.ward))), "가호: 받는 피해 감소 (%d → %d)" % [base, got])
	check(res[0].get("warded", false), "가호: 결과에 표시")
	var w2 = _runit("bell_warden", "enemies", false)
	var st2 = _rstate([a], [w, w2, g])
	check(is_equal_approx(FX.ward_mult(st2, g), 1.0 - w.ward), "가호: 종지기가 둘이어도 겹치지 않음")
	w.hp = 0
	check(FX.ward_mult(st, g) == 1.0, "종지기가 쓰러지면 가호가 사라짐")


## 적 의도의 예상 피해: 실제로 맞은 피해와 같고, 계산만으로는 상태가 바뀌지 않는다.
func test_preview_hit() -> void:
	var cases := [["그대로", {}, {}], ["방어", {"guard": true}, {}], ["방벽+비틀거림", {"barrier": true, "staggered": true}, {}],
		["도발", {"taunt": true}, {}], ["유물 피해 감소", {}, {"damage_reduction": 0.15}], ["그림자 방패", {"guard": true}, {"guard_bonus": 0.25}]]
	for c in cases:
		for id in ["claw", "crush"]:
			var a = _runit("hero", "units", true)
			var g = _runit("ghoul", "enemies", false)
			var st = _rstate([a], [g], c[2])
			a.statuses.merge(c[1])
			var hp: int = a.hp
			var before: Dictionary = a.statuses.duplicate()
			var p: Dictionary = FX.preview_hits(st, g, [a], st.skill(id))[0]
			check(a.hp == hp and a.statuses == before, "예상 피해: 상태를 바꾸지 않음 (%s)" % c[0])
			st.resolve(g, id, [a])
			check(int(p["amount"]) == hp - a.hp and int(p["amount"]) > 0, "예상 피해 = 실제 피해 (%s·%s: %d)" % [c[0], id, p["amount"]])
	var a = _runit("hero", "units", true)
	var g = _runit("ghoul", "enemies", false)
	var st = _rstate([a], [g])
	a.statuses["evade"] = true
	check(FX.preview_hits(st, g, [a], st.skill("claw"))[0]["dodge"] and a.statuses.has("evade"), "예상 피해: 회피 자세는 회피로, 소모하지 않음")
	a.statuses.clear()
	a.hp = 2
	check(FX.preview_hits(st, g, [a], st.skill("claw"))[0]["lethal"], "예상 피해: 쓰러질 피해면 치명적")
	var st2 = _rstate([a], [g], {"last_stand": 1})
	var held: Dictionary = FX.preview_hits(st2, g, [a], st2.skill("claw"))[0]
	check(not held["lethal"] and int(held["amount"]) == 1 and not st2.last_stand_used, "예상 피해: 불씨가 버티면 치명적이 아님, 불씨를 쓰지 않음")
	# 전체 공격: 불씨는 파티가 한 번만 쓰므로 첫 대상만 버틴다(실제 결과와 같은지도 본다)
	var b = _runit("hero", "units", true)
	b.hp = 2
	var st3 = _rstate([a, b], [g], {"last_stand": 1})
	var both: Array = FX.preview_hits(st3, g, [a, b], st3.skill("scream"))
	check(not both[0]["lethal"] and both[1]["lethal"], "예상 피해: 전체 공격에서 불씨는 한 명만 살림")
	st3.resolve(g, "scream", [a, b])
	check(a.hp == 1 and not b.is_alive(), "예상대로 첫 대상만 버팀")


## 아군 행동의 예상 피해: 실제로 그 판정으로 끝까지 친 결과와 같고, 계산만으로는 상태가 바뀌지 않는다.
func test_attack_preview() -> void:
	var cases := [["그대로", "hero", {}, {}, 1.0], ["비틀거림", "hero", {"staggered": true}, {}, 1.0], ["표식", "hero", {"marked": "other"}, {}, 1.0],
		["자기 표식", "archer", {"marked": "self"}, {}, 1.0], ["방패병", "shieldbearer", {}, {"stagger_bonus": 0.3}, 1.0],
		["처형", "archer", {}, {"execute_bonus": 0.4}, 0.45], ["박자", "hero", {}, {"perfect_chain": 0.1}, 1.0], ["축복", "archer", {}, {}, 1.0]]
	for c in cases:
		for id in R["units"][c[1]]["skills"] + ["heavy_strike", "volley", "axe_chop", "dagger_flurry", "spear_thrust", "bell_toll", "saw_rip"]:
			for timing in [TimingRing.GOOD, TimingRing.PERFECT]:
				var a = _runit(c[1], "units", true)
				var b = _runit("archer", "units", true)
				var g = _runit("bone_knight", "enemies", false)
				var near = _runit("bloater", "enemies", false)
				var st = _rstate([a, b], [near, g], c[3])
				g.hp = roundi(g.max_hp * float(c[4]))
				near.hp = 1   # 전체 공격이면 터져서 옆의 g도 다친다
				g.statuses.merge(c[2])
				if g.statuses.has("marked"):
					g.statuses["marked"] = a if c[2]["marked"] == "self" else b
				if c[0] == "축복":
					a.statuses["blessed"] = true
				var before := [g.hp, near.hp, a.hp, g.atk, g.statuses.duplicate(), a.statuses.duplicate(), a.cooldowns.duplicate(), st.combo, st.perfect_chain, a.next_time]
				var p: Dictionary = AttackPreview.run(st, a, id, g, timing)
				var label := "%s·%s·%s" % [c[0], id, timing]
				check(before == [g.hp, near.hp, a.hp, g.atk, g.statuses, a.statuses, a.cooldowns, st.combo, st.perfect_chain, a.next_time], "행동 예상: 상태를 바꾸지 않음 (%s)" % label)
				if p.is_empty():
					check(st.skill(id).get("target") != "enemy", "행동 예상: 피해 스킬만 (%s)" % label)
					continue
				var hp: int = g.hp
				_strike(st, a, id, g, timing)
				check(int(p["amount"]) == hp - g.hp and int(p["amount"]) > 0 and p["kill"] == not g.is_alive(), "행동 예상 = 실제 (%s: %d / %d)" % [label, p["amount"], hp - g.hp])
	var hero = _runit("hero", "units", true)
	var weak = _runit("ghoul", "enemies", false)
	var st2 = _rstate([hero], [weak])
	weak.hp = 5
	check(AttackPreview.run(st2, hero, "slash", weak, TimingRing.GOOD) == {"unit": weak, "amount": 5, "kill": true}, "행동 예상: 쓰러뜨리면 처치, 피해는 남은 HP까지")
	check(AttackPreview.run(st2, hero, "guard", weak, TimingRing.GOOD).is_empty(), "행동 예상: 방어는 피해 없음")
	weak.hp = 0
	check(AttackPreview.run(st2, hero, "slash", weak, TimingRing.GOOD).is_empty(), "행동 예상: 대상이 없으면 비어 있음")


## battle_flow._perform처럼 한 행동을 끝까지 친다(모든 타격 같은 판정, 대상이 쓰러지면 멈춤).
func _strike(st, a, id: String, target, timing: String) -> void:
	for i in maxi(1, st.skill(id).get("combo", []).size()):
		if not target.is_alive():
			return
		var targets: Array = st.targets_for(a, id, target)
		var crits := {}
		if timing == TimingRing.PERFECT:
			for t in targets:
				crits[t] = true
		st.resolve(a, id, targets, crits, timing)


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
	test_boss_relics()
	test_relic_pity()
	test_assign_encounters()


## 적 미리 보기: 싸우는 방마다 적 묶음이 정해지고, 봉지를 다 쓰기 전에는 같은 묶음이 다시 나오지 않는다.
func test_assign_encounters() -> void:
	var from := int(D["config"]["map"]["normal2_from"])
	var before: String = JSON.stringify(D["encounters"])
	var valid := true
	var even := true
	for s in 30:
		var nodes: Dictionary = MapGenerator.generate(D["config"]["map"], _rng(s))["nodes"]
		Rewards.assign_encounters(nodes, D["encounters"], from, _rng(s))
		var used := {}
		for id in nodes:
			var n: Dictionary = nodes[id]
			if not n["type"] in ["battle", "elite", "boss"]:
				valid = valid and not n.has("group")
				continue
			var key := Rewards.encounter_key(n["type"], int(n["depth"]), from)
			valid = valid and n.get("group", []) in D["encounters"][key]
			if not used.has(key):
				used[key] = {}
			var g: String = JSON.stringify(n["group"])
			used[key][g] = int(used[key].get(g, 0)) + 1
		for key in used:
			var total := 0
			for g in used[key]:
				total += used[key][g]
			var limit := ceili(float(total) / D["encounters"][key].size())
			even = even and used[key].values().max() <= limit
	var boss_nodes: Dictionary = MapGenerator.generate(D["config"]["map"], _rng())["nodes"]
	Rewards.assign_encounters(boss_nodes, D["encounters"], from, _rng(), 1)
	var bosses: Array = D["encounters"]["boss"]
	check(boss_nodes["boss"]["group"] == bosses[1], "정복 1번이면 다음 보스")
	check(Rewards.boss_group(D["encounters"], 0) == bosses[0] and Rewards.boss_group(D["encounters"], bosses.size()) == bosses[0], "보스는 차례로 돌고 끝나면 처음으로")
	check(bosses.all(func(g): return D["enemies"][g[0]].get("defeat", "") != ""), "보스마다 쓰러질 때 문장이 있음")
	check(valid, "싸우는 방에만 제 종류의 적 묶음이 정해짐")
	check(even, "봉지 방식: 같은 묶음은 다른 묶음을 다 쓴 뒤에만 다시 나옴")
	check(JSON.stringify(D["encounters"]) == before, "봉지를 꺼내도 원본 표는 그대로")
	check(Rewards.group_text(["ghoul", "skeleton", "ghoul"], D["enemies"]) == "구울 ×2, 해골 궁수", "적 묶음 글자")


## 유물 연속 실패 보정: 확률 보상에서 relic_pity번 연달아 못 받으면 다음 확률 보상은 확정.
func test_relic_pity() -> void:
	var cfg: Dictionary = D["config"]["rewards"]
	var pity := int(cfg.get("relic_pity", 0))
	check(pity >= 1, "relic_pity 설정 있음")
	check(Rewards.relic_chance("battle", cfg, 0) < 1.0, "보통은 일반 전투 유물이 확률")
	check(Rewards.relic_chance("battle", cfg, pity) == 1.0, "연속 실패가 쌓이면 일반 전투 유물 확정")
	check(Rewards.relic_chance("elite", cfg, 0) == 1.0, "정예는 원래 확정")
	check(Rewards.relic_is_chancy("battle", cfg) and not Rewards.relic_is_chancy("elite", cfg), "확률 보상 구분")
	var hit := true
	for s in 50:
		if Rewards.roll_relic_choices("battle", [], D["relics"], cfg, _rng(s), pity).is_empty():
			hit = false
	check(hit, "보정 상태에서는 시드 50개 모두 유물 후보가 나옴")
	# 독립 추첨으로 돌렸을 때 최장 연속 실패가 relic_pity를 넘지 않는지(일반 전투만 200번)
	var rng := _rng(7)
	var dry := 0
	var worst := 0
	for i in 200:
		var got := not Rewards.roll_relic_choices("battle", [], D["relics"], cfg, rng, dry).is_empty()
		dry = 0 if got else dry + 1
		worst = maxi(worst, dry)
	check(worst <= pity, "연속으로 못 받는 횟수는 relic_pity를 넘지 않음")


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
	check(MetaState.service_text(meta.members[uid]) == "", "기록 없는 동료(예전 저장)는 빈 글")
	meta.add_service([uid, "없는 사람"], "battles")
	meta.bury(uid, 1, "3층")
	check(not meta.members.has(uid) and "padded_coat" in meta.inventory, "영구사망: 장비 회수")
	check(meta.graveyard.size() == 1, "묘지 기록")
	check(meta.hire("archer", "에린", 70) == "" , "골드 부족이면 고용 실패")
	var path := "user://test_save.json"
	SaveSystem.save(path, meta.to_dict())
	var back = MetaState.from_dict(SaveSystem.load_meta(path))
	check(back.gold == meta.gold and back.members.size() == meta.members.size() and back.graveyard.size() == 1, "저장/불러오기 왕복")
	check(MetaState.service_text(back.graveyard[0]) == "함께 싸운 전투 1번", "묘비의 함께한 기록 저장")
	check(back.members["hero"]["equip"].get("weapon", "") == "rusty_blade", "장비 저장")
	SaveSystem.delete(path)


## 모닥불에서 벼린 스킬(T-04)
func test_forge() -> void:
	var skills: Dictionary = R["skills"]
	var table: Dictionary = R["forge"]
	var units: Dictionary = R["units"]
	for c in units:
		for key in units[c]["skill_pool"]:
			for id in units[c]["skill_pool"][key]:
				check(table.has(id) and table[id]["short"] != "" and not table[id]["mods"].is_empty(), "벼림 내용이 있다: %s" % id)
	var forged := Forge.apply(skills, table, table.keys())
	check(forged["heavy_strike"]["name"] == "처형 ◆" and skills["heavy_strike"]["name"] == "처형", "벼린 이름 표시, 원본은 그대로")
	check(Forge.apply(skills, table, []) == skills, "벼린 것이 없으면 같은 표")

	# 처형: 쓰러뜨릴 때만 쿨다운이 없다
	var st = _forge_state("hero", forged)
	var a = st.allies[0]
	var e = st.enemies[0]
	e.hp = 1
	st.resolve(a, "heavy_strike", [e], {}, "good")
	check(not e.is_alive() and not a.cooldowns.has("heavy_strike"), "벼린 처형: 쓰러뜨리면 쿨다운 없음")
	st.resolve(a, "heavy_strike", [st.enemies[1]], {}, "good")
	check(a.cooldowns.has("heavy_strike"), "벼린 처형: 못 쓰러뜨리면 쿨다운")
	# 회전 베기: 모두 비틀거림 / 관통 베기: 숨기 / 질풍 걸음: 축복
	st = _forge_state("hero", forged)
	a = st.allies[0]
	st.resolve(a, "whirlwind", st.enemies, {}, "good")
	check(st.enemies.all(func(x): return x.statuses.has("staggered")), "벼린 회전 베기: 모두 비틀거림")
	st.resolve(a, "dash", st.enemies, {}, "good")
	check(a.statuses.has("evade"), "벼린 관통 베기: 몸을 숨김")
	st.resolve(a, "haste", [a])
	check(a.statuses.has("blessed") and st.cost_mult < 1.0, "벼린 질풍 걸음: 다음 공격 치명타")
	# 방패병
	st = _forge_state("shieldbearer", forged)
	a = st.allies[0]
	st.resolve(a, "taunt", [a])
	check(a.statuses.has("taunt") and a.statuses.has("guard"), "벼린 도발: 방어 자세도")
	st.resolve(a, "barrier", [a])
	st.begin_turn(a)
	check(a.statuses.has("barrier") and not a.statuses.has("guard"), "벼린 방벽: 한 차례 더 간다")
	st.begin_turn(a)
	check(not a.statuses.has("barrier"), "벼린 방벽: 두 번째 차례에 사라진다")
	var was: float = st.enemies[0].next_time
	st.resolve(a, "charge", [st.enemies[0]], {}, "good")
	check(st.enemies[0].next_time > was and st.enemies[1].next_time <= was, "벼린 방패 돌격: 맞은 적의 차례만 늦어진다")
	# 궁수
	st = _forge_state("archer", forged)
	a = st.allies[0]
	check(st.targets_for(a, "snipe", st.enemies[1]).size() == 2, "벼린 저격: 두 명을 꿰뚫는다")
	st.resolve(a, "volley", st.enemies, {}, "good")
	check(st.enemies.all(func(x): return x.statuses.has("marked")), "벼린 화살비: 모두 표식")
	a.hp = 10
	st.resolve(a, "retreat", [a])
	check(a.hp == 22 and a.statuses.has("evade"), "벼린 그림자 숨기: HP 12 회복")
	# 예상 피해는 진짜 전투를 바꾸지 않는다
	var times: Array = st.enemies.map(func(x): return x.next_time)
	AttackPreview.run(st, a, "snipe", st.enemies[0], "perfect")
	check(st.enemies.map(func(x): return x.next_time) == times and not a.cooldowns.has("snipe"), "예상 피해 계산은 상태를 바꾸지 않음")


func _forge_state(class_id: String, skills: Dictionary):
	var foes: Array = [_unit("ghoul", "enemies", false), _unit("ghoul", "enemies", false)]
	for f in foes:
		f.hp = 500
		f.max_hp = 500
	return BattleState.new([_unit(class_id, "units", true)], foes, skills, R["config"], {})


## 출정지(T-03): 정복하면 열리고, 던전마다 적 묶음과 보스 차례가 따로다.
func test_dungeons() -> void:
	var table: Dictionary = D["dungeons"]
	check(Dungeons.unlocked(table, 0) == ["catacomb"] and Dungeons.unlocked(table, 1) == ["catacomb", "chapel"], "한 번 정복하면 예배당이 열림")
	var base: Dictionary = D["encounters"]
	check(Dungeons.encounters(base, table["catacomb"]) == base, "지하묘지는 공용 적 묶음 그대로")
	var chapel := Dungeons.encounters(base, table["chapel"])
	check(chapel["normal_1"] != base["normal_1"] and chapel["ambush"] == base["ambush"], "예배당은 적힌 묶음만 바꿔 씀")
	for id in table:
		var e := Dungeons.encounters(base, table[id])
		for key in e:
			for group in e[key]:
				check(group.all(func(x): return D["enemies"].has(x)), "%s.%s 적 존재" % [id, key])
		check(e["boss"].all(func(g): return D["enemies"][g[0]].get("defeat", "") != ""), "%s 보스마다 쓰러질 때 문장이 있음" % id)
	check(Dungeons.events({"a": {}, "b": {"dungeon": "chapel"}}, "catacomb") == ["a"] and Dungeons.events({"a": {}, "b": {"dungeon": "chapel"}}, "chapel") == ["a", "b"], "던전 전용 이벤트는 그 던전에서만")
	check(Dungeons.rule_text(table["catacomb"]) == "" and Dungeons.rule_text(table["chapel"]).contains("차오르는 물"), "고유 규칙 글")
	var old = MetaState.from_dict({"clears": 3})
	check(old.clears_in("catacomb") == 3 and old.clears_in("chapel") == 0, "예전 저장의 정복은 모두 지하묘지")
	old.add_clear("chapel")
	var kept = MetaState.from_dict(JSON.parse_string(JSON.stringify(old.to_dict())))
	check(kept.clears == 4 and kept.clears_in("chapel") == 1 and kept.clears_in("catacomb") == 3, "출정지별 정복이 저장됨")


## 차오르는 물: 정해진 차례마다 오르고, 모두의 피해가 늘고, 가득 차면 차례마다 HP를 잃는다.
func test_tide() -> void:
	var dry := Tide.new()
	for i in 30:
		dry.tick()
	check(dry.level == 0 and is_equal_approx(dry.power_mult(), 1.0) and dry.drain() == 0, "규칙이 없으면 물이 없다")
	var rule: Dictionary = D["dungeons"]["chapel"]["tide"]
	var a = _u("a", 10, true)
	var e = _u("e", 10, false)
	var st = BattleState.new([a], [e], D["skills"], D["config"], {"tide": rule})
	var base: int = FX.damage_parts(st, a, e, {"power": 3.0}, false)["amount"]
	var base_foe: int = FX.damage_parts(st, e, a, {"power": 3.0}, false)["amount"]
	var rises: Array = []
	st.tide_rose.connect(func(l): rises.append(l))
	for i in int(rule["every"]) - 1:
		st.end_turn(a)
	check(st.tide.level == 0 and st.tide.left() == 1, "오르기 한 차례 전")
	st.end_turn(e)
	check(rises == [1] and st.tide.left() == int(rule["every"]), "정해진 차례에 1단계, 아군·적 차례를 함께 셈")
	check(FX.damage_parts(st, a, e, {"power": 3.0}, false)["amount"] > base and FX.damage_parts(st, e, a, {"power": 3.0}, false)["amount"] > base_foe, "아군과 적의 피해가 함께 늘어남")
	var shown: int = AttackPreview.run(st, a, "slash", e, "good")["amount"]
	var before: int = e.hp
	st.resolve(a, "slash", [e], {}, "good")
	check(before - e.hp == shown, "예상 피해에 물이 반영됨 (%d / %d)" % [shown, before - e.hp])
	a.hp = 50
	st.begin_turn(a)
	check(a.hp == 50, "가득 차기 전에는 HP를 잃지 않음")
	for i in 60:
		st.end_turn(a)
	check(st.tide.level == int(rule["max"]) and rises == [1, 2, 3] and st.tide.left() == 0, "최대 단계에서 멈춤")
	st.begin_turn(a)
	check(a.hp == 50 - int(rule["drain"]), "가득 차면 차례마다 HP를 잃음")
	a.hp = 2
	st.begin_turn(a)
	st.begin_turn(a)
	check(a.hp == 1 and a.is_alive(), "물 때문에 쓰러지지는 않음")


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


## 보스 전용 유물: 보통 보상에는 안 나오고, 왕관은 첫 스킬 쿨다운을, 눈물은 회복을 피해로 바꾼다.
func test_boss_relics() -> void:
	var table: Dictionary = D["relics"]
	var cfg: Dictionary = D["config"]["rewards"]
	for group in D["encounters"]["boss"]:
		var rid := Rewards.boss_relic(group[0], table)
		check(rid != "", "보스마다 전용 유물이 있음: %s" % group[0])
		check(not rid in Rewards.relic_pool([], table), "보통 후보에 없음: %s" % rid)
	for sd in 40:
		check(Rewards.roll_relic_choices("elite", [], table, cfg, _rng(sd)).all(func(r): return not table[r].has("boss")), "정예 보상에 보스 유물 없음")
	check(Rewards.with_boss_relic(["hawk_eye"], "weeping_queen", [], table, cfg) == ["queens_tear", "hawk_eye"], "첫 칸이 보스 유물")

	# 텅 빈 왕관: 아군마다 전투의 첫 쿨다운 스킬만 공짜
	var a = _unit("hero", "units", true)
	var b = _unit("shieldbearer", "units", true)
	var e = _unit("bone_knight", "enemies", false)
	var st = BattleState.new([a, b], [e], D["skills"], D["config"], RelicEffects.compute(["hollow_crown"], table))
	e.max_hp = 9999
	e.hp = 9999
	st.resolve(a, a.skills[0], [e], {}, "good")
	st.resolve(a, "guard", [a])
	var plan: Dictionary = AttackPreview.run(st, a, "heavy_strike", e, "good")
	var res: Array = st.resolve(a, "heavy_strike", [e], {}, "good")
	var first_hit: int = res[0]["amount"]
	check(first_hit == plan["amount"], "왕관: 예상 피해 = 실제 피해 (%s / %d)" % [plan, first_hit])
	check(st.can_use(a, "heavy_strike") and res.any(func(r): return r["kind"] == "crown"), "왕관: 첫 스킬은 쿨다운 없음(평타·방어는 세지 않음)")
	plan = AttackPreview.run(st, a, "heavy_strike", e, "good")
	res = st.resolve(a, "heavy_strike", [e], {}, "good")
	check(res[0]["amount"] == plan["amount"] and first_hit > int(res[0]["amount"]) * 1.35, "왕관: 첫 스킬만 피해가 크다 (%d / %d)" % [first_hit, res[0]["amount"]])
	check(not st.can_use(a, "heavy_strike") and not res.any(func(r): return r["kind"] == "crown"), "왕관: 두 번째 스킬부터 쿨다운")
	st.resolve(b, "taunt", [b])
	check(st.can_use(b, "taunt"), "왕관: 다른 아군도 저마다 한 번")
	st.resolve(e, "crush", [a])
	check(not st.can_use(e, "crush"), "왕관: 적에게는 걸리지 않음")

	# 왕비의 눈물: 실제로 회복한 양의 절반, HP가 가장 낮은 적
	var h = _unit("hero", "units", true)
	var tough = _unit("bone_knight", "enemies", false)
	var weak = _unit("ghoul", "enemies", false)
	st = BattleState.new([h], [tough, weak], D["skills"], D["config"], RelicEffects.compute(["queens_tear", "grave_prayer"], table))
	weak.hp = 20
	h.hp = h.max_hp - 50
	res = st.resolve(h, "guard", [h])
	check(h.hp == h.max_hp - 40 and weak.hp == 15 and tough.hp == tough.max_hp, "눈물: 회복 10 → 가장 약한 적 피해 5 (HP %d)" % weak.hp)
	check(res.filter(func(r): return r["kind"] == "tear").size() == 1, "눈물 결과가 행동 결과에 담김")
	h.hp = h.max_hp
	st.resolve(h, "guard", [h])
	check(weak.hp == 15, "눈물: 회복한 양이 없으면 피해도 없음")
	h.hp = 10
	weak.hp = 2
	st.resolve(h, "guard", [h])
	check(not weak.is_alive(), "눈물로 쓰러뜨릴 수 있음")
	tough.hp = 50
	h.hp = 10
	var tough_hp: int = tough.hp
	st.resolve(tough, "blood_bite", [h])
	check(tough.hp >= tough_hp, "눈물: 적의 흡혈에는 반응하지 않음")
