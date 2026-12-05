extends SceneTree
## 실제 게임을 띄워 자동 입력으로 허브→맵→전투→보상… 을 진행하는 스모크 테스트(창 필요).
## 실행: godot --path . -s res://tests/smoke_game.gd -- --save-path=user://smoke.json [--shots=<폴더>] [--battles=N]
## 기본 저장 파일을 건드리지 않도록 반드시 --save-path를 준다.

var _frames := 0
var _shot_dir := ""
var _shots := {}
var _battles_target := 2
var _battles_done := 0
var _last_screen := ""
var _idle := 0


func _initialize() -> void:
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--shots="):
			_shot_dir = arg.trim_prefix("--shots=")
		elif arg.begins_with("--battles="):
			_battles_target = int(arg.trim_prefix("--battles="))
	change_scene_to_file("res://main.tscn")


func _process(_delta: float) -> bool:
	_frames += 1
	if _frames == 5:
		root.get_node("/root/EventBus").battle_ended.connect(_on_battle_ended)
	var screen = _screen()
	if screen == null:
		return false
	if screen.name != _last_screen:
		_last_screen = screen.name
		_idle = 0
		print("smoke: screen ", screen.name)
	_idle += 1
	if _idle == 40:
		_shot(screen.name)
	if _battles_done >= _battles_target and screen.name != "Battle" and _idle > 45:
		print("smoke: done frames=%d battles=%d" % [_frames, _battles_done])
		quit(0)
	elif _frames > 60 * 60 * 6:
		print("smoke: TIMEOUT on ", screen.name)
		quit(1)
	var flow = screen.get_node_or_null("BattleFlow")
	if flow:
		_drive_battle(flow)
	elif _idle > 45 and _idle % 20 == 0:
		if _idle % 120 == 0:
			_press("ui_down")
		_press("confirm")
	return false


func _on_battle_ended(victory: bool) -> void:
	_battles_done += 1
	print("smoke: battle ", _battles_done, " victory=", victory)


func _screen():
	var main = current_scene
	if main == null or main.get_child_count() == 0:
		return null
	return main.get_child(main.get_child_count() - 1)


func _drive_battle(flow) -> void:
	var now := float(Time.get_ticks_msec())
	match flow.phase:
		flow.Phase.MENU:
			var opts: Array = flow.state.skill_options(flow._actor)
			var pick := ""
			for o in opts:
				if o["usable"] and o["id"] != "move" and (pick == "" or o["cost"] > 0):
					pick = o["id"]
			if pick == "":
				pick = "move"
			_shot("menu")
			root.get_node("/root/EventBus").skill_chosen.emit(pick)
		flow.Phase.TARGET:
			if _frames % 10 == 0:
				_shot("target")
				_press("confirm")
		flow.Phase.ATTACK_TIMING:
			if now - flow._attack_start_ms >= flow._attack_target_ms() - 15:
				_shot("attack")
				_press("confirm")
		flow.Phase.PARRY:
			if now >= flow._parry.hit_ms - 30:
				_shot("parry")
				_press("parry")


func _press(action: String) -> void:
	var ev := InputEventAction.new()
	ev.action = action
	ev.pressed = true
	Input.parse_input_event(ev)
	var up := InputEventAction.new()
	up.action = action
	Input.parse_input_event(up)


func _shot(tag: String) -> void:
	if _shot_dir == "" or _shots.has(tag):
		return
	_shots[tag] = true
	root.get_texture().get_image().save_png("%s/%s.png" % [_shot_dir, tag])
