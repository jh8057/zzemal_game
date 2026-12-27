extends Control
## 타이밍 고리 화면 표시. 대상 몸 위에 고정된 금빛 원과, 바깥에서 좁혀 오는 고리를 그린다.
## 두 원이 겹치는 순간 confirm(또는 클릭)을 누르면 완벽 판정. 시그널(timing_started/timing_judged)만 받는다.
## locate: Callable(unit) -> Vector2 (머리 위 화면 좌표).

const KeyHelp = preload("res://ui/key_help.gd")

const CORE_R := 30.0
const START_R := 150.0

var locate: Callable
var _ring
var _targets: Array = []
var _flash := 0.0
var _flash_col := Color.WHITE
var _press_r := 0.0       # 어긋나게 눌렀을 때 고리가 있던 반지름(완벽이면 0)
var _font: Font


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_font = ThemeDB.fallback_font
	EventBus.timing_started.connect(func(t, r):
		_targets = t
		_ring = r)
	EventBus.timing_judged.connect(_on_judged)


func _on_judged(_t: Array, result: String, lean: String) -> void:
	_flash = 1.0
	_flash_col = {"perfect": Color(1, 0.85, 0.3), "good": Color(0.95, 0.92, 0.85)}.get(result, Color(0.5, 0.2, 0.2))
	_press_r = _radius(_ring.progress(_ring.hit_ms + _ring.offset_ms)) if lean != "" and _ring != null else 0.0
	_ring = null


## 진행도(1 = 겹침)에 해당하는 고리 반지름.
func _radius(p: float) -> float:
	return lerpf(START_R, CORE_R, clampf(p, 0.0, 1.4))


func _process(delta: float) -> void:
	_flash = maxf(0.0, _flash - delta * 3.0)
	queue_redraw()


func _center() -> Vector2:
	if _targets.is_empty() or not locate.is_valid():
		return size / 2
	return locate.call(_targets[0]) + Vector2(0, 55)


func _draw() -> void:
	var c := _center()
	if _flash > 0.0:
		draw_arc(c, CORE_R + (1.0 - _flash) * 40.0, 0, TAU, 48, Color(_flash_col, _flash), 6.0, true)
		if _press_r > 2.0 and _ring == null:
			# 누른 순간의 고리 자리를 잠깐 남겨, 금빛 원과 얼마나 어긋났는지 보여 준다
			draw_arc(c, CORE_R, 0, TAU, 48, Color(1, 0.82, 0.35, _flash), 3.0, true)
			draw_arc(c, _press_r, 0, TAU, 64, Color(1, 1, 1, _flash), 4.0, true)
	if _ring == null:
		return
	var now := float(Time.get_ticks_msec())
	var p: float = _ring.progress(now)
	var near := 1.0 - clampf(absf(1.0 - p) * 3.0, 0.0, 1.0)
	draw_circle(c, CORE_R, Color(1, 0.8, 0.3, 0.18 + 0.25 * near))
	draw_arc(c, CORE_R, 0, TAU, 48, Color(1, 0.82, 0.35, 0.95), 4.0, true)
	var good_r: float = CORE_R + (START_R - CORE_R) * _ring.good_ms / maxf(_ring.hit_ms - _ring.start_ms, 1.0)
	draw_arc(c, good_r, 0, TAU, 48, Color(1, 0.82, 0.35, 0.22), 2.0, true)
	var r := _radius(p)
	if r > 2.0:
		draw_arc(c, r, 0, TAU, 64, Color(1, 1, 1, 0.55 + 0.45 * near), 5.0, true)
	var hint := KeyHelp.keys("confirm").split(" / ")[0] + " / 클릭"
	var w := _font.get_string_size(hint, HORIZONTAL_ALIGNMENT_LEFT, -1, 15).x
	draw_string_outline(_font, c + Vector2(-w / 2, START_R * 0.55 + 40), hint, HORIZONTAL_ALIGNMENT_LEFT, -1, 15, 5, Color.BLACK)
	draw_string(_font, c + Vector2(-w / 2, START_R * 0.55 + 40), hint, HORIZONTAL_ALIGNMENT_LEFT, -1, 15, Color(1, 1, 1, 0.7))
