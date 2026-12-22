// 주인공: 둔갑, 풀이, 기본 공격, 도술, 맞기
(function (J) {
'use strict';
const {dist, move, hitBar, nearBar} = J, R = J.RELEASE;

J.has = (G, k) => G.fox.form === k;
J.radius = G => 18 + (J.has(G, 'bear') ? 5 : 0);
J.speed = G => 150 * (J.has(G, 'rabbit') ? 1.5 + G.up.rs : 1) * (J.has(G, 'tiger') ? .85 : 1) * (J.has(G, 'bear') ? .8 : 1) * (J.has(G, 'rooster') ? 1.1 : 1) *
  (G.fox.dash > 0 ? R.dashSp : 1);
J.formName = G => G.fox.form ? J.PART[G.fox.form].n : '맨몸';

// 둔갑을 바꾼다. 새 몸이 벽에 끼면 되돌리고 false
function setForm(G, k) {
  const f = G.fox, old = f.form;
  f.form = k;
  if (J.blocked(G, f.x, f.y, J.radius(G))) { f.form = old; return false; }
  const held = f.held; f.held = 0;
  G.fx.push({x: f.x, y: f.y, r: 34, t: .3, c: k ? J.PART[k].col : '#3d5a80'});
  if (old === 'bear') burst(G);
  if (old && G.rel[old] && held >= R.hold) release(G, old);
  if (k === 'rooster') f.dive = 0;
  if (k === 'rabbit' && G.perm.has('r2b')) f.inv = Math.max(f.inv, .6);
  if (G.spells.length) J.switchCast(G);
  return true;
}
function release(G, k) {
  const f = G.fox;
  G.releases++;
  if (k === 'rabbit') {
    f.dash = R.dash; f.inv = Math.max(f.inv, R.dash); J.say(G, '풀이: 빠져나간다!');
    if (G.perm.has('r3a')) for (let i = 0; i < 8; i++) shoot(G, {...G.F.rabbit, dmg: 2}, i * Math.PI / 4);
    return;
  }
  const T = G.F.tiger, e = nearest(G, T.rng), a = e ? Math.atan2(e.y - f.y, e.x - f.x) : Math.atan2(f.fy, f.fx);
  shoot(G, {...T, dmg: T.dmg * R.shot, r: T.r * 1.3}, a); J.say(G, '풀이: 마지막 한 방!');
}

J.toggle = (G, k) => {
  const f = G.fox;
  if (G.over || G.choice || f.swap > 0) return;
  if (!G.learned.includes(k)) { J.say(G, '아직 배우지 않은 둔갑이다 (레벨업 때 배운다).'); return; }
  const next = J.has(G, k) ? null : k;
  if (next && !f.form && f.ki < J.KI.need) { J.say(G, `기운이 모자라다 (${J.KI.need} 필요).`); return; }
  if (!setForm(G, next)) { J.say(G, '여기선 그렇게 바꿀 수 없다.'); return; }
  f.swap = 1; G.swaps++;
};

J.stepKi = (G, dt) => {
  const f = G.fox;
  if (!f.form) { f.ki = Math.min(G.kmax, f.ki + dt * G.kreg); return; }
  f.held += dt; f.ki -= dt * Math.max(.3, G.D[f.form]);
  if (f.ki > 0) return;
  f.ki = 0;
  if (setForm(G, null)) J.say(G, '기운이 다해 둔갑이 풀렸다.');
};

function burst(G) {   // 곰 받아치기
  const f = G.fox, n = f.store, rr = 230 + G.up.bR, dmg = 3 + (3 + G.up.bP) * n;
  let k = 0;
  f.store = 0;
  for (const e of G.en) {
    const d = dist(e, f) || 1;
    if (d < rr + J.MOB[e.k].r) { J.hurtEnemy(G, e, dmg, (e.x - f.x) / d * 600, (e.y - f.y) / d * 600); k++; }
  }
  if (nearBar(G, f.x, f.y, rr)) hitBar(G, dmg);
  G.fx.push({x: f.x, y: f.y, r: rr, t: .45, c: '#8b5a3c'}, {x: f.x, y: f.y, r: rr * .6, t: .35, c: '#e8902a'});
  G.shake = .25 + .05 * n; G.bursts++;
  J.say(G, `받아치기! 모은 힘 ${n} → ${dmg}피해, ${k}마리`);
}

// 방에서는 기둥 너머 적보다 보이는 적을 먼저 노린다 (벌판판은 원래대로).
const seen = (G, e) => { for (let k = 1; k < 10; k++) { const x = G.fox.x + (e.x - G.fox.x) * k / 10, y = G.fox.y + (e.y - G.fox.y) * k / 10; if (J.blocked(G, x, y, 2)) return false; } return true; };
const nearest = (G, rng) => {
  const a = G.en.filter(e => dist(e, G.fox) < rng).sort((a, b) => dist(a, G.fox) - dist(b, G.fox));
  return G.mode.rooms ? a.find(e => seen(G, e)) || a[0] : a[0];
};
function shoot(G, T, a) {
  const f = G.fox;
  G.shots.push({x: f.x, y: f.y, vx: Math.cos(a) * T.sp, vy: Math.sin(a) * T.sp, t: T.life, dmg: T.dmg, r: T.r, pierce: T.pierce, kb: T.kb, heavy: T.heavy, hit: new Set()});
  if (T.heavy) { move(G, f, -Math.cos(a) * 6, -Math.sin(a) * 6, J.radius(G)); G.shake = Math.max(G.shake, .06); }
}
J.stepFire = (G, dt) => {
  const f = G.fox; let T = G.F[f.form || 'fox'];
  if (T.orbit) {
    f.orb += dt * 4;
    for (let o = 0; o < G.up.orb; o++) {
      const a = f.orb + o * 6.283 / G.up.orb, x = f.x + Math.cos(a) * (J.radius(G) + 40), y = f.y + Math.sin(a) * (J.radius(G) + 40);
      for (const e of G.en) if (!e.dead && e.orbAt <= G.t && Math.hypot(e.x - x, e.y - y) < J.MOB[e.k].r + 11) {
        const d = dist(e, f) || 1;
        J.hurtEnemy(G, e, T.dmg, (e.x - f.x) / d * 380, (e.y - f.y) / d * 380); e.orbAt = G.t + .35;
      }
      if (nearBar(G, x, y, 11) && G.barAt <= G.t) { hitBar(G, 1); G.barAt = G.t + .35; }
    }
    return;
  }
  if (G.fireCd > 0) return;
  if (G.still && Math.hypot(G.input.x, G.input.y) > .1 && !(J.STILL.runFire && f.form === 'rabbit')) return;   // 멈췄을 때만 쏜다. 토끼는 뛰면서도 (제안)
  const B = J.MAP.bar, bar = {x: B.x + 60, y: 925};
  const tg = nearest(G, T.rng) || (G.bar > 0 && dist(f, bar) < 220 ? bar : null);
  if (!tg) return;
  const a = Math.atan2(tg.y - f.y, tg.x - f.x);
  if (f.form === 'rabbit' && G.perm.has('r3b') && Math.hypot(G.input.x, G.input.y) <= .1) T = {...T, dmg: 2};
  if (T.spread) for (let i = 0; i < T.spread; i++) shoot(G, T, a + (i - (T.spread - 1) / 2) * .25);
  else shoot(G, T, a + (G.rnd() - .5) * (T.jit || 0));
  G.fireCd = T.cd;
};
J.stepShots = (G, dt) => {
  for (const s of G.shots) {
    s.x += s.vx * dt; s.y += s.vy * dt; s.t -= dt;
    if (nearBar(G, s.x, s.y, s.r)) { hitBar(G, s.pierce ? 3 : 1); s.t = 0; continue; }
    if (J.blocked(G, s.x, s.y, 2)) { s.t = 0; continue; }
    for (const e of G.en) if (!e.dead && !s.hit.has(e) && Math.hypot(e.x - s.x, e.y - s.y) < J.MOB[e.k].r + s.r) {
      J.hurtEnemy(G, e, s.dmg, s.vx * (s.kb || .15), s.vy * (s.kb || .15)); s.hit.add(e);
      if (s.heavy) { G.shake = Math.max(G.shake, .14); e.stun = .4; G.fx.push({x: e.x, y: e.y, r: 30, t: .18, c: '#e0a800'}); }
      if (!s.pierce) { s.t = 0; break; }
    }
  }
};

J.cast = G => {   // 둔갑 씌우기
  const f = G.fox, S = G.sp;
  if (G.over || G.choice) return;
  if (!G.spell) { J.say(G, '아직 배우지 않은 도술이다 (레벨업 때 배운다).'); return; }
  if (G.spellCd > 0) { J.say(G, `도술을 다시 쓰려면 ${Math.ceil(G.spellCd)}초.`); return; }
  if (f.ki < S.cost) { J.say(G, `기운이 모자라다 (${S.cost} 필요).`); return; }
  const power = e => e.max * J.MOB[e.k].dmg;
  const t = G.en.filter(e => !e.dead && e.k !== 'mouse' && dist(e, f) < S.rng).sort((a, b) => power(b) - power(a)).slice(0, S.n);
  G.fx.push({x: f.x, y: f.y, r: S.rng, t: .35, c: '#9b59d0'});
  if (!t.length) { J.say(G, '근처에 바꿀 적이 없다.'); return; }
  f.ki -= S.cost; G.spellCd = S.cd; G.casts++;
  for (const e of t) {
    G.turned[e.k] = (G.turned[e.k] || 0) + 1;
    Object.assign(e, {k: 'mouse', hp: 1, max: 1, chg: null, stun: 0});
    G.fx.push({x: e.x, y: e.y, r: 26, t: .4, c: '#9b59d0'});
  }
  J.say(G, `${S.name}! ${t.length}마리가 생쥐가 됐다.`);
};

J.hurtFox = (G, e) => {
  const f = G.fox, bear = J.has(G, 'bear');
  let n = J.MOB[e.k].dmg;
  if (f.inv > 0 || G.over) return;
  if (bear) { n /= 2; f.store = Math.min(6, f.store + 1); G.fx.push({x: f.x, y: f.y, r: J.radius(G) + 14, t: .25, c: '#8b5a3c'}); }
  f.hp -= n; f.inv = bear ? .6 : 1;
  const by = e.ev || e.k;
  G.hits[by] = (G.hits[by] || 0) + n;
  if (f.hp <= 0) { G.cause = e.ev ? `${J.EV_NAME[e.ev]}의 ${J.MOB[e.k].n}` : J.MOB[e.k].n; J.end(G, false); }
};
})(globalThis.J);
