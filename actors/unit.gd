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
var pos := Vector2.ZERO        # 전장 위치 (x, z)
var facing := Vector2.RIGHT    # 바라보는 방향 (x, z), 길이 1
var move_speed: float = 4.0    # 초당 이동 거리(적은 move × enemy_ai.speed_scale)
var move_dist: float = 3.0     # 적 데이터의 move 값
var cooldowns: Dictionary = {} # skill_id → 남은 재사용 대기(ms)
var status_ms: Dictionary = {} # 상태 이름 → 남은 시간(ms). 없으면 소모될 때까지 유지
var busy_ms: float = 0.0       # 행동 중(예비 동작·회복)이라 새 행동 불가
var combo_step: int = 0        # 평타 연타 몇 번째까지 쳤나
var combo_idle_ms: float = 0.0 # 마지막 평타 뒤 지난 시간
var chain_ms: float = 0.0      # 연타 마무리 뒤 연계 가능 남은 시간
var invuln_ms: float = 0.0     # 구르기 무적 남은 시간
var attack_gap_ms: float = 0.0 # 적: 다음 공격까지 대기
var retreat_ms: float = 0.0    # 적(skirmish): 공격 뒤 물러나는 남은 시간
var hazard_ms: float = 0.0     # 불씨 웅덩이에 서 있던 누적 시간
var weak_period: float = 2000.0
var weak_phase: float = 0.0
var ai: String = "melee"       # 적 행동 방식: melee / kite / skirmish
var keep_away: float = 0.0     # kite: 이 거리 안으로 아군이 오면 물러남
var retreat_dist: float = 0.0  # skirmish: 공격 후 물러나는 거리
var desc: String = ""
var role: String = ""          # 아군 역할: tank / healer (적 표적 규칙용)
var line: String = ""          # 진형: front(전열: 협공) / back(후열: 안전하면 강화)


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
	u.move_speed = float(data.get("move_speed", 4.0))
	u.move_dist = float(data.get("move", 3.0))
	u.facing = Vector2.RIGHT if ally else Vector2.LEFT
	u.ai = data.get("ai", "melee")
	u.keep_away = float(data.get("keep_away", 0))
	u.retreat_dist = float(data.get("retreat", 0))
	u.desc = data.get("desc", "")
	u.role = data.get("role", "")
	u.line = data.get("line", "")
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
