## Python 시뮬레이터와의 통계 일치 확인. 실행: godot --headless --path last_jumak --script res://tests/parity_test.gd
extends SceneTree

const N := 20000

func party(fatigue: float) -> Array:
	return [
		{"id": 0, "stats": {"str": 16.0, "wis": 8.0, "agi": 9.0, "luk": 7.0}, "fatigue": fatigue, "mult": 1.0, "grown": 0.0},
		{"id": 1, "stats": {"str": 7.0, "wis": 15.0, "agi": 10.0, "luk": 8.0}, "fatigue": fatigue, "mult": 1.0, "grown": 0.0},
		{"id": 2, "stats": {"str": 10.0, "wis": 10.0, "agi": 10.0, "luk": 10.0}, "fatigue": fatigue, "mult": 1.0, "grown": 0.0},
		{"id": 3, "stats": {"str": 5.0, "wis": 6.0, "agi": 20.0, "luk": 9.0}, "fatigue": fatigue, "mult": 1.0, "grown": 0.0},
	]

func scenario(name: String, ring: int, info: float, boss: bool, retreat: String, fatigue: float) -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 12345
	var all_ok := 0
	var deaths := 0
	var kills := 0
	var frac := 0.0
	for i in N:
		var r := Expedition.run(party(fatigue), ring, info, boss, retreat, rng, Balance.CFG)
		if r.dead.is_empty():
			all_ok += 1
		deaths += r.dead.size()
		if r.boss_killed:
			kills += 1
		frac += r.frac
	print("%s|%.4f|%.4f|%.4f|%.4f" % [name, float(all_ok) / N, float(deaths) / N, float(kills) / N, frac / N])

func _init() -> void:
	# 판정표 한 줄 확인
	for ratio in [0.5, 1.0, 1.5]:
		var p := Judgment.outcome_probs(ratio, Balance.CFG)
		print("probs|%.1f|%.4f|%.4f|%.4f|%.4f" % [ratio, p[0], p[1], p[2], p[3]])
	scenario("1겹_정보0_끝까지", 0, 0, false, "끝까지", 0)
	scenario("1겹_정보100_보스", 0, 100, true, "끝까지", 0)
	scenario("3겹_정보100_녹초", 2, 100, false, "끝까지", 75)
	scenario("2겹_정보30_사경후퇴", 1, 30, false, "사경", 45)
	quit()
