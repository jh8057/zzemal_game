extends "res://ui/screen_base.gd"
## 전투·보물 보상: 골드 표시 + 유물 카드 1장 선택(또는 지나치기). params: {title, body, gold, relics, hint}

const CardMenu = preload("res://ui/card_menu.gd")

var _params: Dictionary


func setup(params: Dictionary) -> void:
	_params = params


func _ready() -> void:
	content.custom_minimum_size = Vector2(820, 0)
	add_title(_params.get("title", "보상"))
	if _params.get("body", "") != "":
		add_text(_params["body"])
	add_text("골드 +%d   (보유 %d)" % [int(_params.get("gold", 0)), GameState.meta.gold], 20, Color(0.95, 0.8, 0.4))
	var relics: Dictionary = DataDB.table("relics")
	var items: Array = []
	for rid in _params.get("relics", []):
		var boss: String = relics[rid].get("boss", "")
		items.append({"id": rid, "label": relics[rid]["name"], "desc": relics[rid]["desc"], "rare": boss != "",
			"tag": "유물" if boss == "" else "%s의 유물 · 이 보스에게서만" % DataDB.table("enemies")[boss]["name"]})
	if items.is_empty():
		if _params.get("hint", "") != "":
			add_text(_params["hint"], 15, Color(0.7, 0.66, 0.6))
		var m = add_menu("", [{"id": "", "label": "계속"}])
		m.chosen.connect(func(id, _i): GameState.take_relic(id))
		return
	add_text("유물을 하나 고른다 · 전멸하지 않으면 다음 출정에도 남는다", 15, Color(0.7, 0.66, 0.6))
	items.append({"id": "", "label": "지나친다", "desc": "", "small": true})
	var cards = CardMenu.new()
	content.add_child(cards)
	cards.set_items(items)
	cards.chosen.connect(func(id, _i): GameState.take_relic(id))
