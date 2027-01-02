extends Node
## 메타·런 진행을 묶고 화면 전환을 요청한다. 규칙은 hub/·map/·battle/logic의 순수 클래스에 있다.

const MetaState = preload("res://hub/meta_state.gd")
const SaveSystem = preload("res://hub/save_system.gd")
const DungeonRun = preload("res://map/dungeon_run.gd")
const MapGenerator = preload("res://map/map_generator.gd")
const Rewards = preload("res://map/rewards.gd")
const UnitFactory = preload("res://actors/unit_factory.gd")
const Oaths = preload("res://hub/oaths.gd")
const RelicEffects = preload("res://battle/logic/relic_effects.gd")
const Ambush = preload("res://battle/logic/ambush.gd")
const Campfire = preload("res://map/campfire.gd")
const Dungeons = preload("res://map/dungeons.gd")
const Forge = preload("res://battle/logic/forge.gd")

var meta
var run
var rng := RandomNumberGenerator.new()
var save_path := "user://save.json"
var _battle_allies: Array = []
var _battle_kind := ""


func _ready() -> void:
	rng.randomize()
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--save-path="):
			save_path = arg.trim_prefix("--save-path=")
		elif arg.begins_with("--seed="):
			rng.seed = int(arg.trim_prefix("--seed="))
	EventBus.battle_ended.connect(_on_battle_ended)


func cfg(key: String) -> Dictionary:
	return DataDB.config().get(key, {})


func goto(screen: String, params: Dictionary = {}) -> void:
	EventBus.screen_requested.emit(screen, params)


# --- 저장 / 시작 ---

func boot() -> void:
	var data := SaveSystem.load_meta(save_path)
	meta = MetaState.from_dict(data) if not data.is_empty() else MetaState.new_game(cfg("hub"), DataDB.table("units"), rng)
	meta.sanitize_party(DataDB.table("units"), int(cfg("hub").get("max_party", 2)))
	save_game()
	_intro_or_hub(data.is_empty())


func new_game() -> void:
	meta = MetaState.new_game(cfg("hub"), DataDB.table("units"), rng)
	run = null
	save_game()
	_intro_or_hub(true)


## 새 게임이면 세계관 소개(임시안) 후 거점.
func _intro_or_hub(fresh: bool) -> void:
	var intro: Dictionary = DataDB.table("story").get("intro", {})
	if fresh and not intro.is_empty():
		goto("message", {"title": intro.get("title", ""), "body": intro.get("body", ""), "next": "hub"})
	else:
		goto("hub")


func save_game() -> void:
	SaveSystem.save(save_path, meta.to_dict())
	EventBus.meta_changed.emit()


func relic_mods() -> Dictionary:
	return RelicEffects.compute(meta.relics, DataDB.table("relics"))


## 지금 걸려 있는 맹세(출정 전 거점 기준).
func active_oaths() -> Array:
	return Oaths.active(meta.oaths, DataDB.table("oaths"), meta.clears)


## 이번 출정에 걸고 온 맹세의 효과 합계.
func oath_mods() -> Dictionary:
	return RelicEffects.compute(run.oaths, DataDB.table("oaths"))


func member_max_hp(uid: String) -> int:
	return UnitFactory.max_hp_of(meta.members[uid], DataDB.table("units"), DataDB.table("items"), relic_mods())


# --- 런 ---

## 지금 갈 수 있는 출정지 id.
func open_dungeons() -> Array:
	return Dungeons.unlocked(DataDB.table("dungeons"), meta.clears)


## 이번 출정지의 데이터(이름·모습·고유 규칙).
func dungeon() -> Dictionary:
	return DataDB.table("dungeons")[run.dungeon]


func encounters() -> Dictionary:
	return Dungeons.encounters(DataDB.table("encounters"), dungeon())


func depart(dungeon_id: String = Dungeons.FIRST) -> void:
	meta.runs += 1
	var max_hps := {}
	for uid in meta.party:
		max_hps[uid] = member_max_hp(uid)
	var map: Dictionary = MapGenerator.generate(cfg("map"), rng)
	run = DungeonRun.new(map, meta.party, max_hps, int(cfg("map").get("sight", 1)))
	run.dungeon = dungeon_id
	Rewards.assign_encounters(map["nodes"], encounters(), int(cfg("map").get("normal2_from", 3)), rng, meta.clears_in(dungeon_id))
	run.oaths = active_oaths()
	for uid in meta.party:
		run.heal_mult[uid] = UnitFactory.heal_mult_of(meta.members[uid], DataDB.table("items"))
	goto("map")


## 이번 출정 보스의 적 데이터(이름·쓰러질 때 문장). 보스 방 묶음의 첫 번째가 보스다.
func boss_data() -> Dictionary:
	return DataDB.table("enemies")[boss_id()]


func boss_id() -> String:
	return run.node(run.map["boss"])["group"][0]


## 이번 보스의 전용 유물 id. 없거나 이미 가졌으면 "".
func boss_spoil() -> String:
	var rid := Rewards.boss_relic(boss_id(), DataDB.table("relics"))
	return "" if rid in meta.relics else rid


## 방 이동. 처음 들어간 방만 내용이 일어나고, 들렀던 방은 지나가기만 한다.
func choose_node(id: String) -> void:
	var moved: Dictionary = run.move_to(id)
	if not moved["fresh"]:
		goto("map")
		return
	var kind: String = moved["node"]["type"]
	match kind:
		"battle", "elite", "boss":
			goto("battle", {"kind": kind})
		"event":
			var ids: Array = Dungeons.events(DataDB.table("events"), run.dungeon)
			goto("event", {"event_id": ids[rng.randi() % ids.size()]})
		"rest":
			goto("rest")
		"treasure":
			if rng.randf() < float(cfg("surprise").get("mimic_chance", 0)):
				goto("message", {"title": "상자가 입을 벌렸다", "body": "자물쇠에 손이 닿자 뚜껑 안쪽에서 이빨이 드러났다.", "next": "battle", "next_params": {"kind": "mimic"}})
				return
			_offer_reward("treasure", "보물 상자", "녹슨 상자 안에서 무언가 빛난다. 손에 묻은 것은 녹이 아니었다.")


func rest_ambush_chance() -> float:
	return float(cfg("surprise").get("rest_ambush_chance", 0))


## 모닥불에서 고른 일(T-04). 고른 일은 언제나 이루어지고 습격은 그 뒤에 온다. 불침번에는 습격이 없다.
func camp(action: String, pick: Dictionary = {}) -> void:
	var r: Dictionary = Campfire.settle(run, meta.members, DataDB.table("skills"), DataDB.table("forge"), cfg("rest"), oath_mods(), action, pick)
	if action != "watch" and rng.randf() < rest_ambush_chance():
		goto("message", {"title": "습격", "body": r["body"] + "\n\n그때 어둠이 먼저 움직였다. 불은 짓밟혀 꺼졌다.", "next": "battle", "next_params": {"kind": "ambush"}})
	else:
		goto("message", {"title": r["title"], "body": r["body"], "next": "map"})


## 이번 전투에서 쓸 스킬 표(벼린 스킬 반영).
func battle_skills() -> Dictionary:
	return Forge.apply(DataDB.table("skills"), DataDB.table("forge"), Campfire.active(run))


## 전투 씬이 호출: 현재 노드에 맞는 아군/적 Unit 생성.
func build_battle(kind: String) -> Dictionary:
	_battle_kind = kind
	var mods := relic_mods()
	var oath := oath_mods()
	for k in oath:
		mods[k] = float(mods.get(k, 0)) + float(oath[k])
	var allies: Array = []
	for i in run.party.size():
		var uid: String = run.party[i]
		allies.append(UnitFactory.build_ally(meta.members[uid], DataDB.table("units"), DataDB.table("items"), mods, i + 1, int(run.hp[uid])))
	var room: Dictionary = run.node(run.current)
	var depth := int(room.get("depth", 0))
	if kind in ["ambush", "mimic"]:
		mods["enemy_first"] = 1.0
	var sc := cfg("scaling")
	var sd := mini(depth, int(sc.get("max_depth", 99)))
	mods["enemy_hp_mult"] = 1.0 + float(sc.get("hp_per_row", 0)) * sd + float(mods.get("enemy_hp_pct", 0))
	mods["enemy_atk_mult"] = 1.0 + float(sc.get("atk_per_row", 0)) * sd + float(sc.get("curse_atk", 0)) * run.curse + float(mods.get("enemy_atk_pct", 0))
	# 맵에서 미리 보여 준 적과 그대로 싸운다. 미믹·습격·이벤트 전투는 방에 정해 둔 적이 없어 지금 뽑는다.
	var group: Array = room.get("group", []) if room.get("type", "") == kind else []
	if group.is_empty():
		var key := Rewards.encounter_key(kind, depth, int(cfg("map").get("normal2_from", 3)))
		var pool: Array = encounters().get(key, [["ghoul"]])
		group = pool[rng.randi() % pool.size()]
	if dungeon().has("tide"):
		mods["tide"] = dungeon()["tide"]
	var enemies: Array = []
	for i in group.size():
		enemies.append(UnitFactory.build_enemy(group[i], DataDB.table("enemies"), i + 1, mods))
	# 주인공은 보스에게서 얻은 유물을 몸에 지닌다(모습만)
	allies[0].trophies = meta.relics.filter(func(k): return DataDB.table("relics")[k].has("boss"))
	_battle_allies = allies
	var ambush := Ambush.roll(kind, depth, DataDB.config(), encounters(), rng)
	return {"allies": allies, "enemies": enemies, "mods": mods, "ambush": ambush}


func _on_battle_ended(victory: bool) -> void:
	await get_tree().create_timer(float(cfg("flow").get("battle_end_pause_ms", 1200)) / 1000.0).timeout
	var hp_after := {}
	for u in _battle_allies:
		hp_after[u.uid] = u.hp
	meta.add_service(hp_after.keys(), "battles")
	if not victory:
		_wipe()
		return
	run.apply_battle(hp_after, MetaState.HERO_UID)
	run.change_hp_all(int(relic_mods().get("post_battle_heal", 0)))
	var farewell := _bury_fallen()
	if _battle_kind == "boss":
		_conquer()
		_offer_reward("boss", boss_data()["name"] + " 격파", "\n\n".join([boss_data().get("spoils", ""), farewell].filter(func(t): return t != "")))
	else:
		_offer_reward(_battle_kind, "승리", farewell)


func _offer_reward(kind: String, title: String, body: String) -> void:
	var gold := roundi(Rewards.roll_gold(kind, cfg("rewards"), rng) * float(dungeon().get("gold_mult", 1.0)))
	meta.gold += gold
	run.gold_earned += gold
	var rcfg: Dictionary = cfg("rewards")
	var choices := Rewards.roll_relic_choices(kind, meta.relics, DataDB.table("relics"), rcfg, rng, run.relic_dry)
	if kind == "boss":
		choices = Rewards.with_boss_relic(choices, boss_id(), meta.relics, DataDB.table("relics"), rcfg)
	var hint := ""
	if not choices.is_empty():
		run.relic_dry = 0
	elif Rewards.relic_is_chancy(kind, rcfg) and not Rewards.relic_pool(meta.relics, DataDB.table("relics")).is_empty():
		# 유물을 모두 가졌으면 후보가 없어 빈 것이므로 실패로 세지 않는다(확정 안내도 하지 않음).
		run.relic_dry += 1
		if Rewards.relic_chance("battle", rcfg, run.relic_dry) >= 1.0:
			hint = "이번엔 유물이 없다. 다음 전투 보상에는 유물이 반드시 있다."
	if kind == "boss":
		save_game()
	goto("reward", {"title": title, "body": body, "gold": gold, "relics": choices, "hint": hint})


func take_relic(relic_id: String) -> void:
	if run == null:
		return   # 정복 보상을 이미 골랐다(연달아 눌림)
	if relic_id != "" and not relic_id in meta.relics:
		meta.relics.append(relic_id)
		run.relics_gained.append(relic_id)
	if run.conquest != "":
		_end_run("던전 정복", run.conquest % [run.gold_earned, meta.relics.size()])
	else:
		goto("map")


## 이벤트 선택 결과 적용. 결과 설명 문장을 돌려준다.
func apply_event(effects: Dictionary) -> String:
	var lines: Array = []
	if effects.has("gold"):
		meta.gold = maxi(0, meta.gold + int(effects["gold"]))
		lines.append("골드 %+d" % int(effects["gold"]))
	if effects.has("hp"):
		run.change_hp_all(int(effects["hp"]))
		lines.append("파티 HP %+d" % int(effects["hp"]))
	if int(effects.get("relic", 0)) > 0:
		var pool := Rewards.relic_pool(meta.relics, DataDB.table("relics"))
		if not pool.is_empty():
			var rid: String = pool[rng.randi() % pool.size()]
			meta.relics.append(rid)
			run.relics_gained.append(rid)
			lines.append("유물 획득: %s" % DataDB.table("relics")[rid]["name"])
	if int(effects.get("curse", 0)) > 0:
		run.curse += int(effects["curse"])
		lines.append("저주: 이번 출정 동안 적 공격력 +%d%%" % roundi(float(cfg("scaling").get("curse_atk", 0)) * 100 * run.curse))
	if int(effects.get("gamble", 0)) > 0:
		if rng.randf() < 0.5:
			meta.gold += 50
			lines.append("금화를 움켜쥐었다. 골드 +50")
		else:
			run.change_hp_all(-15)
			lines.append("무언가가 손을 물었다. 파티 HP -15")
	if int(effects.get("join", 0)) > 0:
		lines.append(_event_join())
	return "\n".join(lines) if not lines.is_empty() else "아무 일도 일어나지 않았다."


## 빈자리가 있으면 무작위 직업 동료가 무료로 합류(거점 명단에도 추가), 없으면 골드.
func _event_join() -> String:
	if run.party.size() >= int(cfg("hub").get("max_party", 3)):
		meta.gold += 25
		return "자리가 없어 사례금만 받았다. 골드 +25"
	var classes: Array = MetaState.hireable(DataDB.table("units"))
	var class_id: String = classes[rng.randi() % classes.size()]
	var names: Array = cfg("hub").get("names", ["이름 없는 자"])
	var uid: String = meta.add_member(class_id, names[rng.randi() % names.size()])
	meta.party.append(uid)
	run.add_member(uid, member_max_hp(uid))
	return "%s(%s)이(가) 합류했다." % [meta.members[uid]["name"], DataDB.unit(class_id).get("class", class_id)]


## 쓰러진 동료를 묻고, 화면에 띄울 작별 글을 돌려준다(없으면 빈 글).
func _bury_fallen() -> String:
	var lines: Array = []
	for uid in run.fallen:
		if meta.members.has(uid):
			var m: Dictionary = meta.members[uid]
			lines.append("%s %s, 여기 잠들다. %s" % [DataDB.unit(m["class_id"]).get("class", ""), m["name"], MetaState.service_text(m)])
			meta.bury(uid, meta.runs, "%s %d구역" % [dungeon()["name"], int(run.node(run.current).get("depth", 0)) + 1])
	if not lines.is_empty():
		lines.append("지니던 장비는 거점 창고로 돌아갔다.")
	return "\n".join(lines)


## 보스를 이긴 순간 정복을 센다: 정복 수, 맹세 보상, 동료 기록. 보상 화면에서 게임을 꺼도 정복이 남도록 여기서 끝낸다.
## 보여 줄 글은 run.conquest에 두었다가 보상을 고른 뒤(take_relic) 띄운다. 골드와 유물 수(%d 두 개)는 그때 채운다.
func _conquer() -> void:
	meta.add_service(run.party, "clears")
	var table: Dictionary = DataDB.table("oaths")
	var before: Array = Oaths.unlocked(table, meta.clears)
	var known := open_dungeons()
	meta.add_clear(run.dungeon)
	var opened: Array = Oaths.unlocked(table, meta.clears).filter(func(id): return not id in before)
	var next_boss: String = Rewards.boss_group(encounters(), meta.clears_in(run.dungeon))[0]
	var body: String = boss_data()["defeat"] + "\n획득 골드 %d · 유물 %d개는 다음 출정에도 함께한다."
	body += "\n%s의 다음 보스: " % dungeon()["name"] + DataDB.table("enemies")[next_boss]["name"]
	if not run.oaths.is_empty():
		var reward := Oaths.gold(run.oaths, table)
		meta.fulfil_oaths(run.oaths, reward)
		body += "\n맹세를 지켰다: %s · 골드 +%d" % [Oaths.names(run.oaths, table), reward]
	if not opened.is_empty():
		body += "\n거점에 새 맹세가 열렸다: %s" % Oaths.names(opened, table)
	for id in open_dungeons():
		if not id in known:
			body += "\n새 출정지가 열렸다: " + DataDB.table("dungeons")[id]["name"]
	run.conquest = body


func _wipe() -> void:
	for uid in run.party:
		if uid != MetaState.HERO_UID and not uid in run.fallen:
			run.fallen.append(uid)
	var farewell := _bury_fallen()
	var lost: int = meta.relics.size()
	meta.relics = []
	var body := "파티가 전멸했다. 방랑기사는 거점에서 다시 눈을 뜬다.\n쓰러진 동료는 돌아오지 않는다. 유물 %d개를 잃었다. (장비·골드는 유지)" % lost
	if farewell != "":
		body += "\n\n" + farewell
	_end_run("전멸", body)


func _end_run(title: String, body: String) -> void:
	run = null
	save_game()
	goto("message", {"title": title, "body": body, "next": "hub"})
