# zzemal_game 저장소 안내

이 저장소에는 서로 별개인 게임 프로젝트 두 개가 있다. 작업할 프로젝트의 규칙 문서를 먼저 읽는다.

- `zzemal_darkturn/` — 다크 판타지 2.5D 액션 턴제(Godot 4 + GDScript). 기준 문서는 `zzemal_darkturn/CLAUDE.md`와 `AGENTS.md`. 기록은 `zzemal_darkturn/docs/`.
- `zzemal_defense/` — 인디 디펜스 게임(Vite + TypeScript + Electron). 기획·기록은 Obsidian 보관함 `~/Documents/treasure/treasure/03-Projects/인디 디펜스 게임/`에 있고, 규칙은 보관함 `AGENTS.md`의 "인디 디펜스 게임 프로젝트" 절을 따른다.

두 프로젝트는 코드·데이터·규칙을 공유하지 않는다. 한쪽 작업 중에 다른 쪽 파일을 고치지 않는다.

## 공통
- 한국어로 답한다.
- 테스트: 다크턴은 `bash zzemal_darkturn/tests/run_all.sh`(또는 `/test`). 다크턴 코드·데이터를 커밋하면 pre-commit 훅이 같은 테스트를 돌린다.
- 커밋 메시지: `[카테고리] 프로젝트: 변경 내용` (예: `[feat] 다크턴: 적 행동 예고 되살리기`, `[fix] 디펜스: 챕터 저장 오류`). 카테고리는 feat·fix·balance·docs·refactor·test·chore·revert.
- **브랜치: main에서만 커밋한다.** 새 브랜치를 만들지 않고, 작업이 끝나면 main에 커밋해 push한다(2026-12-12 사용자 지시). 로컬 pre-commit 훅이 main이 아닌 브랜치의 커밋을 막는다. 예외: 예약된 야간 자율 개선 작업은 그 작업 지시대로 `claude/nightly-*` 브랜치와 PR을 쓴다.
- push, 원격 브랜치 삭제처럼 저장소 밖으로 나가는 작업은 먼저 묻는다.
