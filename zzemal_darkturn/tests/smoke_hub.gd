extends SceneTree
## 허브 하위 메뉴를 차례로 열어 보는 스모크 테스트(창 필요).
## 실행: godot --path . -s res://tests/smoke_hub.gd -- --save-path=user://smoke_hub.json [--shots=<폴더>]

const STEPS := [
	# [대기 프레임, 동작, 스크린샷 이름]
	[40, "", "intro"], [10, "confirm", ""], [30, "", "help"], [5, "confirm", ""],
	[10, "ui_down", ""], [10, "", "oaths_locked"], [10, "ui_down", ""], [10, "confirm", "party"], [10, "confirm", "party_member"], [10, "cancel", ""], [10, "cancel", ""],
	[10, "ui_down", ""], [10, "confirm", "hire"], [10, "confirm", ""], [10, "cancel", ""],
	[10, "ui_down", ""], [10, "confirm", "shop"], [10, "confirm", ""], [10, "cancel", ""],
	[10, "ui_down", ""], [10, "confirm", "equip"], [10, "confirm", "equip_slots"], [10, "confirm", "equip_pick"],
	[10, "ui_down", ""], [10, "confirm", "equipped"], [10, "cancel", ""], [10, "cancel", ""],
	[10, "ui_down", ""], [10, "confirm", "skills"], [10, "confirm", "skills_slots"], [10, "ui_down", ""], [10, "confirm", "skills_pick"],
	[10, "ui_down", ""], [10, "confirm", ""], [10, "cancel", ""], [10, "cancel", ""],
	[10, "ui_down", ""], [10, "confirm", "graveyard"], [10, "cancel", "back"],
	[10, "ui_down", ""], [10, "confirm", "help_menu"], [10, "cancel", ""],
]

var _shot_dir := ""
var _step := 0
var _wait := 0


func _initialize() -> void:
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--shots="):
			_shot_dir = arg.trim_prefix("--shots=")
	change_scene_to_file("res://main.tscn")


func _process(_delta: float) -> bool:
	if _step >= STEPS.size():
		var meta = root.get_node("/root/GameState").meta
		print("smoke_hub: done gold=%d members=%d inventory=%s hero_equip=%s hero_loadout=%s" % [meta.gold, meta.members.size(), meta.inventory, meta.members["hero"]["equip"], meta.members["hero"].get("loadout", {})])
		quit(0)
		return false
	_wait += 1
	var s: Array = STEPS[_step]
	if _wait < int(s[0]):
		return false
	_wait = 0
	_step += 1
	if s[1] != "":
		var ev := InputEventAction.new()
		ev.action = s[1]
		ev.pressed = true
		Input.parse_input_event(ev)
		var up := InputEventAction.new()
		up.action = s[1]
		Input.parse_input_event(up)
	if s[2] != "" and _shot_dir != "":
		_take.call_deferred(s[2])
	return false


func _take(tag: String) -> void:
	await process_frame
	await process_frame
	root.get_texture().get_image().save_png("%s/hub_%s.png" % [_shot_dir, tag])
