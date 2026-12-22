// 화면 요소, 입력, 반복. 규칙은 여기 두지 않는다.
(function (J) {
'use strict';
const $ = id => document.getElementById(id), cv = $('cv'), ctx = cv.getContext('2d');
const store = {   // 이 브라우저에만 남는 기록과 소감. 힘은 넘기지 않는다
  get(k, d) { try { return JSON.parse(localStorage.getItem('dosul.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('dosul.' + k, JSON.stringify(v)); } catch { /* 저장이 막힌 창에서도 판은 돈다 */ } },
};
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const QS = ['q1', 'q2', 'q3', 'q4', 'q5'];
let perm = store.get('perm', []), beads = store.get('beads', 0), permView = false;   // 영구 강화 (12/22 사용자 확정, 내용은 제안)
let still = store.get('still', true), G, keys = {}, drag = null, paused = false, last = 0, shown = null, shownAt = 0, ended = false, modeId = store.get('mode2', 'rm1'), runs = store.get('runs', []);
if (!J.MODES[modeId]) modeId = 'rm1';   // 12/22 사용자: 모바일, 멈추면 쏜다 → 방 판이 기본

// 칸 1~4: 챕터 판은 장착한 둔갑 뒤에 잠긴 칸, 다른 판은 둔갑 셋과 둔갑 씌우기
const slots = () => J.MODES[modeId].forms ? [0, 1, 2, 3].map(i => J.MODES[modeId].forms[i] || 'locked') : [...J.FORMS, 'spell'];
function buildSlots() {
  $('forms').replaceChildren(...slots().map((k, i) => { const b = el('button', {className: 'bt', type: 'button', onclick: () => { act(k); cv.focus({preventScroll: true}); }}, el('b', {textContent: `${i + 1} ${k === 'spell' ? J.SPELL.name : k === 'locked' ? '빈 칸' : J.PART[k].n}`}), el('small')); b.dataset.k = k; return b; }));
}
function fit() {   // 방 판은 휴대폰 세로 화면(방 전체 + 위쪽 상태 띠), 벌판판은 예전 정사각 카메라
  const room = J.MODES[modeId].rooms, w = room ? 720 : 960, h = room ? 1080 : 960;
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  document.body.classList.toggle('phone', !!room);
}
function start() { fit(); buildSlots(); G = J.game = J.newGame(modeId, Math.random, {still, perm: J.MODES[modeId].rooms ? perm : []}); paused = ended = false; shown = null; $('over').hidden = true; sync(); cv.focus({preventScroll: true}); }

// 코어의 상태가 바뀌면 겹쳐 뜨는 화면을 맞춘다.
function sync() {
  if (G.choice !== shown) { shown = G.choice; shownAt = performance.now(); renderPick(); }
  if (G.over && !ended) { ended = true; finish(); }
  $('pause').textContent = paused ? '계속' : '멈춤';
  const f = G.fox;
  document.querySelectorAll('#forms button').forEach(b => {
    const k = b.dataset.k, spell = k === 'spell', known = spell ? G.spell : G.learned.includes(k);
    const locked = k === 'locked' || (spell ? G.mode.noSpell : G.mode.forms && !G.mode.forms.includes(k));
    b.disabled = !known; b.classList.toggle('on', f.form === k); b.setAttribute('aria-pressed', f.form === k);
    b.lastChild.textContent = locked ? '잠김' : !known ? '아직 못 배움' : spell ? (G.spellCd > 0 ? `${Math.ceil(G.spellCd)}초 뒤` : `기운 ${G.sp.cost}`) : f.form === k ? '누르면 풀기' : J.PART[k].t;
  });
}

// 둔갑 강화 화면. 단계마다 둘 중 하나, 같은 단계 안에서 바꾸기는 공짜, 되돌리면 구슬을 모두 돌려받는다.
const TIERS = J.PERM.rabbit, permName = id => TIERS.flatMap(t => t.opts).find(o => o.id === id).n;
const tierOf = i => perm.find(id => TIERS[i].opts.some(o => o.id === id));
function savePerm() { store.set('perm', perm); store.set('beads', beads); start(); }
function buy(i, id) {
  const had = tierOf(i);
  if (had === id || (i > 0 && !tierOf(i - 1))) return;
  if (had) perm = perm.map(x => x === had ? id : x);
  else { if (beads < TIERS[i].cost) return; beads -= TIERS[i].cost; perm = [...perm, id]; }
  savePerm();
}
function permPanel(box) {
  box.replaceChildren(el('div', {className: 'big', textContent: '토끼 강화 (제안)'}), el('p', {textContent: `가진 구슬 ${beads} · 방을 깰 때마다 1, 끝까지 가면 2 더`}));
  TIERS.forEach((t, i) => {
    const had = tierOf(i), open = i === 0 || tierOf(i - 1);
    box.append(el('p', {className: 'small', textContent: `${i + 1}단계 · 구슬 ${t.cost}${open ? '' : ' · 앞 단계를 먼저 고른다'}`}),
      el('div', {className: 'row modes'}, ...t.opts.map(o => {
        const b = el('button', {className: 'bt' + (had === o.id ? ' on' : ''), type: 'button', disabled: !open || (!had && beads < t.cost), onclick: () => buy(i, o.id)}, el('b', {textContent: o.n}), el('small', {textContent: o.d}));
        b.setAttribute('aria-pressed', had === o.id); return b;
      })));
  });
  box.append(el('div', {className: 'row modes'},
    el('button', {className: 'bt', type: 'button', disabled: !perm.length, textContent: '되돌리기 (구슬 모두 돌려받음)', onclick: () => { perm.forEach(id => { beads += TIERS.find(t => t.opts.some(o => o.id === id)).cost; }); perm = []; savePerm(); }}),
    el('button', {className: 'bt', type: 'button', textContent: '돌아가기', onclick: () => { permView = false; renderPick(); }})),
    el('p', {className: 'small', textContent: '강화 없이도 방 셋을 깰 수 있게 맞춘다. 단계마다 하나만 고른다.'}));
}

function renderPick() {
  const c = G.choice, box = $('pick');
  box.hidden = !c;
  if (!c) { cv.focus({preventScroll: true}); return; }
  if (c.start && G.mode.rooms && permView) { permPanel(box); return; }
  box.replaceChildren(el('div', {className: 'big', textContent: c.title}));
  if (c.start) {
    box.append(el('div', {className: 'row modes'}, ...Object.entries(J.MODES).map(([id, m]) => {
      const b = el('button', {className: 'bt' + (id === modeId ? ' on' : ''), type: 'button', onclick: () => { modeId = id; store.set('mode2', id); start(); }}, el('b', {textContent: m.n}), el('small', {textContent: m.d}));
      b.setAttribute('aria-pressed', id === modeId); return b;
    })));
  }
  if (c.loadout) box.append(el('div', {className: 'slots'}, ...[0, 1, 2, 3].map(i => {
    const k = G.mode.forms[i];
    return el('div', {className: 'slot' + (k ? ' open' : '')}, el('kbd', {textContent: i + 1}), el('b', {textContent: k ? J.PART[k].n : '잠김'}), el('small', {textContent: k ? J.PART[k].t : '다음 챕터'}));
  })));
  if (c.start && G.mode.rooms) box.append(el('div', {className: 'row modes'}, ...[[true, '멈추면 쏜다'], [false, '움직이며 쏜다']].map(([v, n]) => {
    const b = el('button', {className: 'bt' + (still === v ? ' on' : ''), type: 'button', textContent: n, onclick: () => { still = v; store.set('still', v); start(); }});
    b.setAttribute('aria-pressed', still === v); return b;
  })));
  if (c.start && G.mode.rooms) box.append(el('button', {className: 'bt', type: 'button', onclick: () => { permView = true; renderPick(); }},
    el('b', {textContent: `토끼 강화 (구슬 ${beads})`}), el('small', {textContent: perm.length ? perm.map(permName).join(' · ') : '아직 없음 · 방을 깨면 구슬'})));
  c.cards.forEach((u, i) => box.append(el('button', {className: 'bt card', type: 'button', onclick: () => pick(i)},
    el('b', {textContent: `${i + 1}. ${u.n}${u.max > 1 ? ` (${G.got[u.id] || 0}/${u.max})` : ''}`}), el('small', {textContent: u.d}))));
  box.append(el('p', {className: 'small', textContent: c.loadout ? `장착한 둔갑만 쓴다. 도술(${G.mode.spells.map(i => J.SPELLS[i].n).join('·')})은 레벨업 때 고른다. 1을 누르면 들어간다.` : c.start ? '숫자 키 1·2·3으로도 고른다. 나머지 둘은 레벨업 때 배운다.' : '숫자 키 1·2·3으로도 고른다. 고르는 동안 멈춘다.'}));
}
function pick(i) { if (J.choose(G, i)) sync(); }

const table = rows => el('dl', {}, ...rows.flatMap(([k, v]) => [el('dt', {textContent: k}), el('dd', {textContent: v})]));
function finish() {
  const r = J.record(G), gain = J.permGain(G);
  if (gain) { beads += gain; store.set('beads', beads); }
  runs = [r, ...runs].slice(0, 20); store.set('runs', runs);
  $('over').replaceChildren(
    el('div', {className: 'big', textContent: G.mode.rooms ? (r.win ? `방 ${r.floors}개를 모두 깼다` : `${r.floor}번째 방에서 쓰러졌다`) : r.win ? `${r.floors}구간을 모두 넘었다` : `${r.floor}구간에서 쓰러졌다`}),
    el('p', {textContent: r.win ? `${r.time} · 레벨 ${r.lv}` : `마지막에 맞은 것: ${r.cause} · ${r.time} · 레벨 ${r.lv}`}),
    ...(G.mode.rooms ? [el('p', {textContent: `구슬 +${gain} (가진 구슬 ${beads}) · 시작 화면의 '토끼 강화'에서 쓴다`})] : []),
    table(r.rows.slice(0, r.rows.findIndex(x => x[0] === '모습별 시간'))),
    el('button', {className: 'bt', type: 'button', textContent: '처음부터 다시 (R)', onclick: start}));
  $('over').hidden = false; renderRuns();
}
function renderRuns() {
  $('runs').replaceChildren(...runs.length ? runs.map((r, i) => el('details', {open: i === 0}, el('summary', {textContent: J.recordLine(r)}), table(r.rows))) : [el('p', {className: 'small', textContent: '판이 끝나면 여기에 쌓인다.'})]);
}

function readInput() {
  const k = n => n.some(x => keys[x]) ? 1 : 0;
  G.input = drag || {x: k(['KeyD', 'ArrowRight']) - k(['KeyA', 'ArrowLeft']), y: k(['KeyS', 'ArrowDown']) - k(['KeyW', 'ArrowUp'])};
}
function loop(ts) {
  const dt = Math.min(.05, (ts - last) / 1000 || 0); last = ts;
  if (!G.over && !paused && !G.choice) { readInput(); J.step(G, dt); }
  J.draw(ctx, G, paused); stick(); sync();
  requestAnimationFrame(loop);
}
const act = k => { if (paused || k === 'locked') return; if (k === 'spell') J.cast(G); else J.toggle(G, k); };
function togglePause() { if (!G.over && !G.choice) paused = !paused; }

// 한글 자판에서도 되도록 글자가 아니라 자판 위치(code)로 읽는다.
addEventListener('keydown', e => {
  if (/TEXTAREA|INPUT/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
  const c = e.code.replace('Numpad', 'Digit');
  if (c.startsWith('Arrow') || (c === 'Space' && e.target === cv)) e.preventDefault();
  keys[c] = true;
  if (e.repeat) return;
  const n = ['Digit1', 'Digit2', 'Digit3'].indexOf(c);
  // 둔갑하려던 1·2·3이 막 뜬 카드를 고르지 않게 잠깐 막는다.
  if (G.choice) { if (n >= 0 && (G.choice.start || performance.now() - shownAt > 350)) pick(n); return; }
  if (n >= 0) act(slots()[n]);
  if (c === 'Digit4') act(slots()[3]);
  if (c === 'KeyQ' && !G.mode.forms) act('spell');
  if (c === 'KeyP') togglePause();
  if (c === 'KeyR' && G.over) start();
});
addEventListener('keyup', e => { keys[e.code.replace('Numpad', 'Digit')] = false; });
addEventListener('blur', () => { keys = {}; drag = null; });
document.addEventListener('visibilitychange', () => { if (document.hidden && !G.over && !G.choice) paused = true; });

// 누른 곳이 화면 가운데에서 어느 쪽인지가 아니라 처음 누른 자리에서 끈 쪽으로 움직인다.
let from = null;
const toCv = e => { const r = cv.getBoundingClientRect(); return {x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height}; };
// 누른 자리에 조이스틱 그림. 손을 떼면 사라진다(멈추면 쏘는 판에선 그때 술불이 나간다).
function stick() {
  if (!from) return;
  const p = from.cv, d = drag ? Math.hypot(drag.x, drag.y) : 0, k = d ? Math.min(1, 60 / d) * cv.width / cv.getBoundingClientRect().width : 0;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = .35; ctx.strokeStyle = '#16202c'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(p.x, p.y, 70, 0, 7); ctx.stroke();
  ctx.fillStyle = '#16202c'; ctx.beginPath(); ctx.arc(p.x + (drag ? drag.x * k : 0), p.y + (drag ? drag.y * k : 0), 28, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
}
cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); from = {x: e.clientX, y: e.clientY, cv: toCv(e)}; cv.focus({preventScroll: true}); });
cv.addEventListener('pointermove', e => { if (!from) return; const x = e.clientX - from.x, y = e.clientY - from.y; drag = Math.hypot(x, y) > 8 ? {x, y} : null; });
for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, () => { from = drag = null; });

$('pause').onclick = () => { togglePause(); cv.focus({preventScroll: true}); };
$('restart').onclick = start;
const answers = store.get('answers', {});
for (const q of QS) { $(q).value = answers[q] || ''; $(q).addEventListener('input', () => { answers[q] = $(q).value; store.set('answers', answers); }); }
$('copy').onclick = async () => {
  const t = [...runs.map((r, i) => `[${i + 1}] ${J.recordLine(r)}\n${r.rows.map(x => `  ${x[0]}: ${x[1]}`).join('\n')}`), '', ...QS.map(q => `${document.querySelector(`label[for=${q}]`).textContent}\n→ ${$(q).value || '-'}`)].join('\n');
  $('out').hidden = false; $('out').value = t; $('copied').textContent = '아래 글을 복사해 주세요.';
  try { await navigator.clipboard.writeText(t); $('copied').textContent = '복사했다. 대화에 붙여 넣으면 된다.'; } catch { $('out').select(); }
};
renderRuns(); start(); requestAnimationFrame(loop);
})(globalThis.J);
