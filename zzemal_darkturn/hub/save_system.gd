extends RefCounted
## 저장/불러오기(JSON). 허브에 들어올 때 저장한다. 런 도중 상태는 저장하지 않는다.

const VERSION := 1


static func save(path: String, data: Dictionary) -> bool:
	var f := FileAccess.open(path, FileAccess.WRITE)
	if f == null:
		push_error("save failed: %s" % path)
		return false
	f.store_string(JSON.stringify({"version": VERSION, "meta": data}, "  "))
	return true


static func load_meta(path: String) -> Dictionary:
	if not FileAccess.file_exists(path):
		return {}
	var parsed = JSON.parse_string(FileAccess.get_file_as_string(path))
	if typeof(parsed) != TYPE_DICTIONARY:
		return {}
	return parsed.get("meta", {})


static func delete(path: String) -> void:
	if FileAccess.file_exists(path):
		DirAccess.remove_absolute(ProjectSettings.globalize_path(path))
