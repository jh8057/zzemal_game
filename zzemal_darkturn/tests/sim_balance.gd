extends SceneTree
## 난이도 가늠용 전투 시뮬레이션(화면 없음, 테스트 묶음에는 넣지 않는다).
## 실행: godot --headless --path . -s res://tests/sim_balance.gd [-- --n=300 --perfect=0.3 --miss=0.25 --oaths=blood_oath,stone_oath] [--relics=hollow_crown,queens_tear]
## 맹세는 적 HP·공격과 모닥불 회복만 반영한다(판정 구간은 --perfect·--miss로 흉내 낸다).
## --weapon=war_axe처럼 기사의 무기를 바꾼다(기본 녹슨 검). 무기의 판정 폭만큼 완벽 비율이 줄고 빗나감이 는다. 고리 빠르기는 반영하지 않는다.
## 봇: 고른 대상 = HP가 가장 낮은 적. Q 스킬이 준비되면 쓰고, 아니면 평타.
##     방패병은 기사 HP가 절반 아래면 도발, 아군 HP가 30% 아래이고 노림받으면 방어.
## --forge=heavy_strike: 벼린 스킬로 싸운다. 출정 흉내에서는 첫 모닥불에서 벼린 것으로 친다.
## --dungeon=chapel: 그 출정지의 적 묶음과 고유 규칙(차오르는 물)으로 싸운다.
## 타이밍 판정은 perfect / miss 비율로 무작위(나머지 good). 매복도 실제 규칙대로 넣는다.

const UnitFactory = preload("res://actors/unit_factory.gd")
const BattleState = preload("res://battle/logic/battle_state.gd")
const EnemyAI = preload("res://battle/logic/enemy_ai.gd")
const Combo = preload("res://battle/logic/combo.gd")
const Ambush = preload("res://battle/logic/ambush.gd")
const Rewards = preload("res://map/rewards.gd")
const RelicEffects = preload("res://battle/logic/relic_effects.gd")
const Dungeons = preload("res://map/dungeons.gd")
const Forge = preload("res://battle/logic/forge.gd")
const DataDBScript = preload("res://core/data_db.gd")

var T := {}
var forged: Array = []   # 벼린 스킬 id
var skills := {}         # 지금 전투에 쓰는 스킬 표
var rng := RandomNumberGenerator.new()
var p_perfect := 0.3
var p_miss := 0.25
var n := 300
var weapon := "rusty_blade"
var dungeon := {}  # 출정지 데이터
var oath := {}   # 걸어 둔 맹세의 효과 합계
var relic := {}  # 가진 유물의 효과 합계


func _init() -> void:
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--n="):
			n = int(a.trim_prefix("--n="))
		elif a.begins_with("--weapon="):
			weapon = a.trim_prefix("--weapon=")
		elif a.begins_with("--perfect="):
			p_perfect = float(a.trim_prefix("--perfect="))
		elif a.begins_with("--miss="):
			p_miss = float(a.trim_prefix("--miss="))
	for f in DataDBScript.FILES:
		T[f] = DataDBScript.load_json("res://data/%s.json" % f)
	dungeon = T["dungeons"][Dungeons.FIRST]
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--dungeon="):
			dungeon = T["dungeons"][a.trim_prefix("--dungeon=")]
	T["encounters"] = Dungeons.encounters(T["encounters"], dungeon)
	_read_forge()
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--oaths="):
			oath = RelicEffects.compute(Array(a.trim_prefix("--oaths=").split(",")), T["oaths"])
		elif a.begins_with("--relics="):
			relic = RelicEffects.compute(Array(a.trim_prefix("--relics=").split(",")), T["relics"])
	rng.seed = 11
	print("timing: perfect %.0f%% miss %.0f%%" % [p_perfect * 100, p_miss * 100])
	for kind_depth in [["battle", 0], ["battle", 1], ["battle", 3], ["elite", 2], ["elite", 4], ["mimic", 1], ["ambush", 2], ["boss", 5], ["boss", 5, 1]]:
		_report(kind_depth[0], kind_depth[1], kind_depth[2] if kind_depth.size() > 2 else 0)
	_run_report()
	quit(0)


func _party(hp: Dictionary = {}) -> Array:
	var members := [{"uid": "hero", "class_id": "hero", "equip": {"weapon": weapon}},
		{"uid": "m1", "class_id": "shieldbearer", "equip": {}}]
	var out: Array = []
	for i in members.size():
		out.append(UnitFactory.build_ally(members[i], T["units"], T["items"], relic, i + 1, int(hp.get(members[i]["uid"], -1))))
	return out


## clears = 정복 횟수(보스전에서 어느 보스가 나올지).
func _enemies(kind: String, depth: int, mods: Dictionary, clears: int = 0) -> Array:
	var sc: Dictionary = T["config"]["scaling"]
	var sd := mini(depth, int(sc.get("max_depth", 99)))
	mods["enemy_hp_mult"] = 1.0 + float(sc["hp_per_row"]) * sd + float(oath.get("enemy_hp_pct", 0))
	mods["enemy_atk_mult"] = 1.0 + float(sc["atk_per_row"]) * sd + float(oath.get("enemy_atk_pct", 0))
	var pool: Array = T["encounters"][Rewards.encounter_key(kind, depth, int(T["config"]["map"]["normal2_from"]))]
	var group: Array = Rewards.boss_group(T["encounters"], clears) if kind == "boss" else pool[rng.randi() % pool.size()]
	var out: Array = []
	for i in group.size():
		out.append(UnitFactory.build_enemy(group[i], T["enemies"], i + 1, mods))
	return out


## 한 전투. 반환: {win, hp: {uid: hp}, turns}
func battle(kind: String, depth: int, hp: Dictionary = {}, clears: int = 0) -> Dictionary:
	var mods := relic.duplicate()
	if dungeon.has("tide"):
		mods["tide"] = dungeon["tide"]
	if kind in ["ambush", "mimic"]:
		mods["enemy_first"] = 1.0
	var allies := _party(hp)
	var st = BattleState.new(allies, _enemies(kind, depth, mods, clears), skills, T["config"], mods)
	var ambush := Ambush.roll(kind, depth, T["config"], T["encounters"], rng)
	var turns := 0
	while st.outcome() == null and turns < 400:
		if Ambush.due(ambush, turns, st.alive_count(st.enemies), T["config"]):
			for id in Ambush.fit(ambush["group"], st.alive_count(st.enemies), T["config"]):
				st.add_enemy(UnitFactory.build_enemy(id, T["enemies"], 9, mods))
			ambush = {}
		var actor = st.next_actor()
		st.begin_turn(actor)
		if actor.is_ally:
			for e in st.enemies:
				EnemyAI.refresh_intent(e, st, rng)
			_ally_turn(st, actor)
		else:
			_enemy_turn(st, actor)
		st.end_turn(actor)
		turns += 1
	var out := {}
	for u in allies:
		out[u.uid] = u.hp
	return {"win": st.outcome() == true, "hp": out, "turns": turns}


func _judge(window: float) -> String:
	var r := rng.randf()
	var perfect := p_perfect * window
	var miss := p_miss + (1.0 - p_miss) * (1.0 - window) * 0.5
	return "perfect" if r < perfect else ("miss" if r < perfect + miss else "good")


func _ally_turn(st, a) -> void:
	var foes: Array = st.alive(st.enemies)
	foes.sort_custom(func(x, y): return x.hp < y.hp)
	var focus = foes[0]
	var aimed: bool = st.enemies.any(func(e): return e.is_alive() and e.intent.get("target") == a)
	var pick: String = a.skills[0]
	if a.id == "shieldbearer":
		var hero = st.allies[0]
		if hero.is_alive() and float(hero.hp) / hero.max_hp < 0.5 and st.can_use(a, "taunt"):
			pick = "taunt"
	elif st.can_use(a, a.skills[1]):
		pick = a.skills[1]
	if pick == a.skills[0] and aimed and float(a.hp) / a.max_hp < 0.3:
		pick = "guard"
	var s: Dictionary = st.skill(pick)
	var hits := Combo.max_hits(s) if Combo.is_basic(s) else 1
	for i in hits:
		if st.outcome() != null:
			return
		if not focus.is_alive():
			var left: Array = st.alive(st.enemies)
			if left.is_empty():
				return
			focus = left[0]
		var targets: Array = st.targets_for(a, pick, focus)
		var timed: bool = s.get("effect", "damage") == "damage"
		var j := _judge(float(s.get("ring", {}).get("window", 1.0))) if timed else ""
		var crits := {}
		if j == "perfect":
			for t in targets:
				crits[t] = true
		st.resolve(a, pick, targets, crits, j)


func _enemy_turn(st, e) -> void:
	var plan := EnemyAI.plan(e, st, rng)
	e.intent = {}
	if plan["skill"] == "" or not st.can_use(e, plan["skill"]):
		return
	var res: Array = st.resolve(e, plan["skill"], st.targets_for(e, plan["skill"], plan["target"]))
	for r in res:
		if r["kind"] == "summon":
			st.add_enemy(UnitFactory.build_enemy(r["id"], T["enemies"], 9, {}))


func _report(kind: String, depth: int, clears: int = 0) -> void:
	var wins := 0
	var loss := 0.0
	var turns := 0
	var full := 0.0
	for u in _party():
		full += u.max_hp
	for i in n:
		var r := battle(kind, depth, {}, clears)
		wins += 1 if r["win"] else 0
		turns += int(r["turns"])
		var left := 0.0
		for uid in r["hp"]:
			left += maxf(0.0, float(r["hp"][uid]))
		loss += 1.0 - left / full
	if kind == "boss":
		kind = T["enemies"][Rewards.boss_group(T["encounters"], clears)[0]]["name"]
	print("%-7s 깊이 %d: 승률 %3.0f%%  파티 HP 손실 평균 %3.0f%%  차례 %.0f" % [kind, depth, 100.0 * wins / n, 100.0 * loss / n, float(turns) / n])


func _read_forge() -> void:
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--forge="):
			forged = Array(a.trim_prefix("--forge=").split(","))
	skills = Forge.apply(T["skills"], T["forge"], forged)


## 최단 경로 출정 흉내: 전투 3 → 휴식 → 정예 → 전투 → 보스 앞 모닥불 → 보스. 전투 사이 회복 없음(휴식 30%만).
func _run_report() -> void:
	var clears := 0
	var reach_boss := 0
	var passed := {}
	for i in n:
		var hp := {}
		var ok := true
		skills = T["skills"]
		var si := 0
		for step in [["battle", 0], ["battle", 1], ["battle", 2], ["rest", 0], ["elite", 3], ["battle", 4], ["rest", 0], ["boss", 5]]:
			if step[0] == "rest" and skills != Forge.apply(T["skills"], T["forge"], forged):
				skills = Forge.apply(T["skills"], T["forge"], forged)
				for u in _party():
					hp[u.uid] = mini(u.max_hp, int(hp.get(u.uid, u.max_hp)) + roundi(u.max_hp * float(T["config"]["rest"]["forge_heal_pct"]) * (1.0 - float(oath.get("rest_heal_cut", 0)))))
				continue
			if step[0] == "rest":
				for u in _party():
					hp[u.uid] = mini(u.max_hp, int(hp.get(u.uid, u.max_hp)) + roundi(u.max_hp * float(T["config"]["rest"]["heal_pct"]) * (1.0 - float(oath.get("rest_heal_cut", 0))) * u.heal_mult))
				continue
			if step[0] == "boss":
				reach_boss += 1
			var r := battle(step[0], step[1], hp)
			if not r["win"]:
				ok = false
				break
			hp = r["hp"]
			for uid in hp:
				if uid == "hero" and int(hp[uid]) <= 0:
					hp[uid] = 1
			si += 1
			passed[si] = int(passed.get(si, 0)) + 1
		clears += 1 if ok else 0
	var steps: Array = []
	for k in passed:
		steps.append("%d전 %.0f%%" % [k, 100.0 * passed[k] / n])
	print("출정 생존: ", ", ".join(steps))
	print("출정(유물·장비 성장 없이): 보스 도달 %.0f%%, 정복 %.0f%%" % [100.0 * reach_boss / n, 100.0 * clears / n])
