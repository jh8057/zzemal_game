extends Node3D
## 차오르는 물의 화면 표현: 전장을 덮은 물과 그 위에 떠 있는 촛불. 단계가 오르면 수면이 천천히 올라온다. 시그널만 받는다.

const L = preload("res://fx/lowpoly.gd")
const Flicker = preload("res://fx/flicker_light.gd")

const HEIGHTS := [0.06, 0.34, 0.62, 0.9]   # 단계별 수면 높이
const RISE_S := 1.6
const SHADER := "shader_type spatial;
render_mode blend_mix, cull_disabled, shadows_disabled;
varying vec3 wp;
float wave(vec2 p) {
	return sin(p.x * 1.7 + TIME * 0.7) + sin(p.y * 2.3 - TIME * 0.9) + sin((p.x + p.y) * 3.1 + TIME * 0.5) * 0.6;
}
void vertex() {
	wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}
void fragment() {
	float e = 0.05;
	float h = wave(wp.xz);
	vec3 n = normalize(vec3((h - wave(wp.xz + vec2(e, 0.0))) * 0.55, 1.0, (h - wave(wp.xz + vec2(0.0, e))) * 0.55));
	NORMAL = normalize((VIEW_MATRIX * vec4(n, 0.0)).xyz);
	vec2 q = wp.xz * 1.5 + vec2(sin(wp.z * 1.3 + TIME * 0.5), cos(wp.x * 1.1 - TIME * 0.4)) * 0.6;
	float web = pow(1.0 - abs(sin(q.x) * cos(q.y)), 14.0) * 0.6;
	ALBEDO = vec3(0.02, 0.1, 0.12);
	EMISSION = vec3(0.012, 0.07, 0.085) + vec3(0.05, 0.2, 0.23) * web;
	ROUGHNESS = 0.12;
	SPECULAR = 0.8;
	ALPHA = 0.66;
}"

var _candles: Array = []
var _t := 0.0


func _ready() -> void:
	position.y = HEIGHTS[0]
	var mi := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(26, 20)
	mi.mesh = plane
	var shader := Shader.new()
	shader.code = SHADER
	var mat := ShaderMaterial.new()
	mat.shader = shader
	mi.material_override = mat
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(mi)
	var spots := [Vector2(-5.3, 2.7), Vector2(-6.3, -1.4), Vector2(-1.3, -3.3), Vector2(0.9, -3.2), Vector2(6.0, -1.9), Vector2(5.9, 2.6), Vector2(0.3, 2.9),
		Vector2(-2.6, -2.6), Vector2(2.6, -2.5), Vector2(-8.0, 1.8), Vector2(7.9, 1.4), Vector2(-3.0, 3.6), Vector2(3.4, 3.5), Vector2(-0.4, 0.3)]
	for i in spots.size():
		_candle(Vector3(spots[i].x, 0, spots[i].y), i < 7)
	EventBus.tide_rose.connect(_on_rose)


func _candle(pos: Vector3, lit_far: bool) -> void:
	var n := Node3D.new()
	n.position = pos
	add_child(n)
	L.part(n, L.cyl(0.17, 0.12, 0.05, 7), Color(0.2, 0.14, 0.09), Vector3.ZERO)
	L.part(n, L.cyl(0.055, 0.065, 0.2, 6), Color(0.78, 0.72, 0.58), Vector3(0, 0.11, 0))
	L.part(n, L.cyl(0.0, 0.04, 0.13, 5), Color(1, 0.75, 0.35), Vector3(0, 0.28, 0), Vector3.ZERO, 0.0, Color(1, 0.62, 0.22))
	if lit_far:
		var l = Flicker.new()
		l.light_color = Color(1.0, 0.7, 0.38)
		l.base_energy = 1.0
		l.omni_range = 4.2
		l.position = Vector3(0, 0.55, 0)
		n.add_child(l)
	_candles.append(n)


func _process(delta: float) -> void:
	_t += delta
	for i in _candles.size():
		var c: Node3D = _candles[i]
		c.position.y = sin(_t * 1.1 + i * 1.9) * 0.025
		c.rotation.z = sin(_t * 0.8 + i) * 0.07


func _on_rose(level: int) -> void:
	var y: float = HEIGHTS[mini(level, HEIGHTS.size() - 1)]
	create_tween().tween_property(self, "position:y", y, RISE_S).set_trans(Tween.TRANS_SINE)
