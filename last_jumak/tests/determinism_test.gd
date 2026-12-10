## 같은 시드면 같은 탐험이 나와야 한다 (시드 탐험, 시간 조작 방지의 전제).
extends SceneTree

func party() -> Array:
	return [
		{"id": 0, "stats": {"str": 16.0, "wis": 8.0, "agi": 9.0, "luk": 7.0}, "fatigue": 20.0, "mult": 1.0, "grown": 0.0},
		{"id": 1, "stats": {"str": 7.0, "wis": 15.0, "agi": 10.0, "luk": 8.0}, "fatigue": 50.0, "mult": 1.0, "grown": 0.0},
	]

func _init() -> void:
	var fails := 0
	for seed in [1, 42, 99991]:
		var a := RandomNumberGenerator.new(); a.seed = seed
		var b := RandomNumberGenerator.new(); b.seed = seed
		var ra := Expedition.run(party(), 0, 30, true, "사경", a, Balance.CFG)
		var rb := Expedition.run(party(), 0, 30, true, "사경", b, Balance.CFG)
		if JSON.stringify(ra.log) != JSON.stringify(rb.log) or ra.dead != rb.dead:
			fails += 1
			print("FAIL seed ", seed)
	# 입력 party를 바꾸지 않는지
	var p := party()
	var before := JSON.stringify(p)
	var r := RandomNumberGenerator.new(); r.seed = 7
	Expedition.run(p, 1, 0, false, "끝까지", r, Balance.CFG)
	if JSON.stringify(p) != before:
		fails += 1
		print("FAIL 입력 party가 바뀜")
	# 결과 연출용 로그에 결정적 여부와 원인 태그가 있는지
	var r2 := RandomNumberGenerator.new(); r2.seed = 3
	var res := Expedition.run(party(), 2, 0, false, "끝까지", r2, Balance.CFG)
	var decisive: Array = res.log.filter(func(e): return e.decisive)
	print("로그 사건 ", res.log.size(), "개, 결정적 ", decisive.size(), "개, 예시: ", decisive[0] if decisive.size() > 0 else "없음")
	var scenes := Expedition.select_scenes(res.log)
	print("고른 장면 ", scenes.size(), "개: ", scenes.map(func(e): return "%s(%s, %.2f)" % [e.result, e.stat, e.ratio]))
	if scenes.size() > 3:
		fails += 1
	print("결과: ", "통과" if fails == 0 else "실패 %d" % fails)
	quit(fails)
