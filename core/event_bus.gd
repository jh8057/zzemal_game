extends Node
## 시스템 간 통신용 시그널 모음. 시스템은 서로 직접 참조하지 않고 여기를 거친다.

# 전투 흐름
signal battle_started(allies: Array, enemies: Array)
signal turn_started(actor, preview: Array)
signal action_menu_requested(actor, options: Array)  # options: [{id, name, cost, usable}]
signal skill_chosen(skill_id: String)
signal attack_timing_started(actor, target, bar_ms: int, target_ms: int, windows: Dictionary)
signal attack_resolved(actor, target, judge: String, damage: int)
signal enemy_telegraph_started(actor, target, telegraph_ms: int, windows: Dictionary)
signal parry_input(result: String)  # "early" | "locked"
signal parry_resolved(actor, target, judge: String, damage: int)
signal unit_damaged(unit, amount: int)
signal unit_died(unit)
signal gauge_changed(value: int, max_value: int)
signal battle_ended(victory: bool)

# 메타
signal restart_requested
