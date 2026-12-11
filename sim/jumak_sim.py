"""마지막 주막 — 1막 몬테카를로 시뮬레이터 (v0.4, 12/8 확정값: 설화 속 약점+준비물, 어둠 틈, 파산 분석)
(12/11: 모든 나그네 출발 급료 4, 용병 급료 10·힘 보정 +5 확정 반영)

기획서 v2 판정 공식 / 밸런스 시트 값을 그대로 쓰고,
문서에 아직 없는 규칙은 CONFIG에 '가정'으로 표시했다.
판정 함수(resolve_event)는 화면과 분리된 순수 함수다.

사용:  python jumak_sim.py            -> 기본값 + 스윕 결과 출력
"""
import random
import statistics
from dataclasses import dataclass, field
from copy import deepcopy

CONFIG = {
    # ── 판정 (시트 「판정」, 확정) ──
    "coef": 0.6, "crit_ratio": 0.3, "injury_share": 0.9,
    "death_res_base": 0.75, "death_res_step": 0.10,
    "p_min": 0.05, "p_max": 0.95, "dying_per_0_1": 0.10,
    # ── 탐험 (시트 「탐험 생존」) ──
    "events_per_day": 15,            # 1일 탐험 사건 수
    "reactive_share": 0.5,           # 가정: 대응형(최고 능력자) 비율
    "injured_penalty": 0.8,          # 가정: 탐험 중 부상자 능력치 ×0.8
    # ── 나그네 (미결: 주사위 총합) ──
    "stat_total": 40, "stat_min": 4,
    "growth_per_success": 0.15,      # 가정: 성공한 능력치 +0.15
    "growth_cap": 15,                # 가정: 1인 성장 총량
    "merc_share": 0.25, "merc_str_bonus": 5,   # 12/11 확정 (처음 +2)
    # ── 난이도 (가정: 1일 파티 전원 생존 1겹≈84%·2겹≈75%·3겹≈60%로 보정) ──
    "ring_difficulty": [7, 8, 9], "boss_mult": 1.25, "boss_events": 3,
    # ── 부상·고단함 (미결) ──
    "injury_days": 2, "dying_days": 5,
    "fatigue_per_day": 25, "fatigue_injury": 15, "fatigue_dying": 30,
    "fatigue_rest": 20, "fatigue_leave": 100, "fatigue_unpaid": 5,
    # ── 경제 (시트 「30일 사람 경제」, 12/11 확정) ──
    "start_gold": 100, "start_heroes": 4, "door_per_day": 3,
    "hire_cost": 20, "board": 3, "supply": 5,
    "base_wage": 4, "merc_wage": 10,   # 출발마다 급료: 나그네 4, 용병 10 (처음 용병만 15)
    "gold_per_survivor": 20, "ring_gold_mult": [1.0, 1.5, 2.0],
    "pacified_gold_mult": 0.6,
    "debt_limit": 200, "debt_deadline": 3,
    "roster_cap": 16, "max_parties": 3, "party_size": 4,
    # ── 정보율·유물·계승 ──
    "info_per_run": 34, "boss_info_needed": 60,
    "shards_per_boss": (1, 2),
    "inherit_shards": {"rare": 5, "epic": 10},
    "inherit_mult": {"rare": 1.20, "epic": 1.35},
    "epic_fail": 0.25,               # 가정
    "bond_visits": 2,                # 가정: 그 땅 생환 2회 이상이면 후보
    # ── 장승 (미결) ──
    "crack_limit": [5, 7, 7], "crack_repair": 2,   # 1겹 5, 2·3겹 7
    "max_days": 150,
    # ── v0.2 추가 (12/8 결정 방향, 수치는 제안) ──
    # 고단함 단계: (이상이면, 능력치 배수)
    "fatigue_stages": [(70, 0.75), (40, 0.90)],
    # 정보율에 따른 실제 난이도 배수: (이상이면, 배수)
    "info_risk": [(100, 1.00), (60, 1.05), (30, 1.15), (0, 1.30)],
    "unknown_boss_mult": 1.15,       # 보스 정체 모름(정보율 60 미만)
    # ── v0.3 하드코어 요소 (12/8, 수치는 가정) ──
    "scar_on": True, "scar_mult": 0.90, "scar_cap": 3,   # 사경 후유증
    "retreat_on": True,                                   # 후퇴 조건
    "retreat_info_floor": 0.75, "retreat_refund": 0.5,     # 후퇴 시 정보 하한, 보급품 회수율
    # ── v0.4 (12/8 검토) ──
    "weak_on": True, "weak_mult": 1.00, "weak_boss_mult": 0.90,   # 설화 속 약점 (정보율 100%)
    "rift_on": True, "rift_chance": 0.15, "rift_days": 2,          # 어둠 틈: 하루 확률, 열려 있는 날
    "weak_cost": 25,
    "rift_mult": 1.20, "rift_gold_mult": 3.0, "rift_shards": (2, 3),
    "ghost_on": True, "ghost_cap": 4, "ghost_mult": 1.10, # 전멸한 땅의 원귀
}


def fatigue_mult(f, c):
    for th, m in c["fatigue_stages"]:
        if f >= th:
            return m
    return 1.0


def info_mult(info, c):
    for th, m in c["info_risk"]:
        if info >= th:
            return m
    return c["info_risk"][-1][1]
# 겹별 계승 대상 등급 (1겹 레어, 2겹 레어 1곳, 3겹 에픽 1곳)
RING_TARGET = ["rare", "rare", "epic"]
STATS = ["str", "wis", "agi", "luk"]

BOTS = {
    # 초보: 지친 사람도 보내고, 정보 30%에 보스, 여윳돈 없이 고용
    "초보": dict(fatigue_max=85, min_ratio=0.0, boss_info=30,
               reserve=0, roster_target=12, party_min=1,
               retreat_explore="끝까지", retreat_boss="끝까지", rift="항상"),
    # 숙련: 능력/난이도 0.95 미만이면 안쪽에서 키움, 여윳돈 유지
    "숙련": dict(fatigue_max=39, min_ratio=0.95, boss_info=60,
               reserve=40, roster_target=12, party_min=2,
               retreat_explore="사경", retreat_boss="끝까지", rift="조건부", rift_ratio=0.9,
               depart_debt=0.95),
}


# ───────────────────────── 순수 판정 함수 ─────────────────────────
def outcome_probs(ratio, c):
    """시트 「판정」 한 줄과 같은 값: (압도, 성공, 부상, 사경)"""
    p = min(c["p_max"], max(c["p_min"], c["coef"] * ratio))
    crit = p * c["crit_ratio"]
    dying = (1 - p) * min(1, (1 - c["injury_share"])
                          + max(0, 1 - ratio) * 10 * c["dying_per_0_1"])
    return crit, p - crit, (1 - p) - dying, dying


def resolve_event(ratio, prior_dying, rng, c):
    """반환: (결과, 결정적 여부). 결과 = crit/success/injury/dying/death"""
    crit, succ, inj, dying = outcome_probs(ratio, c)
    r = rng.random()
    if r < crit:
        return "crit", False
    if r < crit + succ:
        return "success", False
    if r < crit + succ + inj:
        return "injury", True
    res = min(0.85, c["death_res_base"] - c["death_res_step"] * prior_dying)
    return ("dying", True) if rng.random() < res else ("death", True)


# ───────────────────────── 상태 ─────────────────────────
@dataclass
class Hero:
    stats: dict
    merc: bool = False
    fatigue: float = 0
    out_days: int = 0
    grown: float = 0
    mult: float = 1.0
    inherited: bool = False
    visits: dict = field(default_factory=dict)
    bond_cut: set = field(default_factory=set)
    scars: dict = field(default_factory=dict)   # 능력치별 후유증 수

    def eff(self, s):
        return self.stats[s] * self.mult * (0.90 ** self.scars.get(s, 0))


def make_hero(rng, c):
    total, mn = c["stat_total"], c["stat_min"]
    kind = rng.choice(["외골수", "양수겸장", "평범"])
    w = {"외골수": [6, 1, 1, 1], "양수겸장": [3, 3, 1, 1], "평범": [1, 1, 1, 1]}[kind]
    rng.shuffle(w)
    spare = total - mn * 4
    raw = [rng.gammavariate(wi, 1) for wi in w]
    s = sum(raw)
    stats = {k: mn + spare * x / s for k, x in zip(STATS, raw)}
    merc = rng.random() < c["merc_share"]
    if merc:
        stats["str"] += c["merc_str_bonus"]
    return Hero(stats, merc)


@dataclass
class Run:
    gold: float
    heroes: list
    info: list = field(default_factory=lambda: [0] * 9)
    shards: list = field(default_factory=lambda: [0] * 9)
    boss_kills: list = field(default_factory=lambda: [0] * 9)
    pacified: list = field(default_factory=lambda: [False] * 3)
    ghosts: list = field(default_factory=lambda: [0] * 9)
    rift_left: int = 0
    ledger: dict = field(default_factory=lambda: {k: 0.0 for k in
                         ["수입", "회수", "밥값", "보급품", "급료", "고용", "준비물"]})
    debt_days: int = 0
    first_debt_day: int = None
    debt_episodes: int = 0
    min_gold: float = 0
    rift_runs: int = 0
    inherited_ring: list = field(default_factory=lambda: [False] * 3)
    cracks: int = 0
    deaths: int = 0
    wipes: int = 0
    first_wipe_day: int = None
    overdue_days: int = 0
    left: int = 0


def ring_of(area):
    return area // 3


# ───────────────────────── 탐험 ─────────────────────────
def run_expedition(party, area, boss, run, rng, c, retreat="끝까지", rift_ring=None):
    """retreat: 출발 전 후퇴 조건 — 끝까지 / 사경 (누가 사경이면 귀환) / 절반 (보급 절반에서 귀환)"""
    if not c.get("retreat_on", True):
        retreat = "끝까지"
    if rift_ring is not None:          # 어둠 틈: 정보 0, 더 깊은 어둠
        ring = rift_ring
        D = c["ring_difficulty"][ring] * c["rift_mult"] * info_mult(0, c)
        boss_D = D
        boss = False
    else:
        ring = ring_of(area)
        D = c["ring_difficulty"][ring] * info_mult(run.info[area], c)
        boss_D = D * c["boss_mult"] * (c["unknown_boss_mult"] if run.info[area] < 60 else 1.0)
        if c.get("weak_on", True) and run.info[area] >= 100 and boss:   # 설화 속 약점
            D *= c["weak_mult"]
            boss_D *= c["weak_boss_mult"]
            run.gold -= c.get("weak_cost", 0)     # 약점을 쓰려면 준비물이 든다
            run.ledger["준비물"] += c.get("weak_cost", 0)
    fmul = {id(h): fatigue_mult(h.fatigue, c) for h in party}
    alive = list(party)
    dying_cnt = {id(h): 0 for h in party}
    injured = set()
    turned_back = [False]

    def roll(h, stat, diff):
        pen = c["injured_penalty"] if id(h) in injured else 1.0
        ratio = h.eff(stat) * pen * fmul[id(h)] / diff
        res, _ = resolve_event(ratio, dying_cnt[id(h)], rng, c)
        if res in ("crit", "success"):
            if h.grown < c["growth_cap"]:
                h.stats[stat] += c["growth_per_success"]
                h.grown += c["growth_per_success"]
        elif res == "injury":
            injured.add(id(h)); h.fatigue += c["fatigue_injury"]
        elif res == "dying":
            injured.add(id(h)); dying_cnt[id(h)] += 1
            h.fatigue += c["fatigue_dying"]
            if c.get("scar_on", True) and sum(h.scars.values()) < c["scar_cap"]:
                h.scars[stat] = h.scars.get(stat, 0) + 1     # 사경 후유증
            if retreat == "사경":
                turned_back[0] = True
        elif res == "death":
            alive.remove(h)
        return res

    # 원귀: 이 땅에서 전멸한 이들이 먼저 길을 막는다
    if c.get("ghost_on", True) and rift_ring is None:
        for _ in range(run.ghosts[area]):
            if not alive:
                break
            h = max(alive, key=lambda x: x.eff("wis"))
            if roll(h, "wis", D * c["ghost_mult"]) in ("crit", "success"):
                run.ghosts[area] -= 1

    total = c["events_per_day"]
    stop_at = total // 2 if retreat == "절반" else total
    done = 0
    for _ in range(stop_at):
        if not alive or turned_back[0]:
            break
        stat = rng.choice(STATS)
        if rng.random() < c["reactive_share"]:
            h = max(alive, key=lambda x: x.eff(stat))
        else:
            h = rng.choice(alive)
        roll(h, stat, D)
        done += 1
    frac = done / total

    killed = False
    if boss and alive and frac >= 1.0 and not turned_back[0]:
        wins = 0
        for _ in range(c["boss_events"]):
            if not alive:
                break
            h = max(alive, key=lambda x: x.eff("str"))
            if roll(h, "str", boss_D) in ("crit", "success"):
                wins += 1
        killed = alive and wins >= 2

    # 결과 정리
    dead = [h for h in party if h not in alive]
    for h in dead:
        run.heroes.remove(h)
    run.deaths += len(dead)
    run.cracks += len(dead)
    for h in alive:
        h.fatigue += c["fatigue_per_day"] * max(0.5, frac)
        if dying_cnt[id(h)]:
            h.out_days = max(h.out_days, c["dying_days"])
        elif id(h) in injured:
            h.out_days = max(h.out_days, c["injury_days"])
        if frac >= 0.5 and rift_ring is None:
            h.visits[area] = h.visits.get(area, 0) + 1
    if not alive:
        run.wipes += 1
        if c.get("ghost_on", True) and rift_ring is None:
            run.ghosts[area] = min(c["ghost_cap"], run.ghosts[area] + len(dead))
        return 0, len(dead)
    if frac < 1:   # 일찍 돌아오면 남은 보급품 일부를 되찾는다
        rf = c.get("retreat_refund", 0) * (1 - frac) * c["supply"] * len(party)
        run.gold += rf
        run.ledger["회수"] += rf
    if rift_ring is not None:
        gold = c["gold_per_survivor"] * len(alive) * c["ring_gold_mult"][ring] * c["rift_gold_mult"] * frac
        if frac >= 1.0:
            run.shards[target_area(run, ring)] += rng.randint(*c["rift_shards"])
        run.rift_runs += 1
        return gold, len(dead)
    info_frac = max(c.get("retreat_info_floor", 0), frac) if frac < 1 else 1.0
    run.info[area] = min(100, run.info[area] + round(c["info_per_run"] * info_frac))
    mult = c["pacified_gold_mult"] if run.pacified[ring] else c["ring_gold_mult"][ring]
    gold = c["gold_per_survivor"] * len(alive) * mult * frac
    if killed:
        run.boss_kills[area] += 1
        run.shards[area] += rng.randint(*c["shards_per_boss"])
    return gold, len(dead)


# ───────────────────────── 하루 ─────────────────────────
def frontier(run):
    for r in range(3):
        if not run.pacified[r]:
            return r
    return None


def party_ratio(party, area, c, info=100):
    D = c["ring_difficulty"][ring_of(area)] * info_mult(info, c)
    return statistics.mean(max(h.stats.values()) * h.mult * fatigue_mult(h.fatigue, c)
                           for h in party) / D


def target_area(run, ring):
    """그 겹에서 계승 대상 땅 = 첫 번째 땅(가정)"""
    return ring * 3


def choose_area(run, party, bot, c):
    fr = frontier(run)
    areas = []
    # 계승용 보스
    tgt = target_area(run, fr)
    if (not run.inherited_ring[fr]
            and run.info[tgt] >= bot["boss_info"]
            and run.shards[tgt] < c["inherit_shards"][RING_TARGET[fr]]):
        areas.append((tgt, True))
    # 정보율 미달 땅
    for a in range(fr * 3, fr * 3 + 3):
        if run.info[a] < 100:
            areas.append((a, False))
    # 평정 조건 '보스 1회'
    if sum(run.boss_kills[fr * 3:fr * 3 + 3]) == 0 and run.info[tgt] >= bot["boss_info"]:
        areas.append((tgt, True))
    if not areas:
        areas.append((tgt, True))
    area, boss = areas[0]
    if party_ratio(party, area, c, run.info[area]) < bot["min_ratio"] and fr > 0:
        # 숙련 봇: 안쪽 평정 땅에서 키움
        return (fr - 1) * 3 + 1, False
    return area, boss


def try_inherit(run, rng, c):
    for r in range(3):
        if run.inherited_ring[r]:
            continue
        a = target_area(run, r)
        grade = RING_TARGET[r]
        need = c["inherit_shards"][grade]
        if run.shards[a] < need:
            continue
        cands = [h for h in run.heroes if not h.inherited and a not in h.bond_cut
                 and h.visits.get(a, 0) >= c["bond_visits"] and h.out_days == 0]
        if not cands:
            continue
        h = max(cands, key=lambda x: max(x.stats.values()))
        if grade == "epic" and rng.random() < c["epic_fail"]:
            h.bond_cut.add(a)           # 인연 끊김, 유물은 남음
            continue
        run.shards[a] -= need
        h.inherited, h.mult = True, c["inherit_mult"][grade]
        run.inherited_ring[r] = True
        run.cracks = max(0, run.cracks - c["crack_repair"])


def check_pacify(run, c):
    for r in range(3):
        if run.pacified[r]:
            continue
        rng_a = range(r * 3, r * 3 + 3)
        if (all(run.info[a] >= 100 for a in rng_a)
                and sum(run.boss_kills[a] for a in rng_a) >= 1
                and run.inherited_ring[r]):
            run.pacified[r] = True
            if c.get("crack_reset_on_pacify", True):
                run.cracks = 0          # 새 장승을 박는다 = 가장 바깥 장승이 바뀐다
        else:
            break


def simulate(c, bot, seed):
    rng = random.Random(seed)
    run = Run(gold=c["start_gold"], heroes=[make_hero(rng, c) for _ in range(c["start_heroes"])])
    first_loss_day = None
    for day in range(1, c["max_days"] + 1):
        # 1) 문 앞 나그네
        if day > 1:
            for _ in range(c["door_per_day"]):
                short = len(run.heroes) < bot.get("hire_in_debt_below", c["party_size"])
                floor = -c["debt_limit"] * 0.5 if short else bot["reserve"]
                if (len(run.heroes) < min(bot["roster_target"], c["roster_cap"])
                        and run.gold - c["hire_cost"] >= floor):
                    run.gold -= c["hire_cost"]
                    run.ledger["고용"] += c["hire_cost"]
                    run.heroes.append(make_hero(rng, c))
        # 2) 출발
        ready = [h for h in run.heroes if h.out_days == 0 and h.fatigue <= bot["fatigue_max"]]
        ready.sort(key=lambda h: -max(h.stats.values()) * h.mult)
        parties = []
        while ready and len(parties) < c["max_parties"]:
            p = ready[:c["party_size"]]
            if len(p) < min(bot["party_min"], len(run.heroes)):
                break
            ready = ready[c["party_size"]:]
            cost = len(p) * c["supply"] + sum(c["merc_wage"] if h.merc else c["base_wage"] for h in p)
            if run.gold - cost < -c["debt_limit"] * bot.get("depart_debt", 0.5):
                break
            run.gold -= cost
            run.ledger["보급품"] += len(p) * c["supply"]
            run.ledger["급료"] += cost - len(p) * c["supply"]
            parties.append(p)
        out = {id(h) for p in parties for h in p}
        gold_in = 0
        if c.get("rift_on", True):
            if run.rift_left == 0 and rng.random() < c["rift_chance"]:
                run.rift_left = c["rift_days"]
        rift_used = False
        for p in parties:
            fr = frontier(run)
            go_rift = (run.rift_left > 0 and not rift_used and fr is not None
                       and bot.get("rift") != "안 감"
                       and (bot.get("rift") == "항상" or
                            party_ratio(p, fr * 3, c, 0) * 1 / c["rift_mult"] >= bot.get("rift_ratio", 1.0)))
            if go_rift:
                rift_used = True
                run.rift_left = 0
                g, d = run_expedition(p, fr * 3, False, run, rng, c, bot["retreat_explore"], rift_ring=fr)
                gold_in += g
                if d and first_loss_day is None:
                    first_loss_day = day
                if not any(h in run.heroes for h in p) and run.first_wipe_day is None:
                    run.first_wipe_day = day
                continue
            area, boss = choose_area(run, p, bot, c)
            rt = bot["retreat_boss"] if boss else bot["retreat_explore"]
            g, d = run_expedition(p, area, boss, run, rng, c, rt)
            gold_in += g
            if d and first_loss_day is None:
                first_loss_day = day
            if not any(h in run.heroes for h in p) and run.first_wipe_day is None:
                run.first_wipe_day = day
        run.gold += gold_in
        run.ledger["수입"] += gold_in
        run.rift_left = max(0, run.rift_left - 1)
        # 3) 밥값과 휴식
        home = [h for h in run.heroes if id(h) not in out]
        run.gold -= c["board"] * len(home)
        run.ledger["밥값"] += c["board"] * len(home)
        if run.gold < 0:
            run.debt_days += 1
            if run.first_debt_day is None:
                run.first_debt_day = day
            if getattr(run, "_was_pos", True):
                run.debt_episodes += 1
            run._was_pos = False
        else:
            run._was_pos = True
        run.min_gold = min(run.min_gold, run.gold)
        for h in home:
            h.fatigue = max(0, h.fatigue - c["fatigue_rest"])
            if run.gold < 0:
                h.fatigue += c["fatigue_unpaid"]
        for h in run.heroes:
            h.out_days = max(0, h.out_days - 1)
        # 4) 떠남 (봇은 '보내준다'를 고름)
        leaving = [h for h in run.heroes if h.fatigue >= c["fatigue_leave"]]
        for h in leaving:
            run.heroes.remove(h)
            run.left += 1
        # 5) 계승·평정
        try_inherit(run, rng, c)
        check_pacify(run, c)
        # 6) 실패 판정
        lim = c["crack_limit"]
        if isinstance(lim, (list, tuple)):
            fr = frontier(run)
            lim = lim[fr if fr is not None else 2]
        if run.cracks >= lim:
            return dict(result="장승 붕괴", day=day, run=run, first_loss=first_loss_day)
        if run.gold < -c["debt_limit"]:
            run.overdue_days += 1
            if run.overdue_days > c["debt_deadline"]:
                return dict(result="파산", day=day, run=run, first_loss=first_loss_day)
        else:
            run.overdue_days = 0
        if not run.heroes and run.gold < c["hire_cost"]:
            return dict(result="인원 소멸", day=day, run=run, first_loss=first_loss_day)
        if all(run.pacified):
            return dict(result="엔딩", day=day, run=run, first_loss=first_loss_day)
    return dict(result="정체", day=c["max_days"], run=run, first_loss=first_loss_day)


# ───────────────────────── 집계 ─────────────────────────
def pct(xs, q):
    xs = sorted(xs)
    return xs[min(len(xs) - 1, int(q * len(xs)))] if xs else None


def summarize(c, bot_name, n=1000, seed0=0):
    bot = BOTS[bot_name]
    res = [simulate(c, bot, seed0 + i) for i in range(n)]
    out = {}
    for k in ["엔딩", "장승 붕괴", "파산", "인원 소멸", "정체"]:
        out[k] = sum(r["result"] == k for r in res) / n
    fails = [r for r in res if r["result"] in ("장승 붕괴", "파산", "인원 소멸")]
    ends = [r["day"] for r in res if r["result"] == "엔딩"]
    out["14일 안 실패"] = sum(r["day"] <= 14 for r in fails) / n
    out["실패일 중앙값"] = pct([r["day"] for r in fails], 0.5)
    out["엔딩일 p25/p50/p75"] = (pct(ends, .25), pct(ends, .5), pct(ends, .75))
    chain = [r for r in fails if r["run"].first_wipe_day and r["day"] - r["run"].first_wipe_day <= 5]
    out["실패 중 연쇄(첫 전멸 후 5일 내)"] = len(chain) / len(fails) if fails else 0
    out["평균 사망"] = statistics.mean(r["run"].deaths for r in res)
    return out


def fmt(o):
    def f(v):
        if isinstance(v, float):
            return f"{v:.0%}" if v <= 1 else f"{v:.1f}"
        return str(v)
    return " | ".join(f"{k} {f(v)}" for k, v in o.items())


if __name__ == "__main__":
    for b in BOTS:
        print(f"[기본값] {b}: {fmt(summarize(CONFIG, b))}")
