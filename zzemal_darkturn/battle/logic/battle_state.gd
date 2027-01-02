extends RefCounted
## 전투 1회의 상태와 규칙(자리·대상·쿨다운·상태·피해). 노드/화면/시간에 의존하지 않는다.
## 순수 턴제(2026-12-13): 이동·사거리 없음. 유닛은 고정된 자리에 서 있고, 한 차례에 행동 하나.
## 결과는 반환값과 자체 시그널로 알리고, EventBus 중계는 battle_flow가 한다.
## 상태: taunt·staggered·barrier·guard·last_stand = 자기 차례 시작에 해제 / blessed·marked·evade = 다음 타격에 소모 / enraged = 계속.

const Timeline = preload("res://battle/logic/timeline.gd")
const FX = preload("res://battle/logic/skill_effects.gd")
const Combo = preload("res://battle/logic/combo.gd")
const TimingRing = preload("res://battle/logic/timing_ring.gd")
const Forge = preload("res://battle/logic/forge.gd")
const Tide = preload("res://battle/logic/tide.gd")

const CLEAR_ON_TURN := ["taunt", "staggered", "barrier", "guard", "last_stand"]

signal unit_damaged(unit, amount: int, crit: bool)
signal unit_healed(unit, amount: int)
signal unit_died(unit)
signal status_changed(unit)
signal tide_rose(level: int)

var allies: Array = []
var enemies: Array = []
var skills: Dictionary
var config: Dictionary
var mods: Dictionary          # 유물·전투 종류 효과 합계 (relic_effects.gd + game_state)
var timeline
var tide                      # 차오르는 물(mods.tide, tide.gd). 다른 던전에서는 비어 있다
var combo := 0                # 이번 차례에 친 평타 수
var cost_mult := 1.0          # 이번 차례가 끝날 때 다음 차례까지의 간격 배율(질풍 걸음·사신의 낫)
var perfect_chain := 0        # 이번 전투에서 이어 온 아군 완벽 판정 수(장인의 박자)
var last_stand_used := false  # 이번 전투에서 꺼지지 않는 불씨를 이미 썼는지
var crown_used := {}          # 이번 전투에서 텅 빈 왕관으로 쿨다운을 아낀 아군 {unit: true}


func _init(ally_units: Array, enemy_units: Array, skill_table: Dictionary, cfg: Dictionary, relic_mods: Dictionary = {}) -> void:
	allies = ally_units
	enemies = enemy_units
	skills = skill_table
	config = cfg
	mods = relic_mods
	tide = Tide.new(mods.get("tide", {}))
	timeline = Timeline.new(float(cfg.get("timeline", {}).get("action_cost", 100)))
	timeline.setup(allies + enemies)
	for i in allies.size():
		allies[i].pos = slot_pos(true, i)
	for i in enemies.size():
		enemies[i].pos = slot_pos(false, i)
	if float(mods.get("enemy_first", 0)) > 0:
		timeline.delay(allies, float(cfg.get("ambush", {}).get("ambushed_delay", 1.8)))
	if float(mods.get("first_strike", 0)) > 0:
		timeline.delay(allies, 0.5)
	if float(mods.get("open_stagger", 0)) > 0:
		for e in enemies:
			e.statuses["staggered"] = true


## 고정 자리 i의 전장 위치(x, z). 앞줄 3칸, 다 차면 뒷줄.
func slot_pos(ally: bool, i: int) -> Vector2:
	var sp: Dictionary = config.get("spawn", {})
	var x := float(sp.get("ally_x" if ally else "enemy_x", -3.6 if ally else 3.6))
	var zs: Array = sp.get("z", [0.0, -1.9, 1.9])
	var row := floori(float(i) / zs.size())
	var back := float(sp.get("row_gap", 1.8)) * row * signf(x)
	return Vector2(x + back + (0.9 * signf(x) if i % zs.size() == 2 else 0.0), float(zs[i % zs.size()]) + 0.6 * (row % 2))


func all_units() -> Array:
	return allies + enemies


func opponents_of(u) -> Array:
	return enemies if u.is_ally else allies


func next_actor():
	return timeline.peek_next()


## 전투 중 합류(소환·매복). 살아 있는 적이 없는 첫 자리에 놓고 타임라인에 넣는다.
func add_enemy(u) -> void:
	u.pos = free_slots(1)[0]
	enemies.append(u)
	timeline.add(u)


## 비어 있는 적 자리 count개(앞자리부터). 매복 연출이 미리 그 자리를 보여 줄 때도 쓴다.
func free_slots(count: int) -> Array:
	var out: Array = []
	var i := 0
	while out.size() < count:
		var p := slot_pos(false, i)
		if not enemies.any(func(e): return e.is_alive() and e.pos.distance_to(p) < 0.3):
			out.append(p)
		i += 1
	return out


func alive_count(units: Array) -> int:
	return units.filter(func(u): return u.is_alive()).size()


func alive(units: Array) -> Array:
	return units.filter(func(u): return u.is_alive())


## 자기 차례 시작: 상태 해제, 쿨다운 1 감소, 연타·간격 초기화. 물이 가득하면 HP를 잃는다(쓰러지지는 않음).
func begin_turn(actor) -> void:
	for st in CLEAR_ON_TURN:
		if not Forge.keep_status(actor, st) and actor.statuses.erase(st):
			status_changed.emit(actor)
	for id in actor.cooldowns.keys():
		actor.cooldowns[id] = int(actor.cooldowns[id]) - 1
		if actor.cooldowns[id] <= 0:
			actor.cooldowns.erase(id)
	combo = 0
	cost_mult = 1.0
	var drained := mini(tide.drain(), actor.hp - 1)
	if drained > 0:
		apply_damage(actor, drained, false)


## 자기 차례 끝: 타임라인 진행, 물 차오름.
func end_turn(actor) -> void:
	timeline.advance(actor, cost_mult)
	if tide.tick():
		tide_rose.emit(tide.level)


func preview() -> Array:
	return timeline.preview(int(config.get("timeline", {}).get("preview_turns", 8)))


func skill(skill_id: String) -> Dictionary:
	return skills.get(skill_id, {})


## 쓸 수 없으면 이유 문자열, 쓸 수 있으면 "".
func use_block_reason(actor, skill_id: String) -> String:
	var s := skill(skill_id)
	if s.is_empty():
		return "없는 스킬"
	if int(actor.cooldowns.get(skill_id, 0)) > 0:
		return "%d턴 뒤 사용 가능" % int(actor.cooldowns[skill_id])
	if s.get("effect", "") == "summon" and alive_count(enemies) >= int(s.get("max_enemies", 4)):
		return "자리가 없음"
	if targets_for(actor, skill_id).is_empty():
		return "대상 없음"
	return ""


func can_use(actor, skill_id: String) -> bool:
	return use_block_reason(actor, skill_id) == ""


## 대상. 사거리는 없다. focus = 고른 대상(아군이 고른 적 / 적의 의도 대상).
## self / 아군(aoe·area면 전원, 아니면 HP 비율 최저) /
## 적 전체(aoe·area, 평타 마무리 sweep) / 관통(pierce: focus + 다른 적 pierce-1명) / 적 단일(도발 > focus > 첫 번째).
func targets_for(actor, skill_id: String, focus = null) -> Array:
	var s := skill(skill_id)
	var kind: String = s.get("target", "enemy")
	if kind == "self":
		return [actor]
	if kind == "ally":
		var mine: Array = alive(allies if actor.is_ally else enemies)
		if mine.is_empty() or s.get("aoe", false) or s.has("area"):
			return mine
		mine.sort_custom(func(a, b): return float(a.hp) / a.max_hp < float(b.hp) / b.max_hp)
		return [mine[0]]
	var pool: Array = alive(opponents_of(actor))
	var sweep: bool = actor.is_ally and Combo.next_is_finisher(self, s) and s.get("finisher", {}).get("sweep", false)
	if pool.is_empty() or s.get("aoe", false) or s.has("area") or sweep:
		return pool
	var first = pool[0]
	for u in pool:
		if u.statuses.get("taunt", false):
			first = u
			break
		if u == focus:
			first = u
	var n := int(s.get("pierce", 1))
	var out: Array = [first]
	for u in pool:
		if out.size() >= n:
			break
		if u != first:
			out.append(u)
	return out


## 평타 마무리(전체 베기)를 빗나가면 마무리가 없으므로 고른 적 한 명만 친다.
func targets_after_timing(actor, skill_id: String, targets: Array, focus, timing: String) -> Array:
	var s := skill(skill_id)
	if timing != TimingRing.MISS or targets.size() <= 1 or not Combo.next_is_finisher(self, s) or not s.get("finisher", {}).get("sweep", false):
		return targets
	return [focus if focus != null and focus in targets else targets[0]]


## 스킬 실행. crits: {unit: true} 치명타 대상. timing: 타이밍 판정(아군 타격, "" = 판정 없음).
## 반환: [{unit, amount, kind, crit}]  kind = damage/dodge/reflect/taunt/barrier/guard/evade/haste/summon/delay
func resolve(actor, skill_id: String, targets: Array, crits: Dictionary = {}, timing: String = "") -> Array:
	var prep := Combo.prepare(self, actor, skill(skill_id), timing)
	var s: Dictionary = prep["skill"]
	var results: Array = []
	var crowned := _crown_free(actor, s)
	if int(s.get("cooldown", 0)) > 0 and not crowned:
		actor.cooldowns[skill_id] = int(s["cooldown"])
	match s.get("effect", "damage"):
		"damage":
			if actor.statuses.erase("blessed"):
				status_changed.emit(actor)
				for t in targets:
					crits[t] = true
			var mult := TimingRing.power_mult(timing, config, mods, s) if actor.is_ally else 1.0
			var chain := _chain_mult(actor, timing)
			mult *= chain
			if crowned:
				mult *= 1.0 + float(mods.get("first_skill_power", 0))
			for t in targets:
				if t.is_alive():
					results.append_array(FX.hit(self, actor, t, s, crits.get(t, false), mult))
			if chain > 1.0:
				prep["tags"]["chain"] = perfect_chain
			for r in results:
				r.merge(prep["tags"])
			if timing == TimingRing.PERFECT:
				_perfect_bonus(actor, s, results)
			if actor.is_ally and float(mods.get("kill_again", 0)) > 0 and _killed_enemy(results):
				cost_mult = 0.0
			Forge.after(self, actor, skill_id, s, targets, results)
		"status":
			results = FX.add_status_all(self, targets, String(s.get("status", "")), Forge.status_value(s))
			Forge.after(self, actor, skill_id, s, targets, results)
			# 망자의 기도문(guard_heal): 방어를 고른 아군이 HP를 회복한다
			if s.get("status", "") == "guard" and actor.is_ally and float(mods.get("guard_heal", 0)) > 0:
				results.append_array(FX.heal(self, actor, int(mods["guard_heal"])))
		"taunt":
			results = FX.add_status_all(self, [actor], "taunt", true)
			Forge.after(self, actor, skill_id, s, targets, results)
		"haste":
			cost_mult = float(s.get("cost_mult", 0.4))
			results.append({"unit": actor, "amount": 0, "kind": "haste", "crit": false})
			Forge.after(self, actor, skill_id, s, targets, results)
		"summon":
			results.append({"unit": actor, "amount": 0, "kind": "summon", "id": s.get("summon", "ghoul"), "crit": false})
	if crowned:
		results.append({"unit": actor, "amount": 0, "kind": "crown", "crit": false})
	return results


## 텅 빈 왕관(first_skill_free): 전투마다 아군 각자가 처음 쓰는 쿨다운 스킬은 쿨다운이 돌지 않고, 피해가 first_skill_power만큼 세다.
## 평타·방어처럼 쿨다운이 없는 행동은 세지 않는다.
func _crown_free(actor, s: Dictionary) -> bool:
	if not actor.is_ally or int(s.get("cooldown", 0)) <= 0 or float(mods.get("first_skill_free", 0)) <= 0 or crown_used.has(actor):
		return false
	crown_used[actor] = true
	return true


## 장인의 박자(perfect_chain): 아군 타격의 완벽 판정을 이어 갈수록 피해 배율이 오른다.
## 완벽이면 이어 온 수 +1, 좋음·빗나감이면 0. 판정이 없는 행동(방어·강화)은 수를 건드리지 않는다.
## 배율 = 1 + min(value × 이어 온 수, config.timing.perfect_chain_max). 운 요소 없음(실력 보상).
func _chain_mult(actor, timing: String) -> float:
	if not actor.is_ally or timing == "":
		return 1.0
	perfect_chain = perfect_chain + 1 if timing == TimingRing.PERFECT else 0
	var step := float(mods.get("perfect_chain", 0))
	if step <= 0.0 or perfect_chain == 0:
		return 1.0
	return 1.0 + minf(step * perfect_chain, float(config.get("timing", {}).get("perfect_chain_max", 0.4)))


## 무기 공격의 완벽 판정 보너스. perfect_heal: 때린 아군이 HP를 되찾는다(받는 회복 배율은 걸리지 않는다).
## perfect_delay: 살아 있는 적 모두의 다음 차례를 차례 간격의 이 비율만큼 늦춘다(결과 kind = "delay").
func _perfect_bonus(actor, s: Dictionary, results: Array) -> void:
	if int(s.get("perfect_heal", 0)) > 0:
		var healed: int = actor.heal(int(s["perfect_heal"]), true)
		if healed > 0:
			unit_healed.emit(actor, healed)
	if float(s.get("perfect_delay", 0)) > 0:
		for e in alive(opponents_of(actor)):
			timeline.push_back(e, float(s["perfect_delay"]))
			results.append({"unit": e, "amount": 0, "kind": "delay", "crit": false})


func _killed_enemy(results: Array) -> bool:
	return results.any(func(r): return r["kind"] == "damage" and not r["unit"].is_ally and not r["unit"].is_alive())


## 끝났으면 true/false(아군 승리 여부), 진행 중이면 null.
func outcome():
	if alive_count(enemies) == 0:
		return true
	if alive_count(allies) == 0:
		return false
	return null


func crit_mult() -> float:
	return float(config.get("crit_mult", 1.8)) + float(mods.get("crit_mult_bonus", 0))


func def_of(u) -> int:
	var bonus := int(config.get("status", {}).get("taunt_def", 0)) if u.statuses.get("taunt", false) else 0
	return u.def + bonus


## 피해 적용. 적이 광폭 기준(config.enrage.hp_pct) 아래로 떨어지면 한 번 광폭해진다(enrage: true인 적만).
func apply_damage(target, dmg: int, crit: bool) -> int:
	var was_alive: bool = target.is_alive()
	dmg = _last_stand(target, dmg)
	var dealt: int = target.take_damage(dmg)
	unit_damaged.emit(target, dealt, crit)
	if was_alive and not target.is_alive():
		unit_died.emit(target)
	elif target.enrage and not target.statuses.has("enraged"):
		var er: Dictionary = config.get("enrage", {})
		if float(target.hp) / target.max_hp <= float(er.get("hp_pct", 0.4)):
			target.atk = roundi(target.atk * float(er.get("atk_mult", 1.3)))
			target.statuses["enraged"] = true
			status_changed.emit(target)
	return dealt


## 꺼지지 않는 불씨(last_stand): 전투마다 한 번, 쓰러질 피해를 받은 아군이 HP 1로 버틴다.
## HP가 2 이상일 때만 걸린다(이미 HP 1이면 막지 않음). 버티면 last_stand 상태로 알린다(자기 차례에 해제).
## 운 요소 없음: 확률이 아니라 정해진 한 번이라, 위기에서 기대할 수 있는 크기만큼만 버텨 준다.
func _last_stand(target, dmg: int) -> int:
	if not will_last_stand(target, dmg):
		return dmg
	last_stand_used = true
	target.statuses["last_stand"] = true
	status_changed.emit(target)
	return target.hp - 1


## 이 피해를 받으면 꺼지지 않는 불씨가 버텨 주는가(상태를 바꾸지 않음, 예상 피해 표시도 쓴다).
func will_last_stand(target, dmg: int) -> bool:
	return not last_stand_used and target.is_ally and float(mods.get("last_stand", 0)) > 0 \
		and dmg >= target.hp and target.hp > 1
