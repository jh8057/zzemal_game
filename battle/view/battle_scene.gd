extends Node3D
## 전투 화면 조립: 배경·카메라·유닛 뷰·바닥 표시·HUD·전투 흐름을 코드로 만든다. params: {kind}
## 턴 조명: 적 턴에는 화면이 어두운 붉은빛, 내 턴이 오면 흰 빛이 번쩍인 뒤 평소 색.

const BattleState = preload("res://battle/logic/battle_state.gd")
const BattleFlow = preload("res://battle/battle_flow.gd")
const UnitView = preload("res://battle/view/unit_view.gd")
const RangeView = preload("res://battle/view/range_view.gd")
const BattleText = preload("res://battle/view/battle_text.gd")
const AttackFx = preload("res://battle/view/attack_fx.gd")
const UnitTooltip = preload("res://ui/unit_tooltip.gd")
const DungeonSet = preload("res://fx/dungeon_set.gd")
const PhaseBar = preload("res://ui/phase_bar.gd")
const OverheadBars = preload("res://ui/overhead_bars.gd")
const ActionBar = preload("res://ui/action_bar.gd")
const Vignette = preload("res://ui/vignette.gd")
const ThemeSetup = preload("res://ui/theme_setup.gd")

var _kind := "battle"
var _camera: Camera3D
var _views := {}
var _flow
var _tint := ColorRect.new()
var _first_turn := true


func setup(params: Dictionary) -> void:
	_kind = params.get("kind", "battle")


func _ready() -> void:
	_camera = DungeonSet.build_battle(self)
	var data := GameState.build_battle(_kind)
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
	_camera.follow(_views[state.hero()])
	_flow.start.call_deferred()


func _add_view(u) -> void:
	var v = UnitView.new()
	add_child(v)
	v.weak_query = _flow.weak_state
	v.setup(u)
	_views[u] = v


## 유닛 머리 위 화면 좌표.
func screen_pos(u) -> Vector2:
	var v = _views.get(u)
	if v == null:
		return get_viewport().get_visible_rect().size / 2
	return _camera.unproject_position(v.global_position + Vector3(0, 2.2 * u.scale, 0))


func _build_hud(state) -> void:
	var hud := CanvasLayer.new()
	add_child(hud)
	_tint.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_tint.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_tint.color = Color(0, 0, 0, 0)
	hud.add_child(_tint)
	hud.add_child(Vignette.new())
	EventBus.phase_changed.connect(_on_phase)
	EventBus.phase_time.connect(_on_phase_time)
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
	var title: String = {"battle": "", "elite": "정예", "boss": "보스 · 텅 빈 왕"}.get(_kind, "")
	if title != "":
		var t := ThemeSetup.label(title, 18, Color(0.95, 0.4, 0.3))
		t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		top.add_child(t)
	var pb := CenterContainer.new()
	pb.add_child(PhaseBar.new())
	top.add_child(pb)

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


## 턴 조명. 적 턴 = 어두운 붉은빛, 내 턴 = 흰 빛 번쩍임 후 투명.
func _on_phase(phase: String, _total: float) -> void:
	var tw := create_tween()
	if phase == "danger":
		tw.tween_property(_tint, "color", Color(0.45, 0.02, 0.0, 0.22), 0.25)
	else:
		_tint.color = Color(1, 0.97, 0.9, 0.0 if _first_turn else 0.25)
		_first_turn = false
		tw.tween_property(_tint, "color", Color(1, 1, 1, 0.0), 0.45)


## 내 턴이 곧 끝나면 붉은빛이 살짝 맥동하며 예고한다.
func _on_phase_time(phase: String, remaining: float, _total: float) -> void:
	if phase == "attack" and remaining < float(_flow.state.config.get("turn", {}).get("warn_ms", 700)):
		_tint.color = Color(0.5, 0.03, 0.0, 0.08 + 0.1 * absf(sin(Time.get_ticks_msec() / 90.0)))


## 아래쪽 키 안내 줄.
func _connect_hints() -> void:
	EventBus.phase_changed.connect(func(p, _t):
		if p == "attack":
			EventBus.key_hint_changed.emit("움직이면 턴 시작   {confirm} 평타 3연타 → {skill_1} {skill_2} 연계   반짝일 때 치면 치명타   {end_turn} 턴 넘기기")
		else:
			EventBus.key_hint_changed.emit("적 턴: 공격 불가!   붉은 원을 벗어나거나, 다 차기 직전 {dodge} 구르기(무적)"))
	EventBus.battle_ended.connect(func(_v): EventBus.key_hint_changed.emit(""))
