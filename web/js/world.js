// 지도와 부딪힘
(function (J) {
'use strict';
const M = J.MAP;
J.dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
J.side = y => Math.sign(y - 925);   // 아래 벽의 어느 쪽인가
const hits = (w, x, y, r) => x + r > w.x && x - r < w.x + w.w && y + r > w.y && y - r < w.y + w.h;
J.blocked = (G, x, y, r) => x < r || y < r || x > M.w - r || y > M.h - r ||
  M.walls.some(w => hits(w, x, y, r)) || (G.bar > 0 && hits(M.bar, x, y, r));
J.nearBar = (G, x, y, r) => G.bar > 0 && hits(M.bar, x, y, r);
J.move = (G, o, dx, dy, r) => {
  if (!J.blocked(G, o.x + dx, o.y, r)) o.x += dx;
  if (!J.blocked(G, o.x, o.y + dy, r)) o.y += dy;
};
J.los = (G, a, b) => { for (let k = 1; k < 12; k++) if (J.blocked(G, a.x + (b.x - a.x) * k / 12, a.y + (b.y - a.y) * k / 12, 2)) return false; return true; };   // 사이에 벽이 없나
// 방 판 길찾기: 20px 칸으로 목표까지 걸음 수를 채운다(벽은 막힘). 적과 봇이 담장을 돌아가게.
const C = 20;
J.field = (G, tx, ty, r = 16) => {
  const nx = Math.ceil(M.w / C), ny = Math.ceil(M.h / C), d = new Int16Array(nx * ny).fill(-1), q = new Int32Array(nx * ny);
  const free = new Uint8Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) free[j * nx + i] = J.blocked(G, i * C + C / 2, j * C + C / 2, r) ? 0 : 1;
  const s = Math.min(ny - 1, Math.max(0, Math.floor(ty / C))) * nx + Math.min(nx - 1, Math.max(0, Math.floor(tx / C)));
  let h = 0, t = 0; d[s] = 0; q[t++] = s;
  while (h < t) {
    const c = q[h++], i = c % nx, j = (c - i) / nx;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = j + dj, n = b * nx + a;
      if (a < 0 || b < 0 || a >= nx || b >= ny || d[n] >= 0 || !free[n]) continue;
      d[n] = d[c] + 1; q[t++] = n;
    }
  }
  return {d, nx, ny};
};
// (x, y)에서 목표 쪽으로 steps칸 따라간 자리. 길이 없으면 null
J.waypoint = (F, x, y, steps = 3) => {
  let i = Math.floor(x / C), j = Math.floor(y / C);
  if (i < 0 || j < 0 || i >= F.nx || j >= F.ny) return null;
  for (let k = 0; k < steps; k++) {
    let best = null, bd = F.d[j * F.nx + i] < 0 ? 1e9 : F.d[j * F.nx + i];
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= F.nx || b >= F.ny) continue;
      const v = F.d[b * F.nx + a];
      if (v >= 0 && v < bd && (di === 0 || dj === 0 || (F.d[j * F.nx + a] >= 0 && F.d[b * F.nx + i] >= 0))) { bd = v; best = [a, b]; }
    }
    if (!best) break;
    [i, j] = best;
  }
  return {x: i * C + C / 2, y: j * C + C / 2};
};
J.hitBar = (G, n) => {
  if (G.bar <= 0) return;
  G.bar = Math.max(0, G.bar - n);
  if (!G.bar) J.say(G, '나무 막이가 부서졌다.');
};
})(globalThis.J);
