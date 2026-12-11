---
description: 다크턴 headless 테스트(컴파일·로직·진행 규칙)를 돌리고 결과를 요약한다
---
`bash zzemal_darkturn/tests/run_all.sh`를 저장소 루트(`~/Desktop/program/zzemal_game`)에서 실행한다.

- 모두 통과하면 세 줄 요약만 보고한다.
- 실패하면 실패한 테스트 이름과 출력의 핵심 줄을 보여 주고, 원인으로 보이는 파일을 짚는다. 사용자가 고치라고 하기 전에는 코드를 고치지 않는다.
- 창이 필요한 스모크 테스트(`smoke_game`, `smoke_hub`)는 사용자가 따로 요청할 때만 돌린다(명령은 `zzemal_darkturn/CLAUDE.md` "구현 관례").
