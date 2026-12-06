# CLAUDE.md — 다크 판타지 2.5D 액션 턴제 (가제)

> 이 파일은 AI 개발 세션이 처음 읽는 프로젝트 기준 문서다.
> 여기 적힌 결정은 확정이다. "미정" 항목은 임의로 정하지 말고 사용자에게 먼저 물어볼 것.
> 작업·대화 기록 규칙은 `AGENTS.md`가 담당한다. 두 파일을 모두 읽고 작업한다.

@AGENTS.md

## 1. 한 줄 컨셉
어두운 판타지 세계에서 주인공과 고용 동료 2명이 노드식 던전에 도전하는 2.5D 로그라이트 턴제 RPG.
턴제지만 전투 중 **타이밍 입력과 패링**으로 손맛을 주는 "액션 턴제".

## 2. 확정된 결정
| 항목 | 결정 |
|---|---|
| 엔진/언어 | Godot 4 (표준판, .NET 아님) + GDScript |
| 플랫폼 | PC 우선, 이후 모바일(Android/iOS) 확장 |
| 개발 환경 | macOS |
| 아트 | 로우폴리 3D, 고정 사선 카메라, 어두운 조명·안개·글로우. 초기엔 박스/캡슐 임시 도형 |
| 게임 구조 | 허브(거점) ↔ 던전 반복 |
| 던전 | 노드식 맵(경로 선택). 1런 20~30분, 노드 8~12개 + 보스 |
| 파티 | 주인공 1 + 고용 동료 2 = 3명 |
| 실패 처리 | 주인공: 사망 시 허브에서 부활(로그라이크). 동료: 영구사망. 던전에서 얻은 유물은 전멸 시 상실, 장비는 유지 |
| 성장 | 레벨 없음. 장비/유물 중심 빌드 |
| 턴 순서 | 속도 기반 타임라인(CTB). 다음 행동 순서를 화면에 표시 |
| 액션 요소 | ① 공격 타이밍 입력 ② 적 공격 패링/회피 ③ 앞열/뒷열 위치 전략 |
| 스킬 자원 | 타이밍/패링 성공 시 차는 게이지로 강한 스킬 사용 (MP 없음) |
| 위치 | 슬롯 1~3 (1=앞열). 자리에 따라 사용 가능 스킬·피격 대상이 다름 |
| 조작 | 버튼 2개 중심: `confirm`(선택·공격 타이밍), `parry`(방어). 키보드+패드, 나중에 터치 버튼으로 그대로 이식 |

### 2-1. 2026-12-06 사용자 결정
| 항목 | 결정 |
|---|---|
| 동료 직업 | 3종: 방패병(앞열 탱커)·궁수(뒷열 딜러)·사제(뒷열 회복) |
| 허브 기능 | 장비 상점, 장비 장착, 묘지/기록 (+ 아래 임시 고용·편성) |
| 아트 제작 | 외부 에셋 없이 코드로 조립한 로우폴리(면 단위 flat 셰이딩) |
| 미정 항목 처리 | 임시안으로 진행하고 아래 3-1에 "임시"로 표시 |

## 3. 미정 (임의 결정 금지, 필요 시 질문)
- 세계관·스토리, 주인공이 부활하는 설정상 이유
- 회피(dodge)를 패링과 별도 입력으로 둘지 여부 (현재 패링만)

### 3-1. 임시안 (2026-12-06, 사용자 확정 전 — 바꿔도 됨)
- 세계관 이름표: 거점 "꺼지지 않는 화톳불", 던전 "망자의 지하묘지", 보스 "텅 빈 왕". 이벤트 문구 4종(`data/events.json`).
- 고용·편성: 허브 기능 선택에 고용소가 없었지만 4단계(동료 고용·영구사망)에 필요해 최소 형태로 넣음. 허브 방문마다 후보 3명, 골드로 고용. 확정 필요.
- 유물 9종(`data/relics.json`): 스탯 보정, 시작 게이지, perfect 보너스, 패링 반사·경감, 전투 후 회복.
- 유물 보존: 전멸 시 전부 잃고, 보스 정복 시에는 다음 출정까지 유지.
- 주인공 쓰러짐: 전투에서 이기면 1 HP로 일어남. 파티 전멸이면 거점에서 부활.
- 골드는 전멸해도 유지(장비와 같은 취급). 저장은 거점에 들어올 때만(런 도중 저장 없음).
- 적 6종·전투 구성·장비 9종·밸런스 수치는 전부 임시값(`data/*.json`).

## 4. 개발 원칙 (토큰 절약 + 확장성)
1. **데이터와 로직 분리**: 수치·스킬·적·유물은 `res://data/*.json`. 밸런스 수정은 JSON만 고친다.
2. **파일은 작게**: 스크립트 1개 300줄 이하, 한 파일 = 한 책임.
3. **씬은 단순하게**: 복잡한 .tscn 조립보다 코드에서 노드 생성 선호. 씬은 최소 구조만.
4. **시스템 간 결합 최소화**: 직접 참조 대신 `EventBus`(autoload) 시그널 사용.
5. **로직과 표현 분리**: 전투 계산(`battle/logic`)은 노드/화면에 의존하지 않는 순수 클래스. 연출(`battle/view`)은 시그널을 받아 보여주기만. → 아트 교체·모바일 대응 시 로직 수정 불필요.
6. **입력 추상화**: 코드에서 키를 직접 읽지 말고 InputMap 액션(`confirm`, `parry`, `cancel`, `help`, `ui_*`)만 사용. 화면에 키를 안내할 때는 `ui/key_help.gd`의 `fill("{confirm}")`로 실제 키 이름을 넣는다.
7. **임시 아트**: 모델/애니메이션 없이 MeshInstance3D 기본 도형 + 색으로 구분. 아트 작업은 5단계 전까지 하지 않는다.
8. **변경 시 이 파일 갱신**: 새 결정이 생기면 2·3절을 업데이트한다.
9. **응답은 간결하게**: 변경한 파일과 이유만 짧게 보고. 전체 파일 재출력 금지.

## 5. 폴더 구조
```
res://
  main.gd        화면 라우터(EventBus.screen_requested → 화면 교체)
  core/          event_bus.gd, game_state.gd(메타·런 진행 + 화면 전환 요청), data_db.gd(JSON 로더),
                 input_setup.gd(InputMap 액션 등록) — 모두 autoload
  battle/
    battle_flow.gd  턴 진행 제어(입력 시각 → logic 호출 → EventBus 알림). 화면 노드 참조 금지
    logic/       timeline, battle_state, damage, timing_judge, parry_window, enemy_ai, relic_effects
    view/        battle_scene, unit_view, timing_ui, models(로우폴리 캐릭터 조립)
  map/           map_generator·dungeon_run·rewards(로직), map_screen·reward_screen·event_screen(화면)
  hub/           meta_state·save_system(로직), hub_screen·hub_panels(화면)
  actors/        unit.gd(전투 데이터 객체), unit_factory.gd(멤버+장비+유물 → Unit)
  fx/            lowpoly, dungeon_set(배경·조명·안개), camera_rig, vfx, flicker_light, sfx(autoload: 합성 효과음)
  ui/            theme_setup, list_menu(공용 선택 목록), screen_base, message_screen, vignette,
                 hp_bar, gauge_bar, timeline_bar, action_menu, target_selector
  data/          units, enemies, skills, relics, items, encounters, events, config (.json)
  tests/         로직 단위 테스트 (가능하면 GUT 없이 간단한 assert 스크립트)
  docs/          README.md(기록 목록), 작업 기록/(날짜별 대화·작업), 결정 기록/(중요 결정) — AGENTS.md 규칙
```

### 구현 관례 (1단계에서 정함)
- `class_name`을 쓰지 않는다. 다른 스크립트는 `const X = preload("res://...")`로 참조한다. (`-s` 테스트 실행 시 전역 클래스 캐시 없이도 동작하게 하기 위함)
- logic 클래스는 autoload(EventBus·DataDB)를 참조하지 않는다. 시간은 ms 인자로 받는다.
- JSON 숫자는 float로 읽힌다. 슬롯 비교처럼 `in`/`==`로 int와 맞출 때는 int로 변환한다.
- 테스트 실행 (스모크는 창 필요, 기본 저장을 건드리지 않게 `--save-path`를 준다):
  - 컴파일 확인: `godot --headless --path . -s res://tests/check_scripts.gd`
  - 로직 단위: `godot --headless --path . -s res://tests/run_tests.gd`
  - 진행 규칙(전멸·정복·보상·저장): `godot --headless --path . -s res://tests/flow_tests.gd`
  - 게임 전체: `godot --path . -s res://tests/smoke_game.gd -- --save-path=user://smoke.json --battles=2`
  - 허브 메뉴: `godot --path . -s res://tests/smoke_hub.gd -- --save-path=user://smoke_hub.json`
- Godot 4.7.2 (Homebrew `godot` cask)로 검증했다. 경고가 에러로 처리되므로 Variant 추론(`:=`)에 주의.

## 6. 핵심 시스템 규칙

### 6.1 타임라인 (CTB)
- 각 유닛은 `next_time`을 가진다. 가장 작은 유닛이 행동.
- 행동 후 `next_time += action_cost / speed` (기본 `action_cost = 100`).
- 화면에 다음 6턴 순서를 미리 계산해 표시.

### 6.2 공격 타이밍
- 공격 시 타이밍 링/바가 표시되고 `confirm` 입력.
- 판정: `perfect`(±60ms) → 데미지 x1.5, 게이지 +20 / `good`(±150ms) → x1.0, +10 / `miss` → x0.7, +0.
- 판정 구간 값은 `config.json`에서 관리.

### 6.3 패링
- 적 공격 직전 예고(텔레그래프) 후 명중 시점 존재.
- 명중 시점 기준 `parry` 입력: `perfect`(±80ms) → 피해 0, 게이지 +25 / `good`(±160ms) → 피해 50%, +10 / 실패 → 피해 100%.
- 패링 연타 방지: 실패 입력 후 300ms 재입력 불가.

### 6.4 게이지 & 스킬
- 파티 공용 게이지 0~100 (공용/개인은 1단계에서 공용으로 시작, 추후 재검토).
- 기본 공격: 비용 0. 스킬: 게이지 비용 소모 (`skills.json`의 `cost`).

### 6.5 위치 (2단계)
- 아군·적 각각 슬롯 1~3. 스킬마다 `use_from: [1,2]`, `target_slots: [1,2,3]` 정의.

## 7. 데이터 스키마 예시
```json
// data/units.json
{ "hero": { "name": "Hero", "hp": 100, "atk": 12, "def": 4, "speed": 10, "skills": ["slash", "heavy_strike"] } }
// data/skills.json
{ "slash": { "name": "Slash", "cost": 0, "power": 1.0, "timing": true, "use_from": [1,2], "target_slots": [1,2] } }
// data/enemies.json
{ "ghoul": { "name": "Ghoul", "hp": 60, "atk": 10, "def": 2, "speed": 8, "telegraph_ms": 700 } }
```

## 8. 로드맵
- [x] **1단계 – 전투 프로토타입**: 주인공 1 vs 적 1. 타임라인, 공격 타이밍, 패링, 게이지 스킬 1개, 승리/패배 화면. 임시 도형.
- [x] **2단계 – 파티 전투**: 3 vs 최대 3, 앞열/뒷열 슬롯, 적 AI(단순 규칙), 타임라인 UI.
- [x] **3단계 – 던전 루프**: 노드 맵(전투/이벤트/휴식/보물/보스), 전투 후 유물 보상, 전멸 처리.
- [x] **4단계 – 허브**: 동료 고용·영구사망, 장비 유지, 저장/불러오기.
- [x] **5단계 – 연출**: 로우폴리 모델, 카메라 연출, 다크 톤 조명·포스트 효과, 사운드. (1차: 코드 합성 효과음·배경음, 애니메이션은 트윈 기반)
- [ ] **6단계 – 모바일**: 터치 버튼, 해상도 대응, 성능 최적화.

## 9. 1단계 완료 기준
- 실행하면 바로 전투 씬이 뜬다.
- 타임라인 순서대로 주인공과 적이 번갈아(속도 반영) 행동한다.
- 공격 시 타이밍 판정 결과(perfect/good/miss)가 화면에 표시되고 데미지에 반영된다.
- 적 공격 시 예고 후 패링 판정이 되고 결과가 표시된다.
- 게이지가 차고, 가득 차면 스킬을 쓸 수 있다.
- HP 0이면 승리/패배 화면 → 재시작 가능.
- 수치는 전부 JSON에서 읽는다.

## 10. 새 세션 시작 시
1. 이 파일과 `AGENTS.md`를 읽는다.
2. `docs/README.md`와 `docs/작업 기록/`의 최근 기록을 읽고, 직전 대화의 결정·피드백·다음 할 일을 파악한다. 관련 `docs/결정 기록/`도 확인한다.
3. 사용자 지시를 따른다. 지시가 없으면 로드맵에서 체크되지 않은 가장 앞 단계를 진행한다.
4. 작업 전 짧은 계획(파일 목록)을 제시하고, 완료 후 로드맵 체크박스를 갱신한다.
5. 대화가 끝나기 전에 `docs/작업 기록/YYYY-MM-DD.md`에 이번 대화를 기록하고, 중요한 결정은 `docs/결정 기록/`에 따로 남긴다(`AGENTS.md` 2·3절).
