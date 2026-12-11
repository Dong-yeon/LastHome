"""(제안) 주막에 남기는 수련 + 장승 습격 '남길 사람' 검토용 프로브. 12/11.

jumak_sim.py는 고치지 않는다. simulate 소스를 읽어 세 곳에 훅을 끼운 사본을 돌린다.
모든 새 규칙은 CONFIG 키로 켜고 끄며, 끄면 기존 결과와 같아야 한다 (check_identity).

규칙 (모두 제안, 수치 미확정)
  수련: 출발할 수 있는 나그네를 그날 주막에 남긴다.
        - 그날 탐험 몫(골드·정보·출전 성장)을 포기한다. 밥값은 그대로 낸다.
        - 쉬지 못한다: 고단함 회복이 train_rest (기본 0, 원래 휴식 20)
        - 가장 높은 능력치가 train_gain 만큼 오른다. 성장 총량 상한(growth_cap) 안에서만.
        - train_fee: 수련 1회 골드 (기본 0)
  습격: 금이 한도-1 에 닿으면 다음 출발 때 한 번 발동 (금이 한도-1 아래로 내려가면 다시 장전)
        - 봇은 raid_keep 명(힘 높은 순)을 주막에 남긴다. 그날 출전하지 않는다.
        - 판정은 출발 순간 1회: 남긴 사람 중 힘이 가장 센 사람, 그 겹 난이도 x raid_mult
        - 막으면 금 raid_repair 메움, 못 막으면 남긴 사람 전원 부상(죽지 않음)
        - 아무도 안 남기면 메움도 부상도 없이 지나간다
        - train_guard=True면 남긴 사람도 수련 몫을 받는다
"""
import inspect, os, sys, statistics
from copy import deepcopy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import jumak_sim as J
import proto_harness as P

NEW = dict(train_on=False, train_k=0, train_leftover=False, train_gain=0.6,
           train_rest=0, train_fee=0, train_guard=False,
           raid_on=False, raid_keep=1, raid_mult=1.0, raid_repair=1)


def _lim(run, c):
    lim = c["crack_limit"]
    if isinstance(lim, (list, tuple)):
        fr = J.frontier(run)
        lim = lim[fr if fr is not None else 2]
    return lim


def _grow(h, c):
    s = max(h.stats, key=h.stats.get)
    g = min(c["train_gain"], max(0, c["growth_cap"] - h.grown))
    h.stats[s] += g
    h.grown += g
    return g


def pre_depart(run, ready, bot, c, rng):
    """출발 전: 습격 남길 사람, 수련 남길 사람을 ready에서 뺀다."""
    run._trainees = []
    run._guards = []
    lim = _lim(run, c)
    if c["raid_on"]:
        if run.cracks < lim - 1:
            run._raid_armed = True
        elif getattr(run, "_raid_armed", True):
            run._raid_armed = False
            run.raids += 1
            k = bot.get("raid_keep", c["raid_keep"])
            guards = sorted(ready, key=lambda h: -h.eff("str"))[:k]
            for h in guards:
                ready.remove(h)
            run._guards = guards
            if guards:
                g = max(guards, key=lambda h: h.eff("str"))
                fr = J.frontier(run)
                D = c["ring_difficulty"][fr if fr is not None else 2] * c["raid_mult"]
                ratio = g.eff("str") * J.fatigue_mult(g.fatigue, c) / D
                res, _ = J.resolve_event(ratio, 0, rng, c)
                if res in ("crit", "success"):
                    run.cracks = max(0, run.cracks - c["raid_repair"])
                    run.raid_held += 1
                else:
                    for h in guards:
                        h.out_days = max(h.out_days, c["injury_days"])
                        h.fatigue += c["fatigue_injury"]
                    run.raid_hurt += 1
            if c["train_on"] and c["train_guard"]:
                run._trainees += [h for h in guards if h.out_days == 0]
    if c["train_on"] and c["train_k"] > 0 and len(ready) > c["party_size"]:
        cands = sorted(ready, key=lambda h: max(h.stats.values()))
        cands = [h for h in cands if h.grown < c["growth_cap"]][:c["train_k"]]
        for h in cands:
            ready.remove(h)
        run._trainees += cands


def after_parties(run, ready, c):
    """파티에 못 낀 출발 가능 인원도 수련 (train_leftover)."""
    if c["train_on"] and c["train_leftover"]:
        run._trainees += [h for h in ready if h.grown < c["growth_cap"]]


def after_rest(run, c):
    for h in run._trainees:
        if h not in run.heroes:
            continue
        run.train_gain += _grow(h, c)
        run.trains += 1
        run.gold -= c["train_fee"]
        # 쉬지 못한다: 방금 받은 휴식을 되돌리고 train_rest만 인정
        h.fatigue += c["fatigue_rest"] - c["train_rest"]


def _build():
    src = inspect.getsource(J._orig_simulate if hasattr(J, "_orig_simulate") else P._orig_sim)
    a = "        ready.sort(key=lambda h: -max(h.stats.values()) * h.mult)\n"
    b = "        out = {id(h) for p in parties for h in p}\n"
    d = "        for h in run.heroes:\n            h.out_days = max(0, h.out_days - 1)\n"
    for s in (a, b, d):
        assert src.count(s) == 1, s
    src = src.replace(a, a + "        _TR.pre_depart(run, ready, bot, c, rng)\n")
    src = src.replace(b, "        _TR.after_parties(run, ready, c)\n" + b)
    src = src.replace(d, "        _TR.after_rest(run, c)\n" + d)
    src = src.replace("    run = Run(", "    run = Run(").replace(
        "    first_loss_day = None\n",
        "    first_loss_day = None\n    run.raids = run.raid_held = run.raid_hurt = run.trains = 0\n"
        "    run.train_gain = 0.0\n    run._trainees = []\n", 1)
    ns = J.__dict__
    ns["_TR"] = sys.modules[__name__]
    code = compile(src.replace("def simulate(", "def simulate_tr("), "jumak_sim_tr", "exec")
    exec(code, ns)
    return ns["simulate_tr"]


SIM = _build()


def cfg(full=False, **kw):
    c = deepcopy(J.CONFIG) if full else P.proto_cfg()
    if full:
        c.update(debt_limit=150)   # 확정 외상 한도 150 (CONFIG 200은 불일치 상태)
    c.update(NEW)
    c.update(kw)
    return c


def one(c, botname, seed, full):
    P.patch(full)
    bot = dict(J.BOTS[botname])
    bot.update(c.get("bot_over", {}).get(botname, {}))
    if full:
        r = SIM(c, bot, seed)
    else:
        orig = J.Run
        def mk(*a, **k):
            x = orig(*a, **k); x.pacified = [False, True, True]; return x
        J.Run = mk
        try:
            r = SIM(c, bot, seed)
        finally:
            J.Run = orig
    return r


def summ(c, botname, n=1000, full=False):
    res = [one(c, botname, i, full) for i in range(n)]
    o = {k: sum(r["result"] == k for r in res) / n for k in ["엔딩", "파산", "장승 붕괴", "인원 소멸", "정체"]}
    fails = [r["day"] for r in res if r["result"] in ("장승 붕괴", "파산", "인원 소멸")]
    ends = [r["day"] for r in res if r["result"] == "엔딩"]
    o["14일내실패"] = sum(d <= 14 for d in fails) / n
    o["엔딩일"] = statistics.median(ends) if ends else None
    o["사망"] = statistics.mean(r["run"].deaths for r in res)
    o["습격"] = statistics.mean(r["run"].raids for r in res)
    o["막음"] = statistics.mean(r["run"].raid_held for r in res)
    o["수련"] = statistics.mean(r["run"].trains for r in res)
    return o


def check_identity(n=300):
    """새 규칙을 모두 끄면 원본 simulate와 결과가 같아야 한다."""
    for full in (False, True):
        for b in J.BOTS:
            c = cfg(full)
            for s in range(n):
                P.patch(full)
                if full:
                    r0 = P._orig_sim(c, J.BOTS[b], s)
                else:
                    r0 = P.simulate(c, J.BOTS[b], s, False)
                r1 = one(c, b, s, full)
                assert (r0["result"], r0["day"], r0["run"].deaths) == (r1["result"], r1["day"], r1["run"].deaths), (full, b, s)
    return True


if __name__ == "__main__":
    print("identity", check_identity())
