extends HBoxContainer
## 가로 카드 선택(유물 보상 등). ui_left/ui_right 이동, confirm 선택. 마우스 클릭도 지원.
## items: [{id, label, desc?, tag?, small?, rare?}]  small = 좁은 카드(지나치기 등), rare = 붉은 바탕의 넓은 카드(보스 유물)

const ThemeSetup = preload("res://ui/theme_setup.gd")

signal chosen(id, index: int)

var _items: Array = []
var _index := 0
var _cards: Array = []


func set_items(items: Array) -> void:
	_items = items
	add_theme_constant_override("separation", 16)
	alignment = BoxContainer.ALIGNMENT_CENTER
	for it in items:
		var card := PanelContainer.new()
		card.custom_minimum_size = Vector2(120 if it.get("small", false) else (250 if it.get("rare", false) else 220), 150)
		card.mouse_filter = Control.MOUSE_FILTER_STOP
		if it.has("width"):
			card.custom_minimum_size.x = it["width"]
		var box := VBoxContainer.new()
		box.add_theme_constant_override("separation", 10)
		card.add_child(box)
		if it.get("tag", "") != "":
			box.add_child(ThemeSetup.label(it["tag"], 13, Color(0.65, 0.58, 0.48)))
		var name := ThemeSetup.label(str(it.get("label", "")), 20, ThemeSetup.ACCENT)
		name.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		box.add_child(name)
		var desc := ThemeSetup.label(str(it.get("desc", "")), 15)
		desc.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		desc.custom_minimum_size = Vector2(card.custom_minimum_size.x - 28, 0)
		box.add_child(desc)
		card.gui_input.connect(_on_card_input.bind(_cards.size()))
		card.mouse_entered.connect(_select.bind(_cards.size()))
		add_child(card)
		_cards.append(card)
	_render()


func _render() -> void:
	for i in _cards.size():
		var sel := i == _index
		var sb := ThemeSetup.panel_style(Color(0.11, 0.08, 0.06, 0.95) if sel else Color(0.06, 0.055, 0.07, 0.9),
			ThemeSetup.ACCENT if sel else ThemeSetup.PANEL_BORDER)
		if _items[i].get("rare", false):
			sb.bg_color = Color(0.24, 0.06, 0.06, 0.97) if sel else Color(0.16, 0.04, 0.05, 0.95)
			sb.border_color = Color(1, 0.62, 0.3) if sel else Color(0.6, 0.22, 0.16)
		sb.set_border_width_all(2 if sel else 1)
		sb.content_margin_left = 14
		sb.content_margin_right = 14
		sb.shadow_color = Color(1, 0.6, 0.2, 0.25) if sel else Color(0, 0, 0, 0.5)
		sb.shadow_size = 14 if sel else 6
		_cards[i].add_theme_stylebox_override("panel", sb)
		_cards[i].pivot_offset = _cards[i].size / 2
		_cards[i].scale = Vector2.ONE * (1.04 if sel else 1.0)


func _select(i: int) -> void:
	if i != _index:
		_index = i
		EventBus.ui_moved.emit()
		_render()


func _choose() -> void:
	EventBus.ui_confirmed.emit()
	chosen.emit(_items[_index].get("id"), _index)


func _on_card_input(event: InputEvent, i: int) -> void:
	if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		_index = i
		_choose()


func _unhandled_input(event: InputEvent) -> void:
	if not is_visible_in_tree() or event.is_echo() or _items.is_empty():
		return
	var view := get_viewport()   # 고르는 순간 카드가 화면에서 빠질 수 있어 먼저 잡아 둔다
	if event.is_action_pressed("ui_right") or event.is_action_pressed("ui_down"):
		_select((_index + 1) % _items.size())
	elif event.is_action_pressed("ui_left") or event.is_action_pressed("ui_up"):
		_select((_index - 1 + _items.size()) % _items.size())
	elif event.is_action_pressed("confirm"):
		_choose()
	else:
		return
	view.set_input_as_handled()
