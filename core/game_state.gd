extends Node
## 메타·런 진행을 묶고 화면 전환을 요청한다. 규칙은 hub/·map/·battle/logic의 순수 클래스에 있다.

const MetaState = preload("res://hub/meta_state.gd")
const SaveSystem = preload("res://hub/save_system.gd")
const DungeonRun = preload("res://map/dungeon_run.gd")
const MapGenerator = preload("res://map/map_generator.gd")
const Rewards = preload("res://map/rewards.gd")
const UnitFactory = preload("res://actors/unit_factory.gd")
const RelicEffects = preload("res://battle/logic/relic_effects.gd")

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
	meta.dismiss_companions()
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


## 멤버 정보: 주인공(거점 명단) 또는 이번 출정에서 만난 동료.
func member(uid: String) -> Dictionary:
	if meta.members.has(uid):
		return meta.members[uid]
	return run.members.get(uid, {}) if run != null else {}


func member_max_hp(uid: String) -> int:
	return UnitFactory.max_hp_of(member(uid), DataDB.table("units"), DataDB.table("items"), relic_mods())


# --- 런 ---

func depart() -> void:
	meta.runs += 1
	var max_hps := {}
	for uid in meta.party:
		max_hps[uid] = member_max_hp(uid)
	run = DungeonRun.new(MapGenerator.generate(cfg("map"), rng), meta.party, max_hps, int(cfg("map").get("sight", 1)))
	goto("map")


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
			var ids: Array = DataDB.table("events").keys()
			goto("event", {"event_id": ids[rng.randi() % ids.size()]})
		"companion":
			goto("companion", {"candidates": companion_candidates(2)})
		"rest":
			var pct := float(cfg("rest").get("heal_pct", 0.3))
			run.heal_pct(pct)
			goto("message", {"title": "휴식", "body": "모닥불 곁에서 숨을 고른다.\n파티 HP %d%% 회복." % roundi(pct * 100), "next": "map"})
		"treasure":
			_offer_reward("treasure", "보물 상자", "녹슨 상자 안에서 무언가 빛난다.")


## 전투 씬이 호출: 현재 노드에 맞는 아군/적 Unit 생성.
func build_battle(kind: String) -> Dictionary:
	_battle_kind = kind
	var mods := relic_mods()
	var allies: Array = []
	for i in run.party.size():
		var uid: String = run.party[i]
		allies.append(UnitFactory.build_ally(member(uid), DataDB.table("units"), DataDB.table("items"), mods, i + 1, int(run.hp[uid])))
	var depth := int(run.node(run.current).get("depth", 0))
	var sc := cfg("scaling")
	mods["enemy_hp_mult"] = 1.0 + float(sc.get("hp_per_row", 0)) * depth
	mods["enemy_atk_mult"] = 1.0 + float(sc.get("atk_per_row", 0)) * depth + float(sc.get("curse_atk", 0)) * run.curse
	var key := Rewards.encounter_key(kind, depth, int(cfg("map").get("normal2_from", 3)))
	var pool: Array = DataDB.table("encounters").get(key, [["ghoul"]])
	var group: Array = pool[rng.randi() % pool.size()]
	var enemies: Array = []
	for i in group.size():
		enemies.append(UnitFactory.build_enemy(group[i], DataDB.table("enemies"), i + 1, mods))
	_battle_allies = allies
	return {"allies": allies, "enemies": enemies, "mods": mods}


func _on_battle_ended(victory: bool) -> void:
	await get_tree().create_timer(float(cfg("flow").get("battle_end_pause_ms", 1200)) / 1000.0).timeout
	var hp_after := {}
	for u in _battle_allies:
		hp_after[u.uid] = u.hp
	run.apply_battle(hp_after, MetaState.HERO_UID)
	if not victory:
		_finish_run(false)
		return
	run.change_hp_all(int(relic_mods().get("post_battle_heal", 0)))
	_bury_fallen()
	if _battle_kind == "boss":
		_finish_run(true)
	else:
		_offer_reward(_battle_kind, "승리", "")


func _offer_reward(kind: String, title: String, body: String) -> void:
	var gold := Rewards.roll_gold(kind, cfg("rewards"), rng)
	meta.gold += gold
	run.gold_earned += gold
	var choices := Rewards.roll_relic_choices(kind, meta.relics, DataDB.table("relics"), cfg("rewards"), rng)
	goto("reward", {"title": title, "body": body, "gold": gold, "relics": choices})


func take_relic(relic_id: String) -> void:
	if relic_id != "" and not relic_id in meta.relics:
		meta.relics.append(relic_id)
		run.relics_gained.append(relic_id)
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
		var pool: Array = DataDB.table("relics").keys().filter(func(k): return not k in meta.relics)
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


## 이벤트 합류: 빈자리가 있으면 무작위 직업 동료, 없으면 골드.
func _event_join() -> String:
	if run.party.size() >= int(cfg("hub").get("max_party", 2)):
		meta.gold += 25
		return "자리가 없어 사례금만 받았다. 골드 +25"
	var c: Dictionary = companion_candidates(1)[0]
	return recruit(c["class_id"], c["name"])


## 던전에서 만나는 동료 후보 count명(서로 다른 직업): [{class_id, name}]
func companion_candidates(count: int) -> Array:
	var classes: Array = MetaState.hireable(DataDB.table("units"))
	var names: Array = cfg("hub").get("names", ["이름 없는 자"])
	var out: Array = []
	while out.size() < count and not classes.is_empty():
		var cls: String = classes.pop_at(rng.randi() % classes.size())
		out.append({"class_id": cls, "name": names[rng.randi() % names.size()]})
	return out


## 동료 합류(이번 출정 한정). 자리가 꽉 차 있으면 지금 동료와 교대한다. 결과 문장을 돌려준다.
func recruit(class_id: String, member_name: String) -> String:
	var lines: Array = []
	if run.party.size() >= int(cfg("hub").get("max_party", 2)):
		var old: String = run.party.back()
		lines.append("%s은(는) 다른 길로 떠났다." % member(old).get("name", ""))
		run.remove_member(old)
	var uid: String = run.new_companion(class_id, member_name)
	run.add_member(uid, member_max_hp(uid))
	lines.append("%s(%s)이(가) 합류했다." % [member_name, DataDB.unit(class_id).get("class", class_id)])
	return "\n".join(lines)


func _bury_fallen() -> void:
	var place := "%d구역" % (int(run.node(run.current).get("depth", 0)) + 1)
	for uid in run.fallen:
		if meta.members.has(uid) and uid != MetaState.HERO_UID:
			meta.bury(uid, meta.runs, place)
		elif run.members.has(uid):
			var m: Dictionary = run.members[uid]
			meta.graveyard.append({"name": m["name"], "class_id": m["class_id"], "run": meta.runs, "place": place})
			run.members.erase(uid)


func _finish_run(cleared: bool) -> void:
	var body := ""
	if cleared:
		meta.clears += 1
		body = "텅 빈 왕이 쓰러졌다.\n획득 골드 %d · 유물 %d개는 다음 출정에도 함께한다." % [run.gold_earned, meta.relics.size()]
	else:
		_bury_fallen()
		var lost: int = meta.relics.size()
		meta.relics = []
		body = "방랑기사가 쓰러졌다. 거점에서 다시 눈을 뜬다.\n함께한 동료는 어둠 속에 남았다. 유물 %d개를 잃었다. (장비·골드는 유지)" % lost
	run = null
	save_game()
	goto("message", {"title": "던전 정복" if cleared else "패배", "body": body, "next": "hub"})
