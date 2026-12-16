/* node tests/simulate.js [games]: plays bot games, checks invariants, prints balance figures. */
const D = require('../js/data.js'), E = require('../js/engine.js'), B = require('../js/bot.js');
const N = +process.argv[2] || 12, use = {}, builds = {}, tech = {}; let ms = 0, plans = 0, slow = 0;
function check(s) {
  for (const p of s.players) {
    for (const g of D.GOODS) if (!(p.goods[g] >= 0 && p.goods[g] <= E.cap(p))) throw Error('goods out of range ' + JSON.stringify(p.goods));
    if (p.data < 0 || p.crew < 0 || p.vp < 0 || !Number.isInteger(p.vp)) throw Error('bad player ' + JSON.stringify(p));
  }
  if (new Set(s.market.concat(s.mdeck, s.players.flatMap(p => p.hand))).size !== s.market.length + s.mdeck.length + s.players.flatMap(p => p.hand).length) throw Error('duplicate module');
  if (s.ships.length !== 4 || new Set(s.ships).size !== 4) throw Error('orders ' + s.ships);
}
for (const deep of [false, true]) for (const n of [2, 3, 4]) for (const rounds of [6, 8, 10]) {
  const tot = [], win = Array(n).fill(0), parts = {}, lv = [0, 0]; let stage = 0, built = 0, ch = 0;
  for (let g = 0; g < N; g++) {
    let s = E.create({ seed: 1000 * n + 100 * rounds + g * 7919, rounds, deep, players: Array.from({ length: n }, (_, i) => ({ name: 'P' + i, kind: 'bot', level: (g + i) % 2 + 1 })) });
    let guard = 0;
    while (s.phase === 'play') {
      if (++guard > 999) throw Error('stuck');
      const t = Date.now(), pl = B.plan(s), d = Date.now() - t; ms += d; plans++; slow = Math.max(slow, d);
      for (const a of pl) { const before = JSON.stringify(s); const nx = E.apply(s, a); if (JSON.stringify(s) !== before) throw Error('mutated'); s = nx; check(s); use[a.t] = (use[a.t] || 0) + 1; if (a.kind) builds[a.kind] = (builds[a.kind] || 0) + 1; if (a.track) tech[a.track] = (tech[a.track] || 0) + 1; }
    }
    const r = E.ranking(s); win[r[0]]++; lv[s.players[r[0]].level - 1]++; stage += s.stage; built += E.built(s); if (deep) ch += s.charters.filter(c => c.done).length;
    s.players.forEach(p => { tot.push(p.score.total); for (const k in p.score) parts[k] = (parts[k] || 0) + p.score[k]; });
  }
  for (const k in parts) parts[k] = +(parts[k] / tot.length).toFixed(1);
  console.log(`${deep ? `expedition (charters met ${(ch / N).toFixed(1)}) ` : 'standard '}${n}p ${rounds}r  mean ${(tot.reduce((a, b) => a + b) / tot.length).toFixed(1)} range ${Math.min(...tot)}-${Math.max(...tot)}  seat wins ${win}  easy/hard wins ${lv}  stage ${(stage / N).toFixed(1)} built ${(built / N).toFixed(1)}`, JSON.stringify(parts));
}
console.log(use, builds, tech, 'ms/turn', (ms / plans).toFixed(1), 'worst', slow);
