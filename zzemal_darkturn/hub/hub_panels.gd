extends RefCounted
## 허브 하위 메뉴(편성·고용·상점·장비·묘지). 메뉴를 만들어 hub.show_panel()로 띄운다.

const ListMenu = preload("res://ui/list_menu.gd")
const MetaState = preload("res://hub/meta_state.gd")
const Oaths = preload("res://hub/oaths.gd")
const Dungeons = preload("res://map/dungeons.gd")
const Rewards = preload("res://map/rewards.gd")
const SkillPanel = preload("res://hub/skill_panel.gd")

const SLOT_NAMES := {"weapon": "무기", "armor": "갑옷", "trinket": "장신구"}
const STAT_NAMES := {"hp": "HP", "atk": "공격", "def": "방어", "speed": "속도"}

var hub
var _skills


func _init(hub_screen) -> void:
	hub = hub_screen
	_skills = SkillPanel.new(hub_screen)


func open(id: String) -> void:
	match id:
		"depart": dungeons()
		"oaths": oaths()
		"party": party()
		"hire": hire()
		"shop": shop()
		"equip": equip_members()
		"skills": _skills.members()
		"graveyard": graveyard()
		"new_game": new_game()


func _menu(title: String, items: Array, on_chosen: Callable, keep_index := false):
	var m = ListMenu.new()
	m.set_items(title, items, keep_index)
	m.chosen.connect(on_chosen)
	hub.show_panel(m)
	return m


func _meta():
	return GameState.meta


func _commit() -> void:
	GameState.save_game()


static func mods_text(mods: Dictionary) -> String:
	var parts: Array = []
	for k in mods:
		var v := float(mods[k])
		parts.append(("%s %+d" % [STAT_NAMES.get(k, k), int(v)]) if v == roundf(v) else ("%s %+.1f" % [STAT_NAMES.get(k, k), v]))
	return ", ".join(parts)


## 장비의 수치와, 무기라면 그 무기의 평타 설명.
static func item_text(it: Dictionary) -> String:
	var out := mods_text(it["mods"])
	if it["slot"] == "weapon":
		out += "\n" + (String(DataDB.skill(it["attack"])["desc"]) if it.has("attack") else "평타는 직업의 기본 공격 그대로다.")
	return out


func _class_line(class_id: String) -> String:
	var d: Dictionary = DataDB.unit(class_id)
	var skills: Array = []
	for s in d.get("skills", []):
		skills.append(DataDB.skill(s).get("name", s))
	for key in ["q", "e"]:
		var pool: Array = d.get("skill_pool", {}).get(key, [])
		if not pool.is_empty():
			skills.append("|".join(pool.map(func(id): return DataDB.skill(id).get("name", id))))
	return "%s · HP %d 공격 %d 방어 %d 속도 %d · %s" % [d.get("class", class_id), int(d["hp"]), int(d["atk"]), int(d["def"]), int(d["speed"]), "/".join(skills)]


# --- 출정지 ---

func dungeons() -> void:
	var meta = _meta()
	var table: Dictionary = DataDB.table("dungeons")
	var items: Array = []
	for id in GameState.open_dungeons():
		var d: Dictionary = table[id]
		var boss: String = Rewards.boss_group(Dungeons.encounters(DataDB.table("encounters"), d), meta.clears_in(id))[0]
		var lines: Array = [d["desc"], Dungeons.rule_text(d), "보스: %s · 정복 %d번" % [DataDB.enemy(boss)["name"], meta.clears_in(id)]]
		if float(d["gold_mult"]) > 1.0:
			lines.append("골드 보상 +%d%%" % roundi((float(d["gold_mult"]) - 1.0) * 100))
		items.append({"id": id, "label": d["name"], "desc": "\n".join(lines.filter(func(t): return t != ""))})
	_menu("어디로 갈까", items, func(id, _j): GameState.depart(id))


# --- 맹세 ---

func oaths() -> void:
	var meta = _meta()
	var table: Dictionary = DataDB.table("oaths")
	var open_ids: Array = Oaths.unlocked(table, meta.clears)
	var items: Array = []
	for id in table:
		var o: Dictionary = table[id]
		if not id in open_ids:
			items.append({"id": id, "label": "???", "disabled": true, "desc": "%d번 정복하면 열린다." % int(o["clears"])})
			continue
		var done := int(meta.oath_clears.get(id, 0))
		items.append({"id": id, "label": "%s%s  +%dG" % ["[걸었다] " if id in meta.oaths else "", o["name"], int(o["gold"])],
			"desc": o["desc"] + "\n" + ("이 맹세를 지키고 정복 %d번" % done if done > 0 else "아직 지켜 낸 적 없다")})
	_menu("맹세 · 지키고 정복하면 골드 +%d" % Oaths.gold(GameState.active_oaths(), table), items, func(id, _j):
		meta.toggle_oath(id)
		_commit()
		oaths(), true)


# --- 편성 ---

func party() -> void:
	var meta = _meta()
	var items: Array = []
	for uid in [MetaState.HERO_UID] + meta.companions():
		var m: Dictionary = meta.members[uid]
		var pos: int = meta.party.find(uid)
		var tag := "[%d번] " % (pos + 1) if pos >= 0 else "[대기] "
		var service := MetaState.service_text(m) if uid != MetaState.HERO_UID else ""
		items.append({"id": uid, "label": tag + m["name"], "desc": _class_line(m["class_id"]) + ("\n" + service if service != "" else "")})
	_menu("파티 편성 (최대 %d명)" % int(GameState.cfg("hub").get("max_party", 3)), items, _on_party_member)


func _on_party_member(uid, _i) -> void:
	var meta = _meta()
	var opts: Array = []
	if uid in meta.party:
		opts.append({"id": "up", "label": "앞으로"})
		opts.append({"id": "down", "label": "뒤로"})
		if uid != MetaState.HERO_UID:
			opts.append({"id": "toggle", "label": "파티에서 빼기"})
	else:
		var full: bool = meta.party.size() >= int(GameState.cfg("hub").get("max_party", 3))
		opts.append({"id": "toggle", "label": "파티에 넣기", "disabled": full})
	var m = _menu(meta.members[uid]["name"], opts, func(op, _j):
		match op:
			"up": meta.move_in_party(uid, -1)
			"down": meta.move_in_party(uid, 1)
			"toggle": meta.toggle_party(uid, int(GameState.cfg("hub").get("max_party", 3)))
		_commit()
		party())
	m.cancelled.connect(party)


# --- 고용 ---

func hire() -> void:
	var meta = _meta()
	var items: Array = []
	for i in hub.candidates.size():
		var c: Dictionary = hub.candidates[i]
		items.append({"id": i, "label": "%s (%s)  %dG" % [c["name"], DataDB.unit(c["class_id"]).get("class", ""), c["cost"]],
			"disabled": meta.gold < int(c["cost"]), "desc": _class_line(c["class_id"])})
	if items.is_empty():
		items.append({"id": -1, "label": "오늘은 찾아온 자가 없다", "disabled": true})
	_menu("고용 (골드 %d)" % meta.gold, items, func(i, _j):
		var c: Dictionary = hub.candidates[i]
		var uid: String = meta.hire(c["class_id"], c["name"], int(c["cost"]))
		if uid != "":
			hub.candidates.remove_at(i)
			meta.toggle_party(uid, int(GameState.cfg("hub").get("max_party", 3)))
			_commit()
		hire())


# --- 상점 ---

func shop() -> void:
	var meta = _meta()
	var items: Array = []
	var table: Dictionary = DataDB.table("items")
	for id in table:
		var it: Dictionary = table[id]
		items.append({"id": id, "label": "%s  %dG" % [it["name"], int(it["price"])], "disabled": meta.gold < int(it["price"]),
			"desc": "%s · 보유 %d · %s" % [SLOT_NAMES[it["slot"]], meta.inventory.count(id), item_text(it)]})
	_menu("장비 상점 (골드 %d)" % meta.gold, items, _on_shop_buy, true)


func _on_shop_buy(id, _j) -> void:
	_meta().buy(id, int(DataDB.table("items")[id]["price"]))
	_commit()
	shop()


# --- 장비 ---

func equip_members() -> void:
	var meta = _meta()
	var items: Array = []
	for uid in [MetaState.HERO_UID] + meta.companions():
		var m: Dictionary = meta.members[uid]
		var eq: Array = []
		for s in MetaState.EQUIP_SLOTS:
			if m["equip"].get(s, "") != "":
				eq.append(DataDB.table("items")[m["equip"][s]]["name"])
		items.append({"id": uid, "label": m["name"], "desc": "장착: " + (", ".join(eq) if not eq.is_empty() else "없음")})
	_menu("장비 장착", items, func(uid, _j): equip_slots(uid))


func equip_slots(uid: String) -> void:
	var m: Dictionary = _meta().members[uid]
	var items: Array = []
	for s in MetaState.EQUIP_SLOTS:
		var cur: String = m["equip"].get(s, "")
		items.append({"id": s, "label": "%s: %s" % [SLOT_NAMES[s], DataDB.table("items")[cur]["name"] if cur != "" else "-"]})
	var menu = _menu(m["name"], items, func(s, _j): equip_pick(uid, s))
	menu.cancelled.connect(equip_members)


func equip_pick(uid: String, slot_name: String) -> void:
	var meta = _meta()
	var table: Dictionary = DataDB.table("items")
	var items: Array = [{"id": "", "label": "해제"}]
	var seen := {}
	for id in meta.inventory:
		if table[id]["slot"] == slot_name and not seen.has(id):
			seen[id] = true
			items.append({"id": id, "label": table[id]["name"], "desc": item_text(table[id])})
	var menu = _menu(SLOT_NAMES[slot_name] + " 선택", items, func(id, _j):
		if id == "":
			meta.unequip(uid, slot_name)
		else:
			meta.equip(uid, id, table)
		_commit()
		equip_slots(uid))
	menu.cancelled.connect(equip_slots.bind(uid))


# --- 묘지 ---

func graveyard() -> void:
	var meta = _meta()
	var items: Array = []
	for g in meta.graveyard:
		var service := MetaState.service_text(g)
		items.append({"id": null, "label": "%s (%s)" % [g["name"], DataDB.unit(g["class_id"]).get("class", "")],
			"desc": "%d번째 출정, %s에서 잠듦" % [int(g["run"]), g.get("place", "?")] + ("\n" + service if service != "" else "")})
	if items.is_empty():
		items.append({"id": null, "label": "아직 아무도 잠들지 않았다"})
	_menu("묘지 · 출정 %d · 정복 %d" % [meta.runs, meta.clears], items, func(_id, _j): pass)


func new_game() -> void:
	_menu("모든 기록을 지우고 처음부터?", [{"id": "no", "label": "아니오"}, {"id": "yes", "label": "예, 지운다"}], func(id, _j):
		if id == "yes":
			GameState.new_game()
		else:
			hub.close_panel())
