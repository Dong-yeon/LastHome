## 마지막 주막 — 밸런스 값 (프로토타입 범위, 12/9 확정값)
## Python 시뮬레이터 jumak_sim.py v0.4 CONFIG와 같은 값을 쓴다.
class_name Balance
extends RefCounted

const CFG := {
	# 판정 (시트 「판정」)
	"coef": 0.6, "crit_ratio": 0.3, "injury_share": 0.9,
	"death_res_base": 0.75, "death_res_step": 0.10, "death_res_cap": 0.85,
	"p_min": 0.05, "p_max": 0.95, "dying_per_0_1": 0.10,
	# 탐험
	"events_per_day": 15, "reactive_share": 0.5, "injured_penalty": 0.8,
	"ring_difficulty": [7.0, 8.0, 9.0], "boss_mult": 1.25, "boss_events": 3,
	"unknown_boss_mult": 1.15,
	# 고단함 단계: [이상이면, 능력치 배수] — 높은 쪽부터
	"fatigue_stages": [[70, 0.75], [40, 0.90]],
	# 정보율 실제 위험: [이상이면, 난이도 배수] — 높은 쪽부터
	"info_risk": [[100, 1.00], [60, 1.05], [30, 1.15], [0, 1.30]],
	# 후퇴 보정
	"retreat_info_floor": 0.75, "retreat_refund": 0.5,
	"info_per_run": 34,
	# 나그네 (가정값: 프로토타입에서 확인)
	"stat_total": 40.0, "stat_min": 4.0, "merc_share": 0.25, "merc_str_bonus": 5.0,  # 용병 힘 보정 12/11 확정
	"tier_high": 12.0, "tier_low": 7.0,
	# 고단함·부상
	"fatigue_per_day": 25.0, "fatigue_injury": 15.0, "fatigue_dying": 30.0,
	"fatigue_rest": 20.0, "fatigue_leave": 100.0, "fatigue_unpaid": 5.0,
	"injury_days": 2, "dying_days": 5,
	# 경제 (12/8·12/11 확정). 급료는 출발마다: 나그네 4, 용병 10
	"start_gold": 100.0, "start_heroes": 4, "door_per_day": 3, "hire_cost": 20.0,
	"board": 3.0, "supply": 5.0, "base_wage": 4.0, "merc_wage": 10.0,
	"gold_per_survivor": 20.0, "ring_gold_mult": [1.0, 1.5, 2.0], "pacified_gold_mult": 0.6,
	"debt_limit": 150.0, "debt_deadline": 3,
	"roster_cap": 16, "max_parties": 3, "party_size": 4,
	# 유물·계승·장승 (프로토타입: 1겹 레어 계승)
	"shards_min": 1, "shards_max": 2, "inherit_shards": 5, "inherit_mult": 1.2,
	"bond_visits": 2, "crack_limit": [5, 7, 7], "crack_repair": 2,
	"proto_rings": 1,
	# 성장
	"growth_per_success": 0.15, "growth_cap": 15.0,
}

const STATS := ["str", "wis", "agi", "luk"]
