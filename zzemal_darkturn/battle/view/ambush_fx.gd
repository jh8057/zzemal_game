extends Node3D
## 매복 연출(2026-12-13 "압도되는 느낌"): 글자 대신 화면이 말한다.
## 1) 횃불·화로가 거의 꺼지고 배경음이 끊긴다. 2) 나올 자리마다 땅이 붉게 갈라지며 빛과 먼지가 새어 나온다.
## 3) 붉은 화면 맥동이 심장 소리에 맞춰 뛴다(소리는 sfx.gd). 4) 한 마리씩 느리게 기어 나온다(unit_view._emerge).
## 끝나면 불은 원래보다 어둡게만 돌아온다(전장이 한층 더 어두워짐).

const Flicker = preload("res://fx/flicker_light.gd")
const Vfx = preload("res://fx/vfx.gd")

const DIM := 0.12        # 연출 중 불빛 배율
const AFTER := 0.7       # 끝난 뒤 불빛 배율
const BEATS := [0.5, 1.2, 1.75, 2.15]

var _lights := {}        # Flicker → 원래 base_energy
var _cracks: Array = []
var _pulse := ColorRect.new()


func _ready() -> void:
	var layer := CanvasLayer.new()
	layer.layer = 5
	add_child(layer)
	_pulse.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_pulse.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_pulse.color = Color(0.35, 0.0, 0.0, 0.0)
	layer.add_child(_pulse)
	EventBus.ambush_started.connect(_on_started)
	EventBus.unit_spawned.connect(_on_spawned)
	EventBus.ambush_finished.connect(_on_finished)


func _on_started(spots: Array) -> void:
	for l in get_parent().find_children("*", "OmniLight3D", true, false):
		if l is Flicker:
			if not _lights.has(l):
				_lights[l] = l.base_energy
			create_tween().tween_property(l, "base_energy", _lights[l] * DIM, 0.7).set_trans(Tween.TRANS_EXPO)
	for p in spots:
		_crack(Vector3(p.x, 0, p.y))
	for t in BEATS:
		get_tree().create_timer(t).timeout.connect(_beat)


## 심장 박동 한 번: 화면 가장자리까지 붉게 번졌다가 빠진다.
func _beat() -> void:
	var tw := create_tween()
	tw.tween_property(_pulse, "color:a", 0.32, 0.06)
	tw.tween_property(_pulse, "color:a", 0.05, 0.35)


## 땅이 갈라지는 자리: 검붉은 균열 원판이 넓어지고, 아래에서 붉은 빛이 차오르며 먼지가 솟는다.
func _crack(pos: Vector3) -> void:
	var node := Node3D.new()
	node.position = pos
	add_child(node)
	var ring := Vfx.ground_ring(node, Color(0.9, 0.08, 0.04, 0.9), 0.07)
	ring.position.y = 0.04
	var tw := ring.create_tween()
	tw.tween_method(func(r): Vfx.set_ring_radius(ring, r, 0.07), 0.1, 1.2, 2.2).set_trans(Tween.TRANS_QUAD)
	var light := OmniLight3D.new()
	light.light_color = Color(1.0, 0.12, 0.05)
	light.omni_range = 4.0
	light.light_energy = 0.0
	light.position.y = 0.3
	node.add_child(light)
	light.create_tween().tween_property(light, "light_energy", 4.0, 2.3).set_trans(Tween.TRANS_EXPO).set_ease(Tween.EASE_IN)
	for t in [0.3, 0.9, 1.5, 2.0]:
		get_tree().create_timer(t).timeout.connect(func():
			if is_instance_valid(node):
				Vfx.burst(self, pos + Vector3(0, 0.1, 0), Color(0.25, 0.08, 0.06), 14, 1.6))
	_cracks.append({"node": node, "light": light, "pos": pos})


## 튀어나오는 순간: 그 자리 빛이 번쩍 터지고 화면이 한 번 붉게 물든다.
func _on_spawned(u) -> void:
	if _cracks.is_empty():
		return
	for c in _cracks:
		if Vector2(c["pos"].x, c["pos"].z).distance_to(u.pos) < 0.3 and is_instance_valid(c["light"]):
			var tw: Tween = c["light"].create_tween()
			tw.tween_property(c["light"], "light_energy", 9.0, 0.08)
			tw.tween_property(c["light"], "light_energy", 0.6, 1.2)
	var pt := create_tween()
	pt.tween_property(_pulse, "color:a", 0.45, 0.05)
	pt.tween_property(_pulse, "color:a", 0.08, 0.6)


func _on_finished() -> void:
	for l in _lights:
		if is_instance_valid(l):
			create_tween().tween_property(l, "base_energy", _lights[l] * AFTER, 1.5)
	create_tween().tween_property(_pulse, "color:a", 0.0, 1.5)
	for c in _cracks:
		if is_instance_valid(c["node"]):
			var tw: Tween = c["node"].create_tween()
			tw.tween_interval(1.5)
			tw.tween_callback(c["node"].queue_free)
	_cracks.clear()
