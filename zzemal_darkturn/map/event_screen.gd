extends "res://ui/screen_base.gd"
## 텍스트 이벤트(임시 내용). params: {event_id}
## risk 효과: {"risk": 확률, "then": {...}, "else": {...}} — 고른 뒤에야 어느 쪽인지 정해진다(매복 전투 등 의외성).

var _event: Dictionary


func setup(params: Dictionary) -> void:
	_event = DataDB.table("events").get(params.get("event_id", ""), {})


func _ready() -> void:
	add_title(_event.get("title", "???"), 36)
	add_text(_event.get("text", ""), 19)
	var items: Array = []
	var options: Array = _event.get("options", [])
	for i in options.size():
		var need := int(options[i].get("require_gold", 0))
		items.append({"id": i, "label": options[i]["label"], "disabled": GameState.meta.gold < need})
	var m = add_menu("", items)
	m.chosen.connect(_on_chosen)


func _on_chosen(id, _i: int) -> void:
	var effects: Dictionary = _event["options"][id].get("effects", {})
	if effects.has("risk"):
		effects = effects.get("then", {}) if GameState.rng.randf() < float(effects["risk"]) else effects.get("else", {})
	if effects.has("battle"):
		GameState.goto("battle", {"kind": String(effects["battle"])})
		return
	var result: String = GameState.apply_event(effects)
	GameState.goto("message", {"title": _event.get("title", ""), "body": result, "next": "map"})
