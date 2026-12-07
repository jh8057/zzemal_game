extends PanelContainer
## 마우스를 유닛 위에 올리면 정보(HP·공격·방어·이동·스킬·상태·설명)를 보여 준다.
## locate: Callable(unit) -> Vector2 (머리 위 화면 좌표), state: battle_state.

const ThemeSetup = preload("res://ui/theme_setup.gd")
const STATUS_NAMES := {"taunt": "도발", "blessed": "축복", "staggered": "비틀거림", "marked": "표식", "barrier": "방벽", "rooted": "속박"}

var locate: Callable
var state
var _label := ThemeSetup.label("", 14)
var _shown


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_theme_stylebox_override("panel", ThemeSetup.panel_style(Color(0.04, 0.035, 0.045, 0.92)))
	add_child(_label)
	visible = false


func _process(_delta: float) -> void:
	var mouse := get_viewport().get_mouse_position()
	var best = null
	var best_d := 55.0
	for u in state.all_units():
		if not u.is_alive():
			continue
		var d: float = (locate.call(u) + Vector2(0, 45)).distance_to(mouse)
		if d < best_d:
			best_d = d
			best = u
	visible = best != null
	if best == null:
		_shown = null
		return
	if best != _shown or Engine.get_process_frames() % 10 == 0:
		_shown = best
		_label.text = _describe(best)
	reset_size()
	var vp := get_viewport_rect().size
	position = Vector2(clampf(mouse.x + 18, 0, vp.x - size.x), clampf(mouse.y + 18, 0, vp.y - size.y))


func _describe(u) -> String:
	var lines: Array = ["%s   HP %d/%d" % [u.name, u.hp, u.max_hp], "공격 %d · 방어 %d · %s" % [u.atk, u.def,
		("이동 %.1f m/s" % u.move_speed) if u.is_ally else ("한 턴 이동 %.1fm" % u.move_dist)]]
	var sk: Array = []
	for id in u.skills:
		var s: Dictionary = state.skill(id)
		var cd := int(u.cooldowns.get(id, 0))
		sk.append("%s(%.1fm%s)" % [s.get("name", id), state.reach_of(id), (", %d턴" % cd) if cd > 0 else ""])
	lines.append("스킬: " + ", ".join(sk))
	var st: Array = []
	for k in u.statuses:
		if STATUS_NAMES.has(k):
			st.append(STATUS_NAMES[k])
	if not st.is_empty():
		lines.append("상태: " + ", ".join(st))
	if u.desc != "":
		lines.append(u.desc)
	return "\n".join(lines)
