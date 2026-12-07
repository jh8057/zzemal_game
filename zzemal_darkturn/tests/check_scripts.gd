extends SceneTree
## 모든 .gd 스크립트가 컴파일되는지 확인. 실행: godot --headless --path . -s res://tests/check_scripts.gd


func _initialize() -> void:
	var bad := 0
	for path in _scan("res://"):
		var s = load(path)
		if s == null or (s is GDScript and not s.can_instantiate()):
			print("COMPILE FAIL: ", path)
			bad += 1
	print("scripts checked, %d failed" % bad)
	quit(1 if bad > 0 else 0)


func _scan(dir: String) -> Array:
	var out: Array = []
	for f in DirAccess.get_files_at(dir):
		if f.ends_with(".gd"):
			out.append(dir.path_join(f))
	for d in DirAccess.get_directories_at(dir):
		if not d.begins_with("."):
			out.append_array(_scan(dir.path_join(d)))
	return out
