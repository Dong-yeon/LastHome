import sys; import os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import training_raid_probe as T
from multiprocessing import Pool
S = {
 "A 기준": {},
 "B 습격만(1명 남김)": dict(raid_on=True, raid_keep=1),
 "B' 습격만(아무도 안 남김)": dict(raid_on=True, raid_keep=0),
 "C 수련 1명/일 +0.3": dict(train_on=True, train_k=1, train_gain=0.3),
 "C 수련 1명/일 +0.6": dict(train_on=True, train_k=1, train_gain=0.6),
 "C 수련 1명/일 +1.0": dict(train_on=True, train_k=1, train_gain=1.0),
 "C 남는 인원 수련 +0.6": dict(train_on=True, train_leftover=True, train_gain=0.6),
 "D 습격1명+지킨이 수련 +0.6": dict(raid_on=True, raid_keep=1, train_on=True, train_guard=True, train_gain=0.6),
 "D 습격1명+수련1명 +0.6": dict(raid_on=True, raid_keep=1, train_on=True, train_k=1, train_guard=True, train_gain=0.6),
}
def job(a):
    name, kw, full, bot = a
    return (name, full, bot, T.summ(T.cfg(full, **kw), bot, n=1000, full=full))
if __name__ == "__main__":
    args = [(n, kw, f, b) for f in (False, True) for b in ("숙련", "초보") for n, kw in S.items()]
    with Pool(4) as p:
        out = p.map(job, args)
    for name, full, bot, o in out:
        sc = "3겹" if full else "1겹"
        print(f"{sc} {bot} {name:28s} 엔딩 {o['엔딩']:.0%} 파산 {o['파산']:.0%} 붕괴 {o['장승 붕괴']:.0%} 소멸 {o['인원 소멸']:.0%} 정체 {o['정체']:.0%} 14일내 {o['14일내실패']:.0%} 엔딩일 {o['엔딩일']} 사망 {o['사망']:.1f} 습격 {o['습격']:.2f} 막음 {o['막음']:.2f} 수련 {o['수련']:.1f}")
