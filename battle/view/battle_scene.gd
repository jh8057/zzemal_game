extends Node3D
## 전투 화면 조립: 배경·카메라·유닛 뷰·HUD·전투 흐름을 코드로 만든다. params: {kind}

const BattleState = preload("res://battle/logic/battle_state.gd")
const BattleFlow = preload("res://battle/battle_flow.gd")
const UnitView = preload("res://battle/view/unit_view.gd")
const TimingUI = preload("res://battle/view/timing_ui.gd")
const DungeonSet = preload("res://fx/dungeon_set.gd")
const HpBar = preload("res://ui/hp_bar.gd")
const GaugeBar = preload("res://ui/gauge_bar.gd")
const TimelineBar = preload("res://ui/timeline_bar.gd")
const ActionMenu = preload("res://ui/action_menu.gd")
const TargetSelector = preload("res://ui/target_selector.gd")
const Vignette = preload("res://ui/vignette.gd")
const ThemeSetup = preload("res://ui/theme_setup.gd")

const SLOT_X := [1.5, 3.0, 4.5]
const SLOT_Z := [0.3, -0.2, 0.3]

var _kind := "battle"
var _camera: Camera3D
var _views := {}
var _selector


func setup(params: Dictionary) -> void:
	_kind = params.get("kind", "battle")


func _ready() -> void:
	_camera = DungeonSet.build_battle(self)
	var data := GameState.build_battle(_kind)
	var state = BattleState.new(data["allies"], data["enemies"], DataDB.table("skills"), DataDB.config(), data["mods"])
	for u in state.all_units():
		var v = UnitView.new()
		add_child(v)
		v.setup(u, slot_position)
		_views[u] = v
	_build_hud(state)
	var flow = BattleFlow.new()
	flow.name = "BattleFlow"
	add_child(flow)
	flow.setup(state)
	flow.start.call_deferred()
	_connect_hints()


## 아래쪽 키 안내 줄을 전투 상황에 맞게 바꾼다.
func _connect_hints() -> void:
	EventBus.action_menu_requested.connect(func(_a, _o): EventBus.key_hint_changed.emit("↑↓ 스킬 고르기   {confirm} 결정   (회색 = 지금 못 쓰는 스킬)"))
	EventBus.target_selection_started.connect(func(_a, _s, _t): EventBus.key_hint_changed.emit("방향키 대상 고르기   {confirm} 결정   {cancel} 스킬 다시 고르기"))
	EventBus.turn_started.connect(func(_a, _p): EventBus.key_hint_changed.emit(""))
	EventBus.attack_timing_started.connect(func(_a, _t, _b, _m, _w): EventBus.key_hint_changed.emit(""))
	EventBus.battle_ended.connect(func(_v): EventBus.key_hint_changed.emit(""))


## 슬롯 1(앞열)이 가운데에 가깝다. 아군 왼쪽, 적 오른쪽.
func slot_position(u) -> Vector3:
	var i := clampi(u.slot - 1, 0, 2)
	var side := -1.0 if u.is_ally else 1.0
	return Vector3(side * SLOT_X[i], 0, SLOT_Z[i])


## 유닛 머리 위 화면 좌표(타이밍 UI용).
func screen_pos(u) -> Vector2:
	var v = _views.get(u)
	if v == null:
		return get_viewport().get_visible_rect().size / 2
	return _camera.unproject_position(v.global_position + Vector3(0, 2.3 * u.scale, 0))


func _build_hud(state) -> void:
	var hud := CanvasLayer.new()
	add_child(hud)
	hud.add_child(Vignette.new())
	var root := Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud.add_child(root)

	var top := MarginContainer.new()
	top.set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE)
	for side in ["left", "right", "top"]:
		top.add_theme_constant_override("margin_" + side, 18)
	root.add_child(top)
	var col := VBoxContainer.new()
	top.add_child(col)
	var title: String = {"battle": "", "elite": "정예", "boss": "보스 · 텅 빈 왕"}.get(_kind, "")
	if title != "":
		col.add_child(ThemeSetup.label(title, 20, Color(0.95, 0.4, 0.3)))
	col.add_child(TimelineBar.new())

	var bottom := MarginContainer.new()
	bottom.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_WIDE)
	bottom.grow_vertical = Control.GROW_DIRECTION_BEGIN
	for side in ["left", "right"]:
		bottom.add_theme_constant_override("margin_" + side, 18)
	bottom.add_theme_constant_override("margin_bottom", 34)
	root.add_child(bottom)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 16)
	bottom.add_child(row)
	var left := VBoxContainer.new()
	left.alignment = BoxContainer.ALIGNMENT_END
	row.add_child(left)
	left.add_child(GaugeBar.new())
	left.add_child(_cards(state.allies))
	var mid := CenterContainer.new()
	mid.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row.add_child(mid)
	mid.add_child(ActionMenu.new())
	var right := VBoxContainer.new()
	right.alignment = BoxContainer.ALIGNMENT_END
	row.add_child(right)
	right.add_child(_cards(state.enemies))

	var timing = TimingUI.new()
	timing.locate = screen_pos
	root.add_child(timing)
	_selector = TargetSelector.new()
	add_child(_selector)


func _cards(units: Array) -> VBoxContainer:
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 4)
	for u in units:
		var c = HpBar.new()
		col.add_child(c)
		c.setup(u)
	return col


## 마우스로 유닛 클릭 → 대상 선택.
func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		var best = null
		var best_d := 70.0
		for u in _views:
			var d := screen_pos(u).distance_to(event.position + Vector2(0, -60))
			if d < best_d:
				best_d = d
				best = u
		if best != null:
			_selector.pick(best)
