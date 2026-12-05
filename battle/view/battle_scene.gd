extends Node3D
## 전투 씬 조립: 환경·카메라·유닛 뷰·HUD·전투 흐름을 코드로 만든다.

const Unit = preload("res://actors/unit.gd")
const BattleState = preload("res://battle/logic/battle_state.gd")
const BattleFlow = preload("res://battle/battle_flow.gd")
const UnitView = preload("res://battle/view/unit_view.gd")
const TimingUI = preload("res://battle/view/timing_ui.gd")
const HpBar = preload("res://ui/hp_bar.gd")
const GaugeBar = preload("res://ui/gauge_bar.gd")
const TimelineBar = preload("res://ui/timeline_bar.gd")
const ActionMenu = preload("res://ui/action_menu.gd")
const ResultScreen = preload("res://ui/result_screen.gd")

const SLOT_SPACING := 1.6


func _ready() -> void:
	_build_environment()
	var setup := GameState.next_battle()
	var allies := _make_units(setup.get("allies", []), true)
	var enemies := _make_units(setup.get("enemies", []), false)
	var state = BattleState.new(allies, enemies, DataDB.table("skills"), DataDB.config())
	for u in state.all_units():
		_add_unit_view(u)
	_build_hud(state)
	var flow = BattleFlow.new()
	flow.name = "BattleFlow"
	add_child(flow)
	flow.setup(state)
	flow.start.call_deferred()


func _make_units(ids: Array, ally: bool) -> Array:
	var out: Array = []
	for i in ids.size():
		var data: Dictionary = DataDB.unit(ids[i]) if ally else DataDB.enemy(ids[i])
		out.append(Unit.from_data(ids[i], data, ally, i + 1))
	return out


## 슬롯 1(앞열)이 가운데에 가깝다.
func _add_unit_view(u) -> void:
	var side := -1.0 if u.is_ally else 1.0
	var home := Vector3(side * (1.2 + (u.slot - 1) * SLOT_SPACING), 0, (u.slot - 1) * 0.6)
	var view = UnitView.new()
	add_child(view)
	view.setup(u, home)


func _build_environment() -> void:
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.03, 0.03, 0.05)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.25, 0.25, 0.35)
	env.ambient_light_energy = 0.6
	env.fog_enabled = true
	env.fog_light_color = Color(0.08, 0.08, 0.12)
	env.fog_density = 0.04
	env.glow_enabled = true
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	var world := WorldEnvironment.new()
	world.environment = env
	add_child(world)

	var sun := DirectionalLight3D.new()
	sun.light_color = Color(0.6, 0.65, 0.9)
	sun.light_energy = 0.5
	sun.shadow_enabled = true
	sun.rotation_degrees = Vector3(-50, -30, 0)
	add_child(sun)

	var torch := OmniLight3D.new()
	torch.light_color = Color(1.0, 0.55, 0.25)
	torch.light_energy = 2.0
	torch.omni_range = 8.0
	torch.position = Vector3(0, 3, 2)
	add_child(torch)

	var floor_mesh := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(30, 30)
	floor_mesh.mesh = plane
	var floor_mat := StandardMaterial3D.new()
	floor_mat.albedo_color = Color(0.12, 0.11, 0.1)
	floor_mesh.material_override = floor_mat
	add_child(floor_mesh)

	# 고정 사선 카메라
	var cam := Camera3D.new()
	cam.position = Vector3(-2.0, 4.5, 7.0)
	cam.fov = 45
	add_child(cam)
	cam.look_at(Vector3(0, 0.8, 0.5))


func _build_hud(state) -> void:
	var hud := CanvasLayer.new()
	add_child(hud)
	var root := Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud.add_child(root)

	var top := MarginContainer.new()
	top.set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE)
	for side in ["left", "right", "top"]:
		top.add_theme_constant_override("margin_" + side, 16)
	root.add_child(top)
	var top_row := HBoxContainer.new()
	top.add_child(top_row)
	top_row.add_child(_bars_column(state.allies))
	var spacer := Control.new()
	spacer.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	top_row.add_child(spacer)
	top_row.add_child(_bars_column(state.enemies))

	var timeline = TimelineBar.new()
	timeline.position = Vector2(16, 110)
	root.add_child(timeline)

	var bottom := MarginContainer.new()
	bottom.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_LEFT)
	bottom.grow_vertical = Control.GROW_DIRECTION_BEGIN
	for side in ["left", "bottom"]:
		bottom.add_theme_constant_override("margin_" + side, 16)
	root.add_child(bottom)
	var bottom_col := VBoxContainer.new()
	bottom.add_child(bottom_col)
	bottom_col.add_child(ActionMenu.new())
	bottom_col.add_child(GaugeBar.new())
	var keys := Label.new()
	keys.text = "confirm: Space/Z   parry: X/Shift   menu: Up/Down"
	keys.modulate = Color(1, 1, 1, 0.5)
	bottom_col.add_child(keys)

	root.add_child(TimingUI.new())
	root.add_child(ResultScreen.new())


func _bars_column(units: Array) -> VBoxContainer:
	var col := VBoxContainer.new()
	for u in units:
		var bar = HpBar.new()
		col.add_child(bar)
		bar.setup(u)
	return col
