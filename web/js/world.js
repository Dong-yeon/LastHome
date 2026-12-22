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
J.hitBar = (G, n) => {
  if (G.bar <= 0) return;
  G.bar = Math.max(0, G.bar - n);
  if (!G.bar) J.say(G, '나무 막이가 부서졌다.');
};
})(globalThis.J);
