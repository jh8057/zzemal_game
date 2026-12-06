extends Node
## InputMap 액션 등록. 게임 코드는 키를 직접 읽지 않고 여기서 만든 액션만 쓴다.
## 이미 project.godot에 정의된 액션은 건드리지 않는다(에디터에서 재설정 가능).

const ACTIONS := {
	"confirm": {"keys": [KEY_SPACE, KEY_Z, KEY_ENTER], "joy": [JOY_BUTTON_A]},
	"parry": {"keys": [KEY_X, KEY_SHIFT], "joy": [JOY_BUTTON_RIGHT_SHOULDER, JOY_BUTTON_X]},
	"cancel": {"keys": [KEY_ESCAPE, KEY_BACKSPACE], "joy": [JOY_BUTTON_B]},
	"help": {"keys": [KEY_F1, KEY_H], "joy": [JOY_BUTTON_BACK]},
}


func _enter_tree() -> void:
	for action in ACTIONS:
		if InputMap.has_action(action):
			continue
		InputMap.add_action(action)
		for key in ACTIONS[action]["keys"]:
			var ev := InputEventKey.new()
			ev.physical_keycode = key
			InputMap.action_add_event(action, ev)
		for button in ACTIONS[action]["joy"]:
			var jev := InputEventJoypadButton.new()
			jev.button_index = button
			InputMap.action_add_event(action, jev)
