// 자동 플레이어. 사람 실력을 흉내 내지 않는다: 판끼리 난이도를 견주는 자로만 쓴다.
const {J} = require('./load.js');

// 16방향 중 적에게서 멀고 갈 곳에 가까운 쪽으로 움직인다.
function steer(G) {
  const f = G.fox, exit = G.exits.length > 1 ? G.exits[f.hp >= G.hardHp ? 1 : 0] : G.exits[0];
  const up = G.t > 35, goal = f.y > 940 ? (up ? {x: 300, y: f.x < 370 && f.x > 230 ? 860 : 1000} : {x: 600, y: 1250}) : G.open ? exit : {x: 600, y: 450};
  let best = null, bs = Infinity;
  for (let i = 0; i <= 16; i++) {
    const a = i / 16 * 6.283, m = i < 16 ? 1 : 0, vx = Math.cos(a) * m, vy = Math.sin(a) * m, v = J.speed(G);
    let s = 0;
    for (const h of [.15, .4]) {
      const x = f.x + vx * v * h, y = f.y + vy * v * h;
      if (J.blocked(G, x, y, J.radius(G))) s += 6;
      for (const e of G.en) {
        const q = J.MOB[e.k]; if (!q.dmg) continue;
        const d = Math.hypot(e.x + (e.chg ? e.chg.vx * h : 0) - x, e.y + (e.chg ? e.chg.vy * h : 0) - y) - q.r - J.radius(G);
        if (d < 110) s += q.dmg * (d < 6 ? 10 : 60 / (d + 6));
      }
      s += Math.hypot(goal.x - x, goal.y - y) / (G.open || up ? 45 : 140);
    }
    if (s < bs) { bs = s; best = {x: vx, y: vy}; }
  }
  G.input = best;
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
function play(modeId, {start = 0, policy = 'event', rnd, hardHp = 9, onFloor, form} = {}) {
  const G = J.newGame(modeId, rnd); G.hardHp = hardHp; G.botForm = form;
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
