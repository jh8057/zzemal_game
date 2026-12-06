extends Control
## 유닛 머리 위의 작은 HP 막대. 현재 행동 유닛은 이름도 표시. 한 노드가 모든 유닛을 그린다.
## locate: Callable(unit) -> Vector2 (머리 위 화면 좌표), state: battle_state(유닛 목록 조회).

const ThemeSetup = preload("res://ui/theme_setup.gd")
const EnemyAI = preload("res://battle/logic/enemy_ai.gd")
const Formation = preload("res://battle/logic/formation.gd")

const STATUS_NAMES := {"taunt": "도발", "blessed": "축복", "staggered": "비틀거림", "marked": "표식", "barrier": "방벽", "rooted": "속박"}

var locate: Callable
var state
var threat_query: Callable   # Callable(enemy) -> bool: 현재 아군 자리를 노릴 수 있는 적
var _actor
var _font: Font


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_font = ThemeDB.fallback_font
	EventBus.turn_started.connect(func(a, _p): _actor = a)


func _process(_delta: float) -> void:
	queue_redraw()


func _draw() -> void:
	if not locate.is_valid():
		return
	for u in state.all_units():
		if not u.is_alive():
			continue
		var p: Vector2 = locate.call(u)
		var w := 70.0 * (1.5 if u.scale > 1.2 else 1.0)
		var r := Rect2(p - Vector2(w / 2, 0), Vector2(w, 6))
		draw_rect(r.grow(1.5), Color(0, 0, 0, 0.75))
		var fill := Color(0.85, 0.22, 0.18) if not u.is_ally else Color(0.55, 0.8, 0.45)
		draw_rect(Rect2(r.position, Vector2(w * float(u.hp) / u.max_hp, 6)), fill)
		var tag := ""
		if u == _actor:
			tag = u.name
		elif not u.is_ally and threat_query.is_valid() and threat_query.call(u):
			tag = "사정권!"
		var form := _formation_tag(u)
		if form != "":
			tag += ("  " if tag != "" else "") + form
		for key in STATUS_NAMES:
			if u.statuses.has(key):
				tag += ("  " if tag != "" else "") + STATUS_NAMES[key]
		if tag != "":
			var size := 15 if u == _actor else 12
			var tw := _font.get_string_size(tag, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x
			var pos := p + Vector2(-tw / 2, -5)
			draw_string_outline(_font, pos, tag, HORIZONTAL_ALIGNMENT_LEFT, -1, size, 5, Color.BLACK)
			var col := ThemeSetup.ACCENT if u == _actor else Color(1, 0.55, 0.35)
			if form != "" and u != _actor:
				col = Color(1, 0.35, 0.3) if form.contains("노출") else Color(0.55, 0.8, 1)
			draw_string(_font, pos, tag, HORIZONTAL_ALIGNMENT_LEFT, -1, size, col)


## 아군 진형 표시: 후열(안전) / 엄호(방패병 뒤) / 사제 노출.
func _formation_tag(u) -> String:
	if not u.is_ally or u.role == "tank":
		return ""
	var words: Array = []
	if _covered_from_all(u):
		words.append("엄호")
	elif u.role == "healer":
		words.append("노출!")
	if Formation.backline_safe(state, u):
		words.append("후열")
	return " ".join(words)


## 살아 있는 모든 적에게서 탱커 뒤에 가려져 있는가(아니면 적이 힐러를 먼저 노린다).
func _covered_from_all(healer) -> bool:
	for e in state.enemies:
		if e.is_alive() and not EnemyAI.is_covered(e, healer, state):
			return false
	return true
