extends Node
## 시스템 간 통신용 시그널 모음. 시스템은 서로 직접 참조하지 않고 여기를 거친다.

# 화면 전환 / 메타
signal screen_requested(screen: String, params: Dictionary)
signal meta_changed

# 전투 흐름
signal battle_started(allies: Array, enemies: Array)
signal turn_started(actor, preview: Array)
signal player_turn_started(actor)                     # 아군 차례: 대상·행동 고르기 시작
signal focus_changed(unit)                            # 아군이 고른 대상 적
signal timing_started(targets: Array, ring)           # 타이밍 고리 시작 (ring: timing_ring.gd)
signal timing_judged(targets: Array, result: String, lean: String)  # perfect / good / miss, 어긋난 쪽 early / late / ""
signal ambush_started(spots: Array)                   # 매복: 곧 적이 튀어나올 자리들(Vector2)
signal ambush_finished                                # 매복 연출 끝
signal skills_changed(actor)                          # 쿨다운·행동권 변화 → 스킬 칸 갱신
signal action_started(actor, skill_id: String, targets: Array, windup_ms: float, crits: Dictionary)
signal action_resolved(actor, skill_id: String, results: Array)
signal action_denied(actor, reason: String)           # 쓸 수 없음(재사용 대기 등)
signal enemy_waited(actor)
signal tide_rose(level: int)                          # 차오르는 물이 한 단계 올랐다
signal unit_spawned(unit)                             # 소환·매복으로 전투 중 합류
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
