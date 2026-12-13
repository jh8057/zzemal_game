extends "res://ui/screen_base.gd"
## 제목 + 본문 + [계속]. params: {title, body, next, next_params}

var _params: Dictionary


func setup(params: Dictionary) -> void:
	_params = params


func _ready() -> void:
	content.custom_minimum_size = Vector2(760, 0)
	add_title(_params.get("title", ""))
	add_text(_params.get("body", ""), 19)
	var m = add_menu("", [{"id": "next", "label": "계속"}])
	m.chosen.connect(func(_id, _i): GameState.goto(_params.get("next", "hub"), _params.get("next_params", {})))
