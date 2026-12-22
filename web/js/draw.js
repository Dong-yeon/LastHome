// 도형 그림. 상태를 읽기만 한다.
(function (J) {
'use strict';
const M = J.MAP, INK = '#16202c', RED = '#d8342b';
const HEAD = '"Black Han Sans",sans-serif', TEXT = '"Gowun Dodum",sans-serif';
let g, W = 960, H = 960, Z = 1.35;   // 판마다 캔버스 크기가 다르다: 벌판 960×960 카메라, 방 720×1080 방 전체

const circle = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); };
const label = (t, x, y, size, font = HEAD) => { g.font = `${size}px ${font}`; g.fillText(t, x, y); };
const dot = (x, y, r, fill, stroke, lw = 3) => { circle(x, y, r); g.fillStyle = fill; g.fill(); if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } };

function map(G) {
  g.fillStyle = '#f7efe0'; g.fillRect(0, 0, M.w, M.h);
  g.strokeStyle = '#e4d6bd'; g.lineWidth = 2; g.beginPath();
  for (let y = 0; y <= M.h; y += 60) { g.moveTo(0, y); g.lineTo(M.w, y); }
  g.stroke();
  g.fillStyle = '#8a5a34'; g.strokeStyle = '#5e3b20'; g.lineWidth = 3;
  for (const w of M.walls) { g.fillRect(w.x, w.y, w.w, w.h); g.strokeRect(w.x, w.y, w.w, w.h); }
  if (M.ledge) { g.fillStyle = INK; label('열린 틈', M.ledge.x + 80, 985, 18); }
  if (G.bar > 0) {
    const b = M.bar;
    g.fillStyle = '#c08a4a'; g.fillRect(b.x, b.y, b.w, b.h); g.strokeStyle = '#5e3b20';
    for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(b.x + i * 24, b.y); g.lineTo(b.x + i * 24 + 24, b.y + b.h); g.stroke(); }
    g.fillStyle = '#cfd6de'; g.fillRect(b.x, b.y + 56, b.w, 8);
    g.fillStyle = '#8a5a34'; g.fillRect(b.x, b.y + 56, b.w * G.bar / M.barHp, 8);
    g.fillStyle = INK; label('나무 막이', b.x + 60, 990, 18);
  }
}

function exits(G) {
  for (const o of G.exits) {
    g.fillStyle = !G.open ? '#bfb3a0' : o.path === 'hard' ? RED : '#e8902a';
    for (let i = 0; i < 4; i++) g.fillRect(o.x - 50 + i * 6, o.y - 30 + i * 15, 100 - i * 12, 13);
    g.fillStyle = INK;
    const wait = `${Math.ceil(J.CLEAR - G.t)}초 뒤`;
    if (!o.path) { label(G.open ? '출구 열림' : G.mode.rooms ? (J.MAP.boss ? '큰 토끼를 쓰러뜨리면 열린다' : `문: 남은 물결 ${J.MAP.waves.length - G.wave}`) : `출구 ${wait}`, o.x, o.y + 50, 20); continue; }
    label(`${o.path === 'hard' ? '험한 길' : '쉬는 길'}${G.open ? '' : ' · ' + wait}`, o.x, o.y + 50, 20);
    sign(o.x, o.y + 72, o);
  }
}
// 팻말: 얻는 것, 다음 구간의 적 섞음, 사건 순서
function sign(x, y, o) {
  g.fillStyle = '#fffaf0'; g.strokeStyle = '#5e3b20'; g.lineWidth = 3;
  g.fillRect(x - 125, y, 250, 100); g.strokeRect(x - 125, y, 250, 100);
  g.fillStyle = INK;
  label(o.path === 'hard' ? `카드 +1 · 체력 +${J.FORK.hardHeal} · 센 적 섞임` : `체력 +${J.FORK.restHeal}`, x, y + 20, 17, TEXT);
  label(J.MIX[o.plan.mix].n, x, y + 44, 17, TEXT);
  o.plan.events.forEach((e, i) => icon(e, x - 88 + i * 44, y + 75));
}
// 사건 그림: 돌진 = 화살, 에워쌈 = 점선 고리, 겹침 = 둘 다
function icon(e, x, y) {
  g.strokeStyle = g.fillStyle = RED; g.lineWidth = 3;
  if (e !== 'ring') { g.beginPath(); g.moveTo(x - 13, y); g.lineTo(x + 6, y); g.stroke(); g.beginPath(); g.moveTo(x + 14, y); g.lineTo(x + 4, y - 7); g.lineTo(x + 4, y + 7); g.fill(); }
  if (e !== 'line') { g.setLineDash([5, 4]); circle(x, y, e === 'both' ? 17 : 12); g.stroke(); g.setLineDash([]); }
}

function warnings(G) {
  g.strokeStyle = g.fillStyle = RED; g.lineWidth = 6;
  for (const w of G.warns) {
    g.globalAlpha = .35 + .35 * Math.abs(Math.sin(G.t * 10)); g.setLineDash([16, 10]);
    if (w.ty === 'line') {
      const ux = Math.cos(w.a), uy = Math.sin(w.a);
      g.beginPath(); g.moveTo(w.x + ux * 700, w.y + uy * 700); g.lineTo(w.x - ux * 200, w.y - uy * 200); g.stroke();
      g.beginPath(); g.moveTo(w.x + ux * 150, w.y + uy * 150); g.lineTo(w.x + ux * 190 - uy * 20, w.y + uy * 190 + ux * 20); g.lineTo(w.x + ux * 190 + uy * 20, w.y + uy * 190 - ux * 20); g.fill();
    } else { circle(w.x, w.y, 320); g.stroke(); }
    g.setLineDash([]); g.globalAlpha = 1;
  }
}

function boss(e) {   // 큰 토끼: 귀 둘, 웅크리면 납작, 뛰면 크게
  const s = J.MOB.boss, r = s.r, wind = e.sub === 'wind', air = e.sub === 'air';
  g.save(); g.translate(e.x, e.y);
  if (wind && e.ph === 'hop') g.scale(1.2, .75); if (air) g.scale(1.25, 1.25);
  g.fillStyle = e.hit > 0 ? RED : s.col; g.strokeStyle = INK; g.lineWidth = 4;
  for (const k of [-1, 1]) { g.beginPath(); g.ellipse(k * 15, -r - 14, 9, 24, k * .25, 0, 7); g.fill(); g.stroke(); }
  if (e.st > 0) g.globalAlpha = .45;
  circle(0, 0, r); g.fill(); g.stroke();
  dot(-11, -6, 4, INK); dot(11, -6, 4, INK); g.fillStyle = RED; circle(0, 6, 5); g.fill();
  g.restore(); g.globalAlpha = 1;
}
function enemy(e) {
  const s = J.MOB[e.k];
  if (e.k === 'boss') { boss(e); return; }
  if (e.charm > 0) { circle(e.x, e.y, s.r + 9); g.strokeStyle = '#9b59d0'; g.lineWidth = 4; g.stroke(); }
  if (s.dmg >= 2 && !(e.charm > 0)) { circle(e.x, e.y, s.r + 6); g.strokeStyle = RED; g.lineWidth = 3; g.setLineDash([7, 4]); g.stroke(); g.setLineDash([]); }   // 2 이상 아픈 적
  g.lineWidth = 3; g.strokeStyle = INK; g.fillStyle = e.hit > 0 ? RED : s.col;
  if (e.st > 0) g.globalAlpha = .45;
  if (e.hop >= J.HOP.go) { g.save(); g.translate(e.x, e.y + s.r * .3); g.scale(1.25, .7); g.translate(-e.x, -e.y); }   // 쉬는 토끼는 납작하게 웅크린다
  if (e.k === 'blob') {
    g.beginPath(); g.ellipse(e.x, e.y + 2, s.r + 3, s.r - 2, 0, 0, 7); g.fill(); g.stroke();
    dot(e.x - 5, e.y - 2, 3, '#fff'); dot(e.x + 5, e.y - 2, 3, '#fff');
  } else if (e.k === 'shell') {
    g.beginPath();
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 - 1.57; g.lineTo(e.x + Math.cos(a) * s.r, e.y + Math.sin(a) * s.r); }
    g.closePath(); g.fill(); g.lineWidth = 5; g.stroke();
  } else if (e.k === 'ghost') {
    g.globalAlpha = .55; g.beginPath(); g.arc(e.x, e.y - 3, s.r, 3.14, 0); g.lineTo(e.x + s.r, e.y + s.r); g.lineTo(e.x - s.r, e.y + s.r); g.closePath(); g.fill();
    g.setLineDash([4, 3]); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
  } else {
    circle(e.x, e.y, s.r); g.fill(); g.strokeStyle = e.k === 'mouse' ? INK : RED; g.stroke();
    g.fillStyle = INK; label(s.c, e.x, e.y + 1, s.r);
  }
  if (e.hop >= J.HOP.go) g.restore();
  g.globalAlpha = 1;
}

function fox(G) {
  const f = G.fox, R = J.radius(G);
  if (f.dash > 0) { g.globalAlpha = .4; dot(f.x - f.fx * 26, f.y - f.fy * 26, R * .8, '#f5f1ea'); g.globalAlpha = 1; }
  if (f.form === 'rabbit') {
    g.fillStyle = '#f5f1ea'; g.strokeStyle = INK; g.lineWidth = 2.5;
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(f.x + s * R * .55 - f.fx * R * .7, f.y - f.fy * R * .7 + R * .2, 7, 13, Math.atan2(f.fy, f.fx) + 1.57, 0, 7); g.fill(); g.stroke(); }
  }
  dot(f.x, f.y, R, f.inv > 0 && Math.floor(G.t * 20) % 2 ? '#fff' : '#3d5a80', INK);
  if (f.form === 'bear') { circle(f.x, f.y, R - 3); g.strokeStyle = '#8b5a3c'; g.lineWidth = 7; g.stroke(); }
  if (f.form === 'rooster') { g.fillStyle = '#d9534f'; g.beginPath(); g.moveTo(f.x - 9, f.y - R + 2); g.lineTo(f.x - 4, f.y - R - 12); g.lineTo(f.x + 1, f.y - R - 2); g.lineTo(f.x + 6, f.y - R - 12); g.lineTo(f.x + 10, f.y - R + 2); g.fill(); }
  else dot(f.x, f.y - R - 3, 6, INK);   // 어린 도사의 머리 묶음 (12/22). 도형 단계, 부딪힘 크기는 그대로
  g.fillStyle = '#fff'; label('도', f.x, f.y + 1, R);
  if (f.form === 'tiger') {
    g.fillStyle = '#f3c43b'; g.strokeStyle = INK; g.lineWidth = 2;
    for (const s of [-1, 0, 1]) {
      const x = f.x + f.fx * (R + 2) - f.fy * s * 8, y = f.y + f.fy * (R + 2) + f.fx * s * 8;
      g.beginPath(); g.moveTo(x + f.fx * 12, y + f.fy * 12); g.lineTo(x - f.fy * 4, y + f.fx * 4); g.lineTo(x + f.fy * 4, y - f.fx * 4); g.closePath(); g.fill(); g.stroke();
    }
  } else {
    g.beginPath(); g.moveTo(f.x + f.fx * (R + 7), f.y + f.fy * (R + 7)); g.lineTo(f.x + f.fx * R - f.fy * 6, f.y + f.fy * R + f.fx * 6); g.lineTo(f.x + f.fx * R + f.fy * 6, f.y + f.fy * R - f.fx * 6); g.fill();
  }
}

// 화면 밖에서 다가오는 적을 가장자리에 표시
function arrows(G, cx, cy) {
  for (const e of G.en) {
    if (!J.MOB[e.k].dmg) continue;
    const dx = (e.x - cx) * Z, dy = (e.y - cy) * Z, m = Math.max(Math.abs(dx), Math.abs(dy)), half = W / 2;
    if (m < half + 10) continue;
    const k = (half - 16) / m, x = half + dx * k, y = half + dy * k, a = Math.atan2(dy, dx), s = J.MOB[e.k].dmg >= 2 ? 15 : 9;
    g.globalAlpha = .75; g.fillStyle = J.MOB[e.k].dmg >= 2 || e.chg ? RED : '#4a4458';
    g.beginPath(); g.moveTo(x + Math.cos(a) * s, y + Math.sin(a) * s); g.lineTo(x + Math.cos(a + 2.4) * s, y + Math.sin(a + 2.4) * s); g.lineTo(x + Math.cos(a - 2.4) * s, y + Math.sin(a - 2.4) * s); g.fill();
    g.globalAlpha = 1;
  }
}

function hud(G) {
  const f = G.fox, need = J.KI.need;
  g.fillStyle = 'rgba(247,239,224,.88)'; g.fillRect(0, 0, W, f.form === 'bear' || G.spells.length ? 98 + Math.max(0, G.spells.length - 1) * 20 : 76);
  for (let i = 0; i < f.max; i++) {
    dot(30 + i * 30, 30, 11, '#cfd6de');
    if (i < f.hp) { g.fillStyle = RED; g.beginPath(); if (f.hp < i + 1) g.arc(30 + i * 30, 30, 11, 1.57, 4.71); else g.arc(30 + i * 30, 30, 11, 0, 7); g.fill(); }
  }
  g.fillStyle = '#cfd6de'; g.fillRect(19, 50, 15 * G.kmax, 12);
  g.fillStyle = f.form ? '#3b7dd8' : f.ki < need ? '#9aa6b2' : '#6aa0e8'; g.fillRect(19, 50, 15 * f.ki, 12);
  g.fillStyle = INK; g.fillRect(19 + 15 * need - 1, 46, 2, 20); g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(19, 50, 15 * G.kmax, 12);
  g.textAlign = 'left'; label(f.form ? '둔갑 중: 기운이 준다' : f.ki < need ? '기운 모으는 중' : '둔갑 가능', 28 + 15 * G.kmax, 57, 16);
  if (f.form === 'bear') label(`모은 힘 ${f.store}/6`, 19, 82, 18);
  g.textAlign = 'right'; label(`${G.floor}/${G.mode.floors}${G.mode.rooms ? '번째 방' : '구간'} ${J.fmt(G.t)}`, W - 20, 30, 24);
  label(`레벨 ${G.lv}`, W - 20, 58, 18);
  const form = f.form || 'fox';
  G.spells.forEach((s, i) => { const S = J.SPELLS[s.id], best = S.best === form;
    g.fillStyle = best ? '#9b59d0' : INK; label(`${S.n}${best ? ' ★' : ''} ${Math.max(0, s.t).toFixed(1)}`, W - 20, 82 + i * 20, 16); });
  g.textAlign = 'center';
  if (G.banner > 0 && G.floor === 1) {
    const by = G.mode.rooms ? 440 : H - 190;   // 방: 도사가 서는 아래쪽을 가리지 않게
    g.globalAlpha = Math.min(1, G.banner); g.fillStyle = 'rgba(22,32,44,.85)'; g.fillRect(30, by, W - 60, 100); g.fillStyle = '#fff';
    if (G.mode.rooms && G.still) {
      label('손을 떼고 멈추면 술불이 나간다', W / 2, by + 32, 28);
      label(G.mode.forms.includes('rooster') ? '토끼는 뛰면서 쏘고, 닭은 멈추는 순간 내리꽂는다' : '토끼로 둔갑하면 뛰면서도 쏜다', W / 2, by + 72, 22, TEXT); g.globalAlpha = 1;
    } else {
    label('술불은 저절로 나간다. 둔갑하면 술불이 바뀐다', W / 2, by + 32, 28);
    label(G.mode.rooms ? `적을 모두 쓰러뜨리면 위쪽 문이 열린다${G.still ? ' · 멈춰 있을 때만 쏜다' : ''}` : G.mode.fork ? '1분 버티면 위쪽에 출구 둘이 열린다. 팻말을 보고 고른다' : '1분 버티면 위쪽에 출구가 열린다', W / 2, by + 72, 22, TEXT); g.globalAlpha = 1;
    }
  }
  const B = G.boss;
  if (B && !B.dead) {   // 우두머리 체력 막대
    g.fillStyle = 'rgba(22,32,44,.8)'; g.fillRect(40, 84, W - 80, 22); g.fillStyle = RED; g.fillRect(43, 87, (W - 86) * Math.max(0, B.hp) / B.max, 16);
    g.fillStyle = '#fff'; g.textAlign = 'center'; label('큰 토끼', W / 2, 96, 16);
  }
  G.msg.slice(0, 3).forEach((m, i) => {
    g.globalAlpha = Math.min(1, m.life); g.font = `24px ${HEAD}`;
    const w = g.measureText(m.t).width + 24;
    g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(W / 2 - w / 2, 104 + i * 38, w, 32); g.fillStyle = INK; g.fillText(m.t, W / 2, 121 + i * 38); g.globalAlpha = 1;
  });
}

J.draw = (ctx, G, paused) => {
  g = ctx; W = g.canvas.width; H = g.canvas.height; Z = G.mode.rooms ? 1 : 1.35;
  const f = G.fox, hw = W / 2 / Z, hh = H / 2 / Z;
  let cx = Math.min(Math.max(f.x, hw), M.w - hw), cy = Math.min(Math.max(f.y, hh), M.h - hh);
  if (G.mode.rooms) { cx = M.w / 2; cy = H / 2 - (H - M.h); }   // 방 전체를 보이고, 위쪽 띠는 상태 표시에
  const ax = cx, ay = cy;
  if (G.shake > 0 && !paused) { const m = 10 * Math.min(1, G.shake / .15); cx += (Math.random() - .5) * m; cy += (Math.random() - .5) * m; }
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#e9dcc4'; g.fillRect(0, 0, W, H);
  g.setTransform(Z, 0, 0, Z, W / 2 - cx * Z, H / 2 - cy * Z); g.textAlign = 'center'; g.textBaseline = 'middle';
  map(G); exits(G);
  for (const o of G.fx) { g.globalAlpha = Math.min(1, o.t * 3); g.strokeStyle = o.c; g.lineWidth = 5; circle(o.x, o.y, o.r); g.stroke(); g.globalAlpha = 1; }
  for (const d of G.drops) { g.globalAlpha = .7; g.strokeStyle = '#3b7dd8'; g.lineWidth = 3; g.setLineDash([6, 5]); circle(d.x, d.y, d.r * (1 + d.t)); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
  for (const p of G.pend) { g.strokeStyle = '#4f8a3c'; g.lineWidth = 4; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(p.x + (i - 1) * 14, p.y + 8, 12, 3.6 + Math.sin(G.t * 30 + i) * .3, 5.8 + Math.sin(G.t * 30 + i) * .3); g.stroke(); } }
  warnings(G);
  const B = G.boss;
  if (B && !B.dead && B.mark) {   // 떨어질 자리
    const k = B.sub === 'air' ? 1 : 1 - B.t / J.BOSS.hop.wind;
    g.globalAlpha = .15 + .25 * k; g.fillStyle = RED; circle(B.mark.x, B.mark.y, J.BOSS.hop.r); g.fill(); g.globalAlpha = .8;
    g.strokeStyle = RED; g.lineWidth = 4; g.setLineDash([12, 8]); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
  }
  if (B && !B.dead && B.ph === 'ring' && B.shots === 0) { g.globalAlpha = .7; g.strokeStyle = '#e8902a'; g.lineWidth = 6; circle(B.x, B.y, J.MOB.boss.r + 10 + 40 * (B.t / J.BOSS.ring.wind)); g.stroke(); g.globalAlpha = 1; }
  for (const e of G.en) if (e.aim > 0) { g.globalAlpha = .6; g.strokeStyle = RED; g.lineWidth = 3; g.setLineDash([10, 8]); g.beginPath(); g.moveTo(e.x, e.y); g.lineTo(e.ax, e.ay); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
  G.en.forEach(enemy);
  for (const b of G.eb) dot(b.x, b.y, 7, '#6b8f3a', INK, 2);
  for (const s of G.shots) dot(s.x, s.y, s.r, '#e8902a');
  if (f.form === 'bear') for (let o = 0; o < G.up.orb; o++) { const a = f.orb + o * 6.283 / G.up.orb, r = J.radius(G) + 40; dot(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r, 11, '#e8902a', '#b8501a'); }
  fox(G);
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (!G.mode.rooms) arrows(G, ax, ay);
  hud(G);
  if (paused) { g.fillStyle = 'rgba(22,32,44,.5)'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; label('멈춤', W / 2, H / 2, 60); }
};
})(globalThis.J);
