## 테스트용 자동 플레이어 (Python 시뮬레이터의 '숙련' 봇과 같은 규칙).
## 실제 게임에서는 플레이어가 plan을 만든다. 봇은 밸런스 대조와 콘솔 실행에만 쓴다.
class_name Bot
extends RefCounted

const SKILLED := {"fatigue_max": 39.0, "boss_info": 60.0, "reserve": 40.0,
	"roster_target": 12, "party_min": 2, "depart_debt": 0.95,
	"retreat_explore": "사경", "retreat_boss": "끝까지"}


static func make_plan(s: RunState, b: Dictionary = SKILLED) -> Dictionary:
	var c: Dictionary = s.c
	var plan := {"hire": [], "parties": []}
	var roster := s.heroes.size()
	var gold := s.gold
	for i in s.door.size():
		var short: bool = roster < c.party_size
		var floor_gold: float = -c.debt_limit * 0.5 if short else b.reserve
		if roster < mini(b.roster_target, c.roster_cap) and gold - c.hire_cost >= floor_gold:
			plan.hire.append(i)
			gold -= c.hire_cost
			roster += 1
	# 고용될 사람을 포함해 출발 후보 (Python과 같은 순서: 고용 후 출발)
	var pool: Array = s.heroes.duplicate()
	for i in plan.hire:
		pool.append(s.door[i])
	var ready: Array = pool.filter(func(h): return h.out_days == 0 and h.fatigue <= b.fatigue_max)
	ready.sort_custom(func(x, y): return RunState._max_stat(x) > RunState._max_stat(y))
	var sim_info: Array = s.info.duplicate()
	while not ready.is_empty() and plan.parties.size() < c.max_parties:
		var p: Array = ready.slice(0, c.party_size)
		if p.size() < mini(b.party_min, pool.size()):
			break
		ready = ready.slice(c.party_size)
		var cost: float = p.size() * c.supply
		for h in p:
			cost += c.merc_wage if h.merc else c.base_wage
		if gold - cost < -c.debt_limit * b.depart_debt:
			break
		gold -= cost
		var choice := choose_area(s, b)
		plan.parties.append({"ids": p.map(func(h): return h.id), "area": choice[0], "boss": choice[1],
			"retreat": b.retreat_boss if choice[1] else b.retreat_explore})
	return plan


static func choose_area(s: RunState, b: Dictionary) -> Array:
	var c: Dictionary = s.c
	var fr := s.frontier()
	var tgt := s.target_area(fr)
	if not s.inherited_ring[fr] and s.info[tgt] >= b.boss_info and s.shards[tgt] < c.inherit_shards:
		return [tgt, true]
	for a in range(fr * 3, fr * 3 + 3):
		if s.info[a] < 100.0:
			return [a, false]
	return [tgt, true]
