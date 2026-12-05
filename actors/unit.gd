extends RefCounted
## 아군/적 공통 전투 데이터 객체. 화면 노드에 의존하지 않는다.

var id: String            # 데이터 id (hero, ghoul …)
var uid: String = ""      # 아군 멤버 고유 id (런/저장 연결용)
var name: String
var is_ally: bool
var slot: int = 1         # 1 = 앞열. 사망하면 0
var max_hp: int
var hp: int
var atk: int
var def: int
var speed: float
var skills: Array = []
var telegraph_ms: int = 0
var model: String = ""
var color: Color = Color.GRAY
var scale: float = 1.0
var statuses: Dictionary = {}
var next_time: float = 0.0


static func from_data(unit_id: String, data: Dictionary, ally: bool, unit_slot: int = 1):
	var u = new()
	u.id = unit_id
	u.name = data.get("name", unit_id)
	u.is_ally = ally
	u.slot = unit_slot
	u.max_hp = int(data.get("hp", 1))
	u.hp = u.max_hp
	u.atk = int(data.get("atk", 0))
	u.def = int(data.get("def", 0))
	u.speed = maxf(float(data.get("speed", 1)), 0.5)
	u.skills = data.get("skills", []).duplicate()
	u.telegraph_ms = int(data.get("telegraph_ms", 0))
	u.model = data.get("model", unit_id)
	u.scale = float(data.get("scale", 1.0))
	var c: Array = data.get("color", [0.5, 0.5, 0.5])
	u.color = Color(c[0], c[1], c[2])
	return u


func is_alive() -> bool:
	return hp > 0


## 실제로 깎인 양을 돌려준다.
func take_damage(amount: int) -> int:
	var dealt := clampi(amount, 0, hp)
	hp -= dealt
	return dealt


## 실제로 회복된 양을 돌려준다.
func heal(amount: int) -> int:
	if not is_alive():
		return 0
	var healed := clampi(amount, 0, max_hp - hp)
	hp += healed
	return healed
