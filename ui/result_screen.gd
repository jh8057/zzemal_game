extends ColorRect
## 승리/패배 화면. confirm으로 재시작.

var _label := Label.new()


func _ready() -> void:
	color = Color(0, 0, 0, 0.7)
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_label.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_label.add_theme_font_size_override("font_size", 40)
	add_child(_label)
	visible = false
	EventBus.battle_ended.connect(_on_battle_ended)


func _on_battle_ended(victory: bool) -> void:
	_label.text = ("VICTORY" if victory else "DEFEAT") + "\n\n[confirm] restart"
	_label.modulate = Color(1, 0.85, 0.4) if victory else Color(0.9, 0.3, 0.3)
	visible = true


func _unhandled_input(event: InputEvent) -> void:
	if visible and event.is_action_pressed("confirm") and not event.is_echo():
		get_viewport().set_input_as_handled()
		EventBus.restart_requested.emit()
