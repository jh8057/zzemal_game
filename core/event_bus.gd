extends Node
## 시스템 간 통신용 시그널 모음. 시스템은 서로 직접 참조하지 않고 여기를 거친다.

# 화면 전환 / 메타
signal screen_requested(screen: String, params: Dictionary)
signal meta_changed

# 전투 흐름
signal battle_started(allies: Array, enemies: Array)
signal phase_changed(phase: String, total_ms: float)   # "attack"(내 턴, 흰 빛) / "danger"(적 턴, 붉은 빛)
signal phase_time(phase: String, remaining_ms: float, total_ms: float)   # 내 턴: 남은 시간(멈춰 있으면 phase "wait") / 적 턴: 남은 적 수
signal phase_extended(ms: float)                       # 질풍 걸음·유물로 내 턴 시간 증가
signal intents_changed                                 # 적 의도(다음 적 턴 행동)가 새로 정해짐
signal enemy_waited(actor)                             # 적 턴에 닿지 않거나 비틀거려 쉼
signal skills_changed(actor)                          # 재사용 대기 변화 → 스킬 칸 갱신
signal action_started(actor, skill_id: String, targets: Array, windup_ms: float, crits: Dictionary)
signal action_resolved(actor, skill_id: String, results: Array)
signal action_cancelled(actor, reason: String)        # 구르기 등으로 무산
signal action_denied(actor, reason: String)           # 쓸 수 없음(사거리 밖 등)
signal telegraph_started(id: int, actor, center: Vector2, radius: float, ms: float)   # 적 공격 예고(바닥 붉은 원)
signal telegraph_ended(id: int)
signal dashed(unit)                                   # 구르기 시작
signal dodge_result(targets: Array, result: String)   # success = 구르기 무적으로 피함
signal unit_spawned(unit)                             # 소환 등으로 전투 중 합류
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
