extends RefCounted
## 벼림(모닥불에서 강화한 스킬, T-04). 내용은 data/forge.json {short, desc, mods(스킬 값에 덮어씀)}.
## 한 출정 동안만 이어진다. stagger·mark·pierce처럼 원래 있던 스킬 값은 기존 규칙이 처리하고,
## kill_reset·self_status·self_heal·delay·status_turns는 여기서 처리한다. 확률은 쓰지 않는다.

const MARK := " ◆"


## 벼린 스킬을 반영한 스킬 표 사본. 원본 표는 바꾸지 않는다.
static func apply(skills: Dictionary, table: Dictionary, forged: Array) -> Dictionary:
	if forged.is_empty():
		return skills
	var out := skills.duplicate()
	for id in forged:
		if not skills.has(id) or not table.has(id):
			continue
		var s: Dictionary = skills[id].duplicate(true)
		s.merge(table[id].get("mods", {}), true)
		s["forged"] = true
		s["name"] = String(s.get("name", id)) + MARK
		s["short"] = table[id].get("short", "")
		s["desc"] = "%s\n벼림: %s" % [s.get("desc", ""), table[id].get("desc", "")]
		out[id] = s
	return out


## 스킬을 쓴 직후(battle_state.resolve의 효과별 갈래). results = 이번에 생긴 결과.
static func after(st, actor, skill_id: String, s: Dictionary, targets: Array, results: Array) -> void:
	if not s.get("forged", false):
		return
	if s.get("kill_reset", false) and st._killed_enemy(results):
		actor.cooldowns.erase(skill_id)
	var status: String = s.get("self_status", "")
	if status != "":
		actor.statuses[status] = true
		st.status_changed.emit(actor)
	var healed: int = actor.heal(int(s.get("self_heal", 0)))
	if healed > 0:
		st.unit_healed.emit(actor, healed)
	for t in targets:
		if t.is_alive() and float(s.get("delay", 0)) > 0:
			st.timeline.advance(t, float(s["delay"]))


## 상태에 넣을 값: 여러 차례 가는 상태는 남은 차례 수, 아니면 true.
static func status_value(s: Dictionary):
	var turns := int(s.get("status_turns", 1))
	return turns if turns > 1 else true


## 차례 시작에 상태를 하나 줄인다. 아직 남았으면 true.
static func keep_status(u, status: String) -> bool:
	var v = u.statuses.get(status)
	if v is int and v > 1:
		u.statuses[status] = v - 1 if v > 2 else true
		return true
	return false
