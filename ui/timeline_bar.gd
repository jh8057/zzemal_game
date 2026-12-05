extends HBoxContainer
## 다음 행동 순서(미리보기) 표시. 첫 칸이 현재 행동 유닛.


func _ready() -> void:
	add_theme_constant_override("separation", 6)
	EventBus.turn_started.connect(_on_turn_started)


func _on_turn_started(_actor, preview: Array) -> void:
	for c in get_children():
		c.queue_free()
	var title := Label.new()
	title.text = "NEXT:"
	add_child(title)
	for i in preview.size():
		add_child(_make_cell(preview[i], i == 0))


func _make_cell(u, current: bool) -> PanelContainer:
	var panel := PanelContainer.new()
	var box := StyleBoxFlat.new()
	box.bg_color = Color(0.2, 0.35, 0.55) if u.is_ally else Color(0.5, 0.15, 0.15)
	if current:
		box.border_color = Color(1, 0.9, 0.4)
		box.set_border_width_all(2)
	box.set_content_margin_all(4)
	panel.add_theme_stylebox_override("panel", box)
	var label := Label.new()
	label.text = u.name
	panel.add_child(label)
	return panel
