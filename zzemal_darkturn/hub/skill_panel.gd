extends RefCounted
## 거점 "스킬 편성": 멤버 → 칸(Q/E) → 후보 스킬 선택. 직업별 후보는 units.json의 skill_pool.

const ListMenu = preload("res://ui/list_menu.gd")
const MetaState = preload("res://hub/meta_state.gd")
const UnitFactory = preload("res://actors/unit_factory.gd")

const KEY_NAMES := {"q": "Q 스킬", "e": "E 추가 스킬"}

var hub


func _init(hub_screen) -> void:
	hub = hub_screen


func _menu(title: String, items: Array, on_chosen: Callable):
	var m = ListMenu.new()
	m.set_items(title, items)
	m.chosen.connect(on_chosen)
	hub.show_panel(m)
	return m


func members() -> void:
	var meta = GameState.meta
	var items: Array = []
	for uid in [MetaState.HERO_UID] + meta.companions():
		var m: Dictionary = meta.members[uid]
		var names: Array = UnitFactory.loadout_skills(m, DataDB.unit(m["class_id"]), DataDB.table("items")).map(func(id): return DataDB.skill(id).get("name", id))
		items.append({"id": uid, "label": m["name"], "desc": " / ".join(names)})
	_menu("스킬 편성", items, func(uid, _j): slots(uid))


func slots(uid: String) -> void:
	var m: Dictionary = GameState.meta.members[uid]
	var base: Dictionary = DataDB.unit(m["class_id"])
	var current: Array = UnitFactory.loadout_skills(m, base, DataDB.table("items"))
	var items: Array = [{"id": null, "label": "평타: " + DataDB.skill(current[0]).get("name", ""), "desc": DataDB.skill(current[0]).get("desc", "")}]
	var i := 1
	for key in ["q", "e"]:
		if base.get("skill_pool", {}).get(key, []).is_empty():
			continue
		var sid: String = current[i]
		items.append({"id": key, "label": "%s: %s" % [KEY_NAMES[key], DataDB.skill(sid).get("name", sid)], "desc": DataDB.skill(sid).get("desc", "")})
		i += 1
	var menu = _menu(m["name"], items, func(key, _j):
		if key != null:
			pick(uid, key))
	menu.cancelled.connect(members)


func pick(uid: String, key: String) -> void:
	var m: Dictionary = GameState.meta.members[uid]
	var items: Array = []
	for sid in DataDB.unit(m["class_id"]).get("skill_pool", {}).get(key, []):
		var s: Dictionary = DataDB.skill(sid)
		var cd := int(s.get("cooldown", 0))
		items.append({"id": sid, "label": s.get("name", sid) + ("  (대기 %d턴)" % cd if cd > 0 else ""), "desc": s.get("desc", "")})
	var menu = _menu(KEY_NAMES[key] + " 선택", items, func(sid, _j):
		GameState.meta.set_skill(uid, key, sid)
		GameState.save_game()
		slots(uid))
	menu.cancelled.connect(slots.bind(uid))
