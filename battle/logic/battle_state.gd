extends RefCounted
## 전투 1회의 상태와 규칙. 노드/화면/시간에 의존하지 않는다.
## 결과는 반환값과 자체 시그널로 알리고, EventBus 중계는 battle_flow가 한다.

const Timeline = preload("res://battle/logic/timeline.gd")
const Damage = preload("res://battle/logic/damage.gd")

signal unit_damaged(unit, amount: int)
signal unit_died(unit)
signal gauge_changed(value: int, max_value: int)

var allies: Array = []
var enemies: Array = []
var skills: Dictionary
var config: Dictionary
var timeline
var gauge: int = 0
var gauge_max: int = 100


func _init(ally_units: Array, enemy_units: Array, skill_table: Dictionary, cfg: Dictionary) -> void:
	allies = ally_units
	enemies = enemy_units
	skills = skill_table
	config = cfg
	gauge_max = int(cfg.get("gauge", {}).get("max", 100))
	timeline = Timeline.new(float(cfg.get("timeline", {}).get("action_cost", 100)))
	timeline.setup(allies + enemies)


func all_units() -> Array:
	return allies + enemies


func next_actor():
	return timeline.peek_next()


func end_turn(actor) -> void:
	timeline.advance(actor)


func preview() -> Array:
	return timeline.preview(int(config.get("timeline", {}).get("preview_turns", 6)))


func skill(skill_id: String) -> Dictionary:
	return skills.get(skill_id, {})


func can_use(skill_id: String) -> bool:
	return int(skill(skill_id).get("cost", 0)) <= gauge


## 메뉴 표시용 스킬 목록.
func skill_options(actor) -> Array:
	var out: Array = []
	for id in actor.skills:
		var s := skill(id)
		out.append({"id": id, "name": s.get("name", id), "cost": int(s.get("cost", 0)), "usable": can_use(id)})
	return out


## 1단계: 살아 있는 첫 상대. (2단계에서 target_slots 반영)
func default_target(actor):
	for u in (enemies if actor.is_ally else allies):
		if u.is_alive():
			return u
	return null


## 아군 공격. judge: perfect/good/miss. 게이지 소모·획득까지 처리하고 피해량을 돌려준다.
func resolve_attack(actor, target, skill_id: String, judge: String) -> int:
	var s := skill(skill_id)
	var t: Dictionary = config.get("attack_timing", {})
	add_gauge(-int(s.get("cost", 0)))
	var mult := float(t.get("damage_mult", {}).get(judge, 1.0))
	var dmg := Damage.calc(actor.atk, float(s.get("power", 1.0)), target.def, mult)
	_apply_damage(target, dmg)
	add_gauge(int(t.get("gauge_gain", {}).get(judge, 0)))
	return dmg


## 적 공격. judge: perfect/good/fail (패링 결과).
func resolve_enemy_attack(actor, target, skill_id: String, judge: String) -> int:
	var s := skill(skill_id)
	var p: Dictionary = config.get("parry", {})
	var mult := float(p.get("damage_mult", {}).get(judge, 1.0))
	var dmg := Damage.calc(actor.atk, float(s.get("power", 1.0)), target.def, mult)
	_apply_damage(target, dmg)
	add_gauge(int(p.get("gauge_gain", {}).get(judge, 0)))
	return dmg


func add_gauge(amount: int) -> void:
	var before := gauge
	gauge = clampi(gauge + amount, 0, gauge_max)
	if gauge != before:
		gauge_changed.emit(gauge, gauge_max)


## 끝났으면 true/false(아군 승리 여부), 진행 중이면 null.
func outcome():
	if not _any_alive(enemies):
		return true
	if not _any_alive(allies):
		return false
	return null


func _apply_damage(target, dmg: int) -> void:
	var dealt: int = target.take_damage(dmg)
	unit_damaged.emit(target, dealt)
	if not target.is_alive():
		unit_died.emit(target)


func _any_alive(units: Array) -> bool:
	for u in units:
		if u.is_alive():
			return true
	return false
