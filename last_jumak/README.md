# 마지막 주막 — 프로토타입 판정 코어 (12/9)

화면과 분리된 판정 순수 함수입니다. 예상 생존률, 결과 연출, 밸런스 검증이 모두 이 코드를 씁니다.

## 파일
- `core/balance.gd` — 밸런스 값 (Python 시뮬레이터 `jumak_sim.py` v0.4와 같은 값, 프로토타입 범위만)
- `core/judgment.gd` — 판정표, 사건 판정, 고단함·정보율 배수, 땅·보스 난이도
- `core/expedition.gd` — 탐험 한 번 계산 (후퇴 조건 포함), 결과 연출용 로그, 위기 장면 고르기(최대 3개)
- `core/hero_gen.gd` — 나그네 생성 (능력치 총합 40·각 4 이상, 성향, 용병), 기질 = 강점·약점 조합 12종, 처음 보이는 능력치
- `core/run_state.gd` — 한 회차 상태와 하루 진행 (고용, 출발 비용, 탐험, 수입, 밥값, 휴식, 떠남, 계승, 평정, 장승 금, 외상·파산). 겪으면 드러나는 능력치
- `core/bot.gd` — 테스트용 자동 플레이어 (Python '숙련' 봇과 같은 규칙). 실제 게임에서는 플레이어가 plan을 만든다
- `tests/console_run.gd` — 화면 없이 한 회차를 끝까지 (시드 7 상세 + 1,000회차 요약)
- `tests/parity_test.gd` — Python 시뮬레이터와 통계 비교 (시나리오 4개 × 20,000회)
- `tests/determinism_test.gd` — 같은 시드면 같은 탐험, 입력 불변, 장면 3개 이하

## 실행 (Godot 4.3에서 확인)
```
godot --headless --path last_jumak --editor --quit          # 처음 한 번: 클래스 등록
godot --headless --path last_jumak --script res://tests/determinism_test.gd
godot --headless --path last_jumak --script res://tests/parity_test.gd
```
스크립트 오류가 있으면 headless 디버거가 입력을 기다리며 멈춥니다. 멈추면 `--check-only --script res://core/judgment.gd`로 문법부터 확인하세요.

## 규칙
- 판정 함수는 노드·화면·저장을 모른다. `RandomNumberGenerator`를 인자로 받는다 (시드 탐험).
- 입력 나그네는 바꾸지 않고 `heroes_after`로 새 상태를 돌려준다.
- 수치는 `balance.gd`에서만 바꾸고, 바꾸면 Python 시뮬레이터 CONFIG도 같이 바꾼다.

## 대조 결과 (12/11 급료 반영 뒤, 프로토타입 범위: 1겹 3곳, 1겹 평정 = 엔딩, 숙련 봇 1,000회차)
급료: 모든 나그네 출발마다 4, 용병 10, 용병 힘 +5 (12/11 확정). 12/10 값(용병만 급료 15, 힘 +2)은 엔딩 79.0%·파산 9.7%였다.

| | Godot | Python |
|---|---|---|
| 엔딩 | 78.8% | 78.2% |
| 장승 붕괴 | 8.7% | 8.5% |
| 파산 | 11.0% | 12.3% |
| 엔딩일 중앙값 | 15일 | 15일 |
| 평균 사망 | 3.07 | 2.92 |

## 아직 없는 것 (다음 단계)
- 저장 (행동마다 즉시 덮어쓰기), 실시간 대기 (출발 시각 + 시드 사건 시간표)
- 화면 (한 화면, 도형과 단색), 결과 연출 재생 1종
- 장부·비문 문장 풀 (지금은 임시 문장)
