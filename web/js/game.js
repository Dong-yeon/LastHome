// 한 판의 상태와 진행. 화면을 모른다: Node에서도 그대로 돈다.
(function (J) {
'use strict';
const copy = o => JSON.parse(JSON.stringify(o));

J.say = (G, t) => { G.msg.unshift({t, life: 3.5}); };

J.newGame = (modeId, rnd = Math.random, opt = {}) => {
  const mode = J.MODES[modeId];
  J.useMap(mode.rooms ? J[mode.rooms][0] : J.FIELD);
  const G = {
    modeId, mode, rnd, still: !!(mode.rooms && opt.still), eb: [], wave: 0, waveT: 0, input: {x: 0, y: 0},
    t: 0, total: 0, floor: 1, over: false, win: false, cause: null,
    fox: {...J.MAP.start, hp: 5, max: 5, inv: 0, fx: 0, fy: -1, form: null, dive: 0, held: 0, swap: 0, dash: 0, store: 0, orb: 0, ki: J.KI.max},
    xp: 0, lv: 1, learned: [], got: {}, picks: [], start: null, choice: null, queue: [],
    F: copy(J.FIRE), D: {...J.DRAIN}, sp: {...J.SPELL}, up: {rs: 0, bR: 0, bP: 0, orb: 3, dR: 0, dD: 0}, rel: {}, kmax: J.KI.max, kreg: J.KI.regen,
    spell: false, spellCd: 0, fireCd: 0, spells: [], drops: [], pend: [],
    en: [], shots: [], warns: [], fx: [], msg: [], shake: 0, banner: 6,
    bar: J.MAP.barHp, barAt: 0, open: false, exits: [], spawnCd: 2, nextEv: J.EVENT.first, evN: 0, evFloor: 0, hardN: 0,
    // 기록
    low: null, kills: {}, hits: {}, use: {}, swaps: 0, dives: 0, bursts: 0, releases: 0, casts: 0, turned: {}, evs: [], paths: [],
  };
  G.perm = new Set(opt.perm || []);   // 영구 강화: 넘겨받은 것만 (비교 시험 판은 빈 채로)
  if (G.perm.has('r1a')) G.up.rs += .15;
  if (G.perm.has('r1b')) G.D.rabbit *= .8;
  if (G.perm.has('r2a')) G.F.rabbit.pierce = 1;
  G.plan = J.makePlan(G, 1, false);
  planExits(G);
  const forms = G.mode.forms || J.FORMS;
  const enter = {id: 'S_load', k: forms[0], n: '들어가기', d: '장착: ' + forms.map(k => J.PART[k].n).join(', '), max: 1, f: G => { G.learned.push(...forms); G.start = forms[0]; }};
  G.choice = {title: G.mode.forms ? `${G.mode.n} · 장착하고 들어가기` : '어떤 둔갑으로 시작할까?', start: true, loadout: !!G.mode.forms, cards: G.mode.forms ? [enter] : forms.map(J.startCard)};
  return G;
};

// 마지막 구간이 아니면 두 출구가 저마다 다음 구간 계획을 갖는다.
function planExits(G) {
  if (!G.mode.fork || G.floor === G.mode.floors) { G.exits = [{...J.MAP.exit, path: null}]; return; }
  G.exits = [
    {...J.MAP.restExit, path: 'rest', plan: J.makePlan(G, G.floor + 1, false)},
    {...J.MAP.hardExit, path: 'hard', plan: J.makePlan(G, G.floor + 1, true)},
  ];
}

function leave(G, exit) {
  if (G.floor >= G.mode.floors) { J.end(G, true); return; }
  const f = G.fox, heal = G.mode.rooms ? 0 : exit.path === 'rest' ? J.FORK.restHeal : exit.path === 'hard' ? J.FORK.hardHeal : 1;
  G.floor++;
  Object.assign(G, {t: 0, en: [], shots: [], warns: [], bar: J.MAP.barHp, barAt: 0, open: false, spawnCd: 2, nextEv: J.EVENT.first,
    evFloor: 0, hardN: 0, low: null, banner: 3, plan: exit.plan || G.plan});
  if (G.mode.rooms) { J.useMap(J[G.mode.rooms][G.floor - 1]); G.wave = 0; G.waveT = 0; G.eb = []; G.bar = 0; G.boss = null; G.flow = null; G.flowT = 0; }
  const rest = G.mode.rooms && J.MAP.rest || 0;
  Object.assign(f, J.MAP.start, {hp: Math.min(f.max, f.hp + heal + rest), store: 0});
  planExits(G);
  if (exit.path) G.paths.push(exit.path);
  J.say(G, G.mode.rooms ? `${G.floor}번째 방: ${J.MAP.n}` : `${G.floor}구간. 적이 더 단단해졌다.${heal ? ` 체력 ${heal} 회복.` : ''}`);
  if (exit.path === 'hard') J.offer(G, '험한 길의 몫! 카드 한 장 더');
}

J.end = (G, win) => { G.over = true; G.win = win; };

J.step = (G, dt) => {
  const f = G.fox;
  G.t += dt; G.total += dt;
  G.shake = Math.max(0, G.shake - dt); G.spellCd = Math.max(0, G.spellCd - dt);
  G.banner -= dt; f.inv -= dt; f.swap -= dt; f.dash -= dt; G.fireCd -= dt;
  const name = J.formName(G); G.use[name] = (G.use[name] || 0) + dt;

  const {x, y} = G.input, l = Math.hypot(x, y);
  if (l > .1) {
    const v = J.speed(G);
    J.move(G, f, x / l * v * dt, y / l * v * dt, J.radius(G)); f.fx = x / l; f.fy = y / l;
  }
  if (!G.low && f.y < 890) G.low = f.x < 400 ? '왼쪽 틈' : '나무 막이';

  if (G.mode.rooms) J.stepRoom(G, dt);
  else { J.stepEvents(G, dt); J.stepSpawn(G, dt); }
  J.stepKi(G, dt);
  J.stepFire(G, dt);
  J.stepDive(G, dt);
  J.stepEnemies(G, dt);
  J.stepShots(G, dt);
  if (G.mode.spells) J.stepSpells(G, dt);
  G.shots = G.shots.filter(s => s.t > 0);
  G.en = G.en.filter(e => !e.dead && J.dist(e, f) < 900);
  for (const o of G.fx) o.t -= dt;
  G.fx = G.fx.filter(o => o.t > 0);
  for (const m of G.msg) m.life -= dt;
  G.msg = G.msg.filter(m => m.life > 0);

  if (G.over) return;
  if (G.mode.rooms ? J.roomClear(G) && !G.open : G.t >= J.CLEAR && !G.open) { G.open = true; J.say(G, G.exits.length > 1 ? '출구가 둘 열렸다. 하나를 고른다.' : '출구가 열렸다.'); }
  if (G.open) { const exit = G.exits.find(o => J.dist(f, o) < 40); if (exit) leave(G, exit); }
};

const fmt = J.fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const list = (o, name, v = x => x) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${name(k)} ${v(n)}`).join(', ') || '없음';
const hitName = k => J.EV_NAME[k] || J.MOB[k].n;
// 판이 끝나면 받는 구슬 (방 판만)
J.permGain = G => G.mode.rooms ? (G.win ? G.mode.floors * J.PERM_GAIN.room + J.PERM_GAIN.win : (G.floor - 1) * J.PERM_GAIN.room) : 0;
J.record = G => ({
  mode: G.modeId, win: G.win, floor: G.floor, floors: G.mode.floors, time: fmt(G.total), lv: G.lv, start: J.PART[G.start].n, cause: G.cause,
  rows: [
    ['맞은 피해', list(G.hits, hitName)],
    ['고른 카드', G.picks.slice(1).join(' → ') || '없음'],
    ...(G.perm.size ? [['둔갑 강화', [...G.perm].map(id => Object.values(J.PERM).flat().flatMap(t => t.opts).find(o => o.id === id).n).join(', ')]] : []),
    ...(G.mode.fork ? [['고른 길', G.paths.map(p => p === 'rest' ? '쉬는 길' : '험한 길').join(' → ') || '없음']] : []),
    ['모습별 시간', list(G.use, k => k, n => Math.round(n) + '초')],
    ...(G.mode.spells ? [['도술', G.spells.map(s => `${J.SPELLS[s.id].n} ${s.casts}번 (바꿀 때 ${s.sw})`).join(', ') || '없음']] : []),
    ['둔갑과 도술', `갈아 끼움 ${G.swaps}, 받아치기 ${G.bursts}, 풀이 ${G.releases}, 둔갑 씌우기 ${G.casts} (바꾼 적 ${list(G.turned, k => J.MOB[k].n)})`],
    ['사건', G.evs.map(e => J.EV_NAME[e]).join(', ') || '없음'],
    ['쓰러뜨린 적', list(G.kills, k => J.MOB[k].n)],
  ],
});
J.recordLine = r => `${J.MODES[r.mode].n} · ${r.win ? '끝까지 감' : `${r.floor}/${r.floors}구간에서 쓰러짐 (${r.cause})`} · ${r.time} · 레벨 ${r.lv} · 시작 ${r.start}`;
})(globalThis.J);
