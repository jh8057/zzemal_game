extends PanelContainer
## 위쪽 턴 막대: 내 턴(흰 빛, 남은 시간 · 움직이기 전엔 멈춤)인지 적 턴(붉은 빛, 남은 적 수)인지. 내 턴이 곧 끝나면 깜빡인다.

const ThemeSetup = preload("res://ui/theme_setup.gd")

const TEXT := {"wait": "내 턴", "attack": "내 턴", "danger": "적 턴"}
const SUB := {"wait": "움직이면 시간이 흐른다 · 적의 다음 행동을 살펴라", "attack": "치고 연타하라", "danger": "공격 불가 · 붉은 원을 피하라"}
const COL := {"wait": Color(1, 0.9, 0.6), "attack": Color(1, 0.9, 0.6), "danger": Color(1, 0.3, 0.22)}

var _title := ThemeSetup.label("", 22)
var _sub := ThemeSetup.label("", 13, Color(1, 1, 1, 0.6))
var _bar := Control.new()
var _phase := "attack"
var _k := 1.0
var _warn := false


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	custom_minimum_size = Vector2(340, 0)
	add_theme_stylebox_override("panel", ThemeSetup.panel_style(Color(0.04, 0.035, 0.045, 0.8)))
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 4)
	add_child(col)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	col.add_child(row)
	row.add_child(_title)
	row.add_child(_sub)
	_sub.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	_bar.custom_minimum_size = Vector2(0, 8)
	_bar.draw.connect(_draw_bar)
	col.add_child(_bar)
	EventBus.phase_changed.connect(_on_phase)
	EventBus.phase_time.connect(_on_time)
	EventBus.battle_ended.connect(func(_v): visible = false)


func _on_phase(phase: String, _total: float) -> void:
	_phase = phase
	_title.text = TEXT.get(phase, phase)
	_sub.text = SUB.get(phase, "")
	_title.add_theme_color_override("font_color", COL[phase])


func _on_time(phase: String, remaining: float, total: float) -> void:
	if phase != _phase and (phase == "wait" or _phase == "wait"):
		_on_phase(phase, total)
	_k = clampf(remaining / maxf(total, 1.0), 0.0, 1.0)
	_warn = phase == "attack" and remaining < 700.0
	_bar.queue_redraw()
	modulate.a = 0.55 + 0.45 * absf(sin(Time.get_ticks_msec() / 70.0)) if _warn else 1.0


func _draw_bar() -> void:
	var r := Rect2(Vector2.ZERO, _bar.size)
	_bar.draw_rect(r, Color(0.12, 0.1, 0.1))
	_bar.draw_rect(Rect2(r.position, Vector2(r.size.x * _k, r.size.y)), COL[_phase])
