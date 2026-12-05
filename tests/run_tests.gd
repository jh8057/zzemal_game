extends SceneTree
## 로직 단위 테스트. 실행: godot --headless -s res://tests/run_tests.gd
## (autoload·노드 없이 순수 로직만 검사한다.)

const Unit = preload("res://actors/unit.gd")
const Timeline = preload("res://battle/logic/timeline.gd")
const TimingJudge = preload("res://battle/logic/timing_judge.gd")
const ParryWindow = preload("res://battle/logic/parry_window.gd")
const Damage = preload("res://battle/logic/damage.gd")
const BattleState = preload("res://battle/logic/battle_state.gd")
const DataDBScript = preload("res://core/data_db.gd")

var _fails := 0
var _count := 0


func _init() -> void:
	test_timeline()
	test_timing_judge()
	test_parry_window()
	test_damage()
	test_battle_state()
	test_data_files()
	print("\n%d checks, %d failed" % [_count, _fails])
	quit(1 if _fails > 0 else 0)


func check(cond: bool, msg: String) -> void:
	_count += 1
	if not cond:
		_fails += 1
		print("FAIL: ", msg)


func _unit(id: String, speed: float, ally: bool, hp := 100):
	return Unit.from_data(id, {"name": id, "hp": hp, "atk": 10, "def": 2, "speed": speed, "skills": ["slash"], "telegraph_ms": 700}, ally)


func test_timeline() -> void:
	var fast = _unit("fast", 10, true)
	var slow = _unit("slow", 5, false)
	var tl = Timeline.new(100)
	tl.setup([fast, slow])
	var names := []
	for u in tl.preview(6):
		names.append(u.id)
	check(names == ["fast", "fast", "slow", "fast", "fast", "slow"], "CTB 미리보기 순서: %s" % [names])
	check(tl.peek_next() == fast, "가장 빠른 유닛이 먼저")
	tl.advance(fast)
	check(tl.peek_next() == fast, "동률(20=20)이면 setup 순서 우선")
	fast.hp = 0
	check(tl.peek_next() == slow, "죽은 유닛은 건너뜀")


func test_timing_judge() -> void:
	var w := {"perfect": 60, "good": 150}
	check(TimingJudge.judge(0, w) == "perfect", "0ms perfect")
	check(TimingJudge.judge(-60, w) == "perfect", "-60ms perfect 경계")
	check(TimingJudge.judge(61, w) == "good", "61ms good")
	check(TimingJudge.judge(-150, w) == "good", "-150ms good 경계")
	check(TimingJudge.judge(151, w) == "miss", "151ms miss")


func test_parry_window() -> void:
	var w := {"perfect": 80, "good": 160}
	var p = ParryWindow.new(1000.0, w, 300.0)
	check(p.press(500) == ParryWindow.EARLY, "너무 이른 입력은 early")
	check(p.press(700) == ParryWindow.LOCKED, "300ms 안 재입력은 locked")
	check(p.press(950) == "perfect", "잠금 해제 후 perfect")
	check(p.is_done(), "확정 후 종료")
	var p2 = ParryWindow.new(1000.0, w, 300.0)
	check(p2.update(1100) == ParryWindow.PENDING, "good 구간 안이면 대기")
	check(p2.update(1161) == ParryWindow.FAIL, "구간 지나면 fail")
	var p3 = ParryWindow.new(1000.0, w, 300.0)
	check(p3.press(1120) == "good", "+120ms good")


func test_damage() -> void:
	check(Damage.calc(12, 1.0, 2, 1.5) == 15, "기본 10 x1.5 = 15")
	check(Damage.calc(12, 1.0, 2, 0.7) == 7, "기본 10 x0.7 = 7")
	check(Damage.calc(12, 1.0, 2, 0.0) == 0, "완전 패링 0")
	check(Damage.calc(1, 1.0, 50, 1.0) == 1, "최소 1")


func test_battle_state() -> void:
	var cfg := DataDBScript.load_json("res://data/config.json")
	var skills := DataDBScript.load_json("res://data/skills.json")
	var hero = Unit.from_data("hero", {"hp": 100, "atk": 12, "def": 4, "speed": 10, "skills": ["slash", "heavy_strike"]}, true)
	var ghoul = Unit.from_data("ghoul", {"hp": 30, "atk": 14, "def": 2, "speed": 8, "skills": ["claw"]}, false)
	var st = BattleState.new([hero], [ghoul], skills, cfg)
	check(not st.can_use("heavy_strike"), "게이지 0이면 스킬 불가")
	var dmg: int = st.resolve_attack(hero, ghoul, "slash", "perfect")
	check(dmg == 15 and ghoul.hp == 15, "perfect 공격 피해 15 (실제 %d)" % dmg)
	check(st.gauge == 20, "perfect 게이지 +20")
	st.add_gauge(1000)
	check(st.gauge == st.gauge_max, "게이지 상한")
	check(st.can_use("heavy_strike"), "가득 차면 스킬 가능")
	st.resolve_attack(hero, ghoul, "heavy_strike", "good")
	check(st.gauge == 10, "스킬 비용 소모 후 good +10 (실제 %d)" % st.gauge)
	check(st.outcome() == true, "적 전멸 시 승리")
	var parried: int = st.resolve_enemy_attack(ghoul, hero, "claw", "perfect")
	check(parried == 0 and hero.hp == 100, "perfect 패링 피해 0")
	var half: int = st.resolve_enemy_attack(ghoul, hero, "claw", "good")
	check(half == 5, "good 패링 피해 50%% (10→5, 실제 %d)" % half)


func test_data_files() -> void:
	for name in DataDBScript.FILES:
		var d := DataDBScript.load_json("res://data/%s.json" % name)
		check(typeof(d) == TYPE_DICTIONARY, "%s.json 로드" % name)
	var skills := DataDBScript.load_json("res://data/skills.json")
	for table in ["units", "enemies"]:
		var t := DataDBScript.load_json("res://data/%s.json" % table)
		for id in t:
			for s in t[id].get("skills", []):
				check(skills.has(s), "%s.%s 의 스킬 %s 가 skills.json에 있음" % [table, id, s])
