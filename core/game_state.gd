extends Node
## 런/메타 진행 상태. 1단계에서는 재시작 처리와 테스트 전투 구성만 담당한다.


func _ready() -> void:
	EventBus.restart_requested.connect(_on_restart_requested)


## 다음 전투에 나올 아군/적 id 목록.
func next_battle() -> Dictionary:
	return DataDB.config().get("test_battle", {"allies": [], "enemies": []})


func _on_restart_requested() -> void:
	get_tree().reload_current_scene.call_deferred()
