// 방 깨기 판 (12/22 제안): 물결, 가시뿜이, 적 탄
(function (J) {
'use strict';
const {dist, blocked} = J, M = J.MAP;

function spawnWave(G) {
  const f = G.fox;
  for (const [k, n] of J.MAP.waves[G.wave]) for (let i = 0; i < n; i++) {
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
  if (G.wave < J.MAP.waves.length && (G.wave === 0 ? G.waveT > .8 : !alive(G) || G.waveT > J.WAVE_MAX)) spawnWave(G);
  for (const b of G.eb) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.t -= dt;
    if (blocked(G, b.x, b.y, 3)) b.t = 0;
    else if (Math.hypot(b.x - G.fox.x, b.y - G.fox.y) < J.radius(G) + 7) { J.hurtFox(G, {k: 'spit'}); b.t = 0; }
  }
  G.eb = G.eb.filter(b => b.t > 0);
};

// 가시뿜이: 거리를 두고, 0.7초 겨눈 뒤(붉은 선으로 보임) 가시 한 발
J.stepShooter = (G, e, dt) => {
  const s = J.MOB[e.k], f = G.fox, d = dist(e, f) || 1, v = s.sp * dt;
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
})(globalThis.J);
