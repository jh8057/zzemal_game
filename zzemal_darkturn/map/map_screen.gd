extends Control
## 출정지 맵(이름과 색은 dungeons.json). 방 격자를 복도로 잇고, 가까운 방만 종류가 보인다.
## 방향키 = 그 방향의 이어진 방 고르기, confirm = 이동(되돌아가기 가능). 마우스 클릭도 가능.

const ThemeSetup = preload("res://ui/theme_setup.gd")
const Vignette = preload("res://ui/vignette.gd")
const Icons = preload("res://map/map_icons.gd")
const Oaths = preload("res://hub/oaths.gd")
const Rewards = preload("res://map/rewards.gd")
const Dungeons = preload("res://map/dungeons.gd")
const Campfire = preload("res://map/campfire.gd")

const ROOM := 26.0           # 방 반 크기(px)
const HUD_H := 130.0
const GLOW := 190.0
const INFO := {
	"battle": "전투", "elite": "정예 전투 · 유물 확정", "event": "무언가의 기척 · 사건",
	"rest": "모닥불 · 쉬기, 벼리기, 불침번 중 하나", "treasure": "보물 상자 · 유물 선택",
	"boss": "보스 · 이 방을 이기면 정복",
}

var _run
var _choices: Array = []
var _sel := 0
var _pos := {}
var _note_ms := 0.0
var _font: Font
var _dungeon: Dictionary


func _ready() -> void:
	_run = GameState.run
	_dungeon = GameState.dungeon()
	_font = get_theme_default_font()
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_choices = _run.next_choices()
	_sel = _default_choice()
	add_child(Vignette.new())
	_note_ms = Time.get_ticks_msec() if _run.note != "" else -99999.0
	resized.connect(_layout)
	_layout()


## 아직 안 가 본 방 중 가장 오른쪽(보스 쪽)을 먼저 고른다.
func _default_choice() -> int:
	var best := 0
	var best_score := -INF
	for i in _choices.size():
		var n: Dictionary = _run.node(_choices[i])
		var score: float = float(n["col"]) + (0.0 if _choices[i] in _run.visited else 100.0)
		if score > best_score:
			best_score = score
			best = i
	return best


func _layout() -> void:
	_pos.clear()
	var cols := int(_run.map["cols"])
	var rows := int(_run.map["rows"])
	var left := 170.0
	var right := size.x - 130.0
	var top := 158.0
	var bottom := size.y - HUD_H - 24.0 - 52.0
	for id in _run.map["nodes"]:
		var n: Dictionary = _run.node(id)
		_pos[id] = Vector2(lerpf(left, right, float(n["col"]) / cols), lerpf(top, bottom, float(n["row"]) / maxf(1.0, rows - 1)))
	queue_redraw()


func _known(id: String) -> bool:
	return _run.revealed.has(id) or id in _run.visited


## 종류는 모르지만 있는 줄은 아는 방: 현재·지나온 방의 이웃.
func _hinted(id: String) -> bool:
	if _known(id):
		return true
	for n in _run.node(id)["next"]:
		if n == _run.current or n in _run.visited:
			return true
	return id == _run.map["start"]


func _process(_delta: float) -> void:
	queue_redraw()


func _draw() -> void:
	draw_rect(Rect2(Vector2.ZERO, size), _tone("map_color"))
	if _dungeon.has("tide"):
		_draw_water()
	_draw_floor()
	var cur_pos: Vector2 = _pos.get(_run.current, Vector2(_pos[_run.map["start"]].x - 90, _pos[_run.map["start"]].y))
	_draw_glow(cur_pos, GLOW)
	var nodes: Dictionary = _run.map["nodes"]
	for id in nodes:
		for n in nodes[id]["next"]:
			if id < n and _hinted(id) and _hinted(n) and (_known(id) or _known(n)):
				_draw_corridor(id, n)
	if _run.current == "":
		_draw_entrance(cur_pos)
	for id in nodes:
		if _hinted(id) or id == "boss":
			_draw_room(id)
	_draw_header()
	_draw_hud()


func _tone(key: String, alpha := 1.0) -> Color:
	var c: Array = _dungeon[key]
	return Color(c[0], c[1], c[2], alpha)


## 물에 잠긴 곳: 느리게 흔들리는 물결 줄.
func _draw_water() -> void:
	var t := Time.get_ticks_msec() / 1000.0
	var c := _tone("glow_color", 0.07)
	for j in 15:
		var pts := PackedVector2Array()
		for i in 41:
			var x := size.x * i / 40.0
			pts.append(Vector2(x, 130.0 + j * 30.0 + sin(x * 0.012 + t * 0.6 + j * 1.7) * 7.0))
		draw_polyline(pts, c, 2.0)


func _draw_floor() -> void:
	var c := Color(1, 0.9, 0.7, 0.025)
	var step := 48.0
	for i in int(size.x / step) + 1:
		draw_line(Vector2(i * step, 0), Vector2(i * step, size.y - HUD_H), c, 1.0)
	for j in int((size.y - HUD_H) / step) + 1:
		draw_line(Vector2(0, j * step), Vector2(size.x, j * step), c, 1.0)


func _draw_glow(p: Vector2, r: float) -> void:
	var flick := 1.0 + 0.03 * sin(Time.get_ticks_msec() / 90.0) + 0.02 * sin(Time.get_ticks_msec() / 37.0)
	for i in 14:
		var k := 1.0 - i / 14.0
		draw_circle(p, r * k * flick, _tone("glow_color", 0.022 + 0.01 * (1.0 - k)))


func _draw_corridor(a: String, b: String) -> void:
	var walked: bool = a in _run.visited and b in _run.visited
	draw_line(_pos[a], _pos[b], Color(0.1, 0.085, 0.08), 16.0)
	draw_line(_pos[a], _pos[b], Color(0.6, 0.42, 0.2, 0.9) if walked else Color(0.24, 0.2, 0.17), 5.0 if walked else 4.0)


func _draw_entrance(p: Vector2) -> void:
	draw_line(p, _pos[_run.map["start"]], Color(0.6, 0.42, 0.2, 0.6), 4.0)
	draw_arc(p + Vector2(0, 8), 18, PI, TAU, 16, ThemeSetup.ACCENT, 3.0)
	_label("입구", p + Vector2(0, 34), 13, Color(0.7, 0.65, 0.55))


func _draw_room(id: String) -> void:
	var n: Dictionary = _run.node(id)
	var p: Vector2 = _pos[id]
	var t: String = n["type"]
	var known := _known(id)
	var visited: bool = id in _run.visited and id != _run.current
	var reach := _choices.find(id)
	var s := ROOM * (1.35 if t == "boss" else 1.0)
	var col: Color = Icons.COLOR[t] if known else Color(0.4, 0.38, 0.36)
	if reach >= 0 and reach == _sel:
		var pulse := 0.5 + 0.5 * sin(Time.get_ticks_msec() / 160.0)
		var g := s + 7 + pulse * 3
		draw_rect(Rect2(p - Vector2.ONE * g, Vector2.ONE * g * 2), Color(1, 0.75, 0.3, 0.16 + pulse * 0.12))
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.07, 0.06, 0.06) if not known else col.darkened(0.8 if visited else 0.62)
	sb.border_color = col.darkened(0.5) if visited or not known else col
	sb.set_border_width_all(3 if reach >= 0 or id == _run.current else 2)
	if reach >= 0:
		sb.border_color = Color(1, 0.82, 0.45)
	sb.set_corner_radius_all(6)
	draw_style_box(sb, Rect2(p - Vector2.ONE * s, Vector2.ONE * s * 2))
	if known:
		Icons.draw(self, t, p, s * 0.55, col.darkened(0.45) if visited else col, _font)
		if not visited:
			_label(_room_name(t), p + Vector2(0, s + 16), 13, col.lightened(0.2))
	else:
		_label("?", p + Vector2(0, 8), 22, Color(0.45, 0.42, 0.4))
	if id == _run.current:
		_draw_party_marker(p + Vector2(0, -s - 14))


## 방 종류 이름. 보스 방은 이번 출정 보스의 이름.
func _room_name(type: String) -> String:
	return GameState.boss_data()["name"] if type == "boss" else Icons.NAME[type]


func _draw_party_marker(p: Vector2) -> void:
	var tri := PackedVector2Array([p + Vector2(-9, -8), p + Vector2(9, -8), p + Vector2(0, 6)])
	draw_colored_polygon(tri, ThemeSetup.ACCENT)


func _label(text: String, p: Vector2, fs: int, col: Color) -> void:
	var w := _font.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x
	draw_string(_font, p + Vector2(-w / 2, 0), text, HORIZONTAL_ALIGNMENT_LEFT, -1, fs, col)


func _draw_header() -> void:
	draw_string(_font, Vector2(32, 52), _dungeon["name"], HORIZONTAL_ALIGNMENT_LEFT, -1, 28, ThemeSetup.ACCENT)
	var rule := Dungeons.rule_text(_dungeon)
	draw_string(_font, Vector2(34, 80), rule if rule != "" else "가까운 방만 보인다. 지나온 방으로 되돌아갈 수 있다. 오른쪽 끝의 보스를 쓰러뜨리면 정복", HORIZONTAL_ALIGNMENT_LEFT, -1, 14, Color(0.62, 0.58, 0.52))
	_draw_boss_note()
	var age := Time.get_ticks_msec() - _note_ms
	if age < 3500.0:
		var a := clampf((3500.0 - age) / 800.0, 0.0, 1.0)
		_label(_run.note, Vector2(size.x / 2, 126), 18, Color(1, 0.4, 0.3, a))


## 이번 보스와 이기면 얻을 수 있는 전용 유물. 들어가기 전에 무엇을 걸고 싸우는지 알린다.
func _draw_boss_note() -> void:
	var line := "이번 보스: " + _room_name("boss")
	var rid: String = GameState.boss_spoil()
	if rid != "":
		var relic: Dictionary = DataDB.table("relics")[rid]
		line += "  ·  이기면 고를 수 있는 유물 「%s」 %s" % [relic["name"], relic["desc"]]
	draw_string(_font, Vector2(34, 102), line, HORIZONTAL_ALIGNMENT_LEFT, size.x - 68, 14, Icons.COLOR["boss"].lightened(0.35))


func _draw_hud() -> void:
	var top := size.y - HUD_H - 24.0
	draw_style_box(ThemeSetup.panel_style(), Rect2(Vector2(24, top), Vector2(size.x - 48, HUD_H)))
	var y := top + 28.0
	draw_string(_font, Vector2(44, y), "파티", HORIZONTAL_ALIGNMENT_LEFT, -1, 15, ThemeSetup.ACCENT)
	for uid in _run.party:
		y += 24.0
		var m: Dictionary = GameState.meta.members[uid]
		var k := float(_run.hp[uid]) / maxf(1.0, float(_run.max_hp[uid]))
		draw_string(_font, Vector2(44, y), m["name"], HORIZONTAL_ALIGNMENT_LEFT, -1, 15, ThemeSetup.TEXT)
		draw_rect(Rect2(Vector2(130, y - 11), Vector2(150, 10)), Color(0.15, 0.1, 0.1))
		draw_rect(Rect2(Vector2(130, y - 11), Vector2(150 * k, 10)), Color(0.75, 0.2, 0.18).lerp(Color(0.4, 0.75, 0.35), k))
		draw_string(_font, Vector2(290, y), "%d/%d" % [int(_run.hp[uid]), int(_run.max_hp[uid])], HORIZONTAL_ALIGNMENT_LEFT, -1, 14, Color(0.7, 0.66, 0.6))
	_draw_status(Vector2(400, top + 28.0))
	_draw_selection(Vector2(size.x * 0.62, top + 28.0))


func _draw_status(o: Vector2) -> void:
	draw_string(_font, o, "골드 %d" % GameState.meta.gold, HORIZONTAL_ALIGNMENT_LEFT, -1, 15, ThemeSetup.ACCENT)
	var relic_names: Array = []
	for rid in GameState.meta.relics:
		relic_names.append(DataDB.table("relics")[rid]["name"])
	draw_string(_font, o + Vector2(0, 28), "유물  " + (", ".join(relic_names) if not relic_names.is_empty() else "없음"),
		HORIZONTAL_ALIGNMENT_LEFT, size.x * 0.62 - o.x - 20, 14, ThemeSetup.TEXT)
	var y := 56.0
	if not _run.oaths.is_empty():
		draw_string(_font, o + Vector2(0, y), "맹세  " + Oaths.names(_run.oaths, DataDB.table("oaths")),
			HORIZONTAL_ALIGNMENT_LEFT, size.x * 0.62 - o.x - 20, 14, Color(1, 0.62, 0.35))
		y += 28.0
	var forged := Campfire.active(_run)
	if not forged.is_empty():
		draw_string(_font, o + Vector2(0, y), "벼림  " + ", ".join(forged.map(func(id): return DataDB.skill(id)["name"])),
			HORIZONTAL_ALIGNMENT_LEFT, size.x * 0.62 - o.x - 20, 14, Color(1, 0.72, 0.3))
		y += 28.0
	if _run.curse > 0:
		draw_string(_font, o + Vector2(0, y), "저주 %d · 적 공격력 증가" % _run.curse, HORIZONTAL_ALIGNMENT_LEFT, -1, 14, Color(1, 0.4, 0.3))


func _draw_selection(o: Vector2) -> void:
	if _choices.is_empty():
		return
	var id: String = _choices[_sel]
	var t: String = _run.node(id)["type"]
	var title := "다음 방"
	var body := "보이지 않는 방"
	var foes := ""
	if id in _run.visited:
		body = "지나온 방 · 비어 있다"
	elif _known(id):
		title = _room_name(t)
		body = INFO[t]
		var group: Array = _run.node(id).get("group", [])
		if not group.is_empty():
			foes = "적: " + Rewards.group_text(group, DataDB.table("enemies"))
	draw_string(_font, o, title, HORIZONTAL_ALIGNMENT_LEFT, -1, 20, ThemeSetup.ACCENT)
	draw_string(_font, o + Vector2(0, 30), body, HORIZONTAL_ALIGNMENT_LEFT, size.x - o.x - 50, 15, ThemeSetup.TEXT)
	if foes != "":
		draw_string(_font, o + Vector2(0, 54), foes, HORIZONTAL_ALIGNMENT_LEFT, size.x - o.x - 50, 15, Icons.COLOR[t].lightened(0.35))
	draw_string(_font, o + Vector2(0, 84), "방 %d / %d 탐색" % [_run.visited.size(), _run.map["nodes"].size()] if _run.current != "" else _dungeon["enter"], HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Color(0.6, 0.56, 0.5))


# --- 입력 ---

const DIRS := {"ui_right": Vector2.RIGHT, "ui_left": Vector2.LEFT, "ui_up": Vector2.UP, "ui_down": Vector2.DOWN}


func _unhandled_input(event: InputEvent) -> void:
	if event.is_echo() or _choices.is_empty():
		return
	if event.is_action_pressed("confirm"):
		get_viewport().set_input_as_handled()
		_go(_sel)
		return
	for action in DIRS:
		if event.is_action_pressed(action):
			get_viewport().set_input_as_handled()
			_pick_dir(DIRS[action])
			return


## 그 방향에 가장 가까운 이어진 방을 고른다. 없으면 다음 후보로 돌린다.
func _pick_dir(dir: Vector2) -> void:
	var from: Vector2 = _pos.get(_run.current, _pos[_choices[0]] - Vector2(90, 0))
	var best := -1
	var best_dot := 0.4
	for i in _choices.size():
		var d: float = (_pos[_choices[i]] - from).normalized().dot(dir)
		if d > best_dot:
			best_dot = d
			best = i
	_sel = best if best >= 0 else (_sel + 1) % _choices.size()
	EventBus.ui_moved.emit()


func _go(i: int) -> void:
	EventBus.ui_confirmed.emit()
	GameState.choose_node(_choices[i])


func _gui_input(event: InputEvent) -> void:
	if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		for i in _choices.size():
			if absf(_pos[_choices[i]].x - event.position.x) < ROOM * 1.4 and absf(_pos[_choices[i]].y - event.position.y) < ROOM * 1.4:
				_go(i)
				return
	elif event is InputEventMouseMotion:
		for i in _choices.size():
			if _pos[_choices[i]].distance_to(event.position) < ROOM * 1.4:
				_sel = i
