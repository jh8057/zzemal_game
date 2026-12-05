extends VBoxContainer
## 유닛 1명의 이름 + HP 바.

var unit
var _label := Label.new()
var _bar := ProgressBar.new()


func setup(u) -> void:
	unit = u
	custom_minimum_size = Vector2(220, 0)
	_bar.show_percentage = false
	_bar.custom_minimum_size = Vector2(0, 14)
	_bar.max_value = u.max_hp
	var fill := StyleBoxFlat.new()
	fill.bg_color = Color(0.35, 0.65, 0.9) if u.is_ally else Color(0.8, 0.25, 0.25)
	_bar.add_theme_stylebox_override("fill", fill)
	add_child(_label)
	add_child(_bar)
	_refresh()
	EventBus.unit_damaged.connect(_on_unit_damaged)


func _refresh() -> void:
	_label.text = "%s  %d/%d" % [unit.name, unit.hp, unit.max_hp]
	_bar.value = unit.hp


func _on_unit_damaged(u, _amount: int) -> void:
	if u == unit:
		_refresh()
