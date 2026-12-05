extends Control
## 노드 맵 표시·선택. 왼쪽→오른쪽으로 진행. 위/아래(또는 좌/우)로 갈 수 있는 노드를 고르고 confirm.

const ThemeSetup = preload("res://ui/theme_setup.gd")
const Vignette = preload("res://ui/vignette.gd")

const ICON := {"battle": "전투", "elite": "정예", "event": "?", "rest": "휴식", "treasure": "보물", "boss": "왕"}
const COLOR := {
	"battle": Color(0.62, 0.3, 0.26), "elite": Color(0.85, 0.35, 0.15), "event": Color(0.45, 0.42, 0.62),
	"rest": Color(0.35, 0.55, 0.35), "treasure": Color(0.8, 0.65, 0.25), "boss": Color(0.6, 0.1, 0.12),
}
const NODE_R := 26.0

var _run
var _choices: Array = []
var _sel := 0
var _info := ThemeSetup.label("", 16)
var _pos := {}


func _ready() -> void:
	_run = GameState.run
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_choices = _run.next_choices()
	var vig = Vignette.new()
	add_child(vig)
	var title := ThemeSetup.label("망자의 지하묘지", 28, ThemeSetup.ACCENT)
	title.position = Vector2(32, 20)
	add_child(title)
	_info.position = Vector2(32, 0)
	add_child(_info)
	_refresh_info()
	resized.connect(_layout)
	_layout()


func _layout() -> void:
	_pos.clear()
	var rows: Array = _run.map["rows"]
	var left := 90.0
	var right := size.x - 90.0
	var top := 130.0
	var bottom := size.y - 170.0
	for r in rows.size():
		var x := lerpf(left, right, float(r) / maxf(1.0, rows.size() - 1))
		var row: Array = rows[r]
		for c in row.size():
			var y := lerpf(top, bottom, (c + 1.0) / (row.size() + 1.0))
			_pos[row[c]] = Vector2(x, y)
	_info.position.y = size.y - 140
	queue_redraw()


func _refresh_info() -> void:
	var lines: Array = []
	var party_txt: Array = []
	for uid in _run.party:
		party_txt.append("%s %d/%d" % [GameState.meta.members[uid]["name"], int(_run.hp[uid]), int(_run.max_hp[uid])])
	lines.append("파티  " + "   ".join(party_txt))
	var relic_names: Array = []
	for rid in GameState.meta.relics:
		relic_names.append(DataDB.table("relics")[rid]["name"])
	lines.append("유물  " + (", ".join(relic_names) if not relic_names.is_empty() else "없음"))
	lines.append("골드 %d     [↑↓] 경로 선택   [confirm] 진입" % GameState.meta.gold)
	if not _choices.is_empty():
		var t: String = _run.node(_choices[_sel])["type"]
		lines.append("선택: %s" % {"battle": "전투", "elite": "정예 전투 (유물 확정)", "event": "이벤트", "rest": "휴식 (HP 회복)", "treasure": "보물", "boss": "보스: 텅 빈 왕"}[t])
	_info.text = "\n".join(lines)


func _process(_delta: float) -> void:
	queue_redraw()


func _draw() -> void:
	draw_rect(Rect2(Vector2.ZERO, size), Color(0.035, 0.03, 0.04))
	var nodes: Dictionary = _run.map["nodes"]
	var pulse := 0.5 + 0.5 * sin(Time.get_ticks_msec() / 180.0)
	for id in nodes:
		for nxt in nodes[id]["next"]:
			var walked: bool = id in _run.visited and nxt in _run.visited
			draw_line(_pos[id], _pos[nxt], Color(0.8, 0.6, 0.3, 0.8) if walked else Color(0.35, 0.3, 0.28, 0.5), 3.0 if walked else 2.0)
	for id in nodes:
		var n: Dictionary = nodes[id]
		var p: Vector2 = _pos[id]
		var r := NODE_R * (1.4 if n["type"] == "boss" else 1.0)
		var col: Color = COLOR[n["type"]]
		var visited: bool = id in _run.visited
		var reachable: bool = id in _choices
		if not visited and not reachable:
			col = col.darkened(0.55)
		draw_circle(p, r, col)
		draw_arc(p, r, 0, TAU, 32, Color(0.1, 0.08, 0.06), 3.0)
		if id == _run.current:
			draw_arc(p, r + 6, 0, TAU, 32, Color(1, 0.85, 0.5), 3.0)
		if reachable and id == _choices[_sel]:
			draw_arc(p, r + 8 + pulse * 4, 0, TAU, 32, Color(1, 0.8, 0.35, 0.9), 3.0)
		var font := get_theme_default_font()
		var txt: String = ICON[n["type"]]
		var fs := 15
		var tw := font.get_string_size(txt, HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x
		draw_string(font, p + Vector2(-tw / 2, 6), txt, HORIZONTAL_ALIGNMENT_LEFT, -1, fs, Color(0.95, 0.92, 0.85))


func _unhandled_input(event: InputEvent) -> void:
	if event.is_echo() or _choices.is_empty():
		return
	if event.is_action_pressed("ui_down") or event.is_action_pressed("ui_right"):
		_sel = (_sel + 1) % _choices.size()
		EventBus.ui_moved.emit()
	elif event.is_action_pressed("ui_up") or event.is_action_pressed("ui_left"):
		_sel = (_sel - 1 + _choices.size()) % _choices.size()
		EventBus.ui_moved.emit()
	elif event.is_action_pressed("confirm"):
		get_viewport().set_input_as_handled()
		EventBus.ui_confirmed.emit()
		GameState.choose_node(_choices[_sel])
		return
	else:
		return
	get_viewport().set_input_as_handled()
	_refresh_info()


func _gui_input(event: InputEvent) -> void:
	if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		for i in _choices.size():
			if _pos[_choices[i]].distance_to(event.position) < NODE_R * 1.4:
				EventBus.ui_confirmed.emit()
				GameState.choose_node(_choices[i])
				return
