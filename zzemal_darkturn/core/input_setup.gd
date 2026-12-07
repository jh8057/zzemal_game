extends Node
## InputMap 액션 등록. 게임 코드는 키를 직접 읽지 않고 여기서 만든 액션만 쓴다.
## 이미 project.godot에 정의된 액션은 건드리지 않는다(에디터에서 재설정 가능).

const ACTIONS := {
	"confirm": {"keys": [KEY_SPACE, KEY_Z, KEY_ENTER], "joy": [JOY_BUTTON_A]},
	"cancel": {"keys": [KEY_ESCAPE, KEY_BACKSPACE], "joy": [JOY_BUTTON_B]},
	"help": {"keys": [KEY_F1, KEY_H], "joy": [JOY_BUTTON_BACK]},
	"move_up": {"keys": [KEY_W, KEY_UP], "joy": [JOY_BUTTON_DPAD_UP], "axis": [JOY_AXIS_LEFT_Y, -1.0]},
	"move_down": {"keys": [KEY_S, KEY_DOWN], "joy": [JOY_BUTTON_DPAD_DOWN], "axis": [JOY_AXIS_LEFT_Y, 1.0]},
	"move_left": {"keys": [KEY_A, KEY_LEFT], "joy": [JOY_BUTTON_DPAD_LEFT], "axis": [JOY_AXIS_LEFT_X, -1.0]},
	"move_right": {"keys": [KEY_D, KEY_RIGHT], "joy": [JOY_BUTTON_DPAD_RIGHT], "axis": [JOY_AXIS_LEFT_X, 1.0]},
	"skill_1": {"keys": [KEY_Q], "joy": [JOY_BUTTON_X]},
	"skill_2": {"keys": [KEY_E], "joy": [JOY_BUTTON_Y]},
	"end_turn": {"keys": [KEY_TAB, KEY_R], "joy": [JOY_BUTTON_RIGHT_SHOULDER]},
	"dodge": {"keys": [KEY_SHIFT, KEY_F], "joy": [JOY_BUTTON_LEFT_SHOULDER]},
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
		var axis: Array = ACTIONS[action].get("axis", [])
		if not axis.is_empty():
			var mev := InputEventJoypadMotion.new()
			mev.axis = axis[0]
			mev.axis_value = axis[1]
			InputMap.action_add_event(action, mev)
