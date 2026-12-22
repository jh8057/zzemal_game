extends Control
## 유닛 머리 위의 작은 HP 막대. 현재 행동 유닛은 이름도 표시. 아군 차례에는 적 머리 위에 의도(순서·스킬·대상)를 표시.
## 한 노드가 모든 유닛을 그린다.
## locate: Callable(unit) -> Vector2 (머리 위 화면 좌표), state: battle_state(유닛 목록 조회).

const ThemeSetup = preload("res://ui/theme_setup.gd")
const FX = preload("res://battle/logic/skill_effects.gd")

const STATUS_NAMES := {"taunt": "도발", "blessed": "축복", "staggered": "비틀거림", "marked": "표식", "barrier": "방벽",
	"guard": "방어", "evade": "회피 자세", "enraged": "광폭"}
const WARD_NAME := "종의 가호"  # 장례 종지기가 살아 있는 동안 다른 적에게 붙는 표시(skill_effects.ward_mult)
const EXECUTE_TICK := Color(1, 0.85, 0.45)       # 처형 기준선(금빛)
const EXECUTE_FILL := Color(1, 0.55, 0.15)       # 처형 범위에 들어온 적 HP(주황)

var locate: Callable
var state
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
	var exec_ratio := _execute_ratio()
	for u in state.all_units():
		if not u.is_alive():
			continue
		var p: Vector2 = locate.call(u)
		var w := 70.0 * (1.5 if u.scale > 1.2 else 1.0)
		var r := Rect2(p - Vector2(w / 2, 0), Vector2(w, 6))
		draw_rect(r.grow(1.5), Color(0, 0, 0, 0.75))
		var fill := Color(0.85, 0.22, 0.18) if not u.is_ally else Color(0.55, 0.8, 0.45)
		var in_execute: bool = exec_ratio > 0 and not u.is_ally and u.hp <= u.max_hp * exec_ratio
		if in_execute:
			fill = EXECUTE_FILL
		draw_rect(Rect2(r.position, Vector2(w * float(u.hp) / u.max_hp, 6)), fill)
		if exec_ratio > 0 and not u.is_ally:
			# 처형 눈금: 이 아래로 떨어진 적은 처형인의 갈고리 피해 증가를 받는다
			var x := r.position.x + w * exec_ratio
			draw_line(Vector2(x, r.position.y - 2), Vector2(x, r.end.y + 2), EXECUTE_TICK, 2.0)
		var tag := ""
		var aimed := false
		if u == _actor:
			tag = u.name
		elif not u.is_ally and mine:
			tag = _intent_text(u, order)
			aimed = u.intent.get("target") == _actor and u.intent.get("skill", "") != ""
		for key in STATUS_NAMES:
			if u.statuses.has(key):
				tag += ("  " if tag != "" else "") + STATUS_NAMES[key]
		if FX.ward_mult(state, u) < 1.0:
			tag += ("  " if tag != "" else "") + WARD_NAME
		if tag != "":
			var size := 15 if u == _actor else 12
			var tw := _font.get_string_size(tag, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x
			var pos := p + Vector2(-tw / 2, -5)
			draw_string_outline(_font, pos, tag, HORIZONTAL_ALIGNMENT_LEFT, -1, size, 5, Color.BLACK)
			var col := ThemeSetup.ACCENT if u == _actor else Color(1, 0.55, 0.35)
			if aimed:
				col = Color(1, 0.3, 0.22)
			draw_string(_font, pos, tag, HORIZONTAL_ALIGNMENT_LEFT, -1, size, col)


## 처형인의 갈고리(execute_bonus)가 있으면 처형 기준 HP 비율(config.execute_hp_ratio), 없으면 0.
func _execute_ratio() -> float:
	if float(state.mods.get("execute_bonus", 0)) <= 0:
		return 0.0
	return float(state.config.get("execute_hp_ratio", 0.3))


## 적 의도: "1 할퀴기 → 방랑기사 13". 앞 숫자 = 지금부터 적이 움직이는 순서(행동 순서 미리보기 기준),
## 뒤 숫자 = 지금 상태 그대로 맞을 때의 예상 피해. 전체 공격은 아군마다 "주변 9·11". 쓰러질 피해면 "치명적".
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
	return head + s.get("name", id) + ((" → " + who) if who != "" else "") + _damage_text(e, s)


## 의도대로 맞을 아군들의 예상 피해 글자. 피해 스킬이 아니면 "".
func _damage_text(e, s: Dictionary) -> String:
	if s.get("effect", "damage") != "damage":
		return ""
	var nums: Array = []
	var lethal := false
	for t in state.targets_for(e, e.intent["skill"], e.intent.get("target")):
		var hit: Dictionary = FX.preview_hit(state, e, t, s)
		nums.append("회피" if hit["dodge"] else str(hit["amount"]))
		lethal = lethal or hit["lethal"]
	if nums.is_empty():
		return ""
	return " " + "·".join(nums) + (" 치명적!" if lethal else "")


## 살아 있는 적을 다음 행동이 빠른 순으로.
func _enemy_order() -> Array:
	var out: Array = []
	for u in state.preview():
		if not u.is_ally and not (u in out):
			out.append(u)
	return out

