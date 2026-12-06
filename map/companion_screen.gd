extends "res://ui/screen_base.gd"
## 던전에서 만난 생존자: 동료 후보 카드 중 하나를 맞거나 혼자 간다. params: {candidates: [{class_id, name}]}
## 동료는 이번 출정에만 함께하고, 전투에서는 역할대로 스스로 움직인다.

const CardMenu = preload("res://ui/card_menu.gd")

const BEHAVIOR := {
	"tank": "방랑기사 앞을 막아서서 적의 공격을 대신 막는다.",
	"back": "뒤로 물러나 거리를 두고 공격한다.",
	"front": "가장 가까운 적에게 붙어 싸운다.",
}

var _params: Dictionary


func setup(params: Dictionary) -> void:
	_params = params


func _ready() -> void:
	content.custom_minimum_size = Vector2(820, 0)
	add_title("길 잃은 생존자")
	add_text("횃불 아래 웅크린 이들이 고개를 든다. \"같이 가겠소?\"", 18)
	var run = GameState.run
	if run.party.size() >= int(GameState.cfg("hub").get("max_party", 2)):
		add_text("자리가 꽉 찼다. 고르면 지금 동료 %s와 교대한다." % GameState.member(run.party.back()).get("name", ""), 15, Color(1, 0.6, 0.4))
	var items: Array = []
	for c in _params.get("candidates", []):
		var d: Dictionary = DataDB.unit(c["class_id"])
		var role: String = "tank" if d.get("role", "") == "tank" else String(d.get("line", "front"))
		items.append({"id": c, "label": "%s · %s" % [c["name"], d.get("class", "")], "tag": "동료",
			"desc": "HP %d · 공격 %d · 방어 %d\n%s" % [int(d["hp"]), int(d["atk"]), int(d["def"]), BEHAVIOR.get(role, "")]})
	items.append({"id": {}, "label": "혼자 간다", "small": true})
	var cards = CardMenu.new()
	content.add_child(cards)
	cards.set_items(items)
	cards.chosen.connect(_on_chosen)


func _on_chosen(c, _i: int) -> void:
	if c.is_empty():
		GameState.goto("map")
		return
	var text: String = GameState.recruit(c["class_id"], c["name"])
	GameState.goto("message", {"title": "동료", "body": text, "next": "map"})
