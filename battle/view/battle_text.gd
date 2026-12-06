extends Control
## 화면 글자 연출: 단계 전환(공격!/피하라!), 약점 포착·연타·진형, 행동 불가 사유, 시간 추가, 승리/패배 배너. 시그널만 받는다.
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
	EventBus.battle_ended.connect(_on_battle_ended)
	EventBus.action_resolved.connect(_on_resolved)
	EventBus.dodge_result.connect(_on_dodge)
	EventBus.phase_extended.connect(func(ms): _float(null, "공격 시간 +%.1f초" % (ms / 1000.0), Color(1, 0.85, 0.4), 22))
	EventBus.phase_changed.connect(_on_phase)
	EventBus.enemy_waited.connect(func(a): _float(a, "대기", Color(0.7, 0.7, 0.7), 16))
	EventBus.unit_spawned.connect(func(u): _float(u, "소환됨", Color(0.8, 0.5, 1), 18))


## 한 번의 행동 결과에서 연타·마무리·연계·진형 효과를 모아 한 줄로 띄운다.
func _on_resolved(actor, _skill_id: String, results: Array) -> void:
	if results.is_empty():
		return
	var words: Array = []
	var first: Dictionary = results[0]
	if first.get("finisher", false):
		words.append("마무리!")
	elif int(first.get("combo", 0)) > 0:
		words.append("%d연타" % int(first["combo"]))
	if first.get("chain", false):
		words.append("연계!")
	for key in ["back", "flank", "backline"]:
		if results.any(func(r): return r.get(key, false)):
			words.append({"back": "배후", "flank": "협공", "backline": "후열"}[key])
	if not words.is_empty() and actor.is_ally:
		_float(results[0]["unit"], " · ".join(words), Color(1, 0.7, 0.35), 20 if first.get("finisher", false) else 17)
	for r in results:
		if r.get("guard", false):
			_float(r["unit"], "방패 막기!", Color(0.55, 0.8, 1), 22)


func _on_dodge(_targets: Array, _result: String) -> void:
	pass


## 단계 전환 알림: 화면 가운데 큰 글자.
func _on_phase(phase: String, _total: float) -> void:
	var l := ThemeSetup.label("내 턴" if phase == "attack" else "적 턴 · 피하라!", 44, Color(1, 0.95, 0.8) if phase == "attack" else Color(1, 0.3, 0.22))
	l.add_theme_constant_override("outline_size", 10)
	l.add_theme_color_override("font_outline_color", Color.BLACK)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.size = Vector2(size.x, 60)
	l.position = Vector2(0, size.y * 0.22)
	add_child(l)
	var tw := l.create_tween()
	tw.tween_property(l, "scale", Vector2.ONE, 0.15).from(Vector2(1.3, 1.3))
	tw.tween_property(l, "modulate:a", 0.0, 0.5).set_delay(0.45)
	tw.tween_callback(l.queue_free)


func _on_action_started(actor, skill_id: String, targets: Array, _windup: float, crits: Dictionary) -> void:
	if not actor.is_ally:
		return
	if not crits.is_empty():
		_float(actor, "약점 포착!", Color(1, 0.82, 0.3), 26)


func _on_battle_ended(victory: bool) -> void:
	_banner.text = "승리" if victory else "패배"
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
	var p: Vector2 = locate.call(unit) if unit != null and locate.is_valid() else Vector2(size.x / 2, size.y - 150)
	l.position = p + Vector2(-160, -58)
	add_child(l)
	var tw := l.create_tween()
	tw.tween_property(l, "position:y", l.position.y - 30, 0.9)
	tw.parallel().tween_property(l, "modulate:a", 0.0, 0.9).set_delay(0.45)
	tw.tween_callback(l.queue_free)
