extends RefCounted
## 데미지 계산. 순수 함수만 둔다.


## 기본 피해 = max(1, atk * power - def). 판정 배율은 기본 피해에 곱한다.
## mult가 0이면 0(완전 패링), 그 외에는 최소 1.
static func calc(atk: int, power: float, def: int, mult: float) -> int:
	if mult <= 0.0:
		return 0
	var base := maxf(1.0, atk * power - def)
	return maxi(1, roundi(base * mult))
