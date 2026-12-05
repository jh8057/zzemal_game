extends SceneTree
## 실제 전투 씬을 띄워 자동 입력으로 끝까지 진행하는 스모크 테스트(창 필요).
## 실행: godot --path . -s res://tests/smoke_battle.gd [-- --shots=<폴더>]

var _flow
var _frames := 0
var _ended := false
var _shot_dir := ""
var _shots_taken := {}
var _used_skill := false
var _old_scene_id := 0


func _initialize() -> void:
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--shots="):
			_shot_dir = arg.trim_prefix("--shots=")
	change_scene_to_file("res://main.tscn")


func _process(_delta: float) -> bool:
	_frames += 1
	if _frames == 2:
		root.get_node("/root/EventBus").battle_ended.connect(_on_ended)
	if _flow == null and current_scene:
		_flow = current_scene.get_node_or_null("BattleFlow")
	if _flow == null:
		return false
	if _ended:
		return _check_restart()
	_drive()
	if _frames > 60 * 120:
		print("smoke: timeout frames=%d" % _frames)
		quit(1)
	return false


## 종료 후 confirm → 씬이 새로 로드되는지 확인.
func _check_restart() -> bool:
	if _old_scene_id == 0:
		_old_scene_id = current_scene.get_instance_id()
		_press("confirm")
	elif current_scene and current_scene.get_instance_id() != _old_scene_id:
		print("smoke: ended used_skill=%s restarted=true frames=%d" % [_used_skill, _frames])
		quit(0)
	elif _frames > 60 * 120:
		print("smoke: restart failed")
		quit(1)
	return false


func _drive() -> void:
	var now := float(Time.get_ticks_msec())
	match _flow.phase:
		_flow.Phase.MENU:
			_shot("menu")
			if _flow.state.can_use("heavy_strike") and not _used_skill:
				_used_skill = true
				_press("ui_down")
			_press("confirm")
		_flow.Phase.ATTACK_TIMING:
			if now - _flow._attack_start_ms >= _flow._attack_target_ms() - 10:
				_shot("attack")
				_press("confirm")
		_flow.Phase.PARRY:
			if now >= _flow._parry.hit_ms - 20:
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
	if _shot_dir == "" or _shots_taken.has(tag):
		return
	_shots_taken[tag] = true
	root.get_texture().get_image().save_png("%s/%s.png" % [_shot_dir, tag])


func _on_ended(victory: bool) -> void:
	print("smoke: battle_ended victory=", victory)
	_ended = true
	_shot("result")
