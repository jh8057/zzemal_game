extends PanelContainer
## 범용 세로 선택 목록. ui_up/ui_down 이동, confirm 선택, cancel 뒤로. 마우스 클릭도 지원.
## items: [{id, label, disabled?, desc?}]

const ThemeSetup = preload("res://ui/theme_setup.gd")

signal chosen(id, index: int)
signal cancelled
signal hovered(index: int)

var active := true
var allow_cancel := true
var _items: Array = []
var _index := 0
var _box := VBoxContainer.new()
var _title := ThemeSetup.label("", 20, ThemeSetup.ACCENT)
var _rows := VBoxContainer.new()
var _desc := ThemeSetup.label("", 15, Color(0.7, 0.68, 0.62))


func _init() -> void:
	add_child(_box)
	_box.add_child(_title)
	_box.add_child(_rows)
	_box.add_child(_desc)
	_desc.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_desc.custom_minimum_size = Vector2(260, 0)


func set_items(title: String, items: Array, keep_index: bool = false) -> void:
	_title.text = title
	_title.visible = title != ""
	_items = items
	if not keep_index:
		_index = 0
	_index = clampi(_index, 0, maxi(0, items.size() - 1))
	_render()


func current_id():
	return _items[_index].get("id") if _index < _items.size() else null


func _render() -> void:
	for c in _rows.get_children():
		c.queue_free()
	for i in _items.size():
		var it: Dictionary = _items[i]
		var selected := i == _index and active
		var row := PanelContainer.new()
		row.add_theme_stylebox_override("panel", ThemeSetup.row_style(selected))
		var l := ThemeSetup.label(str(it.get("label", "")), 18, ThemeSetup.ACCENT if selected else ThemeSetup.TEXT)
		row.add_child(l)
		if it.get("disabled", false):
			row.modulate = Color(1, 1, 1, 0.35)
		row.mouse_filter = Control.MOUSE_FILTER_STOP
		row.gui_input.connect(_on_row_input.bind(i))
		_rows.add_child(row)
	var d := ""
	if _index < _items.size():
		d = str(_items[_index].get("desc", ""))
	_desc.text = d
	_desc.visible = d != ""


func set_active(value: bool) -> void:
	active = value
	_render()


func _move(delta: int) -> void:
	if _items.is_empty():
		return
	_index = (_index + delta + _items.size()) % _items.size()
	EventBus.ui_moved.emit()
	hovered.emit(_index)
	_render()


func _choose() -> void:
	if _index >= _items.size() or _items[_index].get("disabled", false):
		return
	EventBus.ui_confirmed.emit()
	chosen.emit(_items[_index].get("id"), _index)


func _on_row_input(event: InputEvent, i: int) -> void:
	if not active or not (event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT):
		return
	_index = i
	_render()
	_choose()


func _unhandled_input(event: InputEvent) -> void:
	if not active or not is_visible_in_tree() or event.is_echo():
		return
	if event.is_action_pressed("ui_down"):
		_move(1)
	elif event.is_action_pressed("ui_up"):
		_move(-1)
	elif event.is_action_pressed("confirm"):
		_choose()
	elif event.is_action_pressed("cancel") and allow_cancel:
		cancelled.emit()
	else:
		return
	get_viewport().set_input_as_handled()
