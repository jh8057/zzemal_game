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


## 문장 속 {confirm} {parry} {cancel} {help} 를 실제 키 이름으로 바꾼다.
static func fill(text: String) -> String:
	for a in ["confirm", "parry", "cancel", "help"]:
		text = text.replace("{%s}" % a, "[" + keys(a) + "]")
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
	_section(col, "기본 키", [
		"결정 · 공격 타이밍 : %s  (패드 A)" % fill("{confirm}"),
		"패링(방어) : %s  (패드 RB / X)" % fill("{parry}"),
		"취소 · 뒤로 : %s  (패드 B)" % fill("{cancel}"),
		"고르기 : 방향키  (패드 십자키)",
		"마우스 : 메뉴 · 맵 노드 · 전투 대상을 클릭해도 된다",
	])
	_section(col, "전투 진행", [
		"1. 위쪽 타임라인이 다음 행동 순서. 왼쪽이 아군, 오른쪽이 적.",
		"2. 아군 차례: ↑↓로 스킬 → 결정 → ←→로 대상 → 결정.",
		fill("3. 공격: 아래 막대의 흰 표시가 금색 구간에 닿는 순간 {confirm}."),
		"    완벽 ×1.5 · 좋음 ×1.0 · 실패 ×0.7",
		"4. 적 차례: 적이 붉게 빛나며 예고 → 빨간 고리가 줄어든다.",
		fill("    빨간 고리가 금색 원과 겹치는 순간 {parry}. 완벽 = 피해 0, 좋음 = 피해 절반."),
		"    헛누르면 0.3초 동안 다시 누를 수 없다.",
		"5. 타이밍·패링에 성공하면 결의 게이지가 찬다. 게이지로 강한 스킬을 쓴다.",
		"6. 1열이 맨 앞. 스킬마다 쓸 수 있는 열과 노릴 수 있는 열이 다르다.",
		"    '자리 이동'으로 옆 동료와 자리를 바꾼다.",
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
