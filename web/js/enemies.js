// 적: 나오기, 사건(돌진·에워쌈·겹침), 움직임
(function (J) {
'use strict';
const {dist, blocked, side, move} = J, M = J.MAP;

J.addEnemy = (G, k, x, y) => {
  const hp = Math.ceil(J.MOB[k].hp * (1 + G.t / 200) * (1 + G.mode.hpUp * (G.floor - 1)));
  const e = {k, x, y, hp, max: hp, hit: 0, stun: 0, orbAt: 0, kb: {x: 0, y: 0}};
  G.en.push(e);
  return e;
};
J.hurtEnemy = (G, e, n, kx, ky) => {
  e.hp -= n; e.hit = .12; e.kb.x += kx; e.kb.y += ky;
  if (e.hp > 0 || e.dead) return;
  e.dead = true; G.kills[e.k] = (G.kills[e.k] || 0) + 1; J.gainXP(G, J.XP[e.k] || 1);
};

function place(G, k, n) {   // 주인공 둘레 화면 밖, 벽의 같은 쪽
  const f = G.fox;
  for (let i = 0; i < 14; i++) {
    const a = G.rnd() * 6.28, x = f.x + Math.cos(a) * 420, y = f.y + Math.sin(a) * 420;
    if (blocked(G, x, y, 22) || side(y) !== side(f.y)) continue;
    if (k === 'rab' && G.mode.rabWarn) { G.pend.push({k, n, x, y, t: 1}); return; }   // 1초 전 풀숲 흔들림 (설계서 v1 제안)
    for (let j = 0; j < n; j++) J.addEnemy(G, k, x + j * 22, y + j * 10);
    return;
  }
}
function spawn(G) {
  const r = G.rnd(), m = J.MIX[G.plan.mix].t.find(([, p, from]) => G.t > from && r < p);
  place(G, m ? m[0] : 'blob', m ? m[3] : 1);
  if (G.plan.hard && G.t > 8 && ++G.hardN % J.FORK.hardEvery === 0) place(G, G.rnd() < .5 ? 'tig' : 'shell', 1);
}
J.stepSpawn = (G, dt) => {
  G.spawnCd -= dt;
  if (G.spawnCd > 0) return;
  spawn(G); if (G.t > 50) spawn(G);
  G.spawnCd = Math.max(1.9, 3.3 - G.t / 90) / (1 + G.mode.rateUp * (G.floor - 1));
};

// 구간 계획. 갈림길 팻말이 이 내용을 미리 보여 준다.
J.makePlan = (G, floor, hard) => {
  if (G.mode.events) return {mix: G.mode.mix, hard: false, events: [0, 1, 2, 3, 4].map(i => G.mode.events[i % G.mode.events.length])};
  if (!G.mode.planned) return {mix: 'even', hard: false, events: null};
  const one = () => G.rnd() < .5 ? 'line' : 'ring', last = floor === G.mode.floors;
  const events = last ? [one(), 'both', 'both', 'both', 'both'] : [one(), one(), one(), one(), one()];
  const mix = floor === 1 || last ? 'even' : ['even', 'tough', 'quick'][Math.floor(G.rnd() * 3)];
  return {mix, hard, events};
};

function warn(G) {
  const f = G.fox, plan = G.plan.events, ev = plan ? plan[G.evFloor++ % plan.length] : G.evN % 2 ? 'ring' : 'line';
  G.evN++; G.evs.push(ev);
  if (ev !== 'ring') {
    let a = 0;
    for (let i = 0; i < 20; i++) {
      a = G.rnd() * 6.28;
      const x = f.x + Math.cos(a) * 460, y = f.y + Math.sin(a) * 460;
      if (x > 40 && x < M.w - 40 && y > 40 && y < M.h - 40 && side(y) === side(f.y)) break;
    }
    G.warns.push({ty: 'line', a, x: f.x, y: f.y, t: J.EVENT.warn});
  }
  if (ev !== 'line') G.warns.push({ty: 'ring', x: f.x, y: f.y, t: J.EVENT.warn});
  J.say(G, {line: '한 줄로 돌진해 온다! (꿰뚫는 불이 유리)', ring: '사방에서 떼가 에워싼다! (둘레 불이 유리)', both: '돌진과 에워쌈이 함께 온다!'}[ev]);
}
// 유리한 둔갑을 아직 못 배웠으면 수를 줄인다.
function fire(G, w) {
  if (w.ty === 'line') {
    const ux = Math.cos(w.a), uy = Math.sin(w.a), full = G.learned.includes('tiger'), v = full ? 230 : 170;
    for (let i = 0; i < (full ? 7 : 4); i++) {
      const x = w.x + ux * (460 + i * 36), y = w.y + uy * (460 + i * 36);
      if (blocked(G, x, y, 16) || side(y) !== side(w.y)) continue;
      Object.assign(J.addEnemy(G, 'run', x, y), {ev: 'line', chg: {vx: -ux * v, vy: -uy * v, t: 4 * 230 / v}});
    }
    return;
  }
  const n = G.learned.includes('bear') ? 12 : 7;
  for (let i = 0; i < n; i++) {
    const a = i / n * 6.28, x = w.x + Math.cos(a) * 320, y = w.y + Math.sin(a) * 320;
    if (!blocked(G, x, y, 17) && side(y) === side(w.y)) J.addEnemy(G, 'blob', x, y).ev = 'ring';
  }
}
J.stepEvents = (G, dt) => {
  G.nextEv -= dt;
  if (G.nextEv <= 0 && G.t < J.CLEAR + 20) { warn(G); G.nextEv = J.EVENT.every; }
  for (const w of G.warns) { w.t -= dt; if (w.t <= 0) fire(G, w); }
  G.warns = G.warns.filter(w => w.t > 0);
};

// 방에서는 기둥에 막히면 옆으로 돌아 나간다 (벌판판은 원래대로 두어 비교 시험이 그대로 맞게).
function chase(G, e, ux, uy, step, r) {
  if (G.flow && J.MAP.walls.length) {   // 담장이 있는 방: 길찾기 칸을 따라간다
    const w = J.waypoint(G.flow, e.x, e.y, 2);
    if (w) { const dx = w.x - e.x, dy = w.y - e.y, l = Math.hypot(dx, dy); if (l > 4) { ux = dx / l; uy = dy / l; } }
  }
  const x0 = e.x, y0 = e.y;
  move(G, e, ux * step, uy * step, r);
  if (Math.hypot(e.x - x0, e.y - y0) > step * .5) { e.sl = 0; return; }
  if (!e.sl) e.sl = G.rnd() < .5 ? 1 : -1;     // 막히면 한쪽을 골라 그쪽으로 끝까지 돈다
  const x1 = e.x, y1 = e.y;
  move(G, e, -uy * e.sl * step, ux * e.sl * step, r);
  if (e.x === x1 && e.y === y1) e.sl = -e.sl;   // 옆으로도 막히면 반대로 돈다
}

J.stepEnemies = (G, dt) => {
  const f = G.fox, R = J.radius(G);
  for (const e of G.en) {
    const s = J.MOB[e.k], d = dist(e, f) || 1, v = s.sp * (1 + G.t / 300);
    e.hit -= dt;
    if (e.st > 0) e.st -= dt;
    else if (e.charm > 0) J.stepCharm(G, e, dt);
    else if (e.k === 'boss') J.stepBoss(G, e, dt);
    else if (s.shoot && !e.chg && !(e.stun > 0)) J.stepShooter(G, e, dt);
    else if (e.stun > 0) e.stun -= dt;
    else if (e.chg) { e.chg.t -= dt; move(G, e, e.chg.vx * dt, e.chg.vy * dt, s.r); if (e.chg.t <= 0) e.chg = null; }
    else if (G.mode.rooms && e.k === 'rab') {
      const H = J.HOP, c = H.go + H.rest; e.hop = ((e.hop ?? G.rnd() * c) + dt) % c;
      if (e.hop < H.go) chase(G, e, (f.x - e.x) / d, (f.y - e.y) / d, v * H.sp * dt, s.r);
    }
    else if (G.mode.rooms) chase(G, e, (f.x - e.x) / d, (f.y - e.y) / d, v * dt, s.r);
    else move(G, e, (f.x - e.x) / d * v * dt, (f.y - e.y) / d * v * dt, s.r);
    move(G, e, e.kb.x * dt, e.kb.y * dt, s.r);
    e.kb.x *= Math.pow(.02, dt); e.kb.y *= Math.pow(.02, dt);
    if (d < s.r + R && s.dmg > 0 && !(e.charm > 0) && e.sub !== 'air') J.hurtFox(G, e);   // 공중의 큰 토끼는 닿아도 안 아프다(내려찍기로 친다)
  }
  for (let i = 0; i < G.en.length; i++) for (let k = i + 1; k < G.en.length; k++) {   // 서로 겹치지 않게
    const a = G.en[i], b = G.en[k], dx = b.x - a.x, dy = b.y - a.y, dd = Math.hypot(dx, dy);
    if (!(dd > 0 && dd < 32)) continue;
    const p = (32 - dd) / 2 / dd;
    const ra = G.mode.rooms ? J.MOB[a.k].r : 14, rb = G.mode.rooms ? J.MOB[b.k].r : 14;   // 방: 제 몸 크기로 (기둥에 박히지 않게)
    if (!blocked(G, a.x - dx * p, a.y - dy * p, ra)) { a.x -= dx * p; a.y -= dy * p; }
    if (!blocked(G, b.x + dx * p, b.y + dy * p, rb)) { b.x += dx * p; b.y += dy * p; }
  }
};
})(globalThis.J);
