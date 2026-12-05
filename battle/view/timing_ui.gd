extends Control
## 공격 타이밍 바 / 패링 링 / 판정 문구 / 전투 결과 배너. 시그널만 받아 그린다.
## locate: Callable(unit) -> Vector2 (유닛 머리 위 화면 좌표). battle_scene이 넣어 준다.

const ThemeSetup = preload("res://ui/theme_setup.gd")

enum Mode { NONE, ATTACK, PARRY }

const BAR_SIZE := Vector2(520, 20)
const RING_START := 130.0
const RING_TARGET := 42.0

var locate: Callable
var _mode: Mode = Mode.NONE
var _start_ms := 0.0
var _total_ms := 1.0
var _target_ms := 0.0
var _windows: Dictionary = {}
var _ring_unit
var _hint := ThemeSetup.label("", 17)
var _banner := ThemeSetup.label("", 56, ThemeSetup.ACCENT)


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	for l in [_hint, _banner]:
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		l.add_theme_constant_override("outline_size", 8)
		l.add_theme_color_override("font_outline_color", Color.BLACK)
		add_child(l)
	_banner.modulate.a = 0.0
	EventBus.attack_timing_started.connect(_on_attack_started)
	EventBus.enemy_telegraph_started.connect(_on_telegraph)
	EventBus.action_resolved.connect(_on_resolved)
	EventBus.parry_input.connect(_on_parry_input)
	EventBus.enemy_waited.connect(func(a): _float_text(a, "대기", Color(0.7, 0.7, 0.7)))
	EventBus.target_selection_started.connect(func(_a, _s, _t): _set_hint("[방향키] 대상 선택   [confirm] 결정   [cancel] 뒤로"))
	EventBus.action_menu_requested.connect(func(_a, _o): _set_hint(""))
	EventBus.battle_ended.connect(_on_battle_ended)


func _now() -> float:
	return float(Time.get_ticks_msec())


func _set_hint(text: String) -> void:
	_hint.text = text
	_hint.position = Vector2(size.x / 2 - 400, size.y - 175)
	_hint.size = Vector2(800, 30)


func _begin(mode: Mode, total_ms: float, target_ms: float, windows: Dictionary, hint: String) -> void:
	_mode = mode
	_start_ms = _now()
	_total_ms = maxf(total_ms, 1.0)
	_target_ms = target_ms
	_windows = windows
	_set_hint(hint)


func _end() -> void:
	_mode = Mode.NONE
	_set_hint("")
	queue_redraw()


func _on_attack_started(_actor, _targets, bar_ms: int, target_ms: int, windows: Dictionary) -> void:
	_begin(Mode.ATTACK, bar_ms, target_ms, windows, "[confirm] 표시가 금색 구간에 닿을 때")


func _on_telegraph(actor, targets: Array, skill_name: String, telegraph_ms: int, windows: Dictionary) -> void:
	_ring_unit = targets[0] if targets.size() == 1 else actor
	var who: String = "전체" if targets.size() > 1 else targets[0].name
	_begin(Mode.PARRY, telegraph_ms + float(windows.get("good", 0)), telegraph_ms, windows,
		"%s의 %s → %s   [parry] 고리가 닫힐 때" % [actor.name, skill_name, who])


func _on_resolved(actor, _skill_id: String, judge: String, results: Array) -> void:
	_end()
	var has_damage := results.any(func(r): return r["kind"] == "damage")
	if not has_damage or judge == "auto":
		return
	var text := judge.to_upper()
	if not actor.is_ally:
		text = {"perfect": "완벽한 패링!", "good": "막아냄", "fail": "피격"}.get(judge, judge)
	else:
		text = {"perfect": "PERFECT", "good": "GOOD", "miss": "MISS"}.get(judge, judge)
	_float_text(results[0]["unit"], text, _judge_color(judge))


func _on_parry_input(result: String) -> void:
	_float_text(_ring_unit, "너무 이름" if result == "early" else "…", Color(0.6, 0.6, 0.6))


func _on_battle_ended(victory: bool) -> void:
	_end()
	_banner.text = "승리" if victory else "전멸"
	_banner.modulate = Color(1, 0.8, 0.4, 0) if victory else Color(0.85, 0.15, 0.12, 0)
	_banner.position = Vector2(0, size.y * 0.3)
	_banner.size = Vector2(size.x, 80)
	create_tween().tween_property(_banner, "modulate:a", 1.0, 0.4)


func _judge_color(judge: String) -> Color:
	match judge:
		"perfect":
			return Color(1, 0.82, 0.3)
		"good":
			return Color(0.6, 0.85, 1)
	return Color(0.9, 0.35, 0.3)


func _float_text(unit, text: String, color: Color) -> void:
	var l := ThemeSetup.label(text, 30, color)
	l.add_theme_constant_override("outline_size", 8)
	l.add_theme_color_override("font_outline_color", Color.BLACK)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.size = Vector2(300, 40)
	var p: Vector2 = locate.call(unit) if unit != null and locate.is_valid() else Vector2(size.x / 2, size.y * 0.3)
	l.position = p + Vector2(-150, -70)
	add_child(l)
	var tw := l.create_tween()
	tw.tween_property(l, "position:y", l.position.y - 40, 0.8)
	tw.parallel().tween_property(l, "modulate:a", 0.0, 0.8).set_delay(0.4)
	tw.tween_callback(l.queue_free)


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
	var origin := Vector2(size.x / 2 - BAR_SIZE.x / 2, size.y - 140)
	draw_rect(Rect2(origin - Vector2(4, 4), BAR_SIZE + Vector2(8, 8)), Color(0, 0, 0, 0.7))
	draw_rect(Rect2(origin, BAR_SIZE), Color(0.12, 0.1, 0.1))
	var px := BAR_SIZE.x / _total_ms
	for key in ["good", "perfect"]:
		var w := float(_windows.get(key, 0))
		var c := Color(0.45, 0.4, 0.35, 0.8) if key == "good" else Color(1, 0.75, 0.3)
		draw_rect(Rect2(Vector2(origin.x + (_target_ms - w) * px, origin.y), Vector2(w * 2 * px, BAR_SIZE.y)), c)
	var cx := origin.x + clampf(elapsed, 0, _total_ms) * px
	draw_rect(Rect2(Vector2(cx - 2, origin.y - 8), Vector2(4, BAR_SIZE.y + 16)), Color.WHITE)


func _draw_ring(elapsed: float) -> void:
	var center: Vector2 = locate.call(_ring_unit) + Vector2(0, 60) if locate.is_valid() and _ring_unit != null else size / 2
	var good_px := (RING_START - RING_TARGET) * float(_windows.get("good", 0)) / maxf(_target_ms, 1.0)
	draw_arc(center, RING_TARGET + good_px, 0, TAU, 48, Color(0.6, 0.55, 0.5, 0.35), 2.0)
	draw_arc(center, RING_TARGET, 0, TAU, 48, Color(1, 0.75, 0.3, 0.95), 4.0)
	var t := elapsed / maxf(_target_ms, 1.0)
	var r := maxf(RING_START - (RING_START - RING_TARGET) * t, 4.0)
	draw_arc(center, r, 0, TAU, 48, Color(0.95, 0.2, 0.15), 4.0)
