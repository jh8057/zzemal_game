extends Node3D
## 전투 화면 조립: 배경·카메라·유닛 뷰·바닥 표시·HUD·전투 흐름을 코드로 만든다. params: {kind}
## 마우스: 적을 클릭하면 대상 고르기, 타이밍 고리가 떠 있으면 어디를 클릭해도 판정.

const BattleState = preload("res://battle/logic/battle_state.gd")
const BattleFlow = preload("res://battle/battle_flow.gd")
const UnitView = preload("res://battle/view/unit_view.gd")
const TargetView = preload("res://battle/view/target_view.gd")
const TimingView = preload("res://ui/timing_view.gd")
const AmbushFx = preload("res://battle/view/ambush_fx.gd")
const BattleText = preload("res://battle/view/battle_text.gd")
const TideView = preload("res://battle/view/tide_view.gd")
const TideBar = preload("res://ui/tide_bar.gd")
const AttackFx = preload("res://battle/view/attack_fx.gd")
const UnitTooltip = preload("res://ui/unit_tooltip.gd")
const DungeonSet = preload("res://fx/dungeon_set.gd")
const TimelineBar = preload("res://ui/timeline_bar.gd")
const OverheadBars = preload("res://ui/overhead_bars.gd")
const ActionBar = preload("res://ui/action_bar.gd")
const Vignette = preload("res://ui/vignette.gd")
const ThemeSetup = preload("res://ui/theme_setup.gd")

var _kind := "battle"
var _camera: Camera3D
var _views := {}
var _flow


func setup(params: Dictionary) -> void:
	_kind = params.get("kind", "battle")


func _ready() -> void:
	_camera = DungeonSet.build_battle(self, GameState.dungeon()["look"])
	var data := GameState.build_battle(_kind)
	var state = BattleState.new(data["allies"], data["enemies"], GameState.battle_skills(), DataDB.config(), data["mods"])
	_flow = BattleFlow.new()
	_flow.name = "BattleFlow"
	add_child(_flow)
	_flow.setup(state, data.get("ambush", {}))
	for u in state.all_units():
		_add_view(u, false)
	EventBus.unit_spawned.connect(_add_view.bind(true))
	if state.tide.active():
		add_child(TideView.new())
	add_child(AmbushFx.new())
	var marks = TargetView.new()
	add_child(marks)
	marks.setup(_flow)
	var fx = AttackFx.new()
	add_child(fx)
	fx.setup(state)
	_build_hud(state)
	_connect_hints()
	_flow.start.call_deferred()


func _add_view(u, emerge: bool) -> void:
	var v = UnitView.new()
	add_child(v)
	v.setup(u, emerge)
	_views[u] = v


## 화면 클릭: 타이밍 중이면 판정, 아군 차례면 클릭한 적을 대상으로.
func _unhandled_input(event: InputEvent) -> void:
	if not (event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT):
		return
	if _flow.ring != null:
		get_viewport().set_input_as_handled()
		_flow.press_timing()
		return
	if not _flow.my_turn():
		return
	var best = null
	var best_d := 70.0
	for e in _flow.targetable():
		var d: float = (screen_pos(e) + Vector2(0, 55)).distance_to(event.position)
		if d < best_d:
			best_d = d
			best = e
	if best != null:
		get_viewport().set_input_as_handled()
		_flow.select_focus(best)

## 유닛 머리 위 화면 좌표.
func screen_pos(u) -> Vector2:
	var v = _views.get(u)
	if v == null:
		return get_viewport().get_visible_rect().size / 2
	return _camera.unproject_position(v.global_position + Vector3(0, 2.2 * u.scale, 0))


func _build_hud(state) -> void:
	var hud := CanvasLayer.new()
	add_child(hud)
	var vignette := Vignette.new()
	if GameState.dungeon()["look"] == "chapel":
		vignette.material.set_shader_parameter("edge", Vector3(0.0, 0.05, 0.08))
		vignette.material.set_shader_parameter("strength", 0.72)
	hud.add_child(vignette)
	var root := Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud.add_child(root)

	var bars = OverheadBars.new()
	bars.locate = screen_pos
	bars.state = state
	root.add_child(bars)

	var top := VBoxContainer.new()
	top.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP)
	top.grow_horizontal = Control.GROW_DIRECTION_BOTH
	top.offset_top = 12
	top.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(top)
	var title: String = {"battle": "", "elite": "정예", "boss": "보스 · " + String(GameState.boss_data()["name"]), "mimic": "미믹!", "ambush": "습격!"}.get(_kind, "")
	if title != "":
		var t := ThemeSetup.label(title, 18, Color(0.95, 0.4, 0.3))
		t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		top.add_child(t)
	top.add_child(TimelineBar.new())
	if state.tide.active():
		var tide_bar = TideBar.new()
		tide_bar.tide = state.tide
		top.add_child(tide_bar)

	var bottom := CenterContainer.new()
	bottom.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_WIDE)
	bottom.grow_vertical = Control.GROW_DIRECTION_BEGIN
	bottom.offset_bottom = -36
	bottom.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(bottom)
	var bar = ActionBar.new()
	bar.flow = _flow
	bottom.add_child(bar)

	var timing = TimingView.new()
	timing.locate = screen_pos
	root.add_child(timing)

	var text = BattleText.new()
	text.locate = screen_pos
	root.add_child(text)

	var tip = UnitTooltip.new()
	tip.locate = screen_pos
	tip.state = state
	root.add_child(tip)


## 아래쪽 키 안내 줄.
func _connect_hints() -> void:
	EventBus.player_turn_started.connect(func(_a): EventBus.key_hint_changed.emit("←→ 또는 클릭 대상 고르기   {confirm} 평타   {skill_1} {skill_2} 스킬   {end_turn} 방어"))
	EventBus.turn_started.connect(func(a, _p): EventBus.key_hint_changed.emit("" if a.is_ally else "적의 차례"))
	EventBus.timing_started.connect(func(_t, _r): EventBus.key_hint_changed.emit("고리가 금빛 원에 겹칠 때 {confirm} 또는 클릭!"))
	EventBus.ambush_started.connect(func(_s): EventBus.key_hint_changed.emit(""))
	EventBus.battle_ended.connect(func(_v): EventBus.key_hint_changed.emit(""))
