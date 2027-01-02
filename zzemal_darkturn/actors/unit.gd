extends RefCounted
## 아군/적 공통 전투 데이터 객체. 화면 노드에 의존하지 않는다.

var id: String            # 데이터 id (hero, ghoul …)
var uid: String = ""      # 아군 멤버 고유 id (런/저장 연결용)
var name: String
var is_ally: bool
var slot: int = 1         # 출정 순서(전투 시작 위치). 1 = 가운데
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
var pos := Vector2.ZERO        # 전장 고정 자리 (x, z). 순수 턴제라 전투 중 바뀌지 않는다
var facing := Vector2.RIGHT    # 바라보는 방향 (x, z), 길이 1 (모델 방향용)
var cooldowns: Dictionary = {} # skill_id → 남은 자기 턴 수
var intent: Dictionary = {}    # 적: 다음 차례에 할 행동 {skill, target} (아군 차례에 미리 보여 줌)
var enrage := false            # 적: HP가 config.enrage.hp_pct 아래로 떨어지면 공격력이 오른다
var burst_damage: int = 0     # 쓰러질 때 터져 burst_radius 안 모두에게 주는 피해(부푼 시체)
var burst_radius: float = 0.0
var weapon: String = ""        # 손에 든 무기 id(모델 모양용, 없으면 직업 기본 무기)
var heal_mult: float = 1.0     # 받는 회복 배율(피 묻은 톱)
var ward: float = 0.0          # 살아 있는 동안 다른 적이 받는 피해를 이 비율만큼 줄인다(장례 종지기)
var desc: String = ""
var trophies: Array = []       # 몸에 지닌 보스 유물 id(모습만, models.adorn)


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
	u.facing = Vector2.RIGHT if ally else Vector2.LEFT
	u.enrage = bool(data.get("enrage", false))
	u.burst_damage = int(data.get("burst_damage", 0))
	u.burst_radius = float(data.get("burst_radius", 0))
	u.ward = float(data.get("ward", 0))
	u.desc = data.get("desc", "")
	var c: Array = data.get("color", [0.5, 0.5, 0.5])
	u.color = Color(c[0], c[1], c[2])
	return u


## 값이 같은 새 유닛(모의 계산용). 상태·쿨다운 같은 묶음도 따로 복사해 원본에 영향을 주지 않는다.
func copy():
	var u = get_script().new()
	for p in get_property_list():
		if p["usage"] & PROPERTY_USAGE_SCRIPT_VARIABLE:
			var v = get(p["name"])
			u.set(p["name"], v.duplicate() if v is Dictionary or v is Array else v)
	return u


func is_alive() -> bool:
	return hp > 0


## 실제로 깎인 양을 돌려준다.
func take_damage(amount: int) -> int:
	var dealt := clampi(amount, 0, hp)
	hp -= dealt
	return dealt


## 실제로 회복된 양을 돌려준다. full이면 받는 회복 배율(heal_mult)을 무시한다.
func heal(amount: int, full := false) -> int:
	if not is_alive():
		return 0
	if not full:
		amount = roundi(amount * heal_mult)
	var healed := clampi(amount, 0, max_hp - hp)
	hp += healed
	return healed
