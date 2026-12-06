extends Control
## 화면 글자 연출: 치명타 알림, 행동 불가 사유, 시간 초과, 대기, 승리/전멸 배너. 시그널만 받는다.
## locate: Callable(unit) -> Vector2 (유닛 머리 위 화면 좌표).

const ThemeSetup = preload("res://ui/theme_setup.gd")

var locate: Callable
var _banner := ThemeSetup.label("", 56, ThemeSetup.ACCENT)


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_banner.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_banner.add_theme_constant_override("outline_size", 10)
	_banner.add_theme_color_override("font_outline_color", Color.BLACK)
	_banner.modulate.a = 0.0
	add_child(_banner)
	EventBus.action_started.connect(_on_action_started)
	EventBus.action_denied.connect(func(a, reason): _float(a, reason, Color(0.8, 0.75, 0.7), 18))
	EventBus.action_cancelled.connect(func(a, reason): _float(a, reason, Color(0.95, 0.4, 0.3), 24))
	EventBus.enemy_waited.connect(func(a): _float(a, "대기", Color(0.7, 0.7, 0.7), 18))
	EventBus.battle_ended.connect(_on_battle_ended)


func _on_action_started(actor, skill_id: String, targets: Array, _windup: float, crits: Dictionary) -> void:
	if not actor.is_ally:
		var who: String = "전체" if targets.size() > 1 else targets[0].name
		_float(actor, "%s → %s" % [DataDB.skill(skill_id).get("name", skill_id), who], Color(1, 0.45, 0.35), 18)
		return
	if not crits.is_empty():
		_float(actor, "약점 포착!", Color(1, 0.82, 0.3), 26)


func _on_battle_ended(victory: bool) -> void:
	_banner.text = "승리" if victory else "전멸"
	_banner.modulate = Color(1, 0.8, 0.4, 0) if victory else Color(0.85, 0.15, 0.12, 0)
	_banner.position = Vector2(0, size.y * 0.3)
	_banner.size = Vector2(size.x, 80)
	create_tween().tween_property(_banner, "modulate:a", 1.0, 0.4)


func _float(unit, text: String, color: Color, font_size: int) -> void:
	var l := ThemeSetup.label(text, font_size, color)
	l.add_theme_constant_override("outline_size", 7)
	l.add_theme_color_override("font_outline_color", Color.BLACK)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.size = Vector2(320, 40)
	var p: Vector2 = locate.call(unit) if unit != null and locate.is_valid() else Vector2(size.x / 2, size.y * 0.3)
	l.position = p + Vector2(-160, -58)
	add_child(l)
	var tw := l.create_tween()
	tw.tween_property(l, "position:y", l.position.y - 30, 0.9)
	tw.parallel().tween_property(l, "modulate:a", 0.0, 0.9).set_delay(0.45)
	tw.tween_callback(l.queue_free)
