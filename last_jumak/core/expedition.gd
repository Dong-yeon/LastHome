## 탐험 한 번을 끝까지 계산한다 (순수 함수).
## party: 나그네 Dictionary 배열 {id, stats{str,wis,agi,luk}, fatigue, mult, grown}
## 반환에는 결과 연출용 log가 들어간다: 사건마다 대상, 능력치, 비율, 결과, 결정적 여부, 원인 태그.
## 입력 party는 바꾸지 않고, 바뀐 나그네 상태를 heroes_after로 돌려준다.
class_name Expedition
extends RefCounted

const RETREAT_FULL := "끝까지"
const RETREAT_DYING := "사경"
const RETREAT_HALF := "절반"


static func eff(h: Dictionary, stat: String) -> float:
	return h.stats[stat] * h.mult


static func run(party: Array, ring: int, info: float, boss: bool, retreat: String,
		rng: RandomNumberGenerator, c: Dictionary) -> Dictionary:
	var heroes: Array = []
	for h in party:
		heroes.append(h.duplicate(true))
	var D := Judgment.area_difficulty(ring, info, c)
	var boss_D := Judgment.boss_difficulty(ring, info, c)
	var fmul := {}
	var dying_cnt := {}
	var injured := {}
	for h in heroes:
		fmul[h.id] = Judgment.fatigue_mult(h.fatigue, c)
		dying_cnt[h.id] = 0
	var alive: Array = heroes.duplicate()
	var log: Array = []
	# GDScript 람다는 지역 변수를 값으로 잡으므로, 바뀌는 상태는 Dictionary에 둔다
	var state := {"turned_back": false}

	var roll := func(h: Dictionary, stat: String, diff: float, kind: String) -> String:
		var pen: float = c.injured_penalty if injured.has(h.id) else 1.0
		var ratio: float = eff(h, stat) * pen * fmul[h.id] / diff
		var out := Judgment.resolve_event(ratio, dying_cnt[h.id], rng, c)
		var tags: Array = []
		if fmul[h.id] < 1.0:
			tags.append("고단함")
		if injured.has(h.id):
			tags.append("부상")
		if info < 30:
			tags.append("모르는 땅")
		match out.result:
			Judgment.RESULT_CRIT, Judgment.RESULT_SUCCESS:
				if h.grown < c.growth_cap:
					h.stats[stat] += c.growth_per_success
					h.grown += c.growth_per_success
			Judgment.RESULT_INJURY:
				injured[h.id] = true
				h.fatigue += c.fatigue_injury
			Judgment.RESULT_DYING:
				injured[h.id] = true
				dying_cnt[h.id] += 1
				h.fatigue += c.fatigue_dying
				if retreat == RETREAT_DYING:
					state.turned_back = true
			Judgment.RESULT_DEATH:
				alive.erase(h)
		log.append({"kind": kind, "hero": h.id, "stat": stat, "ratio": ratio,
			"result": out.result, "decisive": out.decisive, "tags": tags})
		return out.result

	var total: int = c.events_per_day
	var stop_at: int = total / 2 if retreat == RETREAT_HALF else total
	var done := 0
	for i in stop_at:
		if alive.is_empty() or state.turned_back:
			break
		var stat: String = Balance.STATS[rng.randi_range(0, 3)]
		var h: Dictionary
		var kind := "피격형"
		if rng.randf() < c.reactive_share:
			kind = "대응형"
			h = alive[0]
			for x in alive:
				if eff(x, stat) > eff(h, stat):
					h = x
		else:
			h = alive[rng.randi_range(0, alive.size() - 1)]
		roll.call(h, stat, D, kind)
		done += 1
	var frac := float(done) / total

	var killed := false
	if boss and not alive.is_empty() and frac >= 1.0 and not state.turned_back:
		var wins := 0
		for i in c.boss_events:
			if alive.is_empty():
				break
			var h: Dictionary = alive[0]
			for x in alive:
				if eff(x, "str") > eff(h, "str"):
					h = x
			var r: String = roll.call(h, "str", boss_D, "보스")
			if r == Judgment.RESULT_CRIT or r == Judgment.RESULT_SUCCESS:
				wins += 1
		killed = not alive.is_empty() and wins >= 2

	var dead: Array = []
	for h in heroes:
		if not alive.has(h):
			dead.append(h.id)
	var info_gain := 0.0
	if not alive.is_empty():
		var info_frac: float = 1.0 if frac >= 1.0 else maxf(c.retreat_info_floor, frac)
		info_gain = round(c.info_per_run * info_frac)
	return {
		"alive": alive.map(func(h): return h.id),
		"dead": dead,
		"wiped": alive.is_empty(),
		"frac": frac,
		"boss_killed": killed,
		"info_gain": info_gain,
		"injured": injured.keys(),
		"dying": dying_cnt,
		"heroes_after": heroes,
		"log": log,
	}


## 결과 연출에 쓸 위기 장면을 최대 max_scenes개 고른다 (기획서 5장 결과 연출).
## 우선순위: 죽음 > 사경 > 보스 > 부상. 같은 등급이면 비율이 낮은(아슬아슬했던) 순.
## 고른 장면은 원래 순서대로 돌려준다. 장면이 없으면 결과 카드만 띄운다.
static func select_scenes(log: Array, max_scenes: int = 3) -> Array:
	var rank := {"death": 0, "dying": 1, "injury": 3}
	var cands: Array = []
	for i in log.size():
		var e: Dictionary = log[i]
		var r: int = 9
		if rank.has(e.result):
			r = rank[e.result]
		if e.kind == "보스" and r > 2:
			r = 2
		if r < 9:
			cands.append({"i": i, "rank": r, "ratio": e.ratio})
	cands.sort_custom(func(a, b): return a.rank < b.rank or (a.rank == b.rank and a.ratio < b.ratio))
	var picked: Array = cands.slice(0, max_scenes).map(func(x): return x.i)
	picked.sort()
	return picked.map(func(i): return log[i])
