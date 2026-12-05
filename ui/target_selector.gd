extends Node
## 대상 선택 입력. 방향키로 후보 순환, confirm 결정, cancel 취소. 표시는 unit_view가 target_hovered로 한다.

var _targets: Array = []
var _index := 0
var _active := false


func _ready() -> void:
	EventBus.target_selection_started.connect(_on_started)
	EventBus.target_chosen.connect(func(_u): _stop())
	EventBus.target_cancelled.connect(_stop)


func _on_started(_actor, _skill_id: String, targets: Array) -> void:
	_targets = targets
	_index = 0
	_active = true
	EventBus.target_hovered.emit(_targets[0])


func _stop() -> void:
	_active = false
	EventBus.target_hovered.emit(null)


## 마우스로 유닛을 클릭했을 때(battle_scene에서 호출).
func pick(unit) -> void:
	if _active and unit in _targets:
		EventBus.ui_confirmed.emit()
		EventBus.target_chosen.emit(unit)


func _unhandled_input(event: InputEvent) -> void:
	if not _active or event.is_echo():
		return
	var delta := 0
	if event.is_action_pressed("ui_right") or event.is_action_pressed("ui_down"):
		delta = 1
	elif event.is_action_pressed("ui_left") or event.is_action_pressed("ui_up"):
		delta = -1
	elif event.is_action_pressed("confirm"):
		get_viewport().set_input_as_handled()
		EventBus.ui_confirmed.emit()
		EventBus.target_chosen.emit(_targets[_index])
		return
	elif event.is_action_pressed("cancel"):
		get_viewport().set_input_as_handled()
		EventBus.target_cancelled.emit()
		return
	if delta != 0:
		get_viewport().set_input_as_handled()
		_index = (_index + delta + _targets.size()) % _targets.size()
		EventBus.ui_moved.emit()
		EventBus.target_hovered.emit(_targets[_index])
