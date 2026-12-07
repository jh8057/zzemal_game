extends ColorRect
## 2D 화면 배경: 아래쪽에서 올라오는 화톳불 빛 + 떠오르는 불씨(셰이더).

const SHADER := """
shader_type canvas_item;
uniform vec4 base : source_color = vec4(0.03, 0.026, 0.032, 1.0);
uniform vec4 glow : source_color = vec4(0.55, 0.26, 0.09, 1.0);

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

void fragment() {
	vec2 uv = UV;
	float flick = 0.92 + 0.08 * sin(TIME * 7.0) * sin(TIME * 3.1);
	float g = smoothstep(0.95, 0.0, length((uv - vec2(0.5, 1.08)) * vec2(1.1, 1.6))) * 0.42 * flick;
	vec3 col = base.rgb + glow.rgb * g;
	// 불씨: 칸마다 하나씩 위로 떠오르는 점
	vec2 grid = vec2(28.0, 16.0);
	vec2 p = uv * grid;
	p.y += TIME * 0.6;
	vec2 cell = floor(p);
	float h = hash(cell);
	vec2 c = vec2(0.5 + 0.3 * sin(TIME * 0.7 + h * 6.28), fract(h * 13.7));
	float d = length(fract(p) - c);
	float ember = smoothstep(0.06, 0.0, d) * step(0.82, h) * smoothstep(0.0, 0.7, uv.y);
	col += vec3(1.0, 0.55, 0.2) * ember * (0.5 + 0.5 * sin(TIME * 3.0 + h * 20.0));
	COLOR = vec4(col, 1.0);
}
"""


func _init() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	var mat := ShaderMaterial.new()
	var sh := Shader.new()
	sh.code = SHADER
	mat.shader = sh
	material = mat
