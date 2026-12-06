extends Node
## 화면 라우터. EventBus.screen_requested를 받아 현재 화면을 교체한다.

const SCREENS := {
	"hub": "res://hub/hub_screen.gd",
	"map": "res://map/map_screen.gd",
	"battle": "res://battle/view/battle_scene.gd",
	"reward": "res://map/reward_screen.gd",
	"event": "res://map/event_screen.gd",
	"message": "res://ui/message_screen.gd",
	"companion": "res://map/companion_screen.gd",
}

## 화면별 아래쪽 키 안내. {confirm} 등은 실제 키 이름으로 바뀐다. 전투는 battle_scene이 상황별로 바꾼다.
const HINTS := {
	"hub": "↑↓ 메뉴 이동   {confirm} 결정   {cancel} 뒤로",
	"map": "방향키 갈 방 고르기   {confirm} 이동 (되돌아가기 가능)   마우스 클릭도 가능",
	"battle": "",
	"reward": "←→ 고르기   {confirm} 결정   (마우스 클릭도 가능)",
	"event": "↑↓ 고르기   {confirm} 결정",
	"message": "{confirm} 계속",
	"companion": "←→ 고르기   {confirm} 결정",
}

const ThemeSetup = preload("res://ui/theme_setup.gd")
const KeyHelp = preload("res://ui/key_help.gd")

var _current: Node


func _ready() -> void:
	ThemeSetup.apply(get_tree().root)
	add_child(KeyHelp.new())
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
	EventBus.key_hint_changed.emit(HINTS.get(screen, ""))
	add_child(node)
	_current = node
