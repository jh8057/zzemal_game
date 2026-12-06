extends SceneTree
## GameState 진행 규칙(전멸·보스 정복·이벤트·저장) 테스트. autoload 사용, 화면 없음.
## 실행: godot --headless --path . -s res://tests/flow_tests.gd

var _fails := 0
var _count := 0
var _screens: Array = []


func _initialize() -> void:
	_run.call_deferred()


func check(cond: bool, msg: String) -> void:
	_count += 1
	if not cond:
		_fails += 1
		print("FAIL: ", msg)


func _run() -> void:
	var gs = root.get_node("/root/GameState")
	var bus = root.get_node("/root/EventBus")
	bus.screen_requested.connect(func(s, _p): _screens.append(s))
	gs.save_path = "user://flow_test.json"
	gs.new_game()

	# 패배(주인공 쓰러짐): 유물 상실, 쓰러진 던전 동료 묘지행, 장비·골드 유지
	var meta = gs.meta
	meta.relics = ["whetstone"]
	meta.buy("rusty_blade", 30)
	meta.equip("hero", "rusty_blade", root.get_node("/root/DataDB").table("items"))
	var gold_before: int = meta.gold
	gs.depart()
	check(_screens.back() == "map", "출정 → 맵")
	check(gs.run.party == ["hero"], "혼자 출정")
	check(gs.recruit("archer", "테스트 궁수").contains("합류") and gs.run.party.size() == 2, "던전에서 동료 합류")
	var companion: String = gs.run.party[1]
	check(gs.member(companion)["class_id"] == "archer" and not meta.members.has(companion), "동료는 이번 출정에만(거점 명단 아님)")
	check(gs.recruit("shieldbearer", "방패").contains("떠났다") and gs.run.party.size() == 2, "자리가 차면 교대")
	companion = gs.run.party[1]
	gs.choose_node(gs.run.next_choices()[0])
	check(_screens.back() == "battle", "첫 방은 전투")
	var b: Dictionary = gs.build_battle("battle")
	check(b["allies"].size() == 2 and b["allies"][0].uid == "hero", "아군 2명 생성(주인공 먼저)")
	for u in b["allies"]:
		u.hp = 0
	bus.battle_ended.emit(false)
	await create_timer(2.0).timeout
	check(gs.run == null, "패배 후 런 종료")
	check(meta.relics.is_empty(), "패배 시 유물 상실")
	check(meta.graveyard.size() == 1, "쓰러진 동료 묘지행 (실제 %d)" % meta.graveyard.size())
	check(meta.members.size() == 1 and meta.party == ["hero"], "거점에는 주인공만")
	check(meta.inventory.is_empty() and meta.members["hero"]["equip"].get("weapon", "") == "rusty_blade" and meta.gold == gold_before, "장비·골드 유지")
	check(_screens.back() == "message", "패배 메시지")

	# 보스 정복: 유물 유지, 정복 수 증가
	meta.relics = ["ember_heart"]
	gs.depart()
	gs.build_battle("boss")
	bus.battle_ended.emit(true)
	await create_timer(2.0).timeout
	check(gs.run == null and meta.clears == 1, "보스 승리 → 정복")
	check(meta.relics == ["ember_heart"], "정복 시 유물 유지")

	# 일반 승리 → 보상 화면, 유물 선택
	gs.depart()
	gs.choose_node(gs.run.next_choices()[0])
	gs.build_battle("battle")
	bus.battle_ended.emit(true)
	await create_timer(2.0).timeout
	check(_screens.back() == "reward", "일반 승리 → 보상")
	gs.take_relic("hawk_eye")
	check("hawk_eye" in meta.relics and _screens.back() == "map", "유물 획득 후 맵")

	# 이벤트 효과
	var hp_before: int = gs.run.hp["hero"]
	var text: String = gs.apply_event({"hp": -12, "gold": 5})
	check(int(gs.run.hp["hero"]) == maxi(1, hp_before - 12) and text.contains("골드"), "이벤트 효과 적용")
	gs.apply_event({"curse": 1})
	var b2: Dictionary = gs.build_battle("battle")
	check(gs.run.curse == 1 and float(b2["mods"]["enemy_atk_mult"]) >= 1.15, "저주 → 적 공격력 증가")
	var join_text: String = gs.apply_event({"join": 1})
	check(gs.run.party.size() == 2 and join_text.contains("합류"), "이벤트: 빈자리 → 동료 합류")
	check(gs.apply_event({"join": 1}).contains("골드"), "이벤트: 자리 없음 → 골드")

	# 저장 파일 반영
	var saved: Dictionary = load("res://hub/save_system.gd").load_meta(gs.save_path)
	check(int(saved.get("clears", 0)) == 1, "저장 파일에 정복 기록")
	load("res://hub/save_system.gd").delete(gs.save_path)

	print("\n%d checks, %d failed" % [_count, _fails])
	quit(1 if _fails > 0 else 0)
