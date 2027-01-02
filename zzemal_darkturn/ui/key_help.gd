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
	panel.custom_minimum_size = Vector2(1000, 0)
	center.add_child(panel)
	var outer := VBoxContainer.new()
	outer.add_theme_constant_override("separation", 8)
	panel.add_child(outer)
	outer.add_child(ThemeSetup.label("조작법", 26, ThemeSetup.ACCENT))
	var cols := HBoxContainer.new()
	cols.add_theme_constant_override("separation", 28)
	outer.add_child(cols)
	var left := _column(cols, 340)
	var right := _column(cols, 600)
	_section(left, "메뉴", [
		fill("고르기 : 방향키   결정 : {confirm}"),
		fill("뒤로 : {cancel}   (마우스 클릭도 가능)"),
	])
	_section(left, "전투 키", [
		"대상 고르기 : ← → / ↑ ↓ (A D W S) 또는 적 클릭",
		fill("평타(무기마다 1~5타) : {confirm}"),
		fill("스킬 : {skill_1}   스킬 2 : {skill_2}   방어 : {end_turn}"),
		fill("타이밍 : 고리가 겹칠 때 {confirm} 또는 클릭"),
		"아래 행동 칸을 마우스로 눌러도 된다.",
	])
	_section(left, "맵", [
		"방향키로 이어진 방을 고른다. 지나온 방으로 되돌아갈 수 있다. 바로 옆 방만 보인다.",
		"보물 상자가 미믹일 수 있고, 모닥불에서는 쉬기·벼리기·불침번 중 하나를 고른다(쉬거나 벼리면 습격당할 수 있다).",
	])
	_section(right, "전투 진행", [
		"1. 위쪽 행동 순서대로 한 명씩 움직인다. 내 차례에는 행동 하나만 한다.",
		"2. 평타 · 스킬 · 스킬 2 · 방어 중 하나를 고른다. 스킬은 쓰고 나면 몇 턴 기다려야 한다. 칸 아래 숫자는 고른 적이 입을 예상 피해.",
		"3. 공격하면 타격마다 바깥 고리가 금빛 원으로 좁혀 온다. 겹칠 때 누르면 완벽(치명타), 조금 어긋나면 좋음, 놓치면 빗나감(피해 절반). 어긋나면 빨랐는지 늦었는지 알려 준다.",
		"4. 평타는 손에 든 무기가 정한다. 마지막 타를 맞히면 마무리 효과(전체 베기·비틀거림·표식)가 붙는 무기도 있다. 무기 설명은 상점과 장비에서 본다.",
		"5. 적 머리 위 글자 = 움직이는 순서, 다음 행동, 노리는 아군, 예상 피해. 더 붉은 글자는 지금 내 캐릭터를 노린다.",
		"6. 노리는 걸 보고 방어(피해 절반)·도발·방벽·숨기로 버티거나, 그 적을 먼저 쓰러뜨린다.",
		"7. 적은 약한 아군을 노리는 경향이 있다. 정예와 보스는 HP가 줄면 광폭해진다(공격력 상승).",
		"8. 전투 도중 어둠 속에서 적이 새로 튀어나올 수 있다(매복).",
		"9. 유닛 위에 마우스를 올리면 정보. 거점 '스킬 편성'에서 스킬을 바꾼다.",
	])
	outer.add_child(ThemeSetup.label(fill("{confirm} · {cancel} · {help} 로 닫기"), 15, Color(1, 1, 1, 0.5)))


func _column(parent: Control, width: float) -> VBoxContainer:
	var c := VBoxContainer.new()
	c.custom_minimum_size = Vector2(width, 0)
	c.add_theme_constant_override("separation", 6)
	parent.add_child(c)
	return c


func _section(col: VBoxContainer, title: String, lines: Array) -> void:
	var t := ThemeSetup.label(title, 19, ThemeSetup.ACCENT)
	col.add_child(t)
	for line in lines:
		var l := ThemeSetup.label(line, 16)
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		l.custom_minimum_size = Vector2(col.custom_minimum_size.x, 0)
		col.add_child(l)


## 창이 열려 있는 동안 다른 입력은 막는다.
func _input(event: InputEvent) -> void:
	if event.is_action_pressed("help"):
		_overlay.visible = not _overlay.visible
		get_viewport().set_input_as_handled()
	elif _overlay.visible and not event is InputEventMouseMotion:
		if event.is_action_pressed("cancel") or event.is_action_pressed("confirm") or (event is InputEventMouseButton and event.pressed):
			_overlay.visible = false
		get_viewport().set_input_as_handled()
