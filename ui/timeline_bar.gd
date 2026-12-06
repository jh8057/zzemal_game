extends HBoxContainer
## 다음 행동 순서(작은 칩). 첫 칸이 현재 행동 유닛. 아군 = 푸른 테, 적 = 붉은 테.

const ThemeSetup = preload("res://ui/theme_setup.gd")


func _ready() -> void:
	add_theme_constant_override("separation", 3)
	alignment = BoxContainer.ALIGNMENT_CENTER
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	EventBus.turn_started.connect(_on_turn_started)


func _on_turn_started(_actor, preview: Array) -> void:
	for c in get_children():
		c.queue_free()
	for i in preview.size():
		add_child(_cell(preview[i], i == 0))


func _cell(u, current: bool) -> PanelContainer:
	var p := PanelContainer.new()
	var edge := Color(0.35, 0.55, 0.85) if u.is_ally else Color(0.8, 0.25, 0.2)
	var sb := ThemeSetup.panel_style(Color(0.05, 0.05, 0.06, 0.85 if current else 0.6), edge if current else edge.darkened(0.5))
	sb.set_content_margin_all(4)
	sb.content_margin_left = 8
	sb.content_margin_right = 8
	sb.shadow_size = 0
	sb.set_border_width_all(0)
	sb.border_width_bottom = 3 if current else 2
	p.add_theme_stylebox_override("panel", sb)
	p.add_child(ThemeSetup.label(u.name, 15 if current else 12, ThemeSetup.TEXT if current else Color(0.7, 0.67, 0.62)))
	return p
