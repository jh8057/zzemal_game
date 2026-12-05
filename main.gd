extends Node
## 화면 라우터. EventBus.screen_requested를 받아 현재 화면을 교체한다.

const SCREENS := {
	"hub": "res://hub/hub_screen.gd",
	"map": "res://map/map_screen.gd",
	"battle": "res://battle/view/battle_scene.gd",
	"reward": "res://map/reward_screen.gd",
	"event": "res://map/event_screen.gd",
	"message": "res://ui/message_screen.gd",
}

const ThemeSetup = preload("res://ui/theme_setup.gd")

var _current: Node


func _ready() -> void:
	ThemeSetup.apply(get_tree().root)
	EventBus.screen_requested.connect(_on_screen_requested)
	GameState.boot.call_deferred()


func _on_screen_requested(screen: String, params: Dictionary) -> void:
	_swap.call_deferred(screen, params)


func _swap(screen: String, params: Dictionary) -> void:
	if _current:
		_current.queue_free()
		await _current.tree_exited
	var node: Node = load(SCREENS[screen]).new()
	node.name = screen.capitalize()
	if node.has_method("setup"):
		node.setup(params)
	add_child(node)
	_current = node
