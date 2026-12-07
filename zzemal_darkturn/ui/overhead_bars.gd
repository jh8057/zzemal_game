extends Control
## 유닛 머리 위의 작은 HP 막대. 현재 행동 유닛은 이름도 표시. 아군 차례에는 적 머리 위에 의도(순서·스킬·대상)를 표시.
## 한 노드가 모든 유닛을 그린다.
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
	var mine: bool = _actor != null and _actor.is_ally
	var order: Array = _enemy_order() if mine else []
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
		var aimed := false
		if u == _actor:
			tag = u.name
		elif not u.is_ally and mine:
			tag = _intent_text(u, order)
			aimed = u.intent.get("target") == _actor and u.intent.get("skill", "") != ""
			if threat_query.is_valid() and threat_query.call(u):
				tag += "  사정권!"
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
				col = Color(0.55, 0.8, 1)
			elif aimed:
				col = Color(1, 0.3, 0.22)
			draw_string(_font, pos, tag, HORIZONTAL_ALIGNMENT_LEFT, -1, size, col)


## 적 의도: "1 할퀴기 → 방랑기사". 숫자 = 지금부터 적이 움직이는 순서(행동 순서 미리보기 기준).
func _intent_text(e, order: Array) -> String:
	var n := order.find(e) + 1
	var head := ("%d " % n) if n > 0 else ""
	var id: String = e.intent.get("skill", "")
	if id == "":
		return head + "대기"
	var s: Dictionary = state.skill(id)
	if s.get("effect", "") == "summon":
		return head + s.get("name", id)
	var t = e.intent.get("target")
	var who: String = "주변" if s.has("area") or s.get("aoe", false) else (t.name if t != null else "")
	return head + s.get("name", id) + ((" → " + who) if who != "" else "")


## 살아 있는 적을 다음 행동이 빠른 순으로.
func _enemy_order() -> Array:
	var out: Array = []
	for u in state.preview():
		if not u.is_ally and not (u in out):
			out.append(u)
	return out


## 아군 진형 표시: 후열(안전) / 엄호(방패병 뒤).
func _formation_tag(u) -> String:
	if not u.is_ally or u.role == "tank":
		return ""
	var words: Array = []
	if _covered_from_all(u):
		words.append("엄호")
	if Formation.backline_safe(state, u):
		words.append("후열")
	return " ".join(words)


## 살아 있는 모든 적에게서 방패병 뒤에 가려져 있는가(방패 막기 구역).
func _covered_from_all(healer) -> bool:
	for e in state.enemies:
		if e.is_alive() and not EnemyAI.is_covered(e, healer, state):
			return false
	return true
