extends Node
## res://data/*.json 로더. 수치는 전부 여기서 읽는다.

const FILES := ["units", "enemies", "skills", "relics", "items", "encounters", "events", "config", "story", "oaths", "forge", "dungeons"]

var _data := {}


func _enter_tree() -> void:
	for name in FILES:
		_data[name] = load_json("res://data/%s.json" % name)


static func load_json(path: String) -> Dictionary:
	var text := FileAccess.get_file_as_string(path)
	if text.is_empty():
		push_error("DataDB: %s 를 읽을 수 없음" % path)
		return {}
	var parsed = JSON.parse_string(text)
	if typeof(parsed) != TYPE_DICTIONARY:
		push_error("DataDB: %s 파싱 실패" % path)
		return {}
	return parsed


func table(name: String) -> Dictionary:
	return _data.get(name, {})


func unit(id: String) -> Dictionary:
	return table("units").get(id, {})


func enemy(id: String) -> Dictionary:
	return table("enemies").get(id, {})


func skill(id: String) -> Dictionary:
	return table("skills").get(id, {})


func config() -> Dictionary:
	return table("config")
