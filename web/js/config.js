// 모든 수치는 시험값. 숫자를 바꾸면 `node web/tools/bot.js`로 다시 확인한다.
// <script>로도, Node의 require로도 읽히도록 전역 J 하나에 붙인다 (file://에서는 ES 모듈이 막힌다).
globalThis.J = globalThis.J || {};
(function (J) {
'use strict';

J.MAP = {
  w: 1200, h: 1600,
  walls: [{x: 0, y: 900, w: 220, h: 50}, {x: 380, y: 900, w: 460, h: 50}, {x: 960, y: 900, w: 240, h: 50}],
  ledge: {x: 220, y: 900, w: 160, h: 50},
  bar: {x: 840, y: 900, w: 120, h: 50}, barHp: 18,
  start: {x: 600, y: 1450},
  exit: {x: 600, y: 150},
  restExit: {x: 380, y: 150}, hardExit: {x: 820, y: 150},
};

// 벌판 지도를 기억해 두고, 방 판에서는 J.MAP 내용을 방으로 바꿔 끼운다 (그림·부딪힘이 J.MAP을 본다)
J.FIELD = JSON.parse(JSON.stringify(J.MAP));
J.useMap = m => { for (const k of Object.keys(J.MAP)) delete J.MAP[k]; Object.assign(J.MAP, JSON.parse(JSON.stringify(m))); };

// 방 깨기 (12/22 사용자: 방을 하나씩 깨는 쪽도 보자. 방 구성은 제안, 수치 시험값)
// 방 하나 = 기둥 + 적 물결. 물결의 적을 다 쓰러뜨리거나 14초가 지나면 다음 물결. 마지막 물결까지 다 쓰러뜨리면 위쪽 문이 열린다.
const room = (walls, waves, n) => ({n, w: 720, h: 1000, walls, ledge: null, bar: {x: -999, y: -999, w: 0, h: 0}, barHp: 0,
  start: {x: 360, y: 900}, exit: {x: 360, y: 60}, waves});
const P = (x, y) => ({x: x - 40, y: y - 40, w: 80, h: 80});
J.ROOMS = [
  room([], [[['blob', 8], ['spit', 2]], [['ghost', 5], ['blob', 4], ['rab', 2]]], '들머리 (트인 방)'),
  room([P(200, 380), P(520, 380), P(200, 640), P(520, 640)], [[['spit', 4], ['ghost', 4], ['rab', 2]], [['shell', 3], ['spit', 3], ['rab', 4]]], '기둥 방 (가시뿜이 많음)'),
  room([P(360, 520)], [[['blob', 10], ['shell', 2]], [['blob', 8], ['spit', 3], ['tig', 2]], [['rab', 7], ['shell', 3], ['spit', 2]]], '떼 방 (물결 셋)'),
];
// 챕터 1 (12/22 사용자 "챕터 1까지 완성해볼까". 방 수·방 내용·쉼터·우두머리는 전부 제안, 수치 시험값)
// 방 10개: 앞 넷으로 적을 하나씩 익히고, 5번째는 쉼터(체력 2 회복), 뒤 넷은 섞어서, 10번째는 우두머리 '큰 토끼'.
const H2 = (y, gap) => [{x: 0, y: y - 20, w: gap - 70, h: 40}, {x: gap + 70, y: y - 20, w: 720 - gap - 70, h: 40}];   // 가로 담, gap 자리에 140 틈
J.CH1 = [
  room([], [[['blob', 6]], [['ghost', 4], ['blob', 4]]], '들머리'),
  room([P(200, 380), P(520, 380), P(200, 640), P(520, 640)], [[['spit', 3], ['blob', 3]], [['spit', 2], ['shell', 2], ['ghost', 3]]], '기둥 방 (가시뿜이)'),
  room([...H2(420, 160), ...H2(640, 560)], [[['blob', 6], ['rab', 2]], [['rab', 4], ['spit', 2]]], '담장 길 (토끼)'),
  room([P(360, 500)], [[['blob', 10]], [['blob', 8], ['shell', 2]], [['ghost', 6], ['rab', 3]]], '떼 방'),
  {...room([], [], '쉼터 (체력 2 회복)'), rest: 2},
  room([P(140, 300), P(580, 300), P(360, 440), P(140, 600), P(580, 600)], [[['spit', 4], ['blob', 4]], [['spit', 3], ['shell', 3], ['rab', 3]]], '가시뿜이 마당'),
  room([], [[['tig', 2], ['blob', 6]], [['tig', 2], ['rab', 4], ['ghost', 3]]], '호랑이 방'),
  room([...H2(520, 360)], [[['shell', 4], ['ghost', 4]], [['shell', 3], ['spit', 3], ['rab', 3]]], '단단이 방'),
  room([P(240, 520), P(480, 520)], [[['blob', 8], ['rab', 3]], [['spit', 3], ['tig', 2], ['blob', 4]], [['rab', 6], ['shell', 3], ['tig', 1]]], '마지막 물결 방'),
  {...room([], [[['boss', 1]]], '우두머리: 큰 토끼'), boss: true},
];
// 우두머리 큰 토끼 (제안): 큰 공격은 모두 예고한다. 뛰기 셋(붉은 원이 떨어질 자리) → 가시 둘레 쏘기(주황 고리) → 작은 토끼 부르기를 되풀이.
J.BOSS = {hop: {n: 3, wind: 1, air: .35, r: 80, rest: .6}, ring: {wind: .8, n: 12, twice: .45, sp: 210}, call: {n: 3, max: 4}, rage: .5, rageSpeed: 1.35};
J.WAVE_MAX = 12;

J.CLEAR = 60;            // 버티는 시간(초)
J.EVENT = {first: 15, every: 14, warn: 1.8};
J.KI = {max: 10, regen: .8, need: 3};
J.FORMS = ['rabbit', 'tiger', 'bear'];
J.DRAIN = {rabbit: 1.6, tiger: .9, bear: .9, rooster: 1};
J.FIRE = {
  fox: {dmg: 2, cd: .45, sp: 420, r: 6, life: 1.1, rng: 420},
  rabbit: {dmg: 1, cd: .24, sp: 620, r: 4, life: .8, rng: 380, jit: .25},
  tiger: {dmg: 8, cd: .75, sp: 340, r: 16, life: 1.4, rng: 460, pierce: 1, kb: 1.3, heavy: 1},
  bear: {dmg: 2, orbit: 1},
  rooster: {dmg: 2, cd: .6, sp: 480, r: 5, life: .8, rng: 360, spread: 3},
};
J.SPELL = {cost: 4, cd: 6, rng: 280, n: 3, name: '둔갑 씌우기'};
J.XP_NEED = [0, 6, 14, 24, 36, 50, 66, 84, 104, 126, 150];
J.XP = {boss: 20, spit: 2, blob: 1, shell: 2, ghost: 1, rab: 1, tig: 3, run: 1};

J.PART = {
  rabbit: {n: '토끼 뒷다리', t: '스피드', col: '#f5f1ea', fire: '잔 술불 빠른 연사', d: '빠른 발, 잔 술불 연사, 빠르게 빠져나가기'},
  tiger: {n: '호랑이 앞발', t: '공격', col: '#f3c43b', fire: '큰 술불 꿰뚫기', d: '크게 꿰뚫는 한 방 불, 돌진에 강함'},
  rooster: {n: '닭', t: '내리꽂기', col: '#d9534f', fire: '깃털 셋 부채꼴', d: '3초마다 짧게 날아올라 내리꽂는다 (잠깐 무적, 둘레 피해)'},   // 챕터 2 (제안)
  bear: {n: '곰 가죽', t: '방어', col: '#8b5a3c', fire: '술불이 몸 둘레를 돎', d: '피해 절반, 맞은 만큼 받아치기, 에워쌈에 강함'},
};

J.MOB = {
  spit: {n: '가시뿜이', hp: 4, sp: 45, r: 17, col: '#6b8f3a', dmg: 1, c: '가', shoot: {every: 2.4, wind: .7, sp: 240}},   // 방 판 (제안)
  mouse: {n: '생쥐', hp: 1, sp: 40, r: 10, col: '#c9b8a6', dmg: 0, c: '쥐'},
  run: {n: '돌진이', hp: 5, sp: 70, r: 16, col: '#c0563a', dmg: 1, c: '돌'},
  blob: {n: '몽글이', hp: 3, sp: 70, r: 17, col: '#4a4458', dmg: 1},
  shell: {n: '단단이', hp: 8, sp: 42, r: 18, col: '#7d8590', dmg: 1},
  ghost: {n: '흐릿이', hp: 2, sp: 115, r: 17, col: '#9ec5e8', dmg: 1},
  rab: {n: '토끼', hp: 2, sp: 150, r: 13, col: '#f5f1ea', dmg: 1, c: '토'},
  boss: {n: '큰 토끼', hp: 110, sp: 0, r: 36, col: '#f5f1ea', dmg: 1, c: '큰'},   // 챕터 1 우두머리 (제안). 몸에 닿으면 1
  bossLand: {n: '큰 토끼 내려찍기', hp: 0, sp: 0, r: 0, dmg: 2},
  bossShot: {n: '큰 토끼 가시', hp: 0, sp: 0, r: 0, dmg: 1},
  tig: {n: '호랑이', hp: 6, sp: 95, r: 21, col: '#f3c43b', dmg: 2, c: '호'},
};

// 구간의 적 섞음. 값은 누적 확률이고 남는 몫은 몽글이다. [고를 적, 누적 확률, 나오기 시작하는 시각, 한 번에 나오는 수]
J.MIX = {
  even: {n: '고루 섞임', t: [['rab', .18, 10, 3], ['tig', .28, 25, 1], ['shell', .5, 12, 1], ['ghost', .66, 22, 1]]},
  tough: {n: '단단한 적 많음', t: [['rab', .08, 10, 3], ['tig', .2, 25, 1], ['shell', .62, 6, 1], ['ghost', .7, 22, 1]]},
  field: {n: '들판', t: [['rab', .14, 10, 3], ['tig', .18, 25, 1], ['shell', .3, 12, 1], ['ghost', .55, 18, 1]]},
  quick: {n: '빠른 적 많음', t: [['rab', .3, 8, 3], ['tig', .36, 25, 1], ['shell', .44, 12, 1], ['ghost', .76, 10, 1]]},
};
J.EV_NAME = {line: '돌진', ring: '에워쌈', both: '겹침'};

// hpUp·rateUp: 구간마다 적 체력·나오는 빈도가 느는 몫
J.MODES = {
  // 챕터 1 (12/22 사용자): 장착 칸 넷 중 토끼 칸만 열림, 토끼만으로 다 깰 수 있어야 한다. 도술 없음.
  // 다른 둔갑은 판 안 레벨업으로도 열리지 않는다. 언제 여는지는 설계 중
  c1: {n: '챕터 1 · 방 열 개', d: '토끼만 · 우두머리 (제안)', floors: 10, hpUp: .1, rateUp: 0, newCards: true, forms: ['rabbit'], noSpell: true, spells: ['rain', 'charm'], rooms: 'CH1'},
  rm1: {n: '방 깨기 · 토끼', d: '방 셋 (제안)', floors: 3, hpUp: .45, rateUp: 0, newCards: true, forms: ['rabbit'], noSpell: true, spells: ['rain', 'charm'], rooms: 'ROOMS'},
  rm2: {n: '방 깨기 · 토끼+닭', d: '방 셋 (제안)', floors: 3, hpUp: .45, rateUp: 0, newCards: true, forms: ['rabbit', 'rooster'], noSpell: true, spells: ['rain', 'charm'], rooms: 'ROOMS'},
  ch1: {n: '챕터 1', d: '토끼만 장착', floors: 3, hpUp: .4, rateUp: .15, newCards: true, forms: ['rabbit'], noSpell: true,
    spells: ['rain', 'charm'], mix: 'field', events: ['ring'], rabWarn: true},
  // 챕터 2 (제안 12/22): 닭과 해금 순서는 설계서 v1의 제안. 닭 도술은 미정이라 도술은 챕터 1과 같다
  ch2: {n: '챕터 2 (제안)', d: '토끼 + 닭', floors: 3, hpUp: .4, rateUp: .15, newCards: true, forms: ['rabbit', 'rooster'], noSpell: true,
    spells: ['rain', 'charm'], mix: 'quick', events: ['ring', 'line'], rabWarn: true},
  // 12/15 '둔갑 씌우기 도술 3층 시험판'과 규칙·수치가 같다. test/parity.test.js가 지킨다.
  short: {n: '3구간 판', d: '12/15 시험판 그대로', floors: 3, hpUp: .4, rateUp: .15},
  // 설계서 v0의 P1 제안을 넣은 판.
  long: {n: '5구간 판', d: '갈림길·겹침·새 카드', floors: 5, hpUp: .25, rateUp: .1, fork: true, newCards: true, planned: true},
};
J.FORK = {restHeal: 2, hardHeal: 1, hardEvery: 3};   // hardEvery: 적이 나올 때마다 세어 이만큼마다 센 적 하나 추가
J.DIVE = {every: 3, r: 95, dmg: 4, inv: .35};
// 멈추면 쏘는 방 판에서 둔갑마다 멈춤/움직임 규칙을 바꾼다 (12/22 제안, 시험값).
// 맨몸 = 멈춰서 센 술불, 토끼 = 뛰면서도 잔불, 닭 = 뛰다가 멈추는 순간 내리꽂기.
// 둔갑 영구 강화 (12/22 사용자 확정: 둔갑마다 강화. 아래 내용·수치는 제안, 시험값)
// 단계마다 둘 중 하나. 앞 단계를 골라야 다음 단계가 열린다. 언제든 되돌리면 구슬을 모두 돌려받는다.
// 재료 '구슬'은 모든 둔갑 공통. 방 판에서 깬 방마다 1, 끝까지 가면 2 더.
J.PERM = {
  rabbit: [
    {cost: 3, opts: [{id: 'r1a', n: '날랜 발', d: '토끼 이동 +10%'}, {id: 'r1b', n: '가벼운 숨', d: '토끼 기운 소모 -20%'}]},
    {cost: 6, opts: [{id: 'r2a', n: '꿰뚫는 잔불', d: '잔불이 적을 꿰뚫는다'}, {id: 'r2b', n: '둔갑 몸놀림', d: '토끼로 둔갑하는 순간 0.6초 무적'}]},
    {cost: 10, opts: [{id: 'r3a', n: '흩날리는 풀이', d: '토끼를 풀 때 잔불 8발이 사방으로'}, {id: 'r3b', n: '버티는 토끼', d: '토끼가 멈춰 쏘는 잔불은 피해 2'}]},
  ],
};
// 방 판의 토끼 적은 깡충 뛰고 쉰다: 쉬는 틈에 멈춰 쏠 수 있게 (12/22 사용자 "토끼한테 쫓겨서 죽었어" 뒤, 제안)
// 평균 속도 150×1.7×0.45/1.0 ≈ 115, 맨몸 도사(150)보다 느리다.
J.HOP = {go: .45, rest: .55, sp: 1.7};
J.PERM_GAIN = {room: 1, win: 2};
J.STILL = {runFire: true, stopDive: {run: .4, cd: 1.2}};
// 도술 (설계서 v1 제안, 수치 시험값). 저절로 나가고, 둔갑을 바꾸거나 풀 때 지금 모습 판으로 한 번 더 나간다. 기운은 쓰지 않는다.
// 판마다 fox(맨몸)·rabbit·rooster 판이 있고, best가 가장 맞는 모습이다.
J.SPELLS = {
  rain: {n: '여우비', cd: 3, best: 'rabbit', d: '빗방울이 떨어져 맞은 적에게 2피해. 토끼일 때 가장 넓고 많다',
    fox: {n: 4, spread: 220, r: 42, dmg: 2}, rabbit: {n: 8, spread: 420, r: 42, dmg: 2, aim: 1}, rooster: {n: 3, spread: 360, r: 56, dmg: 4, aim: 1}},
  charm: {n: '홀리기', cd: 6, best: 'fox', d: '둘레 적을 홀려 서로 치게 한다. 맨몸일 때 가장 많이 오래 홀린다',
    fox: {n: 4, t: 4, rng: 260}, rabbit: {n: 3, t: 2, rng: 260}, rooster: {n: 1, t: 6, rng: 320, strong: 1}},
};
J.SPELL_SLOTS = 2;
J.SWITCH_CAST = 4;   // 바꾸는 순간 같은 도술은 4초에 한 번까지
J.RELEASE = {hold: 2, dash: .8, dashSp: 1.6, shot: 2}; // hold초 넘게 둔갑해 있어야 풀이가 터진다 (켰다 끄기 반복 방지)
})(globalThis.J);
