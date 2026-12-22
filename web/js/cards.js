// 레벨업 카드. f(G)가 판의 수치를 직접 바꾼다.
(function (J) {
'use strict';

// k: 어느 둔갑·도술을 배워야 나오는가 ('all'은 늘). isNew: 5구간 판에서만 나오는 카드
J.CARDS = [
  {id: 'rcd', k: 'rabbit', n: '토끼: 연사 더 빠르게', d: '잔 술불 간격 20% 짧게', max: 3, f: G => G.F.rabbit.cd *= .8},
  {id: 'rdr', k: 'rabbit', n: '토끼: 기운 덜 닳게', d: '토끼 기운 소모 초당 -0.3', max: 3, f: G => G.D.rabbit -= .3},
  {id: 'rsp', k: 'rabbit', n: '토끼: 더 빠른 발', d: '토끼일 때 이동 +15%', max: 3, f: G => G.up.rs += .15},
  {id: 'tdm', k: 'tiger', n: '호랑이: 더 센 한 방', d: '큰 불 피해 +3', max: 3, f: G => G.F.tiger.dmg += 3},
  {id: 'tsz', k: 'tiger', n: '호랑이: 더 큰 불', d: '큰 불 크기 +35%, 더 멀리 밀어냄', max: 3, f: G => { G.F.tiger.r *= 1.35; G.F.tiger.kb += .3; }},
  {id: 'tcd', k: 'tiger', n: '호랑이: 빨리 장전', d: '큰 불 간격 15% 짧게', max: 3, f: G => G.F.tiger.cd *= .85},
  {id: 'brd', k: 'bear', n: '곰: 넓게 터짐', d: '받아치기 반경 +50', max: 3, f: G => G.up.bR += 50},
  {id: 'bpw', k: 'bear', n: '곰: 모은 힘이 더 아프게', d: '힘 한 칸당 피해 +2', max: 3, f: G => G.up.bP += 2},
  {id: 'bor', k: 'bear', n: '곰: 도는 불 하나 더', d: '몸 둘레 불 +1개', max: 3, f: G => G.up.orb += 1},
  {id: 'kmx', k: 'all', n: '기운 그릇 키우기', d: '기운 최대 +3 (모든 둔갑을 더 오래)', max: 2, f: G => { G.kmax += 3; G.fox.ki += 3; }},

  {id: 'fdm', k: 'all', isNew: true, n: '맨몸: 더 센 술불', d: '맨몸 술불 피해 +1', max: 3, f: G => G.F.fox.dmg += 1},
  {id: 'fkr', k: 'all', isNew: true, n: '맨몸: 숨 고르기', d: '맨몸일 때 기운이 25% 빨리 참', max: 3, f: G => G.kreg += J.KI.regen * .25},
  {id: 'rrl', k: 'rabbit', isNew: true, n: '토끼 풀이: 빠져나가기', d: `토끼를 풀면 ${J.RELEASE.dash}초 무적으로 빠르게 달림 (${J.RELEASE.hold}초 이상 둔갑했을 때)`, max: 1, f: G => G.rel.rabbit = true},
  {id: 'trl', k: 'tiger', isNew: true, n: '호랑이 풀이: 마지막 한 방', d: `호랑이를 풀면 두 배 피해의 큰 불을 쏨 (${J.RELEASE.hold}초 이상 둔갑했을 때)`, max: 1, f: G => G.rel.tiger = true},
  {id: 'kfh', k: 'rooster', n: '닭: 깃털 하나 더', d: '부채꼴 깃털 +1', max: 3, f: G => G.F.rooster.spread += 1},
  {id: 'kdr', k: 'rooster', n: '닭: 넓게 내리꽂기', d: '내리꽂기 반경 +30', max: 3, f: G => G.up.dR += 30},
  {id: 'kdd', k: 'rooster', n: '닭: 세게 내리꽂기', d: '내리꽂기 피해 +2', max: 3, f: G => G.up.dD += 2},
  {id: 'spn', k: 'spell', isNew: true, n: '둔갑 씌우기: 하나 더', d: '한 번에 바꾸는 적 +1', max: 3, f: G => G.sp.n += 1},
  {id: 'spc', k: 'spell', isNew: true, n: '둔갑 씌우기: 빨리 다시', d: '다시 쓰기 -1초', max: 3, f: G => G.sp.cd -= 1},
];

J.learnCard = k => ({id: 'L_' + k, k, n: '새 둔갑 배우기: ' + J.PART[k].n, d: J.PART[k].d, max: 1, f: G => {
  G.learned.push(k); J.say(G, `${J.PART[k].n} 둔갑을 배웠다! (${J.FORMS.indexOf(k) + 1}번 키)`); }});
J.startCard = k => ({id: 'S_' + k, k, n: '시작: ' + J.PART[k].n, d: J.PART[k].d, max: 1, f: G => { G.learned.push(k); G.start = k; }});
J.spellCard = () => ({id: 'L_spell', k: 'spell', n: '도술 배우기: ' + J.SPELL.name,
  d: `4번(또는 Q): 근처 센 적 셋을 힘없는 생쥐로 바꾼다. 기운 ${J.SPELL.cost}, 다시 쓰기 ${J.SPELL.cd}초`, max: 1,
  f: G => { G.spell = true; J.say(G, `${J.SPELL.name} 도술을 배웠다! (4번 또는 Q)`); }});

const usable = (G, u) => (!G.mode.forms || u.k === 'all' || G.mode.forms.includes(u.k)) && (G.got[u.id] || 0) < u.max && (!u.isNew || G.mode.newCards) &&
  (u.k === 'all' || G.learned.includes(u.k) || (u.k === 'spell' && G.spell));

// 도술 배우기와 도술 강화 (챕터 판)
const spellCards = G => {
  const S = G.mode.spells || [], out = [];
  for (const id of S) {
    const s = J.SPELLS[id], has = G.spells.find(x => x.id === id);
    if (!has) { if (G.spells.length < J.SPELL_SLOTS) out.push({id: 'D_' + id, n: '도술 배우기: ' + s.n, d: s.d, max: 1, learn: 1, f: G => J.learnSpell(G, id)}); continue; }
    out.push({id: id + 'n', n: `${s.n}: 하나 더`, d: '모든 모습 판에서 수 +1', max: 3, f: () => has.n++},
      {id: id + 'c', n: `${s.n}: 빨리 다시`, d: '다시 쓰기 -15%', max: 3, f: () => has.cd *= .85},
      {id: id + 'r', n: `${s.n}: 크게`, d: id === 'rain' ? '빗방울 크기 +30%' : '홀리는 시간 +30%', max: 3, f: () => has.size *= 1.3});
  }
  return out.filter(u => (G.got[u.id] || 0) < u.max);
};

// 못 배운 도술과 둔갑이 있으면 한 장씩은 반드시 넣는다.
J.drawCards = G => {
  const take = a => a.splice(Math.floor(G.rnd() * a.length), 1)[0];
  const learn = (G.mode.forms || J.FORMS).filter(k => !G.learned.includes(k)).map(J.learnCard), c = [];
  if (!G.spell && !G.mode.noSpell && G.lv >= 3) c.push(J.spellCard());
  if (learn.length) c.push(take(learn));
  const sc = spellCards(G), first = sc.filter(u => u.learn);
  if (first.length && G.lv === 2) c.push(take(first));   // 첫 레벨업엔 도술 배우기 하나를 꼭 (설계서 v1 제안)
  const rest = [...learn, ...J.CARDS.filter(u => usable(G, u)), ...sc.filter(u => !c.includes(u))];
  while (c.length < 3 && rest.length) c.push(take(rest));
  return c.sort(() => G.rnd() - .5);
};

// 고르는 화면이 떠 있는 동안 레벨이 또 오르면 줄을 세운다.
J.offer = (G, title) => {
  if (G.choice) { G.queue.push(title); return; }
  const cards = J.drawCards(G);
  if (cards.length) G.choice = {title, cards};
};
J.choose = (G, i) => {
  const u = G.choice && G.choice.cards[i];
  if (!u) return false;
  u.f(G); G.got[u.id] = (G.got[u.id] || 0) + 1; G.picks.push(u.n); G.choice = null;
  if (G.queue.length) J.offer(G, G.queue.shift());
  return true;
};
J.gainXP = (G, n) => {
  G.xp += n;
  if (G.lv < J.XP_NEED.length && G.xp >= J.XP_NEED[G.lv]) { G.lv++; J.offer(G, `레벨 ${G.lv}! 하나 고르기`); }
};
})(globalThis.J);
