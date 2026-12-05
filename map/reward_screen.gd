extends "res://ui/screen_base.gd"
## 전투·보물 보상: 골드 표시 + 유물 1개 선택(또는 지나치기). params: {title, body, gold, relics}

var _params: Dictionary


func setup(params: Dictionary) -> void:
	_params = params


func _ready() -> void:
	add_text(_params.get("title", "보상"), 40, ThemeSetup.ACCENT)
	if _params.get("body", "") != "":
		add_text(_params["body"])
	add_text("골드 +%d  (보유 %d)" % [int(_params.get("gold", 0)), GameState.meta.gold], 20, Color(0.95, 0.8, 0.4))
	var relics: Dictionary = DataDB.table("relics")
	var items: Array = []
	for rid in _params.get("relics", []):
		items.append({"id": rid, "label": relics[rid]["name"], "desc": relics[rid]["desc"]})
	items.append({"id": "", "label": "지나친다" if not items.is_empty() else "계속"})
	var m = add_menu("유물을 하나 고른다" if items.size() > 1 else "", items)
	m.chosen.connect(func(id, _i): GameState.take_relic(id))
