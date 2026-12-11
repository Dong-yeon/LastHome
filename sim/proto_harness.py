"""프로토타입 범위(1겹 평정 = 엔딩, balance.gd와 같은 규칙: 외상 한도 150, 어둠 틈·원귀·후유증·약점 끔) 하네스.
jumak_sim.py를 고치지 않고 import해서 쓴다. full=True면 3겹 v0.4 규칙.
예: python -c "import proto_harness as P; print(P.summ(P.proto_cfg(), '숙련', n=1000))"
"""
import sys, statistics, multiprocessing as mp
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import jumak_sim as J
from copy import deepcopy

def proto_cfg(**kw):
    c = deepcopy(J.CONFIG)
    c.update(debt_limit=150, rift_on=False, ghost_on=False, scar_on=False, weak_on=False)
    c.update(kw)
    return c

PROTO = {"on": True}
_orig_frontier = J.frontier
def frontier_proto(run):
    if not run.pacified[0]:
        return 0
    return None
def patch(full):
    J.frontier = _orig_frontier if full else frontier_proto
    # 프로토: 1겹 평정 = 엔딩
    J._full = full

_orig_sim = J.simulate
def simulate(c, bot, seed, full=False):
    patch(full)
    if full:
        return _orig_sim(c, bot, seed)
    # 1겹 평정 = 엔딩: pacified[1],[2]를 처음부터 True로 두면 all(pacified)가 1겹 평정 때 참
    orig_Run = J.Run
    def mk(*a, **k):
        r = orig_Run(*a, **k); r.pacified = [False, True, True]; return r
    J.Run = mk
    try:
        return _orig_sim(c, bot, seed)
    finally:
        J.Run = orig_Run

def _one(args):
    c, botname, seed, full = args
    r = simulate(c, J.BOTS[botname], seed, full)
    run = r["run"]
    L = run.ledger
    return (r["result"], r["day"], run.deaths, run.first_debt_day, run.debt_days, run.left,
            dict(L))

def summ(c, botname="숙련", n=2000, full=False, seed0=0, pool=None):
    args = [(c, botname, seed0 + i, full) for i in range(n)]
    res = (pool.map(_one, args, chunksize=50) if pool else list(map(_one, args)))
    o = {}
    for k in ["엔딩", "장승 붕괴", "파산", "인원 소멸", "정체"]:
        o[k] = sum(r[0] == k for r in res) / n
    fails = [r for r in res if r[0] in ("장승 붕괴", "파산", "인원 소멸")]
    ends = [r[1] for r in res if r[0] == "엔딩"]
    o["실패율"] = len(fails) / n
    o["실패일중앙"] = statistics.median([r[1] for r in fails]) if fails else None
    o["14일내실패"] = sum(r[1] <= 14 for r in fails) / n
    o["엔딩일중앙"] = statistics.median(ends) if ends else None
    o["평균사망"] = statistics.mean(r[2] for r in res)
    o["외상경험"] = sum(r[3] is not None for r in res) / n
    bk = [r[1]-r[3] for r in res if r[0]=="파산" and r[3]]
    o["외상→파산중앙"] = statistics.median(bk) if bk else None
    o["떠남"] = statistics.mean(r[5] for r in res)
    tot = {}
    for r in res:
        for k, v in r[6].items():
            tot[k] = tot.get(k, 0) + v / n
    o["장부"] = {k: round(v) for k, v in tot.items()}
    return o
