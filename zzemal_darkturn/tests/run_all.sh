#!/bin/bash
# 다크턴 headless 테스트 묶음: 컴파일 확인 → 로직 단위 → 진행 규칙.
# 실행: bash tests/run_all.sh (어느 폴더에서 실행해도 된다)
# 하나라도 실패하면 1로 끝난다. 창이 필요한 스모크(smoke_game·smoke_hub)는 포함하지 않는다.
set -u
cd "$(dirname "$0")/.." || exit 1

if ! command -v godot >/dev/null 2>&1; then
	echo "godot 명령을 찾을 수 없습니다 (brew install --cask godot)." >&2
	exit 1
fi

failed=0
for t in check_scripts run_tests flow_tests; do
	out=$(godot --headless --path . -s "res://tests/$t.gd" 2>&1)
	code=$?
	summary=$(printf '%s\n' "$out" | grep -E "checked|checks|FAIL" | tail -5)
	if [ "$code" -eq 0 ]; then
		echo "✓ $t — $summary"
	else
		echo "✗ $t (exit $code)"
		printf '%s\n' "$out" | grep -vE "^Godot Engine|ObjectDB instances|object.cpp" | tail -30
		failed=1
	fi
done
exit $failed
