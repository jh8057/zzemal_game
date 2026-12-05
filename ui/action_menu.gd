extends "res://ui/list_menu.gd"
## 전투 스킬 메뉴. 고르면 EventBus.skill_chosen.

const SLOT_TEXT := {"enemy": "적", "ally": "아군", "self": "자신"}


func _ready() -> void:
	visible = false
	allow_cancel = false
	chosen.connect(_on_chosen)
	EventBus.action_menu_requested.connect(_on_menu_requested)


func _on_menu_requested(actor, options: Array) -> void:
	var items: Array = []
	for o in options:
		var cost := "" if o["cost"] == 0 else "  [게이지 %d]" % o["cost"]
		items.append({"id": o["id"], "label": o["name"] + cost, "disabled": not o["usable"], "desc": _describe(o["id"], actor)})
	set_items("%s의 차례" % actor.name, items)
	visible = true
	set_active(true)


func _describe(skill_id: String, actor) -> String:
	var s: Dictionary = DataDB.skill(skill_id)
	var parts: Array = []
	match s.get("effect", "damage"):
		"heal": parts.append("회복 %d" % roundi(actor.atk * float(s.get("power", 1))))
		"taunt": parts.append("다음 차례까지 적의 공격을 끌고 방어 상승")
		"swap": parts.append("옆 동료와 자리를 바꾼다")
		_: parts.append("위력 x%.1f%s" % [float(s.get("power", 1)), " · 전체" if s.get("aoe", false) else ""])
	parts.append("사용: %s열" % "·".join(s.get("use_from", []).map(func(x): return str(int(x)))))
	if s.has("target_slots"):
		parts.append("대상: %s %s열" % [SLOT_TEXT.get(s.get("target", "enemy"), ""), "·".join(s["target_slots"].map(func(x): return str(int(x))))])
	if s.get("timing", false):
		parts.append("타이밍 입력")
	return " / ".join(parts)


func _on_chosen(id, _i: int) -> void:
	visible = false
	set_active(false)
	EventBus.skill_chosen.emit(id)
