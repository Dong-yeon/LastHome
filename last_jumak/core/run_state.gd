## 한 회차의 상태와 하루 진행. 화면과 분리돼 있고, 플레이어 결정(plan)을 받아 하루를 계산한다.
## 하루 순서: 고용 → 출발(보급품·급료) → 탐험 → 수입 → 밥값·휴식 → 부상 회복 → 떠남 → 계승·평정 → 실패 판정
class_name RunState
extends RefCounted

var c: Dictionary
var rng := RandomNumberGenerator.new()
var day := 0
var gold := 0.0
var heroes: Array = []
var next_id := 0
var info: Array = []
var shards: Array = []
var boss_kills: Array = []
var pacified: Array = [false, false, false]
var inherited_ring: Array = [false, false, false]
var cracks := 0
var deaths := 0
var overdue_days := 0
var door: Array = []           # 오늘 문 앞의 나그네 셋
var result := ""               # "" 진행 중, 엔딩 / 장승 붕괴 / 파산 / 인원 소멸
var journal: Array = []        # 장부 (템플릿 문장, 프로토타입)
var ledger := {"수입": 0.0, "회수": 0.0, "밥값": 0.0, "보급품": 0.0, "급료": 0.0, "고용": 0.0}
var last_expeditions: Array = []


func _init(seed: int, cfg: Dictionary = Balance.CFG) -> void:
	c = cfg
	rng.seed = seed
	gold = c.start_gold
	for i in 9:
		info.append(0.0); shards.append(0); boss_kills.append(0)
	for i in c.start_heroes:
		heroes.append(_new_hero())


func _new_hero() -> Dictionary:
	var h := HeroGen.make_hero(next_id, rng, c)
	next_id += 1
	return h


func frontier() -> int:
	for r in c.proto_rings:
		if not pacified[r]:
			return r
	return -1


func target_area(ring: int) -> int:
	return ring * 3


func find_hero(id: int) -> Dictionary:
	for h in heroes:
		if h.id == id:
			return h
	return {}


## 아침: 문 앞에 나그네 셋 (첫날은 없음)
func open_door() -> void:
	door = []
	if day > 0:
		for i in c.door_per_day:
			door.append(_new_hero())


## plan = {"hire": [door 인덱스], "parties": [{"ids": [...], "area": int, "boss": bool, "retreat": String}]}
func advance(plan: Dictionary) -> void:
	day += 1
	last_expeditions = []
	# 1) 고용
	for idx in plan.get("hire", []):
		if heroes.size() >= c.roster_cap:
			break
		gold -= c.hire_cost
		ledger["고용"] += c.hire_cost
		heroes.append(door[idx])
	# 2) 출발
	var out_ids := {}
	var gold_in := 0.0
	for p in plan.get("parties", []):
		var party: Array = []
		for id in p.ids:
			party.append(find_hero(id))
		var wage := 0.0
		for h in party:
			wage += c.merc_wage if h.merc else c.base_wage
		gold -= party.size() * c.supply + wage
		ledger["보급품"] += party.size() * c.supply
		ledger["급료"] += wage
		for h in party:
			out_ids[h.id] = true
		gold_in += _expedition(party, p.area, p.boss, p.retreat)
	gold += gold_in
	ledger["수입"] += gold_in
	# 3) 밥값과 휴식
	var home: Array = heroes.filter(func(h): return not out_ids.has(h.id))
	gold -= c.board * home.size()
	ledger["밥값"] += c.board * home.size()
	for h in home:
		h.fatigue = maxf(0.0, h.fatigue - c.fatigue_rest)
		if gold < 0:
			h.fatigue += c.fatigue_unpaid
	for h in heroes:
		h.out_days = maxi(0, h.out_days - 1)
	# 4) 떠남 (프로토타입: 보내준다)
	for h in heroes.duplicate():
		if h.fatigue >= c.fatigue_leave:
			heroes.erase(h)
			journal.append("%d일, 「%s」 나그네가 떠났다" % [day, h.temperament])
	# 5) 계승·평정
	_try_inherit()
	_check_pacify()
	# 6) 실패 판정
	var lim: int = c.crack_limit[maxi(0, frontier())]
	if cracks >= lim:
		result = "장승 붕괴"
	elif gold < -c.debt_limit:
		overdue_days += 1
		if overdue_days > c.debt_deadline:
			result = "파산"
	else:
		overdue_days = 0
	if result == "" and heroes.is_empty() and gold < c.hire_cost:
		result = "인원 소멸"
	if result == "" and frontier() == -1:
		result = "엔딩"


func _expedition(party: Array, area: int, boss: bool, retreat: String) -> float:
	var ring := area / 3
	var r := Expedition.run(party, ring, info[area], boss, retreat, rng, c)
	last_expeditions.append({"area": area, "boss": boss, "retreat": retreat, "res": r})
	# 나그네 상태 반영
	for after in r.heroes_after:
		var h := find_hero(after.id)
		h.stats = after.stats
		h.grown = after.grown
		h.fatigue = after.fatigue
	for id in r.dead:
		var h := find_hero(id)
		heroes.erase(h)
		deaths += 1
		cracks += 1
		journal.append("%d일, 「%s」 나그네가 돌아오지 못했다" % [day, h.temperament])
	if r.wiped:
		return 0.0
	for id in r.alive:
		var h := find_hero(id)
		h.fatigue += c.fatigue_per_day * maxf(0.5, r.frac)
		if r.dying[id] > 0:
			h.out_days = maxi(h.out_days, c.dying_days)
		elif r.injured.has(id):
			h.out_days = maxi(h.out_days, c.injury_days)
		if r.frac >= 0.5:
			h.visits[area] = h.visits.get(area, 0) + 1
	# 겪으면 드러난다: 살아남은 사람이 시험받은 능력치
	for e in r.log:
		if r.alive.has(e.hero):
			var h := find_hero(e.hero)
			if not h.known.has(e.stat):
				h.known[e.stat] = HeroGen.tier(h.stats[e.stat], c)
	if r.frac < 1.0:
		var rf: float = c.retreat_refund * (1.0 - r.frac) * c.supply * party.size()
		gold += rf
		ledger["회수"] += rf
	info[area] = minf(100.0, info[area] + r.info_gain)
	var mult: float = c.pacified_gold_mult if pacified[ring] else c.ring_gold_mult[ring]
	if r.boss_killed:
		boss_kills[area] += 1
		shards[area] += rng.randi_range(c.shards_min, c.shards_max)
	return c.gold_per_survivor * r.alive.size() * mult * r.frac


func _try_inherit() -> void:
	for ring in c.proto_rings:
		if inherited_ring[ring]:
			continue
		var a := target_area(ring)
		if shards[a] < c.inherit_shards:
			continue
		var best := {}
		for h in heroes:
			if h.inherited or h.out_days > 0 or h.visits.get(a, 0) < c.bond_visits:
				continue
			if best.is_empty() or _max_stat(h) > _max_stat(best):
				best = h
		if best.is_empty():
			continue
		shards[a] -= c.inherit_shards
		best.inherited = true
		best.mult = c.inherit_mult
		inherited_ring[ring] = true
		cracks = maxi(0, cracks - c.crack_repair)
		journal.append("%d일, 「%s」 나그네가 설화를 이었다" % [day, best.temperament])


func _check_pacify() -> void:
	for ring in c.proto_rings:
		if pacified[ring]:
			continue
		var ok: bool = inherited_ring[ring]
		var kills := 0
		for a in range(ring * 3, ring * 3 + 3):
			if info[a] < 100.0:
				ok = false
			kills += boss_kills[a]
		if ok and kills >= 1:
			pacified[ring] = true
			cracks = 0
			journal.append("%d일, 장승을 박았다" % day)
		break


static func _max_stat(h: Dictionary) -> float:
	var m := 0.0
	for s in Balance.STATS:
		m = maxf(m, h.stats[s] * h.mult)
	return m
