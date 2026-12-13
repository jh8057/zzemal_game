# Dark Turn (가제)

다크 판타지 2.5D 턴제 로그라이트(타이밍 입력 하나). Godot 4 + GDScript. 기준 문서는 `CLAUDE.md`.

## 실행
- 게임: `godot --path .` (또는 Godot 에디터에서 프로젝트 열기)
- 메뉴: 방향키 고르기, Space/Z/Enter 결정, Esc 뒤로 (마우스 클릭도 가능)
- 전투(순수 턴제): ←→ 또는 클릭으로 대상 고르기, Space 평타, Q·E 스킬, Tab/R 방어. 공격하면 고리가 금빛 원에 겹칠 때 Space 또는 클릭(타이밍)
- 조작법 창: F1/H

- 진행: 거점(편성·고용·상점·장비·묘지) → 출정 → 격자 미로 맵 → 전투/이벤트/휴식/보물 → 보스
- 저장: `user://save.json` (macOS: `~/Library/Application Support/Godot/app_userdata/Dark Turn (가제)/`)

## 테스트
`CLAUDE.md`의 "구현 관례" 참고.
