extends Node
## 시스템 간 통신용 시그널 모음. 시스템은 서로 직접 참조하지 않고 여기를 거친다.

# 화면 전환 / 메타
signal screen_requested(screen: String, params: Dictionary)
signal meta_changed

# 전투 흐름
signal battle_started(allies: Array, enemies: Array)
signal turn_started(actor, preview: Array)
signal player_turn_started(actor, total_ms: float)    # 아군 차례: 이동·행동 입력 시작
signal turn_time_changed(remaining_ms: float, total_ms: float, running: bool)
signal skills_changed(actor)                          # 쿨다운·행동권 변화 → 스킬 칸 갱신
signal action_started(actor, skill_id: String, targets: Array, windup_ms: float, crits: Dictionary)
signal action_resolved(actor, skill_id: String, results: Array)
signal action_cancelled(actor, reason: String)        # 시간 초과 등으로 무산
signal action_denied(actor, reason: String)           # 쓸 수 없음(사거리 밖 등)
signal enemy_waited(actor)
signal dodge_result(targets: Array, result: String)   # success / early / locked
signal unit_spawned(unit)                             # 소환 등으로 전투 중 합류
signal turn_time_added(ms: float)                     # 질풍 걸음·유물로 차례 시간 증가
signal unit_damaged(unit, amount: int, crit: bool)
signal unit_healed(unit, amount: int)
signal unit_died(unit)
signal status_changed(unit)
signal battle_ended(victory: bool)

# UI 공통 (효과음용)
signal ui_moved
signal ui_confirmed

# 조작 안내
signal key_hint_changed(text: String)
signal help_requested
