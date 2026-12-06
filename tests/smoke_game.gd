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


## 내 턴: 가장 가까운 적에게 걸어가 사거리에 들면 연타·스킬(시간이 적으면 턴 넘기기). 적 턴: 적에게서 멀어지고, 예고가 곧 떨어지면 구르기.
func _drive_battle(flow) -> void:
	for a in ["move_left", "move_right", "move_up", "move_down"]:
		Input.action_release(a)
	var me = flow.hero
	if me == null or not me.is_alive() or not flow.started or flow.ended:
		return
	_shot("move")
	var target = null
	for e in flow.state.enemies:
		if e.is_alive() and (target == null or e.pos.distance_to(me.pos) < target.pos.distance_to(me.pos)):
			target = e
	if target == null:
		return
	var d: Vector2 = target.pos - me.pos
	if not flow.can_attack():
		_shot("danger")
		for t in flow.enemies_ai.pending():
			if me.pos.distance_to(t["center"]) < float(t["radius"]) + 0.4 and flow.now_ms() > float(t["hit_at"]) - 150.0:
				_shot("dodge")
				_steer(-d)
				_press("dodge")
				return
		_steer(-d)
		return
	for e in flow.state.enemies:
		if flow.weak_state(e) == 2:
			_shot("weak")
	if flow.turn == "wait":
		_shot("intent")
	if d.length() <= flow.attack_range(me) - 0.2:
		if _frames % 8 == 0:
			_shot("attack")
			if me.combo_step == 0 and me.chain_ms <= 0.0 and flow.time_left < 1500.0:
				_press("end_turn")
			else:
				_press("skill_1" if me.chain_ms > 0.0 and flow.state.can_use(me, me.skills[1]) else "confirm")
		return
	_steer(d)


func _steer(d: Vector2) -> void:
	if absf(d.x) > 0.1:
		Input.action_press("move_right" if d.x > 0 else "move_left", minf(1.0, absf(d.x)))
	if absf(d.y) > 0.1:
		Input.action_press("move_down" if d.y > 0 else "move_up", minf(1.0, absf(d.y)))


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
