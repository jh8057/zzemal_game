extends SceneTree
## 로직 단위 테스트. 실행: godot --headless --path . -s res://tests/run_tests.gd
## (노드·화면 없이 순수 로직만 검사한다.)

const Unit = preload("res://actors/unit.gd")
const UnitFactory = preload("res://actors/unit_factory.gd")
const Timeline = preload("res://battle/logic/timeline.gd")
const TimingJudge = preload("res://battle/logic/timing_judge.gd")
const ParryWindow = preload("res://battle/logic/parry_window.gd")
const Damage = preload("res://battle/logic/damage.gd")
const BattleState = preload("res://battle/logic/battle_state.gd")
const EnemyAI = preload("res://battle/logic/enemy_ai.gd")
const RelicEffects = preload("res://battle/logic/relic_effects.gd")
const MapGenerator = preload("res://map/map_generator.gd")
const DungeonRun = preload("res://map/dungeon_run.gd")
const Rewards = preload("res://map/rewards.gd")
const MetaState = preload("res://hub/meta_state.gd")
const SaveSystem = preload("res://hub/save_system.gd")
const DataDBScript = preload("res://core/data_db.gd")

var _fails := 0
var _count := 0
var D := {}


func _init() -> void:
	for n in DataDBScript.FILES:
		D[n] = DataDBScript.load_json("res://data/%s.json" % n)
	test_timeline()
	test_timing_judge()
	test_parry_window()
	test_damage()
	test_party_battle()
	test_positions()
	test_relics()
	test_enemy_ai()
	test_map()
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


func test_timing_judge() -> void:
	var w := {"perfect": 60, "good": 150}
	check(TimingJudge.judge(-60, w) == "perfect", "-60ms perfect 경계")
	check(TimingJudge.judge(61, w) == "good", "61ms good")
	check(TimingJudge.judge(151, w) == "miss", "151ms miss")


func test_parry_window() -> void:
	var w := {"perfect": 80, "good": 160}
	var p = ParryWindow.new(1000.0, w, 300.0)
	check(p.press(500) == ParryWindow.EARLY, "이른 입력 early")
	check(p.press(700) == ParryWindow.LOCKED, "300ms 잠금")
	check(p.press(950) == "perfect", "잠금 해제 후 perfect")
	var p2 = ParryWindow.new(1000.0, w, 300.0)
	check(p2.update(1161) == ParryWindow.FAIL, "구간 지나면 fail")


func test_damage() -> void:
	check(Damage.calc(12, 1.0, 2, 1.5) == 15, "기본 10 x1.5 = 15")
	check(Damage.calc(12, 1.0, 2, 0.0) == 0, "완전 패링 0")
	check(Damage.calc(1, 1.0, 50, 1.0) == 1, "최소 1")


func _state(allies: Array, enemies: Array, mods := {}):
	return BattleState.new(allies, enemies, D["skills"], D["config"], mods)


func test_party_battle() -> void:
	var hero = Unit.from_data("hero", D["units"]["hero"], true, 1)
	var archer = Unit.from_data("archer", D["units"]["archer"], true, 2)
	var priest = Unit.from_data("priest", D["units"]["priest"], true, 3)
	var g1 = Unit.from_data("ghoul", D["enemies"]["ghoul"], false, 1)
	var g2 = Unit.from_data("ghoul", D["enemies"]["ghoul"], false, 2)
	var g3 = Unit.from_data("ghoul", D["enemies"]["ghoul"], false, 3)
	var st = _state([hero, archer, priest], [g1, g2, g3])
	check(st.valid_targets(hero, "slash") == [g1, g2], "베기: 적 1·2열만")
	check(st.valid_targets(archer, "shot").size() == 3, "사격: 적 전열")
	check(not st.can_use(hero, "shot"), "주인공은 사격 스킬 없음(목록 밖도 슬롯 검사)")
	check(not st.can_use(priest, "heal"), "게이지 0이면 치유 불가")
	check(not st.can_use(hero, "shot"), "1열에서 사격 불가")
	check(st.can_use(archer, "shot"), "2열에서 사격 가능")
	st.resolve(hero, "slash", [g1], "perfect")
	check(g1.hp == 55 - 17, "베기 perfect: (13-2)*1.5=16.5→17 (실제 %d)" % (55 - g1.hp))
	check(st.gauge == 20, "perfect 게이지 +20")
	st.add_gauge(100)
	var res: Array = st.resolve(archer, "volley", st.valid_targets(archer, "volley"), "good")
	check(res.size() == 3, "화살비는 3명 모두")
	check(st.gauge == 60, "화살비 비용 50 후 good +10 → 60 (실제 %d)" % st.gauge)
	hero.hp = 50
	st.resolve(priest, "heal", [hero], "good")
	check(hero.hp == 70, "치유 good: 8*2.5=20 (실제 %d)" % hero.hp)
	var before: int = hero.hp
	st.resolve(g2, "claw", [hero], "perfect")
	check(hero.hp == before, "perfect 패링 피해 0")
	var dmg: Array = st.resolve(g2, "claw", [hero], "good")
	check(int(dmg[0]["amount"]) == roundi((11 - 4) * 0.5), "good 패링 50%%")


func test_positions() -> void:
	var a = _u("a", 10, true, 1)
	var b = _u("b", 10, true, 2)
	var c = _u("c", 10, true, 3)
	var e = _u("e", 10, false, 1)
	var st = _state([a, b, c], [e])
	check(st.valid_targets(b, "move") == [a, c], "자리 이동 대상은 옆 칸")
	st.resolve(a, "move", [b], "auto")
	check(a.slot == 2 and b.slot == 1, "자리 교환")
	b.hp = 1
	st.resolve(e, "claw", [b], "fail")
	check(not b.is_alive() and b.slot == 0, "사망자 슬롯 0")
	check(a.slot == 1 and c.slot == 2, "생존자 앞으로 당겨짐 (a=%d c=%d)" % [a.slot, c.slot])
	var t = Unit.from_data("shieldbearer", D["units"]["shieldbearer"], true, 1)
	var st2 = _state([t], [e])
	st2.add_gauge(30)
	st2.resolve(t, "taunt", [t], "auto")
	check(t.statuses.get("taunt", false), "도발 상태")
	st2.begin_turn(t)
	check(not t.statuses.has("taunt"), "자기 턴 시작 시 도발 해제")


func test_relics() -> void:
	var mods := RelicEffects.compute(["bloodied_sigil", "ember_heart", "whetstone", "mirror_ward"], D["relics"])
	check(int(mods["atk"]) == 2 and int(mods["start_gauge"]) == 30, "유물 효과 합산")
	var member := {"uid": "hero", "class_id": "hero", "name": "", "equip": {"weapon": "rusty_blade"}}
	var u = UnitFactory.build_ally(member, D["units"], D["items"], mods, 1, -1)
	check(u.atk == 13 + 2 + 2, "장비+유물 공격력 (실제 %d)" % u.atk)
	var e = Unit.from_data("ghoul", D["enemies"]["ghoul"], false, 1)
	var st = _state([u], [e], mods)
	check(st.gauge == 30, "시작 게이지")
	st.resolve(u, "slash", [e], "perfect")
	check(e.hp == 55 - roundi((17 - 2) * 1.8), "perfect 배율 +0.3 (실제 %d)" % (55 - e.hp))
	var hp_before: int = e.hp
	st.resolve(e, "claw", [u], "perfect")
	check(e.hp < hp_before, "거울 결계 반사")


func test_enemy_ai() -> void:
	var a = _u("a", 10, true, 1)
	var b = _u("b", 10, true, 2)
	var e = Unit.from_data("ghoul", D["enemies"]["ghoul"], false, 1)
	var st = _state([a, b], [e])
	b.statuses["taunt"] = true
	var c := EnemyAI.choose(e, st, _rng())
	check(c["targets"] == [b], "도발 대상 우선")
	e.slot = 3
	check(EnemyAI.choose(e, st, _rng()).is_empty(), "쓸 스킬 없으면 대기")


func test_map() -> void:
	var cfg: Dictionary = D["config"]["map"]
	for s in 20:
		var m := MapGenerator.generate(cfg, _rng(s))
		var rows: Array = m["rows"]
		check(rows.size() == int(cfg["depth"]) + 1, "열 수")
		check(m["nodes"][rows[-1][0]]["type"] == "boss", "마지막은 보스")
		var ok := true
		for r in rows.size() - 1:
			var incoming := {}
			for id in rows[r]:
				if m["nodes"][id]["next"].is_empty():
					ok = false
				for n in m["nodes"][id]["next"]:
					incoming[n] = true
			for id in rows[r + 1]:
				if not incoming.has(id):
					ok = false
		check(ok, "모든 노드가 연결됨 (seed %d)" % s)


func test_run() -> void:
	var m := MapGenerator.generate(D["config"]["map"], _rng(3))
	var run = DungeonRun.new(m, ["hero", "m1", "m2"], {"hero": 100, "m1": 80, "m2": 60})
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
	check(meta.party.size() == 3 and meta.party[0] == "hero", "시작 파티 3명")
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
			for s in D[table][id].get("skills", []):
				check(D["skills"].has(s), "%s.%s 스킬 %s 존재" % [table, id, s])
	for key in D["encounters"]:
		for group in D["encounters"][key]:
			for e in group:
				check(D["enemies"].has(e), "encounters.%s 적 %s 존재" % [key, e])
