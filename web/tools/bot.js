// 난이도 비교표: node web/tools/bot.js [판 수=100]
// 줄마다 워커 하나씩, 코어 수만큼 나란히 돌린다.
const {Worker, isMainThread, parentPort, workerData} = require('worker_threads'), os = require('os');
const {J, seeded} = require('./load.js'), {play} = require('./player.js');

const N = +process.argv[2] || 100, only = isMainThread ? process.argv[3] : workerData;
let rows = [];
rows.push(['챕터 1 · 둔갑 안 씀', 'ch1', {policy: 'none', start: 0}], ['챕터 1 · 토끼 켜 둠', 'ch1', {policy: 'start', start: 0}], ['챕터 1 · 맨몸↔토끼 바꿔 씀', 'ch1', {policy: 'swap', start: 0}],
  ['챕터 2 · 토끼 켜 둠', 'ch2', {policy: 'start', start: 0, form: 'rabbit'}], ['챕터 2 · 닭 켜 둠', 'ch2', {policy: 'start', start: 0, form: 'rooster'}], ['챕터 2 · 바꿔 씀', 'ch2', {policy: 'swap', start: 0}]);
for (const m of ['short', 'long']) {
  const n = J.MODES[m].n;
  rows.push([`${n} · 둔갑 안 씀`, m, {policy: 'none'}]);
  J.FORMS.forEach((k, i) => rows.push([`${n} · ${J.PART[k].n}만`, m, {policy: 'start', start: i}]));
  rows.push([`${n} · 바꿔 씀`, m, {}]);
}
for (const still of [true, false]) {
  const w = still ? '멈추면 쏨' : '움직이며 쏨';
  rows.push([`방 · 토끼 켜 둠 · ${w}`, 'rm1', {policy: 'start', start: 0, still}], [`방 · 토끼+닭 · 닭 켜 둠 · ${w}`, 'rm2', {policy: 'start', start: 0, form: 'rooster', still}], [`방 · 토끼+닭 · 바꿔 씀 · ${w}`, 'rm2', {policy: 'swap', start: 0, still}]);
}
rows.push(['챕터 1 · 방 열 개 · 토끼 켜 둠', 'c1', {policy: 'start', start: 0, still: true}], ['챕터 1 · 방 열 개 · 맨몸↔토끼 바꿔 씀', 'c1', {policy: 'swap', start: 0, still: true}],
  ['챕터 1 · 방 열 개 · 토끼 켜 둠 · 강화 날랜 발+꿰뚫는 잔불+버티는 토끼', 'c1', {policy: 'start', start: 0, still: true, perm: ['r1a', 'r2a', 'r3b']}]);
for (const perm of [['r1a', 'r2a', 'r3b'], ['r1b', 'r2b', 'r3a']])
  rows.push([`방 · 토끼 켜 둠 · 멈추면 쏨 · 강화 ${perm.map(id => J.PERM.rabbit.flatMap(t => t.opts).find(o => o.id === id).n).join('+')}`, 'rm1', {policy: 'start', start: 0, still: true, perm}]);
if (only) rows = rows.filter(r => r[1].startsWith(only));
else rows.push(['5구간 판 · 바꿔 씀 · 체력 4 이상이면 험한 길', 'long', {hardHp: 4}], ['5구간 판 · 바꿔 씀 · 늘 험한 길', 'long', {hardHp: 0}]);

function row([label, mode, opt], n) {
  const a = Array.from({length: n}, (_, i) => play(mode, {...opt, start: opt.start ?? i % 3, rnd: seeded(i + 1)}));
  const pct = f => `${Math.round(a.filter(f).length / n * 100)}%`, avg = (b, f) => b.reduce((s, x) => s + f(x), 0) / b.length;
  const wins = a.filter(g => g.win), hits = {};
  for (const g of a) for (const k in g.hits) hits[k] = (hits[k] || 0) + g.hits[k];
  const top = Object.entries(hits).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([k, v]) => `${J.EV_NAME[k] || J.MOB[k].n} ${(v / n).toFixed(1)}`).join(', ');
  const reach = Array.from({length: J.MODES[mode].floors - 1}, (_, i) => pct(g => g.floor > i + 1)).join(' ');
  const stuck = a.filter(g => !g.win && !g.over).length;   // 봇이 길을 못 찾아 시간 초과
  return `| ${label} | ${pct(g => g.win)}${stuck ? ` (봇 막힘 ${pct(g => !g.win && !g.over)})` : ''} | ${reach} | ${avg(a, g => g.lv).toFixed(1)} | ${wins.length ? J.fmt(avg(wins, g => g.total)) : '-'} | ${top} |`;
}

if (isMainThread) {
  const out = []; let next = 0, done = 0;
  const feed = w => next < rows.length ? w.postMessage([next++, N]) : w.terminate();
  for (let i = 0; i < Math.min(rows.length, os.availableParallelism()); i++) {
    const w = new Worker(__filename, {workerData: only});
    w.on('error', e => { throw e; });
    w.on('message', ([i, line]) => {
      out[i] = line; feed(w);
      if (++done === rows.length) console.log(`각 ${N}판, 시드 1~${N}\n\n| 판 | 끝까지 | 2구간부터 도달 | 평균 레벨 | 끝까지 간 판 길이 | 판당 피해 |\n|---|---|---|---|---|---|\n${out.join('\n')}`);
    });
    feed(w);
  }
} else parentPort.on('message', ([i, n]) => parentPort.postMessage([i, row(rows[i], n)]));
