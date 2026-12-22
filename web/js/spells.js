// 도술: 여우비, 홀리기 (설계서 v1 제안). 챕터 판에서만 쓴다.
(function (J) {
'use strict';
const {dist} = J;

J.learnSpell = (G, id) => {
  const s = J.SPELLS[id];
  G.spells.push({id, cd: s.cd, t: .5, n: 0, size: 1, last: -99, casts: 0, sw: 0});
  J.say(G, `${s.n} 도술을 배웠다! 저절로 나가고, 둔갑을 바꿀 때 한 번 더 나간다.`);
};

const formOf = G => G.fox.form || 'fox';
function cast(G, s, why) {
  const S = J.SPELLS[s.id], v = S[formOf(G)] || S.fox, f = G.fox;
  s.casts++; if (why === 'switch') s.sw++;
  if (s.id === 'rain') {
    const n = v.n + s.n * (v.aim && formOf(G) === 'rabbit' ? 2 : 1);
    const near = G.en.filter(e => !e.dead && !e.charm && J.MOB[e.k].dmg && dist(e, f) < v.spread);
    for (let i = 0; i < n; i++) {
      let x, y;
      if (v.aim && near.length) { const e = formOf(G) === 'rooster' ? near.sort((a, b) => dist(a, f) - dist(b, f))[i % near.length] : near[Math.floor(G.rnd() * near.length)]; x = e.x; y = e.y; }
      else { const a = G.rnd() * 6.28, r = Math.sqrt(G.rnd()) * v.spread; x = f.x + Math.cos(a) * r; y = f.y + Math.sin(a) * r; }
      G.drops.push({x, y, r: v.r * s.size, dmg: v.dmg, t: .45 + i * .04});
    }
    return;
  }
  const t = G.en.filter(e => !e.dead && e.k !== 'mouse' && e.k !== 'boss' && dist(e, f) < v.rng && !(e.charm > 0));
  t.sort(v.strong ? (a, b) => b.max * J.MOB[b.k].dmg - a.max * J.MOB[a.k].dmg : (a, b) => dist(a, f) - dist(b, f));
  for (const e of t.slice(0, v.n + s.n)) { e.charm = v.t * s.size; e.chg = null; G.fx.push({x: e.x, y: e.y, r: 24, t: .4, c: '#9b59d0'}); }
  G.fx.push({x: f.x, y: f.y, r: v.rng, t: .3, c: '#9b59d0'});
}

// 둔갑을 바꾸거나 풀 때 부른다.
J.switchCast = G => {
  for (const s of G.spells) if (G.t - s.last >= J.SWITCH_CAST) { s.last = G.t; cast(G, s, 'switch'); }
};

J.stepSpells = (G, dt) => {
  for (const s of G.spells) { s.t -= dt; if (s.t <= 0) { s.t = s.cd; cast(G, s, 'auto'); } }
  for (const d of G.drops) {
    d.t -= dt;
    if (d.t > 0) continue;
    for (const e of G.en) if (!e.dead && Math.hypot(e.x - d.x, e.y - d.y) < d.r + J.MOB[e.k].r) J.hurtEnemy(G, e, d.dmg, 0, 0);
    G.fx.push({x: d.x, y: d.y, r: d.r, t: .2, c: '#3b7dd8'});
  }
  G.drops = G.drops.filter(d => d.t > 0);
  // 풀숲 흔들림 뒤에 나오는 경쟁 토끼
  for (const p of G.pend) { p.t -= dt; if (p.t <= 0) for (let j = 0; j < p.n; j++) J.addEnemy(G, p.k, p.x + j * 22, p.y + j * 10); }
  G.pend = G.pend.filter(p => p.t > 0);
};

// 홀린 적: 가까운 다른 적에게 가서 친다. 주인공은 치지 않는다.
J.stepCharm = (G, e, dt) => {
  e.charm -= dt;
  const s = J.MOB[e.k], o = G.en.filter(x => x !== e && !x.dead && !(x.charm > 0)).sort((a, b) => dist(a, e) - dist(b, e))[0];
  if (!o) return;
  const d = dist(o, e) || 1;
  if (d > s.r + J.MOB[o.k].r + 4) J.move(G, e, (o.x - e.x) / d * s.sp * 1.2 * dt, (o.y - e.y) / d * s.sp * 1.2 * dt, s.r);
  else if (!(e.charmHit > G.t)) { J.hurtEnemy(G, o, 2, (o.x - e.x) / d * 120, (o.y - e.y) / d * 120); e.charmHit = G.t + .5; }
};

// 닭: 들어갈 때와 3초마다 내리꽂기
J.stepDive = (G, dt) => {
  const f = G.fox;
  if (f.form !== 'rooster') return;
  f.dive -= dt;
  if (G.still && J.STILL.stopDive) {             // 멈추면 쏘는 판: 뛰다가 멈추는 순간 내리꽂는다 (제안)
    if (Math.hypot(G.input.x, G.input.y) > .1) { f.mv = (f.mv || 0) + dt; return; }
    const ready = f.mv >= J.STILL.stopDive.run && f.dive <= 0; f.mv = 0;
    if (!ready) return;
    f.dive = J.STILL.stopDive.cd;
  } else {
    if (f.dive > 0) return;
    f.dive = J.DIVE.every;
  }
  const r = J.DIVE.r + G.up.dR, dmg = J.DIVE.dmg + G.up.dD;
  f.inv = Math.max(f.inv, J.DIVE.inv);
  for (const e of G.en) { const d = dist(e, f) || 1; if (d < r + J.MOB[e.k].r) J.hurtEnemy(G, e, dmg, (e.x - f.x) / d * 300, (e.y - f.y) / d * 300); }
  G.fx.push({x: f.x, y: f.y, r, t: .3, c: '#d9534f'}); G.dives++;
};
})(globalThis.J);
