extends Control
## 화면 글자 연출: 타이밍 판정(빨랐는지·늦었는지), 연타·마무리, 처형(유물), 장인의 박자 연속 수, 행동 불가 사유, 회피, 대기, 광폭, 승리/전멸 배너. 시그널만 받는다.
## locate: Callable(unit) -> Vector2 (유닛 머리 위 화면 좌표).

const ThemeSetup = preload("res://ui/theme_setup.gd")

var locate: Callable
var _banner := ThemeSetup.label("", 56, ThemeSetup.ACCENT)


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_banner.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_banner.add_theme_constant_override("outline_size", 10)
	_banner.add_theme_color_override("font_outline_color", Color.BLACK)
	_banner.modulate.a = 0.0
	add_child(_banner)
	EventBus.action_started.connect(_on_action_started)
	EventBus.action_denied.connect(func(a, reason): _float(a, reason, Color(0.8, 0.75, 0.7), 18))
	EventBus.enemy_waited.connect(func(a): _float(a, "대기", Color(0.7, 0.7, 0.7), 18))
	EventBus.battle_ended.connect(_on_battle_ended)
	EventBus.action_resolved.connect(_on_resolved)
	EventBus.timing_judged.connect(_on_judged)
	EventBus.unit_spawned.connect(func(u): _float(u, u.name, Color(0.75, 0.12, 0.1), 22))
	EventBus.status_changed.connect(func(u):
		if u.statuses.get("enraged", false) and not u.has_meta("enrage_shown"):
			u.set_meta("enrage_shown", true)
			_float(u, "광폭해졌다!", Color(1, 0.2, 0.15), 24))


## 한 번의 행동 결과에서 연타·마무리·연계·진형 효과를 모아 한 줄로 띄운다.
func _on_resolved(actor, _skill_id: String, results: Array) -> void:
	if results.is_empty():
		return
	var words: Array = []
	var first: Dictionary = results[0]
	if first.get("finisher", false):
		words.append("마무리!")
	elif int(first.get("combo", 0)) > 0:
		words.append("%d연타" % int(first["combo"]))
	if results.any(func(r): return r.get("execute", false)):
		words.append("처형")
	if results.any(func(r): return r.get("warded", false)):
		words.append("종의 가호")
	if int(first.get("chain", 0)) >= 2:
		words.append("박자 ×%d" % int(first["chain"]))
	if not words.is_empty() and actor.is_ally:
		_float(results[0]["unit"], " · ".join(words), Color(1, 0.7, 0.35), 20 if first.get("finisher", false) else 17, JUDGE_LIFT + 32.0)
	for r in results:
		if r.get("guard", false):
			_float(r["unit"], "막았다", Color(0.55, 0.8, 1), 20)
		elif r["kind"] == "delay":
			_float(r["unit"], "늦어짐", Color(0.95, 0.75, 0.4), 20)
		elif r["kind"] == "dodge":
			_float(r["unit"], "피했다!", Color(0.6, 0.9, 1), 22)
		elif r["kind"] == "crown":
			_float(r["unit"], "왕의 권능!", Color(1, 0.82, 0.35), 20, JUDGE_LIFT)
		elif r["kind"] == "tear":
			_float(r["unit"], "왕비의 눈물", Color(0.55, 0.8, 1), 18, -JUDGE_LIFT * 2)


const JUDGE := {"perfect": ["완벽!", Color(1, 0.82, 0.3), 30], "good": ["좋음", Color(0.9, 0.88, 0.8), 22],
	"miss": ["빗나감", Color(0.6, 0.55, 0.55), 22]}
const JUDGE_LIFT := 24.0  # 같은 순간에 뜨는 글자가 겹치지 않게: 피해 숫자 위에 판정, 그 위에 연타·마무리
const LEAN := {"early": " · 빨랐다", "late": " · 늦었다"}


func _on_judged(targets: Array, result: String, lean: String) -> void:
	var j: Array = JUDGE.get(result, JUDGE["miss"])
	_float(targets[0] if not targets.is_empty() else null, j[0] + LEAN.get(lean, ""), j[1], j[2], JUDGE_LIFT)


func _on_action_started(actor, skill_id: String, targets: Array, _windup: float, _crits: Dictionary) -> void:
	if not actor.is_ally and not targets.is_empty():
		var who: String = "전체" if targets.size() > 1 else targets[0].name
		_float(actor, "%s → %s" % [DataDB.skill(skill_id).get("name", skill_id), who], Color(1, 0.45, 0.35), 18)


func _on_battle_ended(victory: bool) -> void:
	_banner.text = "승리" if victory else "전멸"
	_banner.modulate = Color(1, 0.8, 0.4, 0) if victory else Color(0.85, 0.15, 0.12, 0)
	_banner.position = Vector2(0, size.y * 0.3)
	_banner.size = Vector2(size.x, 80)
	create_tween().tween_property(_banner, "modulate:a", 1.0, 0.4)


## lift: 기본 자리보다 위로 올릴 픽셀.
func _float(unit, text: String, color: Color, font_size: int, lift := 0.0) -> void:
	var l := ThemeSetup.label(text, font_size, color)
	l.add_theme_constant_override("outline_size", 7)
	l.add_theme_color_override("font_outline_color", Color.BLACK)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.size = Vector2(320, 40)
	var p: Vector2 = locate.call(unit) if unit != null and locate.is_valid() else Vector2(size.x / 2, size.y - 150)
	l.position = p + Vector2(-160, -58 - lift)
	add_child(l)
	var tw := l.create_tween()
	tw.tween_property(l, "position:y", l.position.y - 30, 0.9)
	tw.parallel().tween_property(l, "modulate:a", 0.0, 0.9).set_delay(0.45)
	tw.tween_callback(l.queue_free)
