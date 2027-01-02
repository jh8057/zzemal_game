extends Node3D
## 유닛 로우폴리 모델 표현. 고정 자리(unit.pos)에 서서 시그널을 받아 예비 동작·공격·피격·사망을 연출한다.
## 매복·소환으로 나온 유닛은 땅속에서 솟아오른다(emerge).

const Models = preload("res://battle/view/models.gd")
const Vfx = preload("res://fx/vfx.gd")

const WALK_SPEED := 9.0

var unit
var _model: Node3D
var _body: Node3D
var _flash_mat := StandardMaterial3D.new()
var _glow := OmniLight3D.new()
var _phase := randf() * TAU
var _t := 0.0
var _dead := false
var _speed := WALK_SPEED
var _moving := 0.0
var _lean := 0.0
var _shown_status: Array = []
var _lunge_tw: Tween       # 다가가기·돌아오기 트윈(연타 중 겹치지 않게 하나만 둔다)
const STATUS_TEXT := {"staggered": ["비틀거림", Color(1, 0.85, 0.35)], "rooted": ["속박", Color(0.6, 0.8, 1)],
	"barrier": ["방벽", Color(0.6, 0.85, 1)], "marked": ["표식", Color(1, 0.6, 0.3)],
	"last_stand": ["버텼다!", Color(1, 0.78, 0.35)]}


func setup(u, emerge: bool = false) -> void:
	unit = u
	add_to_group("unit_view_%d" % u.get_instance_id())
	position = _target_pos()
	_model = Models.build(u.model, u.color)
	Models.adorn(_model.get_node("Body"), u.trophies)
	_model.scale = Vector3.ONE * u.scale
	add_child(_model)
	_model.rotation.y = _facing_angle()
	_body = _model.get_node("Body")
	Models.arm(_body, u.weapon)
	_flash_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_flash_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	_flash_mat.albedo_color = Color(1, 1, 1, 0)
	_set_overlay(_flash_mat)
	_glow.light_energy = 0.0
	_glow.omni_range = 3.0
	_glow.position = Vector3(0, 1.4, 0)
	add_child(_glow)
	EventBus.unit_damaged.connect(_on_damaged)
	EventBus.unit_healed.connect(_on_healed)
	EventBus.unit_died.connect(_on_died)
	EventBus.action_started.connect(_on_action_started)
	EventBus.action_resolved.connect(_on_resolved)
	EventBus.status_changed.connect(_on_status_changed)
	EventBus.timing_judged.connect(_on_judged)
	EventBus.ambush_started.connect(_flinch)
	if emerge:
		_emerge()


## 땅속에서 기어 나온다(매복·소환): 땅 밑에서 떨며 천천히 올라오고, 다 올라오면 몸을 젖혀 포효한다.
## 매복으로 나온 놈은 한 치수 더 크게 보인다(모델만).
func _emerge() -> void:
	var big := 1.15
	_model.position.y = -2.4
	_model.scale = Vector3.ONE * unit.scale * big
	_flash_mat.albedo_color = Color(0.05, 0.0, 0.0, 0.9)
	_glow.light_color = Color(1, 0.1, 0.05)
	var tw := create_tween()
	tw.tween_property(_model, "position:y", -0.9, 0.5).set_trans(Tween.TRANS_SINE)
	tw.tween_property(_model, "position:y", -0.6, 0.35)
	tw.tween_property(_model, "position:y", 0.0, 0.25).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tw.tween_callback(func(): _lean = 22.0)
	tw.tween_property(_glow, "light_energy", 7.0, 0.08)
	tw.parallel().tween_property(_model, "scale", Vector3.ONE * unit.scale * big * 1.18, 0.12)
	tw.tween_property(_model, "scale", Vector3.ONE * unit.scale * big, 0.5)
	tw.parallel().tween_property(self, "_lean", 0.0, 0.6)
	tw.parallel().tween_property(_glow, "light_energy", 0.0, 0.9)
	tw.parallel().tween_property(_flash_mat, "albedo_color:a", 0.0, 0.9)
	Vfx.burst(get_parent(), global_position + Vector3(0, 0.3, 0), Color(0.3, 0.06, 0.04), 50, 3.0)


## 매복 직전: 아군이 움찔 물러선다.
func _flinch(_spots: Array) -> void:
	if not unit.is_ally or _dead:
		return
	var tw := create_tween()
	tw.tween_property(self, "_lean", 14.0, 0.25)
	tw.tween_interval(1.6)
	tw.tween_property(self, "_lean", 0.0, 0.6)


func _target_pos() -> Vector3:
	return Vector3(unit.pos.x, 0, unit.pos.y)


## 모델 정면(-Z)이 facing(x, z)을 향하는 Y 회전.
func _facing_angle() -> float:
	return atan2(-unit.facing.x, -unit.facing.y)


func _set_overlay(mat: Material) -> void:
	for mi in _model.find_children("*", "MeshInstance3D", true, false):
		mi.material_overlay = mat


func _process(delta: float) -> void:
	_t += delta
	if _dead or _body == null:
		return
	var target := _target_pos()
	var before := position
	position = position.move_toward(target, _speed * delta)
	_moving = lerpf(_moving, 1.0 if position.distance_to(before) > 0.001 else 0.0, clampf(delta * 12.0, 0, 1))
	if position.distance_to(target) < 0.01:
		_speed = WALK_SPEED
	_model.rotation.y = lerp_angle(_model.rotation.y, _facing_angle(), clampf(delta * 14.0, 0, 1))
	var hover := 0.3 if unit.model == "wraith" else 0.0
	var step := absf(sin(_t * 11.0)) * 0.09 * _moving
	_body.position.y = sin(_t * 2.0 + _phase) * 0.025 * (1.0 - _moving) + step + hover
	_body.rotation_degrees.x = sin(_t * 1.3 + _phase) * 1.5 + _moving * 8.0 + _lean


## 타이밍 완벽 판정: 맞을 대상이 금빛으로 번쩍인다.
func _on_judged(targets: Array, result: String, _lean: String) -> void:
	if not unit in targets or result != "perfect":
		return
	_flash_mat.albedo_color = Color(1, 0.85, 0.35, 0.8)
	create_tween().tween_property(_flash_mat, "albedo_color:a", 0.0, 0.25)
	Vfx.ring(get_parent(), global_position + Vector3(0, 0.08, 0), Color(1, 0.85, 0.35))


func _on_action_started(actor, skill_id: String, targets: Array, windup_ms: float, _crits: Dictionary) -> void:
	if actor != unit:
		return
	var s := windup_ms / 1000.0
	_lunge(skill_id, targets, s)
	_glow.light_color = Color(1, 0.25, 0.1) if not unit.is_ally else Color(1, 0.75, 0.35)
	var tw := create_tween()
	tw.tween_property(_glow, "light_energy", 6.0 if not unit.is_ally else 2.5, s)
	tw.parallel().tween_property(self, "_lean", -16.0, s).set_trans(Tween.TRANS_SINE)


## 근접 단일 공격: 예비 동작 동안 대상 앞까지 다가갔다가, 명중 뒤 제자리로 돌아온다(모델만, 자리는 그대로).
func _lunge(skill_id: String, targets: Array, seconds: float) -> void:
	var sk: Dictionary = DataDB.skill(skill_id)
	if targets.is_empty() or targets[0] == unit or sk.has("area") or sk.get("aoe", false) or float(sk.get("range", 1.8)) > 2.5:
		return
	var d: Vector2 = targets[0].pos - unit.pos
	var reach := maxf(0.0, d.length() - 1.5 * (unit.scale + targets[0].scale) * 0.5 - 0.4)
	var to := Vector3(d.x, 0, d.y).normalized() * reach
	if _lunge_tw:
		_lunge_tw.kill()
	_lunge_tw = create_tween()
	_lunge_tw.tween_property(_model, "position", to, minf(seconds * 0.6, 0.3)).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)


func _on_resolved(actor, _skill_id: String, results: Array) -> void:
	if actor != unit:
		return
	_glow.light_energy = 0.0
	_lean = 0.0
	if _model.position.length() > 0.05:
		if _lunge_tw:
			_lunge_tw.kill()
		_lunge_tw = create_tween()
		_lunge_tw.tween_interval(0.18)
		_lunge_tw.tween_property(_model, "position", Vector3.ZERO, 0.22).set_trans(Tween.TRANS_SINE)
	if results.any(func(r): return r["kind"] == "damage"):
		var tw := create_tween()
		tw.tween_property(_body, "position:z", -0.6, 0.07).set_trans(Tween.TRANS_BACK)
		tw.tween_property(_body, "position:z", 0.0, 0.25).set_trans(Tween.TRANS_SINE)
		tw.parallel().tween_property(self, "_lean", 0.0, 0.1)


func _on_damaged(u, amount: int, crit: bool) -> void:
	if u != unit:
		return
	var text := ("%d!" % amount) if crit else str(amount)
	_spawn_number(text, Color(1, 0.8, 0.25) if crit else Color(1, 0.9, 0.75), 1.4 if crit else 1.0)
	if amount <= 0:
		return
	Vfx.burst(get_parent(), global_position + Vector3(0, 1.1, 0), Color(1, 0.35, 0.15) if not crit else Color(1, 0.8, 0.3), 18 + mini(amount, 30))
	_flash_mat.albedo_color = Color(1, 1, 1, 0.85)
	create_tween().tween_property(_flash_mat, "albedo_color:a", 0.0, 0.18)
	var tw := create_tween()
	tw.tween_property(_body, "position:z", 0.7 if crit else 0.4, 0.05)
	tw.parallel().tween_property(_body, "rotation_degrees:x", -18.0 if crit else -10.0, 0.05)
	tw.tween_property(_body, "position:z", 0.0, 0.25)


func _on_healed(u, amount: int) -> void:
	if u != unit:
		return
	_spawn_number("+%d" % amount, Color(0.5, 1, 0.55), 1.0)
	Vfx.burst(get_parent(), global_position + Vector3(0, 0.8, 0), Color(0.5, 1, 0.55), 16, 1.5)


func _on_status_changed(u) -> void:
	if u != unit:
		return
	if unit.statuses.get("taunt", false):
		_spawn_number("도발", Color(1, 0.5, 0.3), 1.0)
		Vfx.ring(get_parent(), global_position + Vector3(0, 0.1, 0), Color(1, 0.5, 0.2))
	if unit.statuses.get("blessed", false):
		_spawn_number("축복", Color(1, 0.9, 0.55), 1.0)
		Vfx.burst(get_parent(), global_position + Vector3(0, 1.0, 0), Color(1, 0.9, 0.55), 20, 1.5)
	for key in STATUS_TEXT:
		if unit.statuses.has(key) and not _shown_status.has(key):
			_spawn_number(STATUS_TEXT[key][0], STATUS_TEXT[key][1], 0.8)
	_shown_status = unit.statuses.keys()


func _spawn_number(text: String, color: Color, size: float) -> void:
	var l := Label3D.new()
	l.text = text
	l.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	l.font_size = int(80 * size)
	l.outline_size = 16
	l.modulate = color
	l.no_depth_test = true
	l.position = Vector3(randf_range(-0.2, 0.2), 2.3 * unit.scale, 0)
	add_child(l)
	var tw := create_tween()
	tw.tween_property(l, "position:y", l.position.y + 0.9, 0.7).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	tw.parallel().tween_property(l, "modulate:a", 0.0, 0.7).set_delay(0.35)
	tw.tween_callback(l.queue_free)


func _on_died(u) -> void:
	if u != unit:
		return
	_dead = true
	_set_overlay(_flash_mat)
	var tw := create_tween()
	tw.tween_property(_body, "rotation_degrees:x", -85.0, 0.5).set_trans(Tween.TRANS_BOUNCE).set_ease(Tween.EASE_OUT)
	tw.parallel().tween_property(_body, "position:y", -0.2, 0.5)
	Vfx.burst(get_parent(), global_position + Vector3(0, 0.4, 0), Color(0.32, 0.04, 0.04) if not unit.is_ally else Color(0.5, 0.48, 0.45), 36, 2.0)
	_flash_mat.albedo_color = Color(0, 0, 0, 0)
	tw.tween_property(_flash_mat, "albedo_color:a", 0.65, 0.6)
	tw.tween_interval(0.6)
	tw.tween_property(self, "position:y", -0.6, 1.2).set_trans(Tween.TRANS_SINE)
