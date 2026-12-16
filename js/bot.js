/* Computer rivals: try every sensible action one or two steps deep and keep the best position. */
(function (root) {
  const D = root.HDData || require('./data.js');
  const E = root.HDEngine || require('./engine.js');

  function bundles(n, k) { if (k === 1) return [[n]]; const out = []; for (let i = 0; i <= n; i++) for (const r of bundles(n - i, k - 1)) out.push([i].concat(r)); return out; }
  function subsets(a, n) { const out = []; for (let m = 1; m < 1 << a.length; m++) { const x = a.filter((_, i) => m >> i & 1); if (x.length <= n) out.push(x); } return out; }

  function moves(s) {
    const i = E.active(s), p = s.players[i], out = [], add = a => { if (!E.why(s, a)) out.push(a); };
    const empt = E.ALL.filter(k => E.canPlace(s, k)), finds = E.ALL.filter(k => s.hex[k].find), mine = E.buildings(s, i);
    for (let boost = 0; boost <= 2; boost++) {
      if (p.zone === 'orbit') {
        if (p.crew >= E.crewCost(s, 'import') + boost) for (const b of bundles(E.importN(p) + boost, 4)) if (Math.max(...b) <= 3) add({ t: 'import', boost, goods: Object.fromEntries(D.GOODS.map((g, j) => [g, b[j]])) });
        for (const track of [null].concat(D.TRACKS)) add({ t: 'research', boost, track });
        for (const card of s.market) add({ t: 'draft', boost, card });
        for (const ship of s.ships) add({ t: 'deliver', boost, ship });
      } else {
        for (const kind of D.TYPES) if (E.afford(p, E.costOf(s, i, { t: 'build', kind, boost }))) for (const hex of empt) add({ t: 'build', boost, kind, hex });
        const ready = D.TYPES.filter(k => D.BUILD[k].makes && mine.some(h => s.hex[h].b.k === k && E.output(s, h)));
        for (const kinds of subsets(ready, E.kinds(p) + boost)) add({ t: 'harvest', boost, kinds });
        for (const hex of finds) add({ t: 'survey', boost, hex });
        for (const card of p.hand) for (const hex of mine) add({ t: 'install', boost, card, hex });
      }
    }
    for (const good of D.GOODS) add({ t: 'rest', good });
    return out;
  }

  const UNIT = [1.5, 1.2, 0.95, 0.7, 0.45, 0.3, 0.2, 0.1, 0.1];
  function worth(s, i) {
    const p = s.players[i];
    if (s.phase === 'end') { const t = s.players.map(x => x.score.total); return t[i] - 0.3 * Math.max(...t.filter((_, j) => j !== i), 0); }
    const n = s.players.length, left = s.rounds - s.round, live = Math.min(1, (left + 0.3) / 2);
    const sc = E.scoreOf(s, i); let v = sc.total - sc.leftovers;
    const WT = { power: 0.85, ice: 1, ore: 1.05, bio: 1.35 };
    for (const g of D.GOODS) for (let u = 0; u < p.goods[g]; u++) v += (UNIT[u] || 0.05) * WT[g] * live;
    for (let u = 0; u < p.data; u++) v += (u < 6 ? 0.75 : 0.25) * live;
    const kinds = {};
    for (const k of E.buildings(s, i)) { const b = s.hex[k].b, def = D.BUILD[b.k]; if (def.makes) kinds[b.k] = (kinds[b.k] || 0) + 1 + (s.hex[k].t === def.terrain ? 1 : 0) + (b.m ? D.modById[b.m].prod || 0 : 0); const m = b.m && D.modById[b.m]; if (m && m.income) v += left * 0.8; }
    const ys = Object.keys(kinds).map(k => kinds[k] * (k === 'garden' ? 1.3 : 1)).sort((a, b) => b - a);
    ys.forEach((y, j) => { v += Math.min(y, 5) * left * [0.5, 0.3, 0.2, 0.15][j]; });
    v += (p.crewMax - 4) * 0.6 * left;
    if (s.deep) {
      for (const k of E.buildings(s, i)) if (D.FEED[s.hex[k].b.k]) v += E.feeder(s, k) ? 0 : -0.12 * left;
      for (const c of s.charters) if (!c.done) { const n = s.players.map((_, j) => E.count(s, j, D.charterById[c.id].what)), tot = n.reduce((a, b) => a + b, 0), rest = Math.max(0, ...n.filter((_, j) => j !== i)); if (n[i]) v += Math.min(1, tot / c.need) * (n[i] >= rest ? 2.5 : 1) * Math.min(1, (left + 1) / 3); }
    }
    const t = p.tech; v += left * (0.5 * Math.min(t.fab, 1) + 0.5 * (t.fab > 1) + 0.4 * (t.fab > 2) + 0.25 * t.storm + 0.35 * t.haul + 0.25 * t.scout + 0.45 * t.auto);
    for (const c of p.hand) { const m = D.modById[c]; const host = E.buildings(s, i).some(k => !s.hex[k].b.m && (m.on === 'any' || m.on === s.hex[k].b.k)); v += (host ? 0.5 : 0.2) * (m.vp + (m.per ? 2 : 0)) * (left > 1 ? 1 : 0.2); }
    const sameRound = s.turn < n * E.turnsPer && s.turn >= n ? 0.15 : 0.55; v += Math.min(p.crew, 4) * sameRound * (left >= 0 ? 1 : 0);
    return v;
  }

  function best(s, i, noise) {
    let top = null, tv = -1e9;
    for (const a of moves(s)) { const v = worth(E.apply(s, a, true), i) + (noise ? (Math.random() - 0.5) * noise : 0); if (v > tv) { tv = v; top = a; } }
    return { a: top, v: tv };
  }
  /* returns a list of actions: [act] or [ride, act] */
  function plan(s) {
    const i = E.active(s), noise = s.players[i].level >= 2 ? 0 : 5;
    const stay = best(s, i, noise); let go = null;
    if (!E.why(s, { t: 'ride' })) go = best(E.apply(s, { t: 'ride' }, true), i, noise);
    let opts = [{ v: stay.v, p: [stay.a] }]; if (go) opts.push({ v: go.v - 0.2, p: [{ t: 'ride' }, go.a] });
    if (s.deep && s.players[i].data > 0) for (const track of D.TRACKS) {
      const tech = s.players.map((q, j) => j === i ? 0 : q.tech[track]), from = tech.indexOf(Math.max(...tech)), lic = { t: 'lic', track, from };
      if (E.why(s, lic)) continue; const l = E.apply(s, lic, true), b = best(l, i, noise); opts.push({ v: b.v - 0.6, p: [lic, b.a] });
      if (go) { const b2 = best(E.apply(l, { t: 'ride' }, true), i, noise); opts.push({ v: b2.v - 0.8, p: [lic, { t: 'ride' }, b2.a] }); }
    }
    return opts.reduce((a, b) => b.v > a.v ? b : a).p;
  }
  const B = { moves, worth, plan };
  root.HDBot = B; if (typeof module !== 'undefined') module.exports = B;
})(typeof window !== 'undefined' ? window : globalThis);
