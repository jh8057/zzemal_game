extends HBoxContainer
## 다음 행동 순서. 첫 칸이 현재 행동 유닛.

const ThemeSetup = preload("res://ui/theme_setup.gd")


func _ready() -> void:
	add_theme_constant_override("separation", 4)
	EventBus.turn_started.connect(_on_turn_started)


func _on_turn_started(_actor, preview: Array) -> void:
	for c in get_children():
		c.queue_free()
	add_child(ThemeSetup.label("순서 ", 15, Color(0.7, 0.66, 0.6)))
	for i in preview.size():
		add_child(_cell(preview[i], i == 0))


func _cell(u, current: bool) -> PanelContainer:
	var p := PanelContainer.new()
	var sb := ThemeSetup.panel_style(Color(0.12, 0.16, 0.24, 0.9) if u.is_ally else Color(0.28, 0.08, 0.08, 0.9),
		ThemeSetup.ACCENT if current else Color(0, 0, 0, 0.6))
	sb.set_content_margin_all(5)
	if current:
		sb.set_border_width_all(2)
	p.add_theme_stylebox_override("panel", sb)
	p.add_child(ThemeSetup.label(u.name, 14 if not current else 16))
	return p
