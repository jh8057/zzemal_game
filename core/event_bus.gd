extends Node
## 시스템 간 통신용 시그널 모음. 시스템은 서로 직접 참조하지 않고 여기를 거친다.

# 화면 전환 / 메타
signal screen_requested(screen: String, params: Dictionary)
signal meta_changed

# 전투 흐름
signal battle_started(allies: Array, enemies: Array)
signal turn_started(actor, preview: Array)
signal action_menu_requested(actor, options: Array)  # options: [{id, name, cost, usable}]
signal skill_chosen(skill_id: String)
signal target_selection_started(actor, skill_id: String, targets: Array)
signal target_hovered(unit)
signal target_chosen(unit)
signal target_cancelled
signal attack_timing_started(actor, targets: Array, bar_ms: int, target_ms: int, windows: Dictionary)
signal enemy_telegraph_started(actor, targets: Array, skill_name: String, telegraph_ms: int, windows: Dictionary)
signal enemy_waited(actor)
signal parry_input(result: String)  # "early" | "locked"
signal action_resolved(actor, skill_id: String, judge: String, results: Array)
signal unit_damaged(unit, amount: int)
signal unit_healed(unit, amount: int)
signal unit_died(unit)
signal gauge_changed(value: int, max_value: int)
signal slots_changed
signal status_changed(unit)
signal battle_ended(victory: bool)

# UI 공통 (효과음용)
signal ui_moved
signal ui_confirmed

# 조작 안내
signal key_hint_changed(text: String)
signal help_requested
