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
	_section(left, "전투 키 (주인공만 조작)", [
		"이동 : W A S D (방향키, 패드 스틱)",
		fill("평타(3연타) : {confirm}"),
		fill("스킬 : {skill_1}  {skill_2}   구르기 : {dodge}"),
		fill("턴 넘기기 : {end_turn}"),
	])
	_section(left, "던전", [
		"방향키로 이어진 방을 고른다. 되돌아갈 수 있고, 바로 옆 방만 보인다.",
		"'생존자' 방에서 동료를 만난다(이번 출정만, 최대 1명). 동료는 스스로 싸운다.",
	])
	_section(right, "전투 진행 (내 턴 ↔ 적 턴)", [
		"1. 내 턴(흰 빛): 처음 움직이기 전까지 시간이 멈춘다. 적 머리 위·붉은 선 = 다음 적 턴에 할 행동과 순서.",
		"   움직이면 4초 동안 평타·스킬. 명중 전에 시간이 끝나면 무산. 적은 그동안 멈춰 있다.",
		"2. 적 턴(붉은 빛): 공격 불가. 적이 순서대로 다가와 바닥에 붉은 원을 띄우고, 다 차면 그 안이 맞는다.",
		"3. 원 밖으로 나가거나, 다 차기 직전 구르기(잠깐 무적)로 피한다. 내 턴이 끝나기 직전 화면이 깜빡인다.",
		"4. 평타 3연타: 3타째 마무리(기사 휩쓸기 · 방패병 비틀거림 · 궁수 표식). 쉬면 끊긴다.",
		"5. 마무리 뒤 2.5초 안에 쓰는 공격 스킬은 연계 +25%. 스킬은 초 단위 재사용 대기.",
		"6. 금색 원 = 평타 사거리. 원 안의 적이 반짝일 때 치면 치명타. 등 뒤를 치면 배후 +30%.",
		"7. 방패병 동료는 주인공과 적 사이에 서서 대신 맞는다(푸른 부채꼴, 피해 절반).",
		"8. 궁수는 적이 3.5m 밖이면 피해 +25%. 다른 아군이 대상 옆이면 협공 +20%.",
		"9. 기둥은 지나갈 수 없고, 불씨 웅덩이에 서 있으면 1초마다 피해.",
		"10. 주인공이 쓰러지면 패배. 유닛 위에 마우스를 올리면 정보.",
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
