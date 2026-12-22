// 3구간 판이 12/15 시험판(fixtures/tower13.html)과 매 프레임 같은지 비교한다.
const {test} = require('node:test'), assert = require('node:assert'), fs = require('fs'), vm = require('vm'), path = require('path');
const {J, seeded} = require('../tools/load.js'), {act} = require('../tools/player.js');

function original(rnd) {
  const src = fs.readFileSync(path.join(__dirname, 'fixtures/tower13.html'), 'utf8').match(/<script>([\s\S]*)<\/script>/)[1];
  const hook = 'newGame();requestAnimationFrame(loop);';
  assert(src.includes(hook));
  const el = {addEventListener() {}, focus() {}, getContext: () => ({}), dataset: {}, style: {}};
  const math = Object.create(Math, {random: {value: rnd}});
  for (const k of Object.getOwnPropertyNames(Math)) if (k !== 'random') math[k] = Math[k];
  const box = {document: {getElementById: () => ({...el})}, addEventListener() {}, Math: math};
  vm.runInNewContext(src.replace(hook, 'globalThis.O={get G(){return G},step,toggle,cast,choose,drag(v){drag=v}};newGame();'), box);
  return box.O;
}

const pick = G => ({x: G.fox.x, y: G.fox.y, hp: G.fox.hp, ki: G.fox.ki, lv: G.lv, xp: G.xp, floor: G.floor, bar: G.bar, en: G.en.length, shots: G.shots.length, over: G.over,
  ex: G.en.reduce((s, e) => s + e.x + e.y + e.hp, 0)});

for (let seed = 1; seed <= 12; seed++) test(`시드 ${seed}`, t => {
  const O = original(seeded(seed)), G = J.newGame('short', seeded(seed)), own = seeded(seed + 999), policy = ['event', 'start'][seed % 2];
  G.hardHp = 9;
  const choose = i => { J.choose(G, i); O.choose(i); };
  choose(seed % 3);
  let n = 0;
  for (; n < 60 * 400 && !G.over; n++) {
    // 옛 판은 고르는 중에 레벨이 또 오르면 앞 카드를 잃는다. 새 판은 줄을 세우므로 거기서 비교를 끝낸다.
    if (G.queue.length) break;
    while (G.choice) {
      assert.deepEqual(Array.from(O.G.choice, c => c.id), G.choice.cards.map(c => c.id));
      choose(Math.floor(own() * G.choice.cards.length));
    }
    const s = G.fox.form, c = G.casts;
    act(G, policy);
    if (G.fox.form !== s) O.toggle(G.fox.form || s);
    if (G.casts !== c) O.cast();
    O.drag(G.input); J.step(G, 1 / 60); O.step(1 / 60);
    assert.deepEqual(pick(G), pick(O.G), `프레임 ${n}`);
  }
  assert(n > 60 * 15, `비교한 프레임이 너무 적다: ${n}`);
  t.diagnostic(`${n}프레임 일치, ${G.floor}구간, 레벨 ${G.lv}`);
});
