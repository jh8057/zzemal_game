extends Control
## 2D 화면 공통 바탕: 화톳불 빛 배경 + 비네트 + 가운데 세로 상자.

const ThemeSetup = preload("res://ui/theme_setup.gd")
const ListMenu = preload("res://ui/list_menu.gd")
const Vignette = preload("res://ui/vignette.gd")
const Backdrop = preload("res://ui/backdrop.gd")

var content := VBoxContainer.new()


func _init() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(Backdrop.new())
	add_child(Vignette.new())
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(center)
	content.custom_minimum_size = Vector2(560, 0)
	content.add_theme_constant_override("separation", 14)
	center.add_child(content)


func add_text(text: String, size: int = 18, color: Color = ThemeSetup.TEXT) -> Label:
	var l := ThemeSetup.label(text, size, color)
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	content.add_child(l)
	return l


## 제목 + 장식 구분선.
func add_title(text: String, size: int = 40) -> Label:
	var l := add_text(text, size, ThemeSetup.ACCENT)
	content.add_child(ThemeSetup.ornament())
	return l


func add_menu(title: String, items: Array) -> PanelContainer:
	var m = ListMenu.new()
	m.allow_cancel = false
	m.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	m.custom_minimum_size = Vector2(380, 0)
	m.set_items(title, items)
	content.add_child(m)
	return m
