extends CanvasLayer
## 조작법 안내: 화면 아래 상황별 키 안내 줄 + help 키(F1/H)로 여는 전체 조작법 창.
## main.gd가 하나만 만들어 계속 둔다. 안내 문구는 EventBus.key_hint_changed로 바꾼다.

const ThemeSetup = preload("res://ui/theme_setup.gd")

const SHORT := {KEY_ESCAPE: "Esc", KEY_BACKSPACE: "Backspace"}

var _bar := ThemeSetup.label("", 16)
var _corner := ThemeSetup.label("", 14, Color(1, 1, 1, 0.55))
var _overlay := Control.new()


## InputMap에 등록된 키보드 키 이름. 예: keys("confirm") → "Space / Z / Enter"
static func keys(action: String) -> String:
	var names: Array = []
	if not InputMap.has_action(action):
		return action
	for ev in InputMap.action_get_events(action):
		if ev is InputEventKey:
			var code: int = ev.physical_keycode if ev.physical_keycode != 0 else ev.keycode
			names.append(SHORT.get(code, OS.get_keycode_string(code)))
	return " / ".join(names)


## 문장 속 {액션 이름}(예: {confirm} {skill_1})을 실제 키 이름으로 바꾼다.
static func fill(text: String) -> String:
	var re := RegEx.create_from_string("\\{([a-z_0-9]+)\\}")
	for m in re.search_all(text):
		text = text.replace(m.get_string(), "[" + keys(m.get_string(1)) + "]")
	return text


func _ready() -> void:
	layer = 20
	var root := Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(root)
	for l in [_bar, _corner]:
		l.add_theme_constant_override("outline_size", 6)
		l.add_theme_color_override("font_outline_color", Color.BLACK)
		root.add_child(l)
	_bar.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_bar.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_WIDE)
	_bar.offset_top = -30
	_bar.offset_bottom = -6
	_corner.text = fill("{help} 조작법")
	_corner.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	_corner.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
	_corner.offset_left = -260
	_corner.offset_right = -14
	_corner.offset_top = 8
	_build_overlay(root)
	EventBus.key_hint_changed.connect(set_hint)
	EventBus.help_requested.connect(show_help)


func set_hint(text: String) -> void:
	_bar.text = fill(text)


func show_help() -> void:
	_overlay.visible = true


func _build_overlay(root: Control) -> void:
	_overlay.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_overlay.visible = false
	root.add_child(_overlay)
	var dim := ColorRect.new()
	dim.color = Color(0, 0, 0, 0.72)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_overlay.add_child(dim)
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_overlay.add_child(center)
	var panel := PanelContainer.new()
	panel.custom_minimum_size = Vector2(760, 0)
	center.add_child(panel)
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 6)
	panel.add_child(col)
	col.add_child(ThemeSetup.label("조작법", 26, ThemeSetup.ACCENT))
	_section(col, "메뉴", [
		fill("고르기 : 방향키   결정 : {confirm}   뒤로 : {cancel}   (마우스 클릭도 가능)"),
	])
	_section(col, "전투", [
		"이동 : W A S D (또는 방향키, 패드 왼쪽 스틱)",
		fill("기본 공격 : {confirm}     스킬 : {skill_1}     추가 스킬(돌진 등) : {skill_2}"),
		fill("턴 넘기기 : {end_turn}"),
	])
	_section(col, "전투 진행", [
		"1. 위쪽 칩이 행동 순서. 내 차례가 오면 그 캐릭터를 직접 움직인다.",
		"2. 처음 움직이는 순간부터 제한 시간이 흐른다(아래 막대). 적은 그동안 멈춰 있다.",
		"3. 한 차례에 공격 또는 스킬 1번. 방랑기사의 돌진 베기는 그와 별개로 1번 더.",
		"4. 금색 원 = 내 공격 사거리. 원 안의 적이 금빛으로 반짝일 때 공격하면 치명타.",
		"5. 공격 동작에도 시간이 든다. 칼을 휘두르기 전에 시간이 끝나면 공격은 무산된다.",
		"6. 공격 후 남은 시간에 물러나자. 옅은 붉은 원 = 적이 다음 차례에 닿는 범위.",
		"7. 강한 스킬은 쓰고 나면 몇 턴 동안 다시 못 쓴다(대기 턴).",
	])
	col.add_child(ThemeSetup.label(fill("{confirm} · {cancel} · {help} 로 닫기"), 15, Color(1, 1, 1, 0.5)))


func _section(col: VBoxContainer, title: String, lines: Array) -> void:
	var t := ThemeSetup.label(title, 19, ThemeSetup.ACCENT)
	col.add_child(t)
	for line in lines:
		col.add_child(ThemeSetup.label(line, 16))


## 창이 열려 있는 동안 다른 입력은 막는다.
func _input(event: InputEvent) -> void:
	if event.is_action_pressed("help"):
		_overlay.visible = not _overlay.visible
		get_viewport().set_input_as_handled()
	elif _overlay.visible and not event is InputEventMouseMotion:
		if event.is_action_pressed("cancel") or event.is_action_pressed("confirm") or (event is InputEventMouseButton and event.pressed):
			_overlay.visible = false
		get_viewport().set_input_as_handled()
