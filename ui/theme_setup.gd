extends RefCounted
## 공통 테마: 한글 시스템 폰트 + 어두운 패널 스타일.

const FONT_NAMES := ["Apple SD Gothic Neo", "Noto Sans CJK KR", "Noto Sans KR", "Malgun Gothic", "sans-serif"]
const PANEL_BG := Color(0.06, 0.055, 0.07, 0.88)
const PANEL_BORDER := Color(0.42, 0.33, 0.2, 0.9)
const TEXT := Color(0.88, 0.84, 0.76)
const ACCENT := Color(0.95, 0.72, 0.32)


static func apply(root: Window) -> void:
	var font := SystemFont.new()
	font.font_names = PackedStringArray(FONT_NAMES)
	ThemeDB.fallback_font = font
	var theme := Theme.new()
	theme.default_font = font
	theme.default_font_size = 18
	theme.set_color("font_color", "Label", TEXT)
	theme.set_stylebox("panel", "PanelContainer", panel_style())
	root.theme = theme


static func panel_style(bg: Color = PANEL_BG, border: Color = PANEL_BORDER) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = border
	sb.set_border_width_all(1)
	sb.set_corner_radius_all(2)
	sb.set_content_margin_all(12)
	sb.shadow_color = Color(0, 0, 0, 0.5)
	sb.shadow_size = 6
	return sb


static func label(text: String, size: int = 18, color: Color = TEXT) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", color)
	return l
