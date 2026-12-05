extends PanelContainer
## 스킬 선택 메뉴. ui_up/ui_down으로 이동, confirm으로 선택.

var _options: Array = []
var _index := 0
var _list := VBoxContainer.new()


func _ready() -> void:
	add_child(_list)
	visible = false
	EventBus.action_menu_requested.connect(_on_menu_requested)
	EventBus.skill_chosen.connect(_on_skill_chosen)


func _on_menu_requested(actor, options: Array) -> void:
	_options = options
	_index = 0
	var header := "%s - choose action" % actor.name
	_render(header)
	visible = true


func _on_skill_chosen(_id: String) -> void:
	visible = false


func _render(header: String = "") -> void:
	for c in _list.get_children():
		c.queue_free()
	if header != "":
		_list.set_meta("header", header)
	var title := Label.new()
	title.text = _list.get_meta("header", "")
	_list.add_child(title)
	for i in _options.size():
		var o: Dictionary = _options[i]
		var label := Label.new()
		var cost := "" if o["cost"] == 0 else "  [%d]" % o["cost"]
		label.text = "%s %s%s" % [">" if i == _index else "  ", o["name"], cost]
		if not o["usable"]:
			label.modulate = Color(1, 1, 1, 0.35)
		_list.add_child(label)


func _unhandled_input(event: InputEvent) -> void:
	if not visible or event.is_echo():
		return
	if event.is_action_pressed("ui_down"):
		_index = (_index + 1) % _options.size()
		_render()
	elif event.is_action_pressed("ui_up"):
		_index = (_index - 1 + _options.size()) % _options.size()
		_render()
	elif event.is_action_pressed("confirm"):
		if _options[_index]["usable"]:
			get_viewport().set_input_as_handled()
			EventBus.skill_chosen.emit(_options[_index]["id"])
		return
	else:
		return
	get_viewport().set_input_as_handled()
