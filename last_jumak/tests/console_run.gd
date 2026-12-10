## 화면 없이 한 회차를 끝까지 돌린다 (프로토타입 범위: 1겹 3곳, 1겹 평정 = 엔딩).
## 실행: godot --headless --path last_jumak --script res://tests/console_run.gd
extends SceneTree

func play(seed: int, verbose: bool) -> RunState:
	var s := RunState.new(seed)
	while s.result == "" and s.day < 150:
		s.open_door()
		var plan := Bot.make_plan(s)
		s.advance(plan)
		if verbose:
			var lines: Array = []
			for e in s.last_expeditions:
				var r: Dictionary = e.res
				lines.append("%s%d(%s) 생환%d 사망%d" % ["보스" if e.boss else "탐험", e.area, e.retreat, r.alive.size(), r.dead.size()])
			print("%2d일 | 골드 %6.1f | 인원 %2d | 금 %d | 정보 %s | 조각 %d | %s" % [s.day, s.gold, s.heroes.size(), s.cracks,
				str(s.info.slice(0, 3)), s.shards[0], ", ".join(lines)])
	return s

func _init() -> void:
	print("── 한 회차 (시드 7) ──")
	var s := play(7, true)
	print("결과: %s (%d일)" % [s.result, s.day])
	for line in s.journal:
		print("  장부: ", line)
	if not s.heroes.is_empty():
		print("  살아 있는 나그네 예: ", HeroGen.describe(s.heroes[0]))
	print("── 1,000회차 요약 ──")
	var count := {}
	var end_days: Array = []
	var deaths := 0
	for i in 1000:
		var r := play(1000 + i, false)
		count[r.result] = count.get(r.result, 0) + 1
		deaths += r.deaths
		if r.result == "엔딩":
			end_days.append(r.day)
	end_days.sort()
	var med = end_days[end_days.size() / 2] if not end_days.is_empty() else -1
	print("SUMMARY|엔딩 %.1f%%|장승 붕괴 %.1f%%|파산 %.1f%%|인원 소멸 %.1f%%|엔딩일 중앙 %s|평균 사망 %.2f" % [
		count.get("엔딩", 0) / 10.0, count.get("장승 붕괴", 0) / 10.0, count.get("파산", 0) / 10.0,
		count.get("인원 소멸", 0) / 10.0, str(med), deaths / 1000.0])
	quit()
