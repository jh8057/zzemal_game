extends "res://ui/screen_base.gd"
## 모닥불: 쉰다 / 벼린다 / 불침번을 선다 중 하나를 고른다(T-04). 습격 확률은 고르기 전에 카드에 적는다.
## 벼린다를 고르면 아군의 Q·E 스킬 카드가 나오고, 고르기 전까지 되돌아갈 수 있다.

const CardMenu = preload("res://ui/card_menu.gd")
const Campfire = preload("res://map/campfire.gd")
const RestFire = preload("res://map/rest_fire.gd")

var _cards: Control
var _hint: Label
var _options: Array = []


func _ready() -> void:
	content.custom_minimum_size = Vector2(900, 0)
	content.add_theme_constant_override("separation", 10)
	add_title("모닥불", 34)
	var fire := RestFire.new()
	var run = GameState.run
	fire.classes = run.living().map(func(uid): return GameState.meta.members[uid]["class_id"])
	content.add_child(fire)
	add_text("   ·   ".join(run.living().map(func(uid): return "%s  HP %d/%d" % [GameState.meta.members[uid]["name"], int(run.hp[uid]), int(run.max_hp[uid])])), 15, Color(0.8, 0.74, 0.64))
	_hint = add_text("", 15, Color(0.7, 0.66, 0.6))
	_options = Campfire.options(run, GameState.meta.members, DataDB.table("units"), DataDB.table("forge"))
	_show_actions()


func _show_actions() -> void:
	_hint.text = "불이 꺼지기 전에 한 가지만 할 수 있다"
	var risk := "습격 %d%%" % roundi(GameState.rest_ambush_chance() * 100)
	var pct := func(action: String) -> int: return roundi(Campfire.heal_pct(GameState.cfg("rest"), GameState.oath_mods(), action) * 100)
	var items: Array = [{"id": "rest", "label": "쉰다", "tag": risk, "desc": "파티 HP를 %d%% 회복한다." % pct.call("rest")}]
	if not _options.is_empty():
		items.append({"id": "forge", "label": "벼린다", "tag": risk, "desc": "스킬 하나를 이번 출정 동안 강화하고, HP를 %d%% 회복한다." % pct.call("forge")})
	items.append({"id": "watch", "label": "불침번을 선다", "tag": "습격 없음", "desc": "쉬지 못하는 대신 두 칸 안의 방이 모두 보인다."})
	_show(items, func(id, _i):
		if id == "forge":
			_show_skills()
		else:
			GameState.camp(id))


func _show_skills() -> void:
	_hint.text = "무엇을 벼릴까 · 이번 출정이 끝나면 사라진다"
	var items: Array = []
	for i in _options.size():
		var o: Dictionary = _options[i]
		var id: String = o["skill"]
		items.append({"id": i, "label": DataDB.skill(id)["name"], "tag": GameState.meta.members[o["uid"]]["name"], "desc": DataDB.table("forge")[id]["desc"], "width": 185})
	items.append({"id": -1, "label": "돌아간다", "small": true})
	_show(items, func(id, _i):
		if id < 0:
			_show_actions()
		else:
			GameState.camp("forge", _options[id]))


func _show(items: Array, on_chosen: Callable) -> void:
	if _cards != null:
		_cards.queue_free()
		content.remove_child(_cards)
	_cards = CardMenu.new()
	content.add_child(_cards)
	_cards.set_items(items)
	_cards.chosen.connect(on_chosen)
