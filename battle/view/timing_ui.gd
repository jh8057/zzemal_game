extends Control
## 공격 타이밍 바 / 패링 링 / 판정 문구 표시. 시그널만 받아 그린다.

enum Mode { NONE, ATTACK, PARRY }

const BAR_SIZE := Vector2(520, 22)
const RING_START := 150.0
const RING_TARGET := 50.0

var _mode: Mode = Mode.NONE
var _start_ms := 0.0
var _total_ms := 1.0
var _target_ms := 0.0
var _windows: Dictionary = {}
var _popup := Label.new()
var _hint := Label.new()


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	for l in [_popup, _hint]:
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		l.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP)
		add_child(l)
	_popup.add_theme_font_size_override("font_size", 36)
	_hint.add_theme_font_size_override("font_size", 18)
	EventBus.attack_timing_started.connect(_on_attack_started)
	EventBus.attack_resolved.connect(_on_attack_resolved)
	EventBus.enemy_telegraph_started.connect(_on_telegraph)
	EventBus.parry_input.connect(_on_parry_input)
	EventBus.parry_resolved.connect(_on_parry_resolved)


func _layout_labels() -> void:
	_popup.position = Vector2(size.x / 2 - 200, size.y * 0.22)
	_popup.size = Vector2(400, 50)
	_hint.position = Vector2(size.x / 2 - 300, size.y * 0.62)
	_hint.size = Vector2(600, 30)


func _now() -> float:
	return float(Time.get_ticks_msec())


func _begin(mode: Mode, total_ms: float, target_ms: float, windows: Dictionary, hint: String) -> void:
	_mode = mode
	_start_ms = _now()
	_total_ms = maxf(total_ms, 1.0)
	_target_ms = target_ms
	_windows = windows
	_hint.text = hint
	_layout_labels()
	queue_redraw()


func _end() -> void:
	_mode = Mode.NONE
	_hint.text = ""
	queue_redraw()


func _on_attack_started(_actor, _target, bar_ms: int, target_ms: int, windows: Dictionary) -> void:
	_begin(Mode.ATTACK, bar_ms, target_ms, windows, "[confirm] when the marker hits the gold zone")


func _on_telegraph(actor, _target, telegraph_ms: int, windows: Dictionary) -> void:
	var total := telegraph_ms + float(windows.get("good", 0))
	_begin(Mode.PARRY, total, telegraph_ms, windows, "%s attacks!  [parry] when the ring closes" % actor.name)


func _on_attack_resolved(_actor, _target, judge: String, damage: int) -> void:
	_end()
	_show_popup("%s  -%d" % [judge.to_upper(), damage], _judge_color(judge))


func _on_parry_resolved(_actor, _target, judge: String, damage: int) -> void:
	_end()
	var text: String = {"perfect": "PERFECT PARRY", "good": "BLOCK", "fail": "HIT"}.get(judge, judge)
	_show_popup("%s  -%d" % [text, damage], _judge_color(judge))


func _on_parry_input(result: String) -> void:
	_show_popup("TOO EARLY" if result == "early" else "LOCKED", Color(0.7, 0.7, 0.7))


func _judge_color(judge: String) -> Color:
	match judge:
		"perfect":
			return Color(1, 0.85, 0.3)
		"good":
			return Color(0.6, 0.9, 1)
	return Color(0.9, 0.35, 0.35)


func _show_popup(text: String, color: Color) -> void:
	_layout_labels()
	_popup.text = text
	_popup.modulate = color
	var tw := create_tween()
	tw.tween_interval(0.5)
	tw.tween_property(_popup, "modulate:a", 0.0, 0.4)


func _process(_delta: float) -> void:
	if _mode != Mode.NONE:
		queue_redraw()


func _draw() -> void:
	var elapsed := _now() - _start_ms
	if _mode == Mode.ATTACK:
		_draw_bar(elapsed)
	elif _mode == Mode.PARRY:
		_draw_ring(elapsed)


func _draw_bar(elapsed: float) -> void:
	var origin := Vector2(size.x / 2 - BAR_SIZE.x / 2, size.y * 0.68)
	draw_rect(Rect2(origin, BAR_SIZE), Color(0.1, 0.1, 0.12, 0.9))
	var px_per_ms := BAR_SIZE.x / _total_ms
	for key in ["good", "perfect"]:
		var w := float(_windows.get(key, 0))
		var x0 := origin.x + (_target_ms - w) * px_per_ms
		var c := Color(0.4, 0.6, 0.8, 0.6) if key == "good" else Color(1, 0.8, 0.3, 0.9)
		draw_rect(Rect2(Vector2(x0, origin.y), Vector2(w * 2 * px_per_ms, BAR_SIZE.y)), c)
	var cx := origin.x + clampf(elapsed, 0, _total_ms) * px_per_ms
	draw_rect(Rect2(Vector2(cx - 2, origin.y - 6), Vector2(4, BAR_SIZE.y + 12)), Color.WHITE)


func _draw_ring(elapsed: float) -> void:
	var center := Vector2(size.x / 2, size.y * 0.42)
	var good_px := (RING_START - RING_TARGET) * float(_windows.get("good", 0)) / maxf(_target_ms, 1.0)
	draw_arc(center, RING_TARGET + good_px, 0, TAU, 48, Color(0.4, 0.6, 0.8, 0.4), 2.0)
	draw_arc(center, RING_TARGET, 0, TAU, 48, Color(1, 0.8, 0.3, 0.9), 4.0)
	var t := elapsed / maxf(_target_ms, 1.0)
	var r := maxf(RING_START - (RING_START - RING_TARGET) * t, 4.0)
	draw_arc(center, r, 0, TAU, 48, Color(0.95, 0.3, 0.3), 3.0)
