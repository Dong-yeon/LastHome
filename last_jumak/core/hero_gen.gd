## 나그네 생성. 능력치 총합 고정, 배분만 무작위(성향), 각 최소값 이상.
## 기질 = 가장 높은 능력치(장점)와 가장 낮은 능력치(단점)의 조합 (12/9 확정).
class_name HeroGen
extends RefCounted

## [장점 능력치, 단점 능력치] → 기질 이름 (이름은 임시, 문장은 나중에 직접 고른다)
const TEMPERAMENT := {
	"str/wis": "무모함", "str/agi": "우직함", "str/luk": "고집셈",
	"wis/str": "책벌레", "wis/agi": "신중함", "wis/luk": "의심 많음",
	"agi/str": "겁 많음", "agi/wis": "경솔함", "agi/luk": "조급함",
	"luk/str": "팔자 좋음", "luk/wis": "태평함", "luk/agi": "느긋함",
}
const STAT_WORD := {"str": "힘", "wis": "지혜", "agi": "민첩", "luk": "운"}


## Marsaglia–Tsang 감마 분포 (shape >= 1). Python random.gammavariate와 같은 분포.
static func gamma(shape: float, rng: RandomNumberGenerator) -> float:
	var d := shape - 1.0 / 3.0
	var cc := 1.0 / sqrt(9.0 * d)
	while true:
		var x := rng.randfn(0.0, 1.0)
		var v := 1.0 + cc * x
		if v <= 0.0:
			continue
		v = v * v * v
		var u := rng.randf()
		if log(u) < 0.5 * x * x + d - d * v + d * log(v):
			return d * v
	return d


static func make_hero(id: int, rng: RandomNumberGenerator, c: Dictionary) -> Dictionary:
	var kinds := ["외골수", "양수겸장", "평범"]
	var kind: String = kinds[rng.randi_range(0, 2)]
	var w: Array = {"외골수": [6.0, 1.0, 1.0, 1.0], "양수겸장": [3.0, 3.0, 1.0, 1.0], "평범": [1.0, 1.0, 1.0, 1.0]}[kind].duplicate()
	# 셔플 (Fisher–Yates)
	for i in range(w.size() - 1, 0, -1):
		var j := rng.randi_range(0, i)
		var t = w[i]; w[i] = w[j]; w[j] = t
	var spare: float = c.stat_total - c.stat_min * 4.0
	var raw: Array = []
	var s := 0.0
	for wi in w:
		var g := gamma(wi, rng)
		raw.append(g)
		s += g
	var stats := {}
	for k in Balance.STATS.size():
		stats[Balance.STATS[k]] = c.stat_min + spare * raw[k] / s
	var merc: bool = rng.randf() < c.merc_share
	if merc:
		stats["str"] += c.merc_str_bonus
	var hero := {
		"id": id, "stats": stats, "merc": merc, "kind": kind,
		"fatigue": 0.0, "out_days": 0, "grown": 0.0, "mult": 1.0,
		"inherited": false, "visits": {}, "known": {},
	}
	var hi := strongest(stats)
	var lo := weakest(stats)
	hero.temperament = TEMPERAMENT["%s/%s" % [hi, lo]]
	# 기질이 알려주는 강점·약점은 첫날부터 보인다
	hero.known[hi] = tier(stats[hi], c)
	hero.known[lo] = tier(stats[lo], c)
	return hero


static func strongest(stats: Dictionary) -> String:
	var best: String = Balance.STATS[0]
	for s in Balance.STATS:
		if stats[s] > stats[best]:
			best = s
	return best


static func weakest(stats: Dictionary) -> String:
	var worst: String = Balance.STATS[0]
	for s in Balance.STATS:
		if stats[s] < stats[worst]:
			worst = s
	return worst


static func tier(v: float, c: Dictionary) -> String:
	if v >= c.tier_high:
		return "상"
	if v <= c.tier_low:
		return "하"
	return "중"


## 화면에 보일 한 줄: 「무모함 · 힘 상 · 지혜 하 · 민첩 ? · 운 ?」
static func describe(h: Dictionary) -> String:
	var parts: Array = [h.temperament]
	for s in Balance.STATS:
		parts.append("%s %s" % [STAT_WORD[s], h.known.get(s, "?")])
	if h.merc:
		parts.append("용병")
	return " · ".join(parts)
