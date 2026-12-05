extends VBoxContainer
## 파티 공용 스킬 게이지.

var _label := Label.new()
var _bar := ProgressBar.new()
var _fill := StyleBoxFlat.new()


func _ready() -> void:
	custom_minimum_size = Vector2(260, 0)
	size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	_bar.show_percentage = false
	_bar.custom_minimum_size = Vector2(0, 16)
	_fill.bg_color = Color(0.85, 0.6, 0.2)
	_bar.add_theme_stylebox_override("fill", _fill)
	add_child(_label)
	add_child(_bar)
	EventBus.gauge_changed.connect(_on_gauge_changed)


func _on_gauge_changed(value: int, max_value: int) -> void:
	_bar.max_value = max_value
	_bar.value = value
	var full := value >= max_value
	_label.text = "GAUGE  %d/%d%s" % [value, max_value, "  FULL!" if full else ""]
	_fill.bg_color = Color(1.0, 0.85, 0.3) if full else Color(0.85, 0.6, 0.2)
