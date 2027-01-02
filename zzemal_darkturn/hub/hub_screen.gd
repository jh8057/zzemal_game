extends Node3D
## 거점: 화톳불 주변 파티(3D) + 메뉴(출정·편성·고용·상점·장비·묘지).

const DungeonSet = preload("res://fx/dungeon_set.gd")
const Models = preload("res://battle/view/models.gd")
const Oaths = preload("res://hub/oaths.gd")
const HubPanels = preload("res://hub/hub_panels.gd")
const ListMenu = preload("res://ui/list_menu.gd")
const ThemeSetup = preload("res://ui/theme_setup.gd")
const Vignette = preload("res://ui/vignette.gd")

var candidates: Array = []
var _main_menu
var _holder := VBoxContainer.new()
var _status := ThemeSetup.label("", 16)
var _panels
var _models := Node3D.new()


func _ready() -> void:
	DungeonSet.build_hub(self)
	add_child(_models)
	var hub_cfg := GameState.cfg("hub")
	candidates = GameState.meta.roll_candidates(GameState.rng, DataDB.table("units"), hub_cfg.get("names", []), int(hub_cfg.get("hire_candidates", 3)))
	_panels = HubPanels.new(self)
	_build_ui()
	EventBus.meta_changed.connect(refresh)
	refresh()
	if GameState.meta.runs == 0:
		EventBus.help_requested.emit.call_deferred()


func _build_ui() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	layer.add_child(Vignette.new())
	var margin := MarginContainer.new()
	margin.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	for side in ["left", "top", "right", "bottom"]:
		margin.add_theme_constant_override("margin_" + side, 28)
	margin.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(margin)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 24)
	row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	margin.add_child(row)
	var left := VBoxContainer.new()
	left.add_theme_constant_override("separation", 12)
	row.add_child(left)
	left.add_child(ThemeSetup.label("거점 · 꺼지지 않는 화톳불", 26, ThemeSetup.ACCENT))
	left.add_child(ThemeSetup.ornament(300.0))
	left.add_child(_status)
	_main_menu = ListMenu.new()
	_main_menu.allow_cancel = false
	_main_menu.chosen.connect(_on_main_chosen)
	left.add_child(_main_menu)
	var spacer := Control.new()
	spacer.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	spacer.mouse_filter = Control.MOUSE_FILTER_IGNORE
	row.add_child(spacer)
	_holder.custom_minimum_size = Vector2(420, 0)
	row.add_child(_holder)


func refresh() -> void:
	var meta = GameState.meta
	var relic_names: Array = []
	for rid in meta.relics:
		relic_names.append(DataDB.table("relics")[rid]["name"])
	_status.text = "골드 %d   출정 %d   정복 %d\n유물: %s" % [meta.gold, meta.runs, meta.clears,
		", ".join(relic_names) if not relic_names.is_empty() else "없음"]
	var party_names: Array = []
	for uid in meta.party:
		party_names.append(meta.members[uid]["name"])
	var oath_table: Dictionary = DataDB.table("oaths")
	var sworn: Array = GameState.active_oaths()
	var oath_line := "\n맹세: %s (정복하면 골드 +%d)" % [Oaths.names(sworn, oath_table), Oaths.gold(sworn, oath_table)] if not sworn.is_empty() else ""
	var oaths_open: bool = not Oaths.unlocked(oath_table, meta.clears).is_empty()
	_main_menu.set_items("", [
		{"id": "depart", "label": "출정", "desc": "파티: " + " · ".join(party_names) + oath_line + ("" if GameState.open_dungeons().size() > 1 else "\n지하묘지를 정복하면 새 출정지가 열린다.")},
		{"id": "oaths", "label": "맹세" + (" (%d)" % sworn.size() if not sworn.is_empty() else ""), "disabled": not oaths_open,
			"desc": "출정에 제약을 걸고, 지킨 채 정복하면 골드를 더 받는다." if oaths_open else "던전을 한 번 정복하면 열린다."},
		{"id": "party", "label": "파티 편성", "desc": "출정할 동료와 순서(전투 시작 위치)를 정한다."},
		{"id": "hire", "label": "고용", "desc": "동료를 고용한다. (임시: 허브 기능 확정 전)"},
		{"id": "shop", "label": "장비 상점"},
		{"id": "equip", "label": "장비 장착"},
		{"id": "skills", "label": "스킬 편성", "desc": "직업마다 Q·E 스킬을 후보 중에서 고른다."},
		{"id": "graveyard", "label": "묘지 · 기록"},
		{"id": "help", "label": "조작법", "desc": "키 설명과 전투 진행 방법."},
		{"id": "new_game", "label": "처음부터 다시"},
	], true)
	_place_models()


func _on_main_chosen(id, _i: int) -> void:
	if id == "depart" and GameState.open_dungeons().size() < 2:
		GameState.depart()
		return
	if id == "help":
		EventBus.help_requested.emit()
		return
	_panels.open(id)


## 오른쪽 패널에 메뉴를 띄운다. 메인 메뉴는 비활성.
func show_panel(menu) -> void:
	for c in _holder.get_children():
		c.queue_free()
	_main_menu.set_active(false)
	_holder.add_child(menu)
	menu.cancelled.connect(close_panel)


func close_panel() -> void:
	for c in _holder.get_children():
		c.queue_free()
	_main_menu.set_active(true)
	refresh()


## 화톳불 둘레에 파티, 뒤쪽에 대기 중인 동료.
func _place_models() -> void:
	for c in _models.get_children():
		c.queue_free()
	var meta = GameState.meta
	var units: Dictionary = DataDB.table("units")
	var idx := 0
	for uid in meta.party:
		var a := lerpf(-0.9, 0.9, float(idx) / maxf(1.0, meta.party.size() - 1)) if meta.party.size() > 1 else 0.0
		_spawn(units, meta.members[uid], Vector3(sin(a) * 2.0 + 1.2, 0, -cos(a) * 1.8))
		idx += 1
	var bench: Array = meta.companions().filter(func(uid): return not uid in meta.party)
	for i in bench.size():
		_spawn(units, meta.members[bench[i]], Vector3(4.2 + i * 0.9, 0, -2.4))


func _spawn(units: Dictionary, member: Dictionary, pos: Vector3) -> void:
	var data: Dictionary = units.get(member["class_id"], {})
	var c: Array = data.get("color", [0.5, 0.5, 0.5])
	var m: Node3D = Models.build(data.get("model", "knight"), Color(c[0], c[1], c[2]))
	Models.arm(m.get_node("Body"), member.get("equip", {}).get("weapon", ""))
	m.position = pos
	_models.add_child(m)
	m.look_at(Vector3(1.2, 0, 1.5), Vector3.UP)
