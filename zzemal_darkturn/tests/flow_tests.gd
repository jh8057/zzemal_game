extends SceneTree
## GameState 진행 규칙(전멸·보스 정복·이벤트·저장) 테스트. autoload 사용, 화면 없음.
## 실행: godot --headless --path . -s res://tests/flow_tests.gd

var _fails := 0
var _count := 0
var _screens: Array = []
var _params: Dictionary = {}   # 마지막 화면에 넘긴 값


func _initialize() -> void:
	_run.call_deferred()


func check(cond: bool, msg: String) -> void:
	_count += 1
	if not cond:
		_fails += 1
		print("FAIL: ", msg)


## 모닥불에서 고르는 세 가지(T-04)
func _test_campfire(gs, meta, surprise: Dictionary) -> void:
	var run = gs.run
	# 벼리기: 편성한 Q·E만 나오고, 벼리면 전투 스킬 표에만 반영된다
	var table: Dictionary = root.get_node("/root/DataDB").table("forge")
	var units: Dictionary = root.get_node("/root/DataDB").table("units")
	var options: Array = gs.Campfire.options(run, meta.members, units, table)
	check(options.size() == 4, "벼릴 스킬 = 두 명의 Q·E 4개 (실제 %d)" % options.size())
	var plain: Dictionary = gs.battle_skills()
	check(not plain["heavy_strike"].has("forged"), "벼리기 전에는 그대로")
	var hp_before: int = run.hp["hero"]
	gs.camp("forge", {"uid": "hero", "skill": "heavy_strike"})
	check(gs.battle_skills()["heavy_strike"].get("kill_reset", false) and not plain["heavy_strike"].has("forged"), "벼린 처형이 전투에 반영되고 원본은 그대로")
	check(int(run.hp["hero"]) == hp_before + roundi(run.max_hp["hero"] * 0.075) and _params["next"] == "map", "벼리면 조금만 회복(맹세로 절반), 습격이 없으면 맵으로")
	check(gs.Campfire.options(run, meta.members, units, table).size() == 3, "이미 벼린 스킬은 빠진다")
	# 습격: 고른 일은 이루어진 뒤에 온다
	surprise["rest_ambush_chance"] = 1.0
	run.hp["hero"] = 1
	gs.camp("rest")
	check(int(run.hp["hero"]) > 1 and _params["next"] == "battle" and _params["next_params"]["kind"] == "ambush", "습격을 받아도 회복은 남는다")
	# 불침번: 습격이 없고 두 칸 안이 보인다
	gs.camp("watch")
	check(_params["next"] == "map", "불침번에는 습격이 없다")
	var near: Array = load("res://map/map_generator.gd").within(run.map["nodes"], run.current, 2)
	check(near.all(func(id): return run.revealed.has(id)), "두 칸 안의 방이 모두 보인다")
	gs.depart()
	check(gs.run.forged.is_empty(), "새 출정에는 벼림이 없다")


## 가라앉은 예배당(T-03): 골라서 출정하면 적·규칙이 바뀌고, 정복은 그곳에만 센다
func _test_chapel(gs, bus, meta) -> void:
	meta.oaths = []
	var table: Dictionary = root.get_node("/root/DataDB").table("dungeons")
	check(gs.open_dungeons() == ["catacomb", "chapel"], "정복 뒤 출정지 둘")
	gs.depart("chapel")
	check(gs.dungeon()["name"] == "가라앉은 예배당" and _screens.back() == "map", "예배당으로 출정")
	var groups: Array = gs.run.map["nodes"].values().filter(func(n): return n["type"] == "elite").map(func(n): return n["group"])
	check(groups.all(func(g): return g in table["chapel"]["encounters"]["elite"]), "예배당의 적 묶음으로 채움")
	check(gs.boss_data()["name"] == "통곡의 왕비", "예배당의 첫 보스는 지하묘지 차례와 따로")
	check(gs.build_battle("boss")["mods"]["tide"] == table["chapel"]["tide"], "전투에 차오르는 물")
	var crypt: int = meta.clears_in("catacomb")
	bus.battle_ended.emit(true)
	await create_timer(2.0).timeout
	check(int(_params["gold"]) >= 117 and int(_params["gold"]) <= 156, "예배당 보스 골드 +30%%: %s" % _params["gold"])
	gs.take_relic("")
	check(meta.clears_in("chapel") == 1 and meta.clears_in("catacomb") == crypt, "정복은 그 출정지에만 셈")
	gs.depart()
	check(not gs.build_battle("boss")["mods"].has("tide"), "지하묘지에는 물이 없음")
	meta.relics = []


func _run() -> void:
	var gs = root.get_node("/root/GameState")
	var bus = root.get_node("/root/EventBus")
	bus.screen_requested.connect(func(s, p):
		_screens.append(s)
		_params = p)
	gs.save_path = "user://flow_test.json"
	gs.new_game()

	# 전멸: 유물 상실, 동료 묘지행, 장비·골드 유지, 주인공 생존
	var meta = gs.meta
	meta.relics = ["whetstone"]
	meta.buy("rusty_blade", 30)
	var companion: String = meta.party[1]
	meta.equip(companion, "rusty_blade", root.get_node("/root/DataDB").table("items"))
	var gold_before: int = meta.gold
	gs.depart()
	check(_screens.back() == "map", "출정 → 맵")
	gs.choose_node(gs.run.next_choices()[0])
	check(_screens.back() == "battle", "첫 노드는 전투")
	var b: Dictionary = gs.build_battle("battle")
	check(b["allies"].size() == 2, "아군 2명 생성")
	for u in b["allies"]:
		u.hp = 0
	bus.battle_ended.emit(false)
	await create_timer(2.0).timeout
	check(gs.run == null, "전멸 후 런 종료")
	check(meta.relics.is_empty(), "전멸 시 유물 상실")
	check(meta.graveyard.size() == 1, "동료 1명 묘지행 (실제 %d)" % meta.graveyard.size())
	check(int(meta.graveyard[0]["battles"]) == 1 and _params["body"].contains("여기 잠들다"), "묘비에 함께한 전투, 전멸 화면에 작별 글")
	check(meta.members.has("hero") and meta.party == ["hero"], "주인공만 남음")
	check("rusty_blade" in meta.inventory and meta.gold == gold_before, "장비·골드 유지")
	check(_screens.back() == "message", "전멸 메시지")

	# 보스 정복: 유물 유지, 정복 수 증가
	var friend: String = meta.hire("archer", "테스트", 0)
	meta.toggle_party(friend, 2)
	meta.relics = ["ember_heart"]
	gs.depart()
	check(gs.boss_data()["name"] == "텅 빈 왕", "첫 정복 전 보스 = 텅 빈 왕")
	check(gs.boss_spoil() == "hollow_crown", "들어가기 전에 이번 보스의 전용 유물을 알 수 있음")
	gs.build_battle("boss")
	var gold_boss: int = meta.gold
	bus.battle_ended.emit(true)
	await create_timer(2.0).timeout
	check(_screens.back() == "reward" and gs.run != null, "보스 승리 → 보상 화면")
	check(int(_params["gold"]) >= 90 and int(_params["gold"]) <= 120 and meta.gold == gold_boss + int(_params["gold"]), "보스 골드 90~120: %s" % _params["gold"])
	check(_params["relics"].size() == 3 and _params["relics"][0] == "hollow_crown", "유물 후보 3개, 첫 칸은 보스 전용: %s" % [_params["relics"]])
	check(not "queens_tear" in _params["relics"], "다른 보스의 유물은 나오지 않음")
	var midway = load("res://hub/meta_state.gd").from_dict(load("res://hub/save_system.gd").load_meta(gs.save_path))
	check(int(midway.clears) == 1 and int(midway.gold) == meta.gold, "보상 화면에서 꺼도 정복과 골드가 저장돼 있음")
	var boss_gold: int = _params["gold"]
	gs.take_relic("hollow_crown")
	check(_screens.back() == "message" and _params["title"] == "던전 정복" and _params["next"] == "hub", "보상 → 정복 → 거점")
	check(_params["body"].contains("획득 골드 %d · 유물 2개" % boss_gold), "정복 화면의 획득 골드에 보스 골드 포함: %s" % _params["body"])
	check(gs.run == null and meta.clears == 1, "정복은 한 번만 셈")
	gs.take_relic("hawk_eye")
	check(meta.relics == ["ember_heart", "hollow_crown"] and meta.clears == 1, "보상을 고른 뒤 또 눌러도 아무 일 없음, 유물 유지: %s" % [meta.relics])
	meta.relics = ["ember_heart"]
	check(meta.members[friend]["battles"] == 1 and meta.members[friend]["clears"] == 1, "살아 돌아온 동료에게 전투·정복 기록")
	check(not _params["body"].contains("잠들다"), "아무도 안 쓰러지면 작별 글 없음")

	# 맹세: 첫 정복으로 두 가지가 열리고, 걸고 출정하면 적이 세지고, 지키고 정복하면 골드와 기록이 남는다
	check(_params["body"].contains("새 출정지가 열렸다: 가라앉은 예배당"), "첫 정복 화면이 새 출정지를 알림")
	check(_params["body"].contains("새 맹세가 열렸다: 핏빛 맹세, 묘석의 맹세"), "첫 정복 화면이 열린 맹세를 알림: %s" % _params["body"])
	check(not _params["body"].contains("맹세를 지켰다"), "맹세를 걸지 않으면 보상 없음")
	gs.depart()
	gs.choose_node(gs.run.next_choices()[0])
	var plain: Dictionary = gs.build_battle("boss")
	for id in ["blood_oath", "stone_oath", "ember_oath"]:
		meta.toggle_oath(id)
	check(gs.build_battle("boss")["mods"] == plain["mods"], "출정 도중에 건 맹세는 이번 출정에 적용되지 않음")
	gs.depart()
	check(gs.run.oaths == ["blood_oath", "stone_oath"], "열리지 않은 맹세는 걸리지 않음: %s" % [gs.run.oaths])
	gs.choose_node(gs.run.next_choices()[0])
	var sworn: Dictionary = gs.build_battle("boss")
	check(is_equal_approx(sworn["mods"]["enemy_atk_mult"], plain["mods"]["enemy_atk_mult"] + 0.15), "핏빛 맹세: 적 공격력 +15%")
	check(is_equal_approx(sworn["mods"]["enemy_hp_mult"], plain["mods"]["enemy_hp_mult"] + 0.2) and sworn["enemies"][0].max_hp > plain["enemies"][0].max_hp, "묘석의 맹세: 적 HP +20%")
	var gold_sworn: int = meta.gold
	meta.relics = ["queens_tear"]
	bus.battle_ended.emit(true)
	await create_timer(2.0).timeout
	check(_params["relics"].size() == 3 and not "queens_tear" in _params["relics"], "이미 가진 보스 유물 자리는 보통 유물로 채움: %s" % [_params["relics"]])
	gold_sworn += int(_params["gold"])
	gs.take_relic("")
	check(meta.relics == ["queens_tear"] and _screens.back() == "message", "지나쳐도 정복 화면으로")
	meta.relics = []
	check(meta.gold == gold_sworn + 110 and _params["body"].contains("골드 +110"), "맹세 보상 골드 +110: %s" % _params["body"])
	check(meta.oath_clears == {"blood_oath": 1, "stone_oath": 1}, "맹세별 정복 기록")
	var kept = load("res://hub/meta_state.gd").from_dict(load("res://hub/save_system.gd").load_meta(gs.save_path))
	check(kept.oaths == meta.oaths and int(kept.oath_clears["blood_oath"]) == 1, "맹세와 기록이 저장됨")
	meta.oaths = ["ash_oath"]
	gs.depart()
	for uid in gs.run.party:
		gs.run.hp[uid] = 1
	var rest_id: String = gs.run.next_choices()[0]
	gs.run.node(rest_id)["type"] = "rest"
	var surprise: Dictionary = gs.cfg("surprise")
	var rest_risk = surprise["rest_ambush_chance"]
	surprise["rest_ambush_chance"] = 0.0
	gs.choose_node(rest_id)
	check(_screens.back() == "rest" and int(gs.run.hp["hero"]) == 1, "모닥불 방 → 고르는 화면, 고르기 전에는 회복 없음")
	gs.camp("rest")
	check(int(gs.run.hp["hero"]) == 1 + roundi(gs.run.max_hp["hero"] * 0.175), "식은 재의 맹세: 모닥불 회복 절반")
	_test_campfire(gs, meta, surprise)
	surprise["rest_ambush_chance"] = rest_risk
	await _test_chapel(gs, bus, meta)
	# 뒤 검사는 정복 1번을 기준으로 한다
	meta.oaths = []
	meta.clears = 1
	meta.dungeon_clears = {"catacomb": 1}
	meta.members[friend]["battles"] = 1
	meta.members[friend]["clears"] = 1
	gs.save_game()

	# 일반 승리 → 보상 화면, 유물 선택. 맵에서 미리 보여 준 적과 그대로 싸운다.
	gs.depart()
	gs.choose_node(gs.run.next_choices()[0])
	check(gs.boss_data()["name"] == "통곡의 왕비", "한 번 정복한 뒤 보스 = 통곡의 왕비")
	var scouted: Array = gs.run.node(gs.run.current)["group"]
	var met: Array = gs.build_battle("battle")["enemies"].map(func(u): return u.id)
	check(met == scouted, "미리 본 적 = 실제 적 (%s / %s)" % [scouted, met])
	bus.battle_ended.emit(true)
	await create_timer(2.0).timeout
	check(_screens.back() == "reward", "일반 승리 → 보상")
	gs.take_relic("hawk_eye")
	check("hawk_eye" in meta.relics and _screens.back() == "map", "유물 획득 후 맵")

	# 이긴 전투에서 동료가 쓰러지면 보상 화면이 알린다
	var name_before: String = meta.members[friend]["name"]
	for u in gs.build_battle("battle")["allies"]:
		if u.uid == friend:
			u.hp = 0
	bus.battle_ended.emit(true)
	await create_timer(2.0).timeout
	check(_screens.back() == "reward" and _params["body"].contains(name_before) and _params["body"].contains("함께 싸운 전투 3번 · 함께한 정복 1번"), "이긴 전투의 작별 글: %s" % _params["body"])
	check(not meta.members.has(friend) and int(meta.graveyard.back()["clears"]) == 1, "묘비에 정복 기록")

	# 이벤트 효과
	var hp_before: int = gs.run.hp["hero"]
	var text: String = gs.apply_event({"hp": -12, "gold": 5})
	check(int(gs.run.hp["hero"]) == maxi(1, hp_before - 12) and text.contains("골드"), "이벤트 효과 적용")

	# 새 이벤트: 저주, 동료 합류
	gs.apply_event({"curse": 1})
	var b2: Dictionary = gs.build_battle("battle")
	check(gs.run.curse == 1 and float(b2["mods"]["enemy_atk_mult"]) >= 1.15, "저주 → 적 공격력 증가")
	var party_before: int = gs.run.party.size()
	var join_text: String = gs.apply_event({"join": 1})
	if party_before < 3:
		check(gs.run.party.size() == party_before + 1 and meta.members.has(gs.run.party.back()), "빈자리 → 동료 합류")
	else:
		check(join_text.contains("골드"), "자리 없음 → 골드")

	# 의외성(2026-12-13): 미믹 상자·매복 전투는 적이 먼저 움직이고, 매복 계획이 붙는다
	var bm: Dictionary = gs.build_battle("mimic")
	check(bm["enemies"][0].id == "mimic" and float(bm["mods"].get("enemy_first", 0)) > 0 and bm.has("ambush"), "미믹 전투: 미믹·적 선공")
	var bb: Dictionary = gs.build_battle("boss")
	check(not bb["ambush"].is_empty(), "보스전은 언제나 매복이 있다")

	# 저장 파일 반영
	var saved: Dictionary = load("res://hub/save_system.gd").load_meta(gs.save_path)
	check(int(saved.get("clears", 0)) == 1, "저장 파일에 정복 기록")
	load("res://hub/save_system.gd").delete(gs.save_path)

	print("\n%d checks, %d failed" % [_count, _fails])
	quit(1 if _fails > 0 else 0)
