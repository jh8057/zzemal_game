extends Node3D
## 전투 화면 조립: 배경·카메라·유닛 뷰·바닥 표시·HUD·전투 흐름을 코드로 만든다. params: {kind}

const BattleState = preload("res://battle/logic/battle_state.gd")
const BattleFlow = preload("res://battle/battle_flow.gd")
const UnitView = preload("res://battle/view/unit_view.gd")
const RangeView = preload("res://battle/view/range_view.gd")
const BattleText = preload("res://battle/view/battle_text.gd")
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
var _light := "dim"


func setup(params: Dictionary) -> void:
	_kind = params.get("kind", "battle")


func _ready() -> void:
	var data := GameState.build_battle(_kind)
	_light = String(data.get("light", "dim"))
	_camera = DungeonSet.build_battle(self, _light)
	var state = BattleState.new(data["allies"], data["enemies"], DataDB.table("skills"), DataDB.config(), data["mods"])
	_flow = BattleFlow.new()
	_flow.name = "BattleFlow"
	add_child(_flow)
	_flow.setup(state)
	for u in state.all_units():
		_add_view(u)
	EventBus.unit_spawned.connect(_add_view)
	var ranges = RangeView.new()
	add_child(ranges)
	ranges.setup(_flow)
	var fx = AttackFx.new()
	add_child(fx)
	fx.setup(state)
	_build_hud(state)
	_connect_hints()
	_flow.start.call_deferred()


func _add_view(u) -> void:
	var v = UnitView.new()
	add_child(v)
	v.weak_query = _flow.weak_state
	v.setup(u)
	_views[u] = v


func _threat_on_actor(e) -> bool:
	return _flow.my_turn() and _flow.threatens(e, _flow.actor)


## 유닛 머리 위 화면 좌표.
func screen_pos(u) -> Vector2:
	var v = _views.get(u)
	if v == null:
		return get_viewport().get_visible_rect().size / 2
	return _camera.unproject_position(v.global_position + Vector3(0, 2.2 * u.scale, 0))


func _build_hud(state) -> void:
	var hud := CanvasLayer.new()
	add_child(hud)
	hud.add_child(Vignette.new())
	var root := Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud.add_child(root)

	var bars = OverheadBars.new()
	bars.locate = screen_pos
	bars.state = state
	bars.threat_query = _threat_on_actor
	root.add_child(bars)

	var top := VBoxContainer.new()
	top.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP)
	top.grow_horizontal = Control.GROW_DIRECTION_BOTH
	top.offset_top = 12
	top.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(top)
	var title: String = {"battle": "", "elite": "정예", "boss": "보스 · 텅 빈 왕"}.get(_kind, "")
	if title != "":
		var t := ThemeSetup.label(title, 18, Color(0.95, 0.4, 0.3))
		t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		top.add_child(t)
	top.add_child(TimelineBar.new())
	var light_txt: String = {"bright": "등불 밝음 · 약점이 오래 열린다", "dark": "어둠 속 전투 · 차례 시간 감소 · 약점이 짧다 · 적 공격 강화"}.get(_light, "")
	if light_txt != "":
		var lt := ThemeSetup.label(light_txt, 14, Color(1, 0.85, 0.5) if _light == "bright" else Color(1, 0.45, 0.35))
		lt.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		top.add_child(lt)

	var bottom := CenterContainer.new()
	bottom.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_WIDE)
	bottom.grow_vertical = Control.GROW_DIRECTION_BEGIN
	bottom.offset_bottom = -36
	bottom.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(bottom)
	var bar = ActionBar.new()
	bar.flow = _flow
	bottom.add_child(bar)

	var text = BattleText.new()
	text.locate = screen_pos
	root.add_child(text)

	var tip = UnitTooltip.new()
	tip.locate = screen_pos
	tip.state = state
	root.add_child(tip)


## 아래쪽 키 안내 줄.
func _connect_hints() -> void:
	EventBus.player_turn_started.connect(func(_a, _t): EventBus.key_hint_changed.emit("WASD 이동 (움직이면 시간 시작)   반짝이는 적에게 공격하면 치명타   등 뒤는 배후 공격   {end_turn} 턴 넘기기"))
	EventBus.turn_started.connect(func(a, _p): EventBus.key_hint_changed.emit("" if a.is_ally else "적의 차례"))
	EventBus.action_started.connect(func(a, _s, t, _w, _c):
		if not a.is_ally and t.any(func(u): return u.is_ally):
			EventBus.key_hint_changed.emit("붉은 원이 가득 차기 직전에 {dodge} 회피!"))
	EventBus.battle_ended.connect(func(_v): EventBus.key_hint_changed.emit(""))
