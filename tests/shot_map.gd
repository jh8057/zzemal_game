extends SceneTree
## 맵 화면 확인용 캡처: 새 런을 만들어 몇 칸 이동한 뒤(전투 없이) 맵을 찍는다.
## 실행: godot --path . -s res://tests/shot_map.gd -- --save-path=<임시> --shots=<폴더> [--steps=N] [--oil=N]
## --steps=-1 조작법 창, --steps=99 유물 보상 화면, 98 생존자(동료) 화면, 97 방패병 동료와 전투.

var _frames := 0
var _dir := ""
var _steps := 4
var _oil := -1


func _initialize() -> void:
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--shots="):
			_dir = arg.trim_prefix("--shots=")
		elif arg.begins_with("--steps="):
			_steps = int(arg.trim_prefix("--steps="))
		elif arg.begins_with("--oil="):
			_oil = int(arg.trim_prefix("--oil="))
	change_scene_to_file("res://main.tscn")


func _process(_d: float) -> bool:
	_frames += 1
	if _frames == 20:
		var gs = root.get_node("/root/GameState")
		gs.depart()
		var run = gs.run
		for i in (clampi(_steps, 0, 10) if _steps < 90 else 0):
			var choices: Array = run.next_choices()
			var pick: String = choices[0]
			for c in choices:
				if not c in run.visited and run.node(c)["col"] >= run.node(pick)["col"]:
					pick = c
			run.move_to(pick)
		if _oil >= 0:
			run.oil = _oil
			run.reveal()
		if _steps == 98:
			gs.goto("companion", {"candidates": gs.companion_candidates(2)})
		elif _steps == 97:
			gs.recruit("shieldbearer", "브람")
		elif _steps == 99:
			gs.goto("reward", {"title": "승리", "gold": 18, "relics": ["hawk_eye", "whetstone", "ember_heart"]})
		else:
			gs.goto("map")
	if _frames == 30 and _steps == 97:
		var gs2 = root.get_node("/root/GameState")
		gs2.choose_node(gs2.run.next_choices()[0])
	if _frames == 40:
		var ev := InputEventAction.new()
		ev.action = "cancel"
		ev.pressed = true
		Input.parse_input_event(ev)
	if _frames == 50 and _steps < 0:
		root.get_node("/root/EventBus").help_requested.emit()
	if _frames == (60 if _steps != 97 else 400):
		root.get_texture().get_image().save_png("%s/map_%d.png" % [_dir, _steps])
		quit(0)
	return false
