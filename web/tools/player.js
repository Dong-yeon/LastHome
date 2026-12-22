// 자동 플레이어. 사람 실력을 흉내 내지 않는다: 판끼리 난이도를 견주는 자로만 쓴다.
const {J} = require('./load.js');

// 16방향 중 적에게서 멀고 갈 곳에 가까운 쪽으로 움직인다.
function steer(G) {
  const f = G.fox, exit = G.exits.length > 1 ? G.exits[f.hp >= G.hardHp ? 1 : 0] : G.exits[0];
  const up = G.t > 35; let goal = G.mode.rooms ? (G.open ? exit : {x: 360, y: 640}) : f.y > 940 ? (up ? {x: 300, y: f.x < 370 && f.x > 230 ? 860 : 1000} : {x: 600, y: 1250}) : G.open ? exit : {x: 600, y: 450};
  if (G.mode.rooms && !G.open) {                 // 방: 가장 가까운 적 쪽으로 다가간다 (가시뿜이는 물러나니)
    const t = G.en.filter(e => J.MOB[e.k].dmg && !(e.st > 0)).sort((a, b) => J.dist(a, f) - J.dist(b, f))[0];
    if (t && J.dist(t, f) > 200) goal = t;
  }
  if (G.mode.rooms) goal = around(G, f, goal);
  let best = null, bs = Infinity;
  for (let i = 0; i <= 16; i++) {
    const a = i / 16 * 6.283, m = i < 16 ? 1 : 0, vx = Math.cos(a) * m, vy = Math.sin(a) * m, v = J.speed(G);
    let s = 0;
    for (const h of [.15, .4]) {
      const x = f.x + vx * v * h, y = f.y + vy * v * h;
      if (J.blocked(G, x, y, J.radius(G))) s += 6;
      for (const b of G.eb) { const d = Math.hypot(b.x + b.vx * h - x, b.y + b.vy * h - y) - 7 - J.radius(G); if (d < 60) s += d < 4 ? 10 : 40 / (d + 6); }
      if (G.still && m && !G.open) s += .9;   // 멈춰야 쏘니 덜 움직인다
      for (const e of G.en) {
        const q = J.MOB[e.k]; if (!q.dmg || e.charm > 0) continue;
        const d = Math.hypot(e.x + (e.chg ? e.chg.vx * h : 0) - x, e.y + (e.chg ? e.chg.vy * h : 0) - y) - q.r - J.radius(G);
        if (d < 110) s += q.dmg * (d < 6 ? 10 : 60 / (d + 6));
      }
      s += Math.hypot(goal.x - x, goal.y - y) / (G.open || up ? 45 : G.mode.rooms ? 400 : 140);
    }
    if (s < bs) { bs = s; best = {x: vx, y: vy}; }
  }
  G.input = best;
}
// 방: 가는 길이 기둥에 막히면 기둥 옆을 먼저 목표로 삼는다.
function around(G, f, goal) {
  for (const w of J.MAP.walls) for (let k = 1; k <= 12; k++) {
    const x = f.x + (goal.x - f.x) * k / 12, y = f.y + (goal.y - f.y) * k / 12;
    if (!(x > w.x - 25 && x < w.x + w.w + 25 && y > w.y - 25 && y < w.y + w.h + 25)) continue;
    if (goal.y > w.y - 25 && goal.y < w.y + w.h + 25)   // 옆으로 가는 길: 기둥 위나 아래로 돈다
      return {x: f.x, y: Math.abs(f.y - w.y) < Math.abs(f.y - w.y - w.h) ? w.y - 50 : w.y + w.h + 50};
    return {x: f.x < w.x + w.w / 2 ? w.x - 50 : w.x + w.w + 50, y: goal.y < w.y ? w.y - 40 : w.y + w.h + 40};
  }
  return goal;
}
const POLICY = {
  none() {},                                     // 시작 둔갑도 안 쓴다
  start(G) { use(G, G.botForm || G.start); },    // 둔갑 하나만
  swap(G) {                                      // 장착한 둔갑과 맨몸을 돌아가며 (바꿀 때 도술)
    const f = G.fox, order = [...G.learned, null], next = order[(order.indexOf(f.form) + 1) % order.length];
    if (f.swap > 0) return;
    if (!f.form) { if (f.ki >= 5) J.toggle(G, next); return; }
    if (f.held >= 2.5 || f.ki < 1) J.toggle(G, next || f.form);
  },
  event(G) {                                     // 예고와 떼를 보고 바꾼다
    const near = G.en.filter(e => J.dist(e, G.fox) < 150).length, w = G.warns[0];
    const want = w ? (w.ty === 'line' ? 'tiger' : 'bear') : near >= 5 ? 'bear' : near >= 2 ? 'tiger' : null;
    if (want) use(G, G.learned.includes(want) ? want : G.start);
    else if (G.fox.form && !near) J.toggle(G, G.fox.form);
  },
};
function use(G, k) { if (G.fox.form !== k && G.fox.swap <= 0 && (G.fox.form || G.fox.ki >= 6)) J.toggle(G, k); }

function act(G, policy, rnd) {
  steer(G); POLICY[policy](G);
  if (G.spell && policy !== 'none' && G.spellCd <= 0 && G.fox.ki >= G.sp.cost &&
    G.en.filter(e => J.MOB[e.k].dmg && e.max >= 6 && J.dist(e, G.fox) < G.sp.rng).length >= 2) J.cast(G);
}
function play(modeId, {start = 0, policy = 'event', rnd, hardHp = 9, onFloor, form, still, perm} = {}) {
  const G = J.newGame(modeId, rnd, {still, perm}); G.hardHp = hardHp; G.botForm = form;
  J.choose(G, start);
  let fl = 0;
  while (!G.over && G.total < 1500) {
    while (G.choice) J.choose(G, Math.floor(rnd() * G.choice.cards.length));
    if (G.floor !== fl) { fl = G.floor; onFloor && onFloor(G); }
    act(G, policy); J.step(G, 1 / 60);
  }
  return G;
}
module.exports = {act, play};
