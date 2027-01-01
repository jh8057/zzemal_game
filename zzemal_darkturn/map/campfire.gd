extends RefCounted
## 모닥불에서 고를 수 있는 일(T-04)의 규칙. 화면은 rest_screen.gd, 적용은 game_state.camp.

const UnitFactory = preload("res://actors/unit_factory.gd")


## 지금 벼릴 수 있는 스킬: [{uid, skill}]. 살아 있는 아군이 편성한 Q·E 가운데 아직 벼리지 않은 것.
static func options(run, members: Dictionary, units: Dictionary, table: Dictionary) -> Array:
	var out: Array = []
	for uid in run.living():
		var m: Dictionary = members[uid]
		for id in UnitFactory.loadout_skills(m, units.get(m["class_id"], {})).slice(1):
			if table.has(id) and not is_forged(run, uid, id):
				out.append({"uid": uid, "skill": id})
	return out


static func is_forged(run, uid: String, skill_id: String) -> bool:
	return run.forged.any(func(f): return f["uid"] == uid and f["skill"] == skill_id)


## 함께 있는 아군이 벼린 스킬 id 목록(전투에서 쓸 것).
static func active(run) -> Array:
	return run.forged.filter(func(f): return f["uid"] in run.party).map(func(f): return f["skill"])


## 회복하는 비율(쉬면 heal_pct, 벼리면 forge_heal_pct). 둘 다 맹세(rest_heal_cut)만큼 줄어든다.
static func heal_pct(rest_cfg: Dictionary, oath_mods: Dictionary, action: String = "rest") -> float:
	return float(rest_cfg.get("heal_pct" if action == "rest" else "forge_heal_pct", 0)) * (1.0 - float(oath_mods.get("rest_heal_cut", 0)))


## 고른 일을 출정 상태에 적용하고 보여 줄 글을 돌려준다. action: rest / forge(pick = {uid, skill}) / watch.
static func settle(run, members: Dictionary, skills: Dictionary, table: Dictionary, rest_cfg: Dictionary, oath_mods: Dictionary, action: String, pick: Dictionary) -> Dictionary:
	if action == "watch":
		var seen: int = run.scout(int(rest_cfg.get("watch_sight", 2)))
		return {"title": "불침번", "body": "불을 등지고 어둠에 귀를 기울였다.\n" + ("방 %d곳의 기척을 알아냈다." % seen if seen > 0 else "이미 아는 기척뿐이다. 아무것도 다가오지 않았다.")}
	var pct := heal_pct(rest_cfg, oath_mods, action)
	run.heal_pct(pct)
	if action == "rest":
		return {"title": "휴식", "body": "꺼져 가는 모닥불 곁에서 숨을 고른다.\n파티 HP %d%% 회복." % roundi(pct * 100)}
	run.forged.append(pick)
	var id: String = pick["skill"]
	return {"title": "벼림", "body": "날을 불에 달구고 돌에 갈았다.\n%s의 %s: %s\n불 곁의 온기로 파티 HP %d%% 회복." % [members[pick["uid"]]["name"], skills[id]["name"], table[id]["desc"], roundi(pct * 100)]}
