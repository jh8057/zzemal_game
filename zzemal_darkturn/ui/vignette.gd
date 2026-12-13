extends ColorRect
## 화면 가장자리를 어둡게 하는 비네트 + 약한 필름 노이즈. 가장자리에 핏빛이 살짝 돈다.

const SHADER := """
shader_type canvas_item;
uniform float strength = 0.88;
void fragment() {
	vec2 uv = UV - 0.5;
	float v = smoothstep(0.25, 0.85, length(uv * vec2(1.2, 1.0)));
	float n = fract(sin(dot(UV * TIME, vec2(12.9898, 78.233))) * 43758.5453) * 0.04;
	COLOR = vec4(0.09 * v, 0.0, 0.0, v * strength + n);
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
