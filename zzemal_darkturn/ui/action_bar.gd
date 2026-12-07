extends PanelContainer
## 아래쪽 행동 막대: 남은 시간 + 스킬 칸([Space] [Q] [E]) + 턴 넘기기. 아군 차례에만 보인다.
## flow: battle_flow (state·actor 조회만 한다).

const ThemeSetup = preload("res://ui/theme_setup.gd")
const KeyHelp = preload("res://ui/key_help.gd")

const SLOT_KEYS := ["confirm", "skill_1", "skill_2"]

var flow
var _name := ThemeSetup.label("", 17, ThemeSetup.ACCENT)
var _time_bg := ColorRect.new()
var _time_fill := ColorRect.new()
var _time_text := ThemeSetup.label("", 14)
var _slots := HBoxContainer.new()
var _refresh_t := 0.0


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_theme_stylebox_override("panel", ThemeSetup.panel_style(Color(0.04, 0.035, 0.045, 0.82), Color(0.42, 0.33, 0.2, 0.6)))
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 8)
	add_child(col)
	var top := HBoxContainer.new()
	top.add_theme_constant_override("separation", 12)
	col.add_child(top)
	top.add_child(_name)
	var bar := Control.new()
	bar.custom_minimum_size = Vector2(300, 10)
	bar.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	bar.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	top.add_child(bar)
	_time_bg.color = Color(0.12, 0.1, 0.1)
	_time_bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	bar.add_child(_time_bg)
	_time_fill.color = ThemeSetup.ACCENT
	_time_fill.set_anchors_and_offsets_preset(Control.PRESET_LEFT_WIDE)
	bar.add_child(_time_fill)
	top.add_child(_time_text)
	_slots.add_theme_constant_override("separation", 8)
	col.add_child(_slots)
	visible = false
	EventBus.player_turn_started.connect(_on_player_turn)
	EventBus.turn_started.connect(func(_a, _p): visible = false)
	EventBus.skills_changed.connect(func(_a): _refresh())
	EventBus.turn_time_changed.connect(_on_time)
	EventBus.battle_ended.connect(func(_v): visible = false)


func _on_player_turn(actor, _total: float) -> void:
	_name.text = actor.name
	visible = true
	_refresh()


func _on_time(remaining: float, total: float, running: bool) -> void:
	var r := clampf(remaining / maxf(total, 1.0), 0.0, 1.0)
	_time_fill.size.x = _time_fill.get_parent().size.x * r
	_time_fill.color = ThemeSetup.ACCENT if r > 0.3 else Color(0.95, 0.3, 0.2)
	_time_text.text = ("%.1f초" % (remaining / 1000.0)) if running else "움직이면 시작"


func _process(delta: float) -> void:
	_refresh_t -= delta
	if visible and _refresh_t <= 0.0:
		_refresh_t = 0.1
		_refresh()


func _refresh() -> void:
	var a = flow.actor if flow else null
	if a == null or not a.is_ally:
		return
	for c in _slots.get_children():
		c.queue_free()
	for i in a.skills.size():
		_slots.add_child(_slot(SLOT_KEYS[i], a.skills[i], flow.state.use_block_reason(a, a.skills[i])))
	_slots.add_child(_slot("end_turn", "", ""))


func _slot(action: String, skill_id: String, reason: String) -> PanelContainer:
	var p := PanelContainer.new()
	var ok := reason == ""
	var sb := ThemeSetup.panel_style(Color(0.09, 0.08, 0.09, 0.95), ThemeSetup.ACCENT if ok and skill_id != "" else Color(0.3, 0.27, 0.24))
	sb.shadow_size = 0
	sb.set_content_margin_all(6)
	p.add_theme_stylebox_override("panel", sb)
	p.custom_minimum_size = Vector2(132, 0)
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 0)
	p.add_child(col)
	var key := KeyHelp.keys(action).split(" / ")[0]
	col.add_child(ThemeSetup.label(key, 12, Color(1, 1, 1, 0.5)))
	var title := "턴 넘기기" if skill_id == "" else String(flow.state.skill(skill_id).get("name", skill_id))
	col.add_child(ThemeSetup.label(title, 16, ThemeSetup.TEXT if ok else Color(0.5, 0.48, 0.45)))
	var sub := _sub_text(skill_id) if ok else reason
	col.add_child(ThemeSetup.label(sub, 11, Color(1, 1, 1, 0.45) if ok else Color(0.9, 0.45, 0.35, 0.8)))
	return p


func _sub_text(skill_id: String) -> String:
	if skill_id == "":
		return "남은 시간 버림"
	var s: Dictionary = flow.state.skill(skill_id)
	if s.has("combo"):
		var n: int = s["combo"].size()
		var done: int = flow.state.combo
		var fin: String = {"sweep": "휩쓸기", "stagger": "비틀거림", "mark": "표식", "heal_ally": "회복"}.get(s.get("finisher", {}).keys()[0] if not s.get("finisher", {}).is_empty() else "", "")
		return "%s%s  %d타 마무리:%s" % ["●".repeat(done), "○".repeat(n - done), n, fin]
	if flow.state.combo_done(flow.actor) and s.get("effect", "damage") == "damage" and not s.get("extra", false):
		return "연계 피해 +%d%%" % roundi((float(flow.state.config.get("combo", {}).get("chain_mult", 1.25)) - 1.0) * 100)
	if s.get("extra", false):
		return "추가 행동 · 대기 %d턴" % int(s.get("cooldown", 0))
	if int(s.get("cooldown", 0)) > 0:
		return "대기 %d턴" % int(s["cooldown"])
	return "기본 공격"
