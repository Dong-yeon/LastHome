// 5구간 판에서 새로 생긴 규칙
const {test} = require('node:test'), assert = require('node:assert');
const {J, seeded} = require('../tools/load.js'), {play} = require('../tools/player.js');
const begin = (mode = 'long', card = 0) => { const G = J.newGame(mode, seeded(7)); J.choose(G, card); return G; };
const goto = (G, path) => { G.en = []; G.fox.inv = 99; G.t = J.CLEAR; G.open = true; Object.assign(G.fox, {x: G.exits.find(e => e.path === path).x, y: 150}); J.step(G, 1 / 60); };

test('갈림길: 팻말의 계획이 그대로 다음 구간이 된다', () => {
  for (const path of ['rest', 'hard']) {
    const G = begin(), sign = G.exits.find(e => e.path === path).plan;
    G.fox.hp = 2; goto(G, path);
    assert.equal(G.floor, 2); assert.equal(G.plan, sign);
    assert.equal(G.fox.hp, 2 + (path === 'rest' ? J.FORK.restHeal : J.FORK.hardHeal));
    assert.equal(!!G.choice, path === 'hard', '험한 길만 카드를 준다');
  }
});
test('마지막 구간: 출구 하나, 둘째 사건부터 겹침, 나가면 끝', () => {
  const G = begin();
  for (let i = 1; i < 5; i++) goto(G, 'rest');
  assert.equal(G.floor, 5); assert.equal(G.exits.length, 1);
  assert.deepEqual(G.plan.events.slice(1), ['both', 'both', 'both', 'both']);
  G.evFloor = 1; G.nextEv = 0; G.fox.y = 450; G.en = []; J.step(G, 1 / 60);
  assert.deepEqual(G.warns.map(w => w.ty), ['line', 'ring']);
  goto(G, null); assert(G.over && G.win);
});
test('풀이: 2초 넘게 둔갑해야 터진다', () => {
  for (const [hold, n] of [[1, 0], [2.1, 1]]) {
    const G = begin(); G.rel.rabbit = true; J.toggle(G, 'rabbit'); G.fox.held = hold; G.fox.swap = 0; J.toggle(G, 'rabbit');
    assert.equal(G.releases, n); assert.equal(G.fox.dash > 0, n === 1);
  }
  const G = begin('long', 1); G.rel.tiger = true; J.toggle(G, 'tiger'); G.fox.held = 3; G.fox.swap = 0; J.toggle(G, 'tiger');
  assert.equal(G.shots.at(-1).dmg, G.F.tiger.dmg * 2);
});
test('한꺼번에 두 레벨이 올라도 카드를 잃지 않는다', () => {
  const G = begin(); J.gainXP(G, 6); J.gainXP(G, 8);
  assert.equal(G.lv, 3); J.choose(G, 0); assert(G.choice); J.choose(G, 0); assert(!G.choice);
});
test('3구간 판에는 새 카드도 갈림길도 없다', () => {
  const news = new Set(J.CARDS.filter(c => c.isNew).map(c => c.n));
  for (let s = 1; s <= 6; s++) { const G = play('short', {rnd: seeded(s)}); assert(!G.picks.some(p => news.has(p))); assert.equal(G.paths.length, 0); }
});
test('챕터 1: 토끼만, 둔갑 씌우기 없음', () => {
  const G = J.newGame('ch1', seeded(3));
  assert.deepEqual(G.choice.cards.map(c => c.k), ['rabbit']);
  for (let s = 1; s <= 6; s++) {
    const g = play('ch1', {rnd: seeded(s), start: 0, policy: 'start'});
    assert(!g.picks.some(p => /호랑이|곰|닭|둔갑 씌우기/.test(p)), g.picks.join());
    assert.deepEqual(g.learned, ['rabbit']); assert(!g.spell);
  }
});
test('도술: 바꿀 때 한 번 더, 같은 도술은 4초에 한 번', () => {
  const G = J.newGame('ch1', seeded(5)); J.choose(G, 0); J.learnSpell(G, 'rain');
  G.t = 10; J.toggle(G, 'rabbit'); assert.equal(G.spells[0].sw, 1);
  G.fox.swap = 0; G.t = 12; J.toggle(G, 'rabbit'); assert.equal(G.spells[0].sw, 1, '4초 안');
  G.fox.swap = 0; G.t = 15; J.toggle(G, 'rabbit'); assert.equal(G.spells[0].sw, 2);
});
test('홀린 적은 주인공을 치지 않는다', () => {
  const G = J.newGame('ch1', seeded(5)); J.choose(G, 0);
  const e = J.addEnemy(G, 'tig', G.fox.x, G.fox.y); e.charm = 3; G.fox.inv = 0;
  J.step(G, 1 / 60); assert.equal(G.fox.hp, 5);
});
test('챕터 2: 토끼와 닭이 장착된 채 시작', () => {
  const G = J.newGame('ch2', seeded(5)); J.choose(G, 0);
  assert.deepEqual(G.learned, ['rabbit', 'rooster']);
  G.fox.ki = 10; J.toggle(G, 'rooster'); J.step(G, 1 / 60); assert.equal(G.dives, 1);
});
test('영구 강화: 넘기지 않으면 아무것도 바뀌지 않고, 넘기면 토끼만 바뀐다', () => {
  const a = J.newGame('rm1', seeded(5)), b = J.newGame('rm1', seeded(5), {perm: ['r1a', 'r1b', 'r2a']});
  assert.equal(a.perm.size, 0); assert.equal(a.D.rabbit, J.DRAIN.rabbit); assert(!a.F.rabbit.pierce);
  assert(b.D.rabbit < J.DRAIN.rabbit); assert(b.F.rabbit.pierce); assert.equal(b.F.fox.dmg, a.F.fox.dmg);
  J.choose(a, 0); J.choose(b, 0); a.fox.ki = b.fox.ki = 10; J.toggle(a, 'rabbit'); J.toggle(b, 'rabbit');
  assert(J.speed(b) > J.speed(a));
});
test('구슬: 방 판에서 깬 방마다 1, 끝까지 가면 2 더. 다른 판은 0', () => {
  const G = J.newGame('rm1', seeded(5)); G.floor = 3; assert.equal(J.permGain(G), 2);
  G.win = true; assert.equal(J.permGain(G), 5);
  const H = J.newGame('ch1', seeded(5)); H.floor = 3; assert.equal(J.permGain(H), 0);
});
test('챕터 1: 방 열 개, 5번째 쉼터는 적 없이 문이 열리고, 큰 토끼는 뛰기 전에 떨어질 자리를 보인다', () => {
  assert.equal(J.CH1.length, J.MODES.c1.floors);
  const G = J.newGame('c1', seeded(3)); J.choose(G, 0);
  J.useMap(J.CH1[4]); G.floor = 5; G.wave = 0; G.en = []; J.step(G, 1 / 60); assert(G.open, '쉼터는 바로 열림');
  J.useMap(J.CH1[9]); Object.assign(G, {floor: 10, wave: 0, waveT: 0, en: [], open: false}); G.fox.inv = 99;
  let marked = false, landed = false;
  for (let i = 0; i < 60 * 8 && !landed; i++) { J.step(G, 1 / 60); const b = G.boss; if (b && b.sub === 'wind' && b.mark) marked = true; if (b && b.n > 0) landed = true; }
  assert(G.boss && marked && landed, '예고 뒤 내려찍기');
});
