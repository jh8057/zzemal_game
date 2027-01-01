extends Control
## 모닥불 그림: 장작과 흔들리는 불꽃, 둘러앉은 아군의 그림자. 코드로만 그린다.

const H := 210.0

var classes: Array = []   # 앉아 있는 아군의 직업 id(왼쪽부터)


func _init() -> void:
	custom_minimum_size = Vector2(820, H)
	mouse_filter = Control.MOUSE_FILTER_IGNORE


func _process(_d: float) -> void:
	queue_redraw()


func _draw() -> void:
	var t := Time.get_ticks_msec() / 1000.0
	var c := Vector2(size.x / 2, H - 34)
	var flick := 1.0 + 0.05 * sin(t * 9.0) + 0.03 * sin(t * 23.0)
	for i in 16:
		var k := 1.0 - i / 16.0
		_oval(c + Vector2(0, 4), Vector2(330, 74) * k * flick, Color(1.0, 0.5, 0.16, 0.026))
		draw_circle(c + Vector2(0, -50), 150 * k * flick, Color(1.0, 0.55, 0.2, 0.014))
	for i in classes.size():
		_sitter(c + Vector2(-175 if i % 2 == 0 else 175, 8), 1.0 if i % 2 == 0 else -1.0, classes[i], t + i * 1.7)
	# 돌과 장작
	for i in 9:
		var a := PI * i / 8.0
		_oval(c + Vector2(cos(a) * 62, 6 + sin(a) * 15), Vector2(12, 8), Color(0.2, 0.17, 0.17))
	draw_line(c + Vector2(-44, 8), c + Vector2(38, -9), Color(0.2, 0.11, 0.07), 13)
	draw_line(c + Vector2(44, 8), c + Vector2(-38, -9), Color(0.27, 0.15, 0.09), 13)
	for layer in [[92.0, 40.0, Color(0.86, 0.26, 0.08, 0.9)], [70.0, 29.0, Color(1.0, 0.52, 0.14)], [43.0, 17.0, Color(1.0, 0.86, 0.48)]]:
		_flame(c, layer[0] * flick, layer[1], layer[2], t)
	for i in 12:
		var f := fmod(t * 0.45 + i / 12.0, 1.0)
		var p := c + Vector2(sin(i * 2.7 + t * 1.3) * (14 + 46 * f), -30 - 140 * f)
		draw_circle(p, 2.4 * (1.0 - f) + 0.6, Color(1, 0.65, 0.25, 1.0 - f))


func _oval(c: Vector2, r: Vector2, col: Color) -> void:
	var pts := PackedVector2Array()
	for i in 32:
		pts.append(c + Vector2(cos(TAU * i / 32), sin(TAU * i / 32)) * r)
	draw_colored_polygon(pts, col)


func _flame(c: Vector2, h: float, w: float, col: Color, t: float) -> void:
	var pts := PackedVector2Array()
	for side in [-1.0, 1.0]:
		for i in 11:
			var k: float = i / 10.0 if side < 0 else 1.0 - i / 10.0
			var width: float = w * sin(PI * pow(1.0 - k, 0.62)) * 0.9 + (1.0 - k) * w * 0.18
			var sway := sin(t * 5.0 + k * 4.0) * 9.0 * k
			if side > 0 and i == 0:
				continue
			pts.append(c + Vector2(side * width + sway, -h * k))
	draw_colored_polygon(pts, col)


## 불 쪽을 보고 앉은 두건 차림. dir = 불이 있는 쪽(1 오른쪽, -1 왼쪽).
func _sitter(p: Vector2, dir: float, class_id: String, t: float) -> void:
	var b := sin(t * 1.6) * 1.5
	var body := Color(0.085, 0.07, 0.085)
	var rim := Color(1.0, 0.56, 0.22, 0.75)
	var at := func(x: float, y: float) -> Vector2: return p + Vector2(x * dir, y)
	match class_id:
		"shieldbearer":
			_oval(at.call(-34, -30), Vector2(25, 34), Color(0.17, 0.13, 0.11))
			draw_arc(at.call(-34, -30), 26, 0, TAU, 28, Color(0.42, 0.27, 0.15), 3.0)
		"archer":
			draw_arc(at.call(-30, -44), 42, PI * 0.55 if dir > 0 else -PI * 0.45, PI * 1.45 if dir > 0 else PI * 0.45, 20, Color(0.42, 0.27, 0.15), 4.0)
		_:
			draw_line(at.call(-40, 4), at.call(-22, -92), Color(0.3, 0.27, 0.28), 6.0)
			draw_line(at.call(-39, -66), at.call(-15, -62), Color(0.42, 0.27, 0.15), 5.0)
	var cloak := PackedVector2Array([at.call(-36, 6), at.call(-30, -36 + b), at.call(-13, -62 + b), at.call(9, -58 + b), at.call(20, -30 + b), at.call(38, -18), at.call(46, 6)])
	draw_colored_polygon(cloak, body)
	_oval(at.call(1, -72 + b), Vector2(17, 19), body)
	draw_colored_polygon(PackedVector2Array([at.call(-20, -70 + b), at.call(-15, -96 + b), at.call(8, -90 + b)]), body)
	# 불빛이 닿는 앞쪽 윤곽
	draw_polyline(PackedVector2Array([at.call(8, -91 + b), at.call(18, -74 + b), at.call(12, -58 + b), at.call(20, -31 + b), at.call(38, -19), at.call(46, 5)]), rim, 2.5)
	draw_circle(at.call(10, -74 + b), 2.2, Color(1, 0.8, 0.45))
