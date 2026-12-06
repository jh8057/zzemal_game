extends RefCounted
## 맵 방 아이콘(벡터 그리기). 글자 대신 모양으로 방 종류를 구분한다.

const NAME := {
	"battle": "전투", "elite": "정예", "event": "기척", "rest": "모닥불",
	"treasure": "보물", "shrine": "등불 제단", "boss": "텅 빈 왕",
}
const COLOR := {
	"battle": Color(0.78, 0.36, 0.3), "elite": Color(0.95, 0.45, 0.18), "event": Color(0.6, 0.55, 0.85),
	"rest": Color(0.45, 0.75, 0.42), "treasure": Color(0.95, 0.78, 0.3), "shrine": Color(1.0, 0.62, 0.25),
	"boss": Color(0.85, 0.15, 0.18),
}


static func draw(ci: CanvasItem, type: String, c: Vector2, s: float, col: Color, font: Font) -> void:
	match type:
		"battle":
			_sword(ci, c, s, col, 1.0)
			_sword(ci, c, s, col, -1.0)
		"elite":
			ci.draw_circle(c + Vector2(0, -s * 0.15), s * 0.7, col)
			ci.draw_rect(Rect2(c + Vector2(-s * 0.4, s * 0.25), Vector2(s * 0.8, s * 0.45)), col)
			var dark := Color(0.06, 0.04, 0.04)
			ci.draw_circle(c + Vector2(-s * 0.27, -s * 0.18), s * 0.18, dark)
			ci.draw_circle(c + Vector2(s * 0.27, -s * 0.18), s * 0.18, dark)
			for i in 3:
				var x := -s * 0.22 + i * s * 0.22
				ci.draw_line(c + Vector2(x, s * 0.35), c + Vector2(x, s * 0.7), dark, 2.0)
		"event":
			var fs := int(s * 1.6)
			var w := font.get_string_size("?", HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x
			ci.draw_string(font, c + Vector2(-w / 2, s * 0.55), "?", HORIZONTAL_ALIGNMENT_LEFT, -1, fs, col)
		"rest":
			var log_col := col.darkened(0.45)
			ci.draw_line(c + Vector2(-s * 0.8, s * 0.7), c + Vector2(s * 0.8, s * 0.35), log_col, 4.0)
			ci.draw_line(c + Vector2(s * 0.8, s * 0.7), c + Vector2(-s * 0.8, s * 0.35), log_col, 4.0)
			_flame(ci, c + Vector2(0, s * 0.35), s * 0.95, Color(1, 0.6, 0.2))
		"treasure":
			ci.draw_rect(Rect2(c + Vector2(-s * 0.8, -s * 0.1), Vector2(s * 1.6, s * 0.8)), col.darkened(0.25))
			ci.draw_rect(Rect2(c + Vector2(-s * 0.8, -s * 0.55), Vector2(s * 1.6, s * 0.4)), col)
			ci.draw_rect(Rect2(c + Vector2(-s * 0.15, -s * 0.25), Vector2(s * 0.3, s * 0.35)), Color(0.15, 0.1, 0.05))
		"shrine":
			ci.draw_arc(c + Vector2(0, -s * 0.75), s * 0.25, PI, TAU, 10, col, 2.0)
			var body := PackedVector2Array([c + Vector2(-s * 0.45, -s * 0.5), c + Vector2(s * 0.45, -s * 0.5),
				c + Vector2(s * 0.55, s * 0.6), c + Vector2(-s * 0.55, s * 0.6)])
			ci.draw_colored_polygon(body, Color(0.12, 0.08, 0.05))
			ci.draw_polyline(body + PackedVector2Array([body[0]]), col, 2.0)
			_flame(ci, c + Vector2(0, s * 0.45), s * 0.75, Color(1, 0.8, 0.35))
		"boss":
			var crown := PackedVector2Array([c + Vector2(-s, s * 0.5), c + Vector2(-s, -s * 0.4), c + Vector2(-s * 0.5, s * 0.05),
				c + Vector2(0, -s * 0.7), c + Vector2(s * 0.5, s * 0.05), c + Vector2(s, -s * 0.4), c + Vector2(s, s * 0.5)])
			ci.draw_colored_polygon(crown, col)
			ci.draw_circle(c + Vector2(0, s * 0.15), s * 0.16, Color(0.05, 0.02, 0.03))


static func _sword(ci: CanvasItem, c: Vector2, s: float, col: Color, side: float) -> void:
	var tip := c + Vector2(-side * s * 0.85, -s * 0.85)
	var hilt := c + Vector2(side * s * 0.55, s * 0.55)
	ci.draw_line(tip, hilt, col, 3.5)
	var d := (hilt - tip).normalized()
	var perp := Vector2(-d.y, d.x) * s * 0.3
	ci.draw_line(hilt - perp, hilt + perp, col, 3.0)
	ci.draw_line(hilt, hilt + d * s * 0.35, col.darkened(0.3), 4.0)


## 바닥 중심 bottom에서 위로 h 높이의 불꽃.
static func _flame(ci: CanvasItem, bottom: Vector2, h: float, col: Color) -> void:
	var t := Time.get_ticks_msec() / 160.0
	var sway := sin(t) * h * 0.08
	var outer := PackedVector2Array([bottom + Vector2(-h * 0.35, 0), bottom + Vector2(-h * 0.3, -h * 0.45),
		bottom + Vector2(sway, -h), bottom + Vector2(h * 0.3, -h * 0.45), bottom + Vector2(h * 0.35, 0)])
	ci.draw_colored_polygon(outer, col)
	var inner := PackedVector2Array([bottom + Vector2(-h * 0.15, 0), bottom + Vector2(sway * 0.5, -h * 0.55), bottom + Vector2(h * 0.15, 0)])
	ci.draw_colored_polygon(inner, Color(1, 0.95, 0.7))
