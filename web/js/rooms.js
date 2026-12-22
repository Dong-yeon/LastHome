// 방 깨기 판 (12/22 제안): 물결, 가시뿜이, 적 탄
(function (J) {
'use strict';
const {dist, blocked} = J, M = J.MAP;

function spawnWave(G) {
  const f = G.fox;
  for (const [k, n] of J.MAP.waves[G.wave]) for (let i = 0; i < n; i++) {
    if (k === 'boss') { const e = G.boss = J.addEnemy(G, k, 360, 300); e.st = 1.2; G.fx.push({x: 360, y: 300, r: 60, t: .6, c: '#4a4458'}); J.say(G, '큰 토끼가 나타났다!'); continue; }
    for (let tries = 0; tries < 30; tries++) {
      const x = 60 + G.rnd() * (M.w - 120), y = 60 + G.rnd() * (M.h * .6);
      if (blocked(G, x, y, 24) || Math.hypot(x - f.x, y - f.y) < 300) continue;
      const e = J.addEnemy(G, k, x, y); e.st = .6 + G.rnd() * 1.2;   // 나타나서 잠깐 멈춤
      G.fx.push({x, y, r: 28, t: .5, c: '#4a4458'});
      break;
    }
  }
  G.wave++; G.waveT = 0;
}
const alive = G => G.en.some(e => !e.dead && J.MOB[e.k].dmg > 0);
J.roomClear = G => G.wave >= J.MAP.waves.length && !alive(G);

J.stepRoom = (G, dt) => {
  G.waveT += dt;
  G.flowT = (G.flowT || 0) - dt;
  if (J.MAP.walls.length && G.flowT <= 0) { G.flow = J.field(G, G.fox.x, G.fox.y); G.flowT = .25; }
  if (G.wave < J.MAP.waves.length && (G.wave === 0 ? G.waveT > .8 : !alive(G) || G.waveT > J.WAVE_MAX)) spawnWave(G);
  for (const b of G.eb) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.t -= dt;
    if (blocked(G, b.x, b.y, 3)) b.t = 0;
    else if (Math.hypot(b.x - G.fox.x, b.y - G.fox.y) < J.radius(G) + 7) { J.hurtFox(G, {k: b.k || 'spit'}); b.t = 0; }
  }
  G.eb = G.eb.filter(b => b.t > 0);
};

// 가시뿜이: 거리를 두고, 0.7초 겨눈 뒤(붉은 선으로 보임) 가시 한 발
J.stepShooter = (G, e, dt) => {
  const s = J.MOB[e.k], f = G.fox, d = dist(e, f) || 1, v = s.sp * dt;
  if (!e.aim && G.flow && J.MAP.walls.length && !J.los(G, e, f)) {   // 담 너머면 보이는 데까지 다가온다
    const w = J.waypoint(G.flow, e.x, e.y, 2);
    if (w) { const dx = w.x - e.x, dy = w.y - e.y, l = Math.hypot(dx, dy) || 1; J.move(G, e, dx / l * v, dy / l * v, s.r); }
    return;
  }
  if (!e.aim) {
    const k = d < 230 ? -1 : d > 360 ? 1 : 0;
    if (k) J.move(G, e, (f.x - e.x) / d * v * k, (f.y - e.y) / d * v * k, s.r);
    e.sh = (e.sh ?? s.shoot.every * G.rnd()) - dt;
    if (e.sh <= 0 && d < 520) { e.aim = s.shoot.wind; e.ax = f.x; e.ay = f.y; }
    return;
  }
  e.aim -= dt;
  if (e.aim > 0) return;
  const a = Math.atan2(e.ay - e.y, e.ax - e.x);
  G.eb.push({x: e.x, y: e.y, vx: Math.cos(a) * s.shoot.sp, vy: Math.sin(a) * s.shoot.sp, t: 3});
  e.aim = 0; e.sh = s.shoot.every;
};

// 우두머리 큰 토끼 (제안). 큰 공격은 모두 예고: 뛰기 전 붉은 원(떨어질 자리), 쏘기 전 주황 고리.
J.stepBoss = (G, e, dt) => {
  const B = J.BOSS, f = G.fox, slow = e.hp < e.max * B.rage ? 1 / B.rageSpeed : 1;   // 체력이 절반 아래면 빨라진다
  e.kb.x = e.kb.y = 0;
  if (!e.ph) Object.assign(e, {ph: 'hop', sub: 'rest', t: B.hop.rest, n: 0});
  e.t -= dt;
  if (e.ph === 'hop') {
    if (e.sub === 'air') {
      const k = Math.max(0, e.t / B.hop.air);
      e.x = e.mark.x + (e.from.x - e.mark.x) * k; e.y = e.mark.y + (e.from.y - e.mark.y) * k;
      if (e.t > 0) return;
      const R = J.radius(G);
      if (dist(f, e.mark) < B.hop.r + R) J.hurtFox(G, {k: 'bossLand'});
      G.fx.push({x: e.x, y: e.y, r: B.hop.r, t: .35, c: '#d8342b'}); G.shake = Math.max(G.shake, .2);
      Object.assign(e, {sub: 'rest', t: B.hop.rest * slow, mark: null}); e.n++;
      return;
    }
    if (e.t > 0) return;
    if (e.sub === 'wind') { Object.assign(e, {sub: 'air', t: B.hop.air, from: {x: e.x, y: e.y}}); return; }
    if (e.n >= B.hop.n) { Object.assign(e, {ph: 'ring', sub: 'wind', t: B.ring.wind * slow, shots: 0}); return; }
    let x = Math.min(Math.max(f.x, 60), J.MAP.w - 60), y = Math.min(Math.max(f.y, 80), J.MAP.h - 60);
    if (blocked(G, x, y, J.MOB.boss.r)) { x = e.x; y = e.y; }
    Object.assign(e, {sub: 'wind', t: B.hop.wind * slow, mark: {x, y}});
    return;
  }
  if (e.ph === 'ring') {
    if (e.t > 0) return;
    const off = e.shots * Math.PI / B.ring.n;
    for (let i = 0; i < B.ring.n; i++) { const a = i / B.ring.n * 6.283 + off; G.eb.push({x: e.x, y: e.y, vx: Math.cos(a) * B.ring.sp, vy: Math.sin(a) * B.ring.sp, t: 4, k: 'bossShot'}); }
    e.shots++;
    if (e.shots < 2) { e.t = B.ring.twice; return; }
    e.ph = 'call';
  }
  if (e.ph === 'call') {
    const have = G.en.filter(o => o.k === 'rab' && !o.dead).length;
    for (let i = 0; i < Math.min(B.call.n, B.call.max - have); i++) {
      const a = G.rnd() * 6.283, x = e.x + Math.cos(a) * 80, y = e.y + Math.sin(a) * 80;
      if (!blocked(G, x, y, 14)) { const r = J.addEnemy(G, 'rab', x, y); r.st = .6; }
    }
    Object.assign(e, {ph: 'hop', sub: 'rest', t: B.hop.rest * slow, n: 0});
  }
};
})(globalThis.J);
