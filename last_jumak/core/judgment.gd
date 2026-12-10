## 판정 순수 함수. 화면·노드·저장과 무관하다.
## 예상 생존률 계산, 결과 연출, 밸런스 검증이 모두 이 코드를 쓴다.
class_name Judgment
extends RefCounted

const RESULT_CRIT := "crit"
const RESULT_SUCCESS := "success"
const RESULT_INJURY := "injury"
const RESULT_DYING := "dying"
const RESULT_DEATH := "death"


## 시트 「판정」 한 줄과 같은 값: [압도, 성공, 부상, 사경]
static func outcome_probs(ratio: float, c: Dictionary) -> Array:
	var p: float = clampf(c.coef * ratio, c.p_min, c.p_max)
	var crit: float = p * c.crit_ratio
	var dying: float = (1.0 - p) * minf(1.0, (1.0 - c.injury_share) + maxf(0.0, 1.0 - ratio) * 10.0 * c.dying_per_0_1)
	return [crit, p - crit, (1.0 - p) - dying, dying]


## 사건 하나를 판정한다. rng를 받아 같은 시드면 같은 결과가 나온다.
## 반환: {result, decisive, roll(성공 확률 대비 보여줄 값)}
static func resolve_event(ratio: float, prior_dying: int, rng: RandomNumberGenerator, c: Dictionary) -> Dictionary:
	var pr := outcome_probs(ratio, c)
	var r := rng.randf()
	if r < pr[0]:
		return {"result": RESULT_CRIT, "decisive": false}
	if r < pr[0] + pr[1]:
		return {"result": RESULT_SUCCESS, "decisive": false}
	if r < pr[0] + pr[1] + pr[2]:
		return {"result": RESULT_INJURY, "decisive": true}
	var res: float = minf(c.death_res_cap, c.death_res_base - c.death_res_step * prior_dying)
	if rng.randf() < res:
		return {"result": RESULT_DYING, "decisive": true}
	return {"result": RESULT_DEATH, "decisive": true}


static func fatigue_mult(fatigue: float, c: Dictionary) -> float:
	for stage in c.fatigue_stages:
		if fatigue >= stage[0]:
			return stage[1]
	return 1.0


static func info_mult(info: float, c: Dictionary) -> float:
	for stage in c.info_risk:
		if info >= stage[0]:
			return stage[1]
	return c.info_risk[-1][1]


## 땅의 실제 난이도 (정보율 위험 반영)
static func area_difficulty(ring: int, info: float, c: Dictionary) -> float:
	var base: float = c.ring_difficulty[ring]
	return base * info_mult(info, c)


static func boss_difficulty(ring: int, info: float, c: Dictionary) -> float:
	var d: float = area_difficulty(ring, info, c) * c.boss_mult
	if info < 60:
		d *= c.unknown_boss_mult
	return d
