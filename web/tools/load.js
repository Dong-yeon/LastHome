// 화면 없는 코어만 Node에 올린다. 순서는 index.html과 같다.
for (const f of ['config', 'cards', 'world', 'forms', 'spells', 'rooms', 'enemies', 'game']) require(`../js/${f}.js`);
// mulberry32: 같은 시드면 같은 판
const seeded = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
module.exports = {J: globalThis.J, seeded};
