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
		"이동 : W A S D (방향키, 패드 스틱)",
		fill("평타(3연타) : {confirm}"),
		fill("스킬 : {skill_1}   추가 스킬 : {skill_2}"),
		fill("턴 넘기기 : {end_turn}   회피 : {dodge}"),
	])
	_section(left, "맵", [
		"방향키로 이어진 방을 고른다. 지나온 방으로 되돌아갈 수 있다. 바로 옆 방만 보인다.",
	])
	_section(left, "진형", [
		"방패 막기: 적과 아군 사이 일직선에 방패병이 서면 방패병이 대신 맞는다(피해 절반). 바닥의 푸른 부채꼴 = 막아 주는 구역.",
		"후열: 궁수·사제는 3.5m 안에 적이 없으면 피해 +25%, 회복 +30%.",
		"협공: 방랑기사·방패병이 칠 때 다른 아군이 대상 옆(2m)에 있으면 +20%.",
	])
	_section(right, "전투 진행", [
		"1. 처음 움직이는 순간부터 제한 시간이 흐른다. 적은 그동안 멈춰 있다.",
		"2. 한 차례에 평타 3연타 + 스킬(Q) 1번 + 추가 스킬(E) 1번. 3타째는 직업별 마무리, 연타 뒤 Q는 연계 +25%.",
		"3. 금색 원 = 내 사거리. 원 안의 적이 옅게 깜빡이면 곧, 밝게 반짝이면 지금 → 치명타.",
		"4. 적의 등 뒤를 치면 배후 공격. 칼이 닿기 전에 시간이 끝나면 공격 무산.",
		"5. 붉은 원 = 지금 자리를 노릴 수 있는 적의 범위. 머리 위 '사정권!'.",
		"6. 적 차례: 맞을 자리에 붉은 원판이 차오른다. 가득 차기 직전에 회피 키.",
		"7. 마무리: 기사 휩쓸기, 방패병 비틀거림, 궁수 표식(+30%), 사제 회복. 축복 = 확정 치명타.",
		"8. 기둥은 지나갈 수 없고, 불씨 웅덩이에서 차례를 끝내면 피해.",
		"9. 적은 사제를 먼저 노린다. 방패병 뒤에 숨기면('엄호') 노리지 못한다.",
		"10. 유닛 위에 마우스를 올리면 정보. 거점 '스킬 편성'에서 Q·E를 바꾼다.",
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
