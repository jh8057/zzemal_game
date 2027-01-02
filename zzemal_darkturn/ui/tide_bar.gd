extends CenterContainer
## 차오르는 물 표시: 지금 단계와 효과, 다음에 오를 때까지 남은 차례. 오르는 순간 밝게 번쩍인다.

const ThemeSetup = preload("res://ui/theme_setup.gd")
const WATER := Color(0.5, 0.85, 0.95)
const SOON := Color(1, 0.75, 0.4)

var tide
var _label := ThemeSetup.label("", 15, WATER)


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_label.add_theme_constant_override("outline_size", 6)
	_label.add_theme_color_override("font_outline_color", Color.BLACK)
	add_child(_label)
	EventBus.turn_started.connect(func(_a, _p): _refresh())
	EventBus.tide_rose.connect(_on_rose)
	_refresh()


func _refresh() -> void:
	_label.text = tide.text()
	_label.add_theme_color_override("font_color", SOON if tide.left() == 1 else WATER)


func _on_rose(_level: int) -> void:
	_refresh()
	_label.text = "물이 차오른다!  ·  " + _label.text
	_label.modulate = Color(2.2, 2.2, 2.2)
	create_tween().tween_property(_label, "modulate", Color.WHITE, 1.2)
