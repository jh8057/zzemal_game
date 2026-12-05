extends PanelContainer
## 유닛 카드: 슬롯·이름·HP 바·상태. 사망 시 흐려진다.

const ThemeSetup = preload("res://ui/theme_setup.gd")

var unit
var _label := ThemeSetup.label("", 15)
var _bar := ProgressBar.new()
var _fill := StyleBoxFlat.new()


func setup(u) -> void:
	unit = u
	custom_minimum_size = Vector2(230, 0)
	add_theme_stylebox_override("panel", ThemeSetup.panel_style(Color(0.05, 0.045, 0.06, 0.8)))
	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 3)
	add_child(box)
	box.add_child(_label)
	box.add_child(_bar)
	_bar.show_percentage = false
	_bar.custom_minimum_size = Vector2(0, 10)
	_bar.max_value = u.max_hp
	_fill.bg_color = Color(0.55, 0.15, 0.13) if not u.is_ally else Color(0.62, 0.2, 0.16)
	var bg := StyleBoxFlat.new()
	bg.bg_color = Color(0.1, 0.08, 0.08)
	_bar.add_theme_stylebox_override("fill", _fill)
	_bar.add_theme_stylebox_override("background", bg)
	_refresh()
	EventBus.unit_damaged.connect(_on_unit_changed)
	EventBus.unit_healed.connect(_on_unit_changed)
	EventBus.status_changed.connect(_on_unit_changed.bind(0))
	EventBus.slots_changed.connect(_refresh)
	EventBus.turn_started.connect(_on_turn_started)


func _on_unit_changed(u, _amount: int) -> void:
	if u == unit:
		_refresh()


func _on_turn_started(actor, _preview) -> void:
	_highlight(actor == unit)


func _refresh() -> void:
	var status := "  [도발]" if unit.statuses.get("taunt", false) else ""
	var slot := "%d열 " % unit.slot if unit.is_alive() else "† "
	_label.text = "%s%s  %d/%d%s" % [slot, unit.name, unit.hp, unit.max_hp, status]
	_bar.value = unit.hp
	modulate.a = 1.0 if unit.is_alive() else 0.4


func _highlight(on: bool) -> void:
	add_theme_stylebox_override("panel", ThemeSetup.panel_style(Color(0.05, 0.045, 0.06, 0.8),
		ThemeSetup.ACCENT if on else ThemeSetup.PANEL_BORDER))
