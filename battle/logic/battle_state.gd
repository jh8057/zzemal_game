extends RefCounted
## 전투 1회의 상태와 규칙. 노드/화면/시간에 의존하지 않는다.
## 결과는 반환값과 자체 시그널로 알리고, EventBus 중계는 battle_flow가 한다.

const Timeline = preload("res://battle/logic/timeline.gd")
const Damage = preload("res://battle/logic/damage.gd")

signal unit_damaged(unit, amount: int)
signal unit_healed(unit, amount: int)
signal unit_died(unit)
signal gauge_changed(value: int, max_value: int)
signal slots_changed
signal status_changed(unit)

var allies: Array = []
var enemies: Array = []
var skills: Dictionary
var config: Dictionary
var mods: Dictionary          # 유물 효과 합계 (relic_effects.gd)
var timeline
var gauge: int = 0
var gauge_max: int = 100


func _init(ally_units: Array, enemy_units: Array, skill_table: Dictionary, cfg: Dictionary, relic_mods: Dictionary = {}) -> void:
	allies = ally_units
	enemies = enemy_units
	skills = skill_table
	config = cfg
	mods = relic_mods
	gauge_max = int(cfg.get("gauge", {}).get("max", 100))
	gauge = clampi(int(mods.get("start_gauge", 0)), 0, gauge_max)
	timeline = Timeline.new(float(cfg.get("timeline", {}).get("action_cost", 100)))
	timeline.setup(allies + enemies)


func all_units() -> Array:
	return allies + enemies


func side_of(u) -> Array:
	return allies if u.is_ally else enemies


func opponents_of(u) -> Array:
	return enemies if u.is_ally else allies


func next_actor():
	return timeline.peek_next()


## 턴 시작 시 지속 상태 해제(도발은 자기 다음 턴까지).
func begin_turn(actor) -> void:
	if actor.statuses.erase("taunt"):
		status_changed.emit(actor)


func end_turn(actor) -> void:
	timeline.advance(actor)


func preview() -> Array:
	return timeline.preview(int(config.get("timeline", {}).get("preview_turns", 8)))


func skill(skill_id: String) -> Dictionary:
	return skills.get(skill_id, {})


func cost_of(skill_id: String) -> int:
	return int(skill(skill_id).get("cost", 0))


func can_use(actor, skill_id: String) -> bool:
	var s := skill(skill_id)
	if s.is_empty():
		return false
	if actor.is_ally and cost_of(skill_id) > gauge:
		return false
	if not actor.slot in _slots(s, "use_from"):
		return false
	return not valid_targets(actor, skill_id).is_empty()


## 스킬 대상 후보. target: enemy(상대편) / ally(같은 편) / self.
func valid_targets(actor, skill_id: String) -> Array:
	var s := skill(skill_id)
	var kind: String = s.get("target", "enemy")
	if kind == "self":
		return [actor]
	var pool: Array = side_of(actor) if kind == "ally" else opponents_of(actor)
	var out: Array = []
	for u in pool:
		if not u.is_alive():
			continue
		if s.get("effect", "damage") == "swap":
			if absi(u.slot - actor.slot) == 1:
				out.append(u)
		elif u.slot in _slots(s, "target_slots"):
			out.append(u)
	out.sort_custom(func(a, b): return a.slot < b.slot)
	return out


func needs_target_choice(skill_id: String) -> bool:
	var s := skill(skill_id)
	return s.get("target", "enemy") != "self" and not s.get("aoe", false)


## 메뉴 표시용 스킬 목록.
func skill_options(actor) -> Array:
	var out: Array = []
	for id in actor.skills:
		var s := skill(id)
		out.append({"id": id, "name": s.get("name", id), "cost": cost_of(id), "usable": can_use(actor, id)})
	return out


## 스킬 실행. judge: 아군=perfect/good/miss/auto, 적=perfect/good/fail(패링 결과).
## 반환: [{unit, amount, kind}] kind = damage/heal/taunt/swap/reflect
func resolve(actor, skill_id: String, targets: Array, judge: String) -> Array:
	var s := skill(skill_id)
	var results: Array = []
	if actor.is_ally:
		add_gauge(-cost_of(skill_id))
	match s.get("effect", "damage"):
		"damage":
			for t in targets:
				results.append(_hit(actor, t, float(s.get("power", 1.0)), judge))
				if not actor.is_ally and judge == "perfect" and float(mods.get("parry_reflect", 0)) > 0:
					var full := Damage.calc(actor.atk, float(s.get("power", 1.0)), _def_of(t), 1.0)
					var back := maxi(1, roundi(full * float(mods["parry_reflect"])))
					results.append({"unit": actor, "amount": _apply_damage(actor, back), "kind": "reflect"})
		"heal":
			var amount := roundi(actor.atk * float(s.get("power", 1.0)) * _attack_mult(judge))
			for t in targets:
				var healed: int = t.heal(amount)
				unit_healed.emit(t, healed)
				results.append({"unit": t, "amount": healed, "kind": "heal"})
		"taunt":
			actor.statuses["taunt"] = true
			status_changed.emit(actor)
			results.append({"unit": actor, "amount": 0, "kind": "taunt"})
		"swap":
			var other = targets[0]
			var tmp: int = actor.slot
			actor.slot = other.slot
			other.slot = tmp
			slots_changed.emit()
			results.append({"unit": other, "amount": 0, "kind": "swap"})
	_gain_gauge(actor, judge)
	_compact(allies)
	_compact(enemies)
	return results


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


# --- 내부 ---

## JSON 숫자는 float라 int로 맞춘다.
func _slots(s: Dictionary, key: String) -> Array:
	return s.get(key, [1, 2, 3]).map(func(x): return int(x))


func _hit(actor, target, power: float, judge: String) -> Dictionary:
	var mult := _attack_mult(judge) if actor.is_ally else _parry_mult(judge)
	var dmg := Damage.calc(actor.atk, power, _def_of(target), mult)
	return {"unit": target, "amount": _apply_damage(target, dmg), "kind": "damage"}


func _def_of(u) -> int:
	var bonus := int(config.get("status", {}).get("taunt_def", 0)) if u.statuses.get("taunt", false) else 0
	return u.def + bonus


func _attack_mult(judge: String) -> float:
	var m := float(config.get("attack_timing", {}).get("damage_mult", {}).get(judge, 1.0))
	if judge == "perfect":
		m += float(mods.get("perfect_mult_bonus", 0))
	return m


func _parry_mult(judge: String) -> float:
	var m := float(config.get("parry", {}).get("damage_mult", {}).get(judge, 1.0))
	if judge == "good":
		m = maxf(0.0, m - float(mods.get("good_parry_bonus", 0)))
	return m


func _gain_gauge(actor, judge: String) -> void:
	var key := "attack_timing" if actor.is_ally else "parry"
	var gain := int(config.get(key, {}).get("gauge_gain", {}).get(judge, 0))
	if actor.is_ally and judge == "perfect":
		gain += int(mods.get("gauge_bonus_perfect", 0))
	add_gauge(gain)


func _apply_damage(target, dmg: int) -> int:
	var was_alive: bool = target.is_alive()
	var dealt: int = target.take_damage(dmg)
	unit_damaged.emit(target, dealt)
	if was_alive and not target.is_alive():
		unit_died.emit(target)
	return dealt


## 사망자를 빼고 살아 있는 유닛을 1번 슬롯부터 다시 채운다.
func _compact(units: Array) -> void:
	var alive: Array = units.filter(func(u): return u.is_alive())
	alive.sort_custom(func(a, b): return a.slot < b.slot)
	var changed := false
	for i in alive.size():
		if alive[i].slot != i + 1:
			alive[i].slot = i + 1
			changed = true
	for u in units:
		if not u.is_alive() and u.slot != 0:
			u.slot = 0
			changed = true
	if changed:
		slots_changed.emit()


func _any_alive(units: Array) -> bool:
	for u in units:
		if u.is_alive():
			return true
	return false
