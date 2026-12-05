extends VBoxContainer
## 파티 공용 스킬 게이지(눈금 4칸).

const ThemeSetup = preload("res://ui/theme_setup.gd")

var _label := ThemeSetup.label("", 15)
var _bar := ProgressBar.new()
var _fill := StyleBoxFlat.new()


func _ready() -> void:
	custom_minimum_size = Vector2(320, 0)
	size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	_bar.show_percentage = false
	_bar.custom_minimum_size = Vector2(0, 14)
	var bg := StyleBoxFlat.new()
	bg.bg_color = Color(0.08, 0.07, 0.06)
	bg.border_color = Color(0.4, 0.3, 0.18)
	bg.set_border_width_all(1)
	_bar.add_theme_stylebox_override("background", bg)
	_bar.add_theme_stylebox_override("fill", _fill)
	add_child(_label)
	add_child(_bar)
	EventBus.gauge_changed.connect(_on_gauge_changed)


func _on_gauge_changed(value: int, max_value: int) -> void:
	_bar.max_value = max_value
	var tw := create_tween()
	tw.tween_property(_bar, "value", float(value), 0.25)
	var full := value >= max_value
	_label.text = "결의 게이지  %d/%d%s" % [value, max_value, "  ― 가득!" if full else ""]
	_fill.bg_color = Color(1.0, 0.8, 0.35) if full else Color(0.8, 0.52, 0.2)
