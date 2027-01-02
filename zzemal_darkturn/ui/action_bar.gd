extends PanelContainer
## 아래쪽 행동 막대: 행동 유닛 이름 + 고른 대상 + 행동 칸([Space] 평타 [Q] [E] [Tab] 방어). 아군 차례에만 보인다.
## 피해 스킬 칸에는 고른 적이 입을 예상 피해(좋음·완벽 판정)와 처치 여부를 적는다(attack_preview).
## 칸을 마우스로 눌러도 그 행동을 한다. flow: battle_flow.

const ThemeSetup = preload("res://ui/theme_setup.gd")
const KeyHelp = preload("res://ui/key_help.gd")
const AttackPreview = preload("res://battle/logic/attack_preview.gd")
const TimingRing = preload("res://battle/logic/timing_ring.gd")

const SLOT_KEYS := ["confirm", "skill_1", "skill_2"]
const DAMAGE := Color(0.95, 0.85, 0.7)
const KILL := Color(1, 0.55, 0.15)   # 쓰러뜨릴 수 있음(처형 눈금과 같은 주황)
const FORGED := Color(1, 0.72, 0.3)  # 모닥불에서 벼린 스킬

var flow
var _name := ThemeSetup.label("", 17, ThemeSetup.ACCENT)
var _target := ThemeSetup.label("", 15, Color(1, 0.5, 0.4))
var _slots := HBoxContainer.new()


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_theme_stylebox_override("panel", ThemeSetup.panel_style(Color(0.03, 0.025, 0.03, 0.86), Color(0.4, 0.16, 0.12, 0.7)))
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 8)
	add_child(col)
	var top := HBoxContainer.new()
	top.add_theme_constant_override("separation", 18)
	col.add_child(top)
	top.add_child(_name)
	top.add_child(_target)
	_slots.add_theme_constant_override("separation", 8)
	col.add_child(_slots)
	visible = false
	EventBus.player_turn_started.connect(func(_a):
		visible = true
		_refresh())
	EventBus.turn_started.connect(func(_a, _p): visible = false)
	EventBus.skills_changed.connect(func(_a): _refresh())
	EventBus.focus_changed.connect(func(_u): _refresh())
	EventBus.timing_started.connect(func(_t, _r): visible = false)
	EventBus.battle_ended.connect(func(_v): visible = false)


func _refresh() -> void:
	var a = flow.actor if flow else null
	if a == null or not a.is_ally:
		return
	_name.text = a.name
	var f = flow.focus
	_target.text = ("대상: %s  HP %d/%d" % [f.name, f.hp, f.max_hp]) if f != null and f.is_alive() else ""
	for c in _slots.get_children():
		c.queue_free()
	for i in a.skills.size():
		_slots.add_child(_slot(SLOT_KEYS[i], a.skills[i], flow.state.use_block_reason(a, a.skills[i])))
	_slots.add_child(_slot("end_turn", flow.GUARD_SKILL, ""))


func _slot(action: String, skill_id: String, reason: String) -> PanelContainer:
	var p := PanelContainer.new()
	var ok := reason == ""
	var sb := ThemeSetup.panel_style(Color(0.08, 0.06, 0.07, 0.95), ThemeSetup.ACCENT if ok else Color(0.3, 0.25, 0.24))
	sb.shadow_size = 0
	sb.set_content_margin_all(6)
	p.add_theme_stylebox_override("panel", sb)
	p.custom_minimum_size = Vector2(150, 0)
	p.mouse_filter = Control.MOUSE_FILTER_STOP
	p.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	p.gui_input.connect(func(ev):
		if ev is InputEventMouseButton and ev.pressed and ev.button_index == MOUSE_BUTTON_LEFT:
			flow.use_skill(skill_id))
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 0)
	col.mouse_filter = Control.MOUSE_FILTER_IGNORE
	p.add_child(col)
	var key := KeyHelp.keys(action).split(" / ")[0]
	var s: Dictionary = flow.state.skill(skill_id)
	for l in [ThemeSetup.label(key, 12, Color(1, 1, 1, 0.5)),
			ThemeSetup.label(String(s.get("name", skill_id)), 16, (FORGED if s.get("forged", false) else ThemeSetup.TEXT) if ok else Color(0.5, 0.48, 0.45)),
			ThemeSetup.label(_sub_text(s) if ok else reason, 11, Color(1, 1, 1, 0.45) if ok else Color(0.9, 0.45, 0.35, 0.8))]:
		l.mouse_filter = Control.MOUSE_FILTER_IGNORE
		col.add_child(l)
	if ok:
		var dmg := _damage_label(skill_id)
		if dmg != null:
			col.add_child(dmg)
	p.tooltip_text = String(s.get("desc", ""))
	return p


## "좋음 34 · 완벽 61". 쓰러뜨릴 수 있으면 숫자 대신 "처치", 좋음으로도 쓰러지면 "처치 가능". 피해 스킬이 아니면 null.
func _damage_label(skill_id: String) -> Label:
	var good := AttackPreview.run(flow.state, flow.actor, skill_id, flow.focus, TimingRing.GOOD)
	if good.is_empty():
		return null
	var best := AttackPreview.run(flow.state, flow.actor, skill_id, flow.focus, TimingRing.PERFECT)
	var text := "처치 가능"
	if not good["kill"]:
		text = "좋음 %d · 완벽 %s" % [good["amount"], "처치" if best["kill"] else str(best["amount"])]
	var l := ThemeSetup.label(text, 13, KILL if best["kill"] else DAMAGE)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return l


func _sub_text(s: Dictionary) -> String:
	if s.has("combo"):
		var fin: Dictionary = s.get("finisher", {})
		var word: String = {"sweep": "전체 베기", "stagger": "비틀거림", "mark": "표식"}.get(fin.keys()[0] if not fin.is_empty() else "", "")
		if s.has("short"):
			return "%d타 · %s" % [s["combo"].size(), s["short"]]
		return "%d연타 · 마무리 %s" % [s["combo"].size(), word]
	var parts: Array = []
	if s.get("aoe", false) or s.has("area"):
		parts.append("전체")
	elif int(s.get("pierce", 1)) > 1:
		parts.append("%d명" % int(s["pierce"]))
	if int(s.get("cooldown", 0)) > 0:
		parts.append("대기 %d턴" % int(s["cooldown"]))
	if s.get("forged", false):
		parts.append(String(s.get("short", "")))
	return " · ".join(parts) if not parts.is_empty() else String(s.get("short", ""))
