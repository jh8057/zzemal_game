extends PanelContainer
## 아래쪽 행동 막대(주인공만): 평타 연타 칸, 스킬 Q·E 재사용 대기(초), 구르기, 턴 넘기기. 적 턴에는 공격 칸이 잠긴다.
## flow: battle_flow (state·hero 조회만 한다).

const ThemeSetup = preload("res://ui/theme_setup.gd")
const KeyHelp = preload("res://ui/key_help.gd")

const SLOT_KEYS := ["confirm", "skill_1", "skill_2"]
const FINISH := {"sweep": "휩쓸기", "stagger": "비틀거림", "mark": "표식", "heal_ally": "회복"}

var flow
var _name := ThemeSetup.label("", 17, ThemeSetup.ACCENT)
var _slots := HBoxContainer.new()
var _refresh_t := 0.0


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_theme_stylebox_override("panel", ThemeSetup.panel_style(Color(0.04, 0.035, 0.045, 0.82), Color(0.42, 0.33, 0.2, 0.6)))
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 8)
	add_child(col)
	col.add_child(_name)
	_slots.add_theme_constant_override("separation", 8)
	col.add_child(_slots)
	visible = false
	EventBus.battle_started.connect(func(_a, _e): visible = true)
	EventBus.battle_ended.connect(func(_v): visible = false)


func _process(delta: float) -> void:
	_refresh_t -= delta
	if visible and _refresh_t <= 0.0:
		_refresh_t = 0.08
		_refresh()


func _refresh() -> void:
	var h = flow.hero if flow else null
	if h == null:
		return
	_name.text = h.name
	for c in _slots.get_children():
		c.queue_free()
	for i in h.skills.size():
		var id: String = h.skills[i]
		var reason: String = flow.state.use_block_reason(h, id)
		if not flow.can_attack():
			reason = "적 턴"
		_slots.add_child(_slot(SLOT_KEYS[i], String(flow.state.skill(id).get("name", id)), _sub_text(h, id) if reason == "" else reason, reason == ""))
	var wait: float = flow.dodge_wait()
	_slots.add_child(_slot("dodge", "구르기", "무적 돌진" if wait <= 0.0 else "%.1f초" % (wait / 1000.0), wait <= 0.0))
	_slots.add_child(_slot("end_turn", "턴 넘기기", "남은 시간 버림", flow.can_attack()))


func _slot(action: String, title: String, sub: String, ok: bool) -> PanelContainer:
	var p := PanelContainer.new()
	var sb := ThemeSetup.panel_style(Color(0.09, 0.08, 0.09, 0.95), ThemeSetup.ACCENT if ok else Color(0.3, 0.27, 0.24))
	sb.shadow_size = 0
	sb.set_content_margin_all(6)
	p.add_theme_stylebox_override("panel", sb)
	p.custom_minimum_size = Vector2(132, 0)
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 0)
	p.add_child(col)
	col.add_child(ThemeSetup.label(KeyHelp.keys(action).split(" / ")[0], 12, Color(1, 1, 1, 0.5)))
	col.add_child(ThemeSetup.label(title, 16, ThemeSetup.TEXT if ok else Color(0.5, 0.48, 0.45)))
	col.add_child(ThemeSetup.label(sub, 11, Color(1, 1, 1, 0.45) if ok else Color(0.9, 0.45, 0.35, 0.8)))
	return p


func _sub_text(h, skill_id: String) -> String:
	var s: Dictionary = flow.state.skill(skill_id)
	if s.has("combo"):
		var n: int = s["combo"].size()
		var done: int = h.combo_step
		var fin: Dictionary = s.get("finisher", {})
		return "%s%s 마무리:%s" % ["●".repeat(done), "○".repeat(n - done), FINISH.get(fin.keys()[0] if not fin.is_empty() else "", "")]
	if h.chain_ms > 0.0 and s.get("effect", "damage") == "damage":
		return "연계 +%d%%!" % roundi((float(flow.state.config.get("combo", {}).get("chain_mult", 1.25)) - 1.0) * 100)
	return "대기 %d초" % int(s.get("cooldown_s", 0)) if float(s.get("cooldown_s", 0)) > 0 else ""
