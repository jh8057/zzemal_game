extends OmniLight3D
## 횃불·화톳불처럼 흔들리는 빛.

var base_energy := 2.0
var _t := randf() * 100.0


func _process(delta: float) -> void:
	_t += delta
	light_energy = base_energy * (0.85 + 0.1 * sin(_t * 9.0) + 0.08 * sin(_t * 23.0 + 1.3) + randf() * 0.04)
