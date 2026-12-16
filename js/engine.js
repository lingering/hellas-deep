/* Hellas Deep rules engine. Pure: apply(state, action) returns a new state or throws. */
(function (root) {
  const D = root.HDData || require('./data.js');
  const R = 3;
  const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
  const DIR_NAME = ['east', 'north-east', 'north-west', 'west', 'south-west', 'south-east'];
  const key = (q, r) => q + ',' + r;
  const pos = k => k.split(',').map(Number);
  const dist = (a, b) => { const [q, r] = pos(a), [x, y] = pos(b); return (Math.abs(q - x) + Math.abs(r - y) + Math.abs(q + r - x - y)) / 2; };
  const ALL = [];
  for (let q = -R; q <= R; q++) for (let r = -R; r <= R; r++) if (Math.abs(q + r) <= R) ALL.push(key(q, r));
  const NEAR = {};
  for (const k of ALL) { const [q, r] = pos(k); NEAR[k] = DIRS.map(d => key(q + d[0], r + d[1])).filter(n => ALL.includes(n)); }
  const ring = k => dist(k, '0,0');
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  const clone = s => JSON.parse(JSON.stringify(s));

  function rnd(s) { let t = (s.rng = (s.rng + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), 1 | t); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const ri = (s, n) => Math.floor(rnd(s) * n);
  function shuffle(s, a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = ri(s, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  function create(opts) {
    const n = opts.players.length;
    const s = { v: 1, rng: (opts.seed | 0) || 1, rounds: opts.rounds || 8, round: 1, turn: 0, first: 0, phase: 'play', stage: 1, tether: 'orbit', hex: {}, visits: {}, log: [], seq: 0 };
    const kinds = shuffle(s, [].concat(Array(8).fill('frost'), Array(8).fill('ridge'), Array(7).fill('vein'), Array(6).fill('hollow'), Array(7).fill('flat')));
    const ids = ALL.filter(k => k !== '0,0');
    ids.forEach((k, i) => { s.hex[k] = { t: kinds[i] }; });
    s.hex['0,0'] = { t: 'pad' };
    const faces = shuffle(s, ['ice', 'ice', 'ore', 'ore', 'power', 'power', 'bio', 'bio', 'data', 'data', 'data', 'vp']);
    shuffle(s, ids.filter(k => ring(k) > 1)).slice(0, faces.length).forEach((k, i) => { s.hex[k].find = faces[i]; });
    const edge = ids.filter(k => ring(k) === 3);
    s.storm = { at: edge[ri(s, edge.length)], dir: ri(s, 6) };
    s.mdeck = shuffle(s, D.MODS.map(m => m.id)); s.market = [];
    s.sdeck = shuffle(s, D.SHIPS.map(m => m.id)); s.ships = [];
    refill(s);
    const goals = shuffle(s, D.GOALS.map(g => g.id));
    s.players = opts.players.map((p, i) => ({
      name: p.name, kind: p.kind || 'human', level: p.level || 1, zone: 'orbit', goods: { power: 2, ice: 1, ore: 2, bio: 0 }, data: 1 + (i > 0 ? 1 : 0), vp: 0,
      crew: 4, crewMax: 4, tech: { fab: 0, storm: 0, haul: 0, scout: 0, auto: 0 }, hand: [], goals: [goals[2 * i], goals[2 * i + 1]], rover: '0,0', rode: false, finds: 0, ships: 0, mods: 0, score: null
    }));
    if (opts.deep) { s.deep = true; s.charters = shuffle(s, D.CHARTERS.map(c => c.id)).slice(0, 3).map(id => ({ id, need: D.charterById[id].per * n + D.charterById[id].extra, done: null })); }
    if (n > 2) s.players.slice(2).forEach(p => p.goods.ice++);
    say(s, -1, 'The tether is open. The storm will drift ' + DIR_NAME[s.storm.dir] + '.');
    return s;
  }
  function say(s, p, t, at) { s.seq++; s.log.push({ n: s.seq, r: s.round, p, t, at }); if (s.log.length > 120) s.log.shift(); }
  function refill(s) {
    while (s.market.length < 4 && s.mdeck.length) s.market.push(s.mdeck.pop());
    while (s.ships.length < 4) { if (!s.sdeck.length) s.sdeck = shuffle(s, D.SHIPS.map(x => x.id).filter(i => !s.ships.includes(i))); s.ships.push(s.sdeck.pop()); }
  }

  const turnsPer = 2;
  function seatAt(s, t) { const n = s.players.length; const lap = Math.floor(t / n), i = t % n; return (s.first + (lap % 2 ? n - 1 - i : i)) % n; }
  const active = s => s.phase === 'play' ? seatAt(s, s.turn) : -1;
  /* a track's level this turn, counting a rented licence */
  const lv = (p, t) => Math.max(p.tech[t], p.lic && p.lic.t === t ? p.lic.n : 0);
  const cap = p => 6 + (p.tech.haul >= 1 ? 3 : 0) + (p.store || 0);
  function give(p, g) { for (const k in g) { if (k === 'data') p.data += g[k]; else if (k === 'vp') p.vp += g[k]; else p.goods[k] = Math.min(cap(p), p.goods[k] + g[k]); } }
  const stormy = (s, k) => dist(s.storm.at, k) <= 1;
  const crewCost = (s, act) => Math.min(3, 1 + (s.visits[act] || 0));
  const rideCost = (s, p) => (s.tether === p.zone || lv(p, 'haul') >= 1) ? 0 : 1;
  const discount = p => lv(p, 'fab') >= 3 ? 2 : lv(p, 'fab') >= 1 ? 1 : 0;
  /* remove n goods from a cost: things you lack first, then what you hold least of */
  function reduce(cost, n, p) {
    const c = Object.assign({}, cost);
    while (n-- > 0) {
      const ks = Object.keys(c).filter(k => c[k] > 0); if (!ks.length) break;
      ks.sort((a, b) => (c[b] - p.goods[b] > 0 ? c[b] - p.goods[b] : 0) - (c[a] - p.goods[a] > 0 ? c[a] - p.goods[a] : 0) || (p.goods[a] - c[a]) - (p.goods[b] - c[b]));
      c[ks[0]]--;
    }
    return c;
  }
  const afford = (p, c) => Object.keys(c).every(k => p.goods[k] >= c[k]);
  const pay = (p, c) => { for (const k in c) p.goods[k] -= c[k]; };
  const buildings = (s, i) => ALL.filter(k => s.hex[k].b && s.hex[k].b.o === i);
  const canPlace = (s, k) => k !== '0,0' && !s.hex[k].b && !s.hex[k].find && NEAR[k].some(n => n === '0,0' || s.hex[n].b);
  const works = (s, k) => { const b = s.hex[k].b; return !stormy(s, k) || lv(s.players[b.o], 'storm') >= 2 || !!(b.m && D.modById[b.m].proof); };
  function output(s, k) { const h = s.hex[k], def = D.BUILD[h.b.k]; if (!def.makes || !works(s, k)) return 0; return 1 + (h.t === def.terrain ? 1 : 0) + (h.b.m ? D.modById[h.b.m].prod || 0 : 0); }
  /* the neighbour feeding building k (any owner), or null */
  const feeder = (s, k) => { const b = s.hex[k].b, f = b && D.FEED[b.k]; return f ? NEAR[k].find(n => s.hex[n].b && D.BUILD[s.hex[n].b.k].makes === f) || null : null; };
  /* run several kinds at once. Arrays run first, so their power can feed the rest. */
  function run(s, i, types) {
    const p = s.players[i], stock = Object.assign({}, p.goods), made = {}, spent = {}, idle = {};
    for (const type of D.TYPES) {
      if (!types.includes(type) || !D.BUILD[type].makes) continue;
      let n = 0; const f = D.FEED[type];
      const ks = buildings(s, i).filter(k => s.hex[k].b.k === type && output(s, k) > 0).sort((a, b) => output(s, b) - output(s, a));
      for (const k of ks) { if (s.deep && f && !feeder(s, k)) { if (stock[f] < 1) { idle[type] = (idle[type] || 0) + 1; continue; } stock[f]--; spent[f] = (spent[f] || 0) + 1; } n += output(s, k); }
      if (n && lv(p, 'auto') >= 2) n++;
      made[type] = n; const g = D.BUILD[type].makes; stock[g] = Math.min(cap(p), stock[g] + n);
    }
    return { stock, made, spent, idle };
  }
  const yieldOf = (s, i, type) => run(s, i, [type]).made[type] || 0;
  const range = p => 2 + (lv(p, 'scout') >= 1 ? 1 : 0) + (lv(p, 'scout') >= 3 ? 2 : 0);
  const kinds = p => lv(p, 'auto') >= 3 ? 4 : lv(p, 'auto') >= 1 ? 3 : 2;
  const importN = p => 2 + (lv(p, 'haul') >= 2 ? 1 : 0);
  const stageNeed = s => [0, 2 * s.players.length + 1, 4 * s.players.length + 1];
  const built = s => ALL.filter(k => s.hex[k].b).length;
  const maxBoost = t => D.ACTIONS[t] ? D.ACTIONS[t].max || 2 : 0;

  function costOf(s, i, a) {
    const p = s.players[i], b = a.boost || 0;
    if (a.t === 'build') return reduce(D.BUILD[a.kind].cost, b + discount(p), p);
    if (a.t === 'install') return reduce(D.modById[a.card].cost, b + discount(p), p);
    if (a.t === 'deliver') return reduce(D.shipById[a.ship].need, b, p);
    return {};
  }

  /* returns '' when legal, else a plain-language reason */
  function why(s, a) {
    if (s.phase !== 'play') return 'The game is over.';
    const i = active(s), p = s.players[i];
    if (a.t === 'ride') { if (p.rode) return 'You can ride the tether once a turn.'; return p.goods.power >= rideCost(s, p) ? '' : 'The car is at the other end: you need 1 power to call it.'; }
    if (a.t === 'lic') {
      if (!s.deep) return 'Licences belong to the Expedition rules.';
      if (p.lic) return 'One licence a turn.';
      const q = s.players[a.from]; if (!D.TRACKS.includes(a.track) || !Number.isInteger(a.from) || !q || a.from === i) return 'Choose a rival technology.';
      if (q.tech[a.track] <= p.tech[a.track]) return 'They are not ahead of you there.';
      return p.data >= 1 ? '' : 'A licence costs 1 data.';
    }
    if (a.t === 'rest') return D.GOODS.includes(a.good) ? '' : 'Choose a good.';
    const def = D.ACTIONS[a.t]; if (!def) return 'Unknown action.';
    if (def.zone !== p.zone) return def.zone === 'orbit' ? 'You are in the basin. Ride the tether up first.' : 'You are in orbit. Ride the tether down first.';
    const boost = a.boost || 0;
    if (!Number.isInteger(boost) || boost < 0 || boost > maxBoost(a.t)) return 'Boost is 0 to ' + maxBoost(a.t) + '.';
    if (crewCost(s, a.t) + boost > p.crew) return 'Needs ' + (crewCost(s, a.t) + boost) + ' crew; you have ' + p.crew + ' ready.';
    const has = (arr, v) => Array.isArray(arr) && arr.includes(v);
    switch (a.t) {
      case 'import': {
        const g = a.goods || {}, n = importN(p) + boost;
        if (Object.keys(g).some(k => !D.GOODS.includes(k) || !Number.isInteger(g[k]) || g[k] < 0)) return 'Choose goods.';
        return sum(g) === n ? '' : 'Choose ' + n + ' goods (' + sum(g) + ' so far).';
      }
      case 'research': {
        if (!a.track) return '';
        if (!D.TRACKS.includes(a.track)) return 'Choose a track.';
        const lv = p.tech[a.track]; if (lv >= 3) return 'That track is complete.';
        if (lv + 1 > s.stage) return 'Level ' + (lv + 1) + ' needs settlement stage ' + (lv + 1) + '.';
        return p.data + 2 + 2 * boost >= D.TECH_COST[lv] ? '' : 'Needs ' + D.TECH_COST[lv] + ' data.';
      }
      case 'draft': return !has(s.market, a.card) ? 'Choose a module.' : p.hand.length >= 4 ? 'You can hold 4 modules.' : '';
      case 'deliver': return !has(s.ships, a.ship) ? 'Choose an order.' : afford(p, costOf(s, i, a)) ? '' : 'You do not have the goods for that order.';
      case 'build':
        if (!D.BUILD[a.kind]) return 'Choose a building.';
        if (!afford(p, costOf(s, i, a))) return 'You cannot afford that building.';
        if (!a.hex) return 'Choose a hex on the map.';
        return s.hex[a.hex] && canPlace(s, a.hex) ? '' : 'Build on an empty hex touching the settlement. Finds must be surveyed first.';
      case 'harvest': {
        const n = kinds(p) + boost, ks = a.kinds || [];
        if (!ks.length) return 'Choose what to harvest.';
        if (new Set(ks).size !== ks.length || ks.some(k => !D.BUILD[k] || !D.BUILD[k].makes)) return 'Choose kinds to harvest.';
        if (ks.length > n) return 'You can harvest ' + n + ' kind' + (n > 1 ? 's' : '') + '.';
        const made = run(s, i, ks).made; return ks.every(k => made[k] > 0) ? '' : 'Nothing to harvest there right now.';
      }
      case 'survey':
        if (!a.hex || !s.hex[a.hex] || !s.hex[a.hex].find) return 'Choose a find on the map.';
        return dist(p.rover, a.hex) <= range(p) + boost ? '' : 'Too far: your rover reaches ' + (range(p) + boost) + ' hexes.';
      case 'install': {
        if (!has(p.hand, a.card)) return p.hand.length ? 'Choose a module.' : 'Draft a module in orbit first.';
        const m = D.modById[a.card];
        if (m.tier > s.stage) return 'That module needs settlement stage ' + m.tier + '.';
        if (!afford(p, costOf(s, i, a))) return 'You cannot afford that module.';
        if (!a.hex) return 'Choose one of your buildings on the map.';
        const h = s.hex[a.hex];
        return h && h.b && h.b.o === i && !h.b.m && (m.on === 'any' || m.on === h.b.k) ? '' : 'It must go on your own ' + (m.on === 'any' ? 'building' : D.BUILD[m.on].name.toLowerCase()) + ' with no module yet.';
      }
    }
    return 'Unknown action.';
  }

  const list = g => Object.keys(g).filter(k => g[k]).map(k => g[k] + ' ' + D.goodWord(k, g[k])).join(', ') || 'nothing';

  function apply(s0, a, quiet) {
    const bad = why(s0, a); if (bad) throw new Error(bad);
    const s = quiet ? clone(Object.assign({}, s0, { log: [] })) : clone(s0);
    const i = active(s), p = s.players[i], boost = a.boost || 0;
    if (a.t === 'ride') {
      const c = rideCost(s, p); p.goods.power -= c; p.zone = p.zone === 'orbit' ? 'basin' : 'orbit'; p.rode = true;
      say(s, i, 'rides ' + (p.zone === 'orbit' ? 'up to the station' : 'down to the basin') + (c ? ', paying 1 power' : ''));
      return s;
    }
    if (a.t === 'lic') { p.data--; s.players[a.from].data++; p.lic = { t: a.track, n: s.players[a.from].tech[a.track] }; say(s, i, 'licenses ' + D.TECH[a.track].name + ' ' + p.lic.n + ' from ' + s.players[a.from].name + ' for 1 data'); return s; }
    if (a.t === 'rest') { give(p, { [a.good]: 1 }); say(s, i, 'rests and scrounges 1 ' + D.goodWord(a.good, 1)); }
    else {
      const cost = costOf(s, i, a);
      p.crew -= crewCost(s, a.t) + boost; s.visits[a.t] = (s.visits[a.t] || 0) + 1;
      switch (a.t) {
        case 'import': give(p, a.goods); say(s, i, 'imports ' + list(a.goods)); break;
        case 'research': {
          p.data += 2 + 2 * boost;
          if (a.track) { p.data -= D.TECH_COST[p.tech[a.track]]; p.tech[a.track]++; if (a.track === 'haul' && p.tech.haul === 3) { p.crewMax++; } say(s, i, 'reaches ' + D.TECH[a.track].name + ' ' + p.tech[a.track]); }
          else say(s, i, 'gathers ' + (2 + 2 * boost) + ' data');
          break;
        }
        case 'draft': p.data += 1 + boost; s.market.splice(s.market.indexOf(a.card), 1); p.hand.push(a.card); refill(s); say(s, i, 'drafts ' + D.modById[a.card].name); break;
        case 'deliver': {
          const o = D.shipById[a.ship]; pay(p, cost); p.vp += o.vp; give(p, o.gain); p.ships++; s.ships.splice(s.ships.indexOf(a.ship), 1); refill(s);
          say(s, i, 'fills “' + D.SHIP_NAME[o.id] + '” for ' + o.vp + ' VP'); break;
        }
        case 'build': {
          pay(p, cost); const def = D.BUILD[a.kind]; s.hex[a.hex].b = { o: i, k: a.kind };
          const v = def.vp + (lv(p, 'fab') >= 2 ? 1 : 0); p.vp += v; if (a.kind === 'habitat') p.crewMax++;
          say(s, i, 'builds ' + (a.kind === 'drill' ? 'an ' : 'a ') + def.name.toLowerCase() + ' for ' + v + ' VP', a.hex);
          const rivals = NEAR[a.hex].filter(k => s.hex[k].b && s.hex[k].b.o !== i).sort((x, y) => ring(x) - ring(y) || (x < y ? -1 : 1)).slice(0, 2);
          for (const k of rivals) {
            const b = s.hex[k].b, g = D.BUILD[b.k].makes || 'data'; give(p, { [g]: 1 }); give(s.players[b.o], { [g]: 1 });
            say(s, i, 'and ' + s.players[b.o].name + ' gain 1 ' + D.goodWord(g, 1) + ' each as neighbours', k);
          }
          const need = stageNeed(s);
          if (s.stage < 3 && built(s) >= need[s.stage]) { s.stage++; p.vp += 3; s.players.forEach(x => x.data++); say(s, i, 'brings the settlement to stage ' + s.stage + ': +3 VP. Everyone gains 1 data'); }
          break;
        }
        case 'harvest': { const r = run(s, i, a.kinds), g = {}; for (const k in r.made) g[D.BUILD[k].makes] = r.made[k]; p.goods = r.stock; say(s, i, 'harvests ' + list(g) + (sum(r.spent) ? ', using ' + list(r.spent) : '')); break; }
        case 'survey': {
          const f = D.FINDS[s.hex[a.hex].find]; delete s.hex[a.hex].find; p.rover = a.hex; p.finds++; give(p, f.give); if (lv(p, 'scout') >= 2) give(p, { vp: 1, data: 1 });
          say(s, i, 'finds ' + f.name.toLowerCase() + ': ' + list(f.give), a.hex); break;
        }
        case 'install': {
          const m = D.modById[a.card]; pay(p, cost); p.hand.splice(p.hand.indexOf(a.card), 1); s.hex[a.hex].b.m = m.id; p.mods++; p.vp += m.vp;
          if (m.now) give(p, m.now); if (m.crew) p.crewMax += m.crew; if (m.store) p.store = (p.store || 0) + m.store;
          say(s, i, 'installs ' + m.name + ' for ' + m.vp + ' VP', a.hex); break;
        }
      }
    }
    p.rode = false; delete p.lic; if (s.deep) charters(s); s.turn++;
    if (s.turn >= turnsPer * s.players.length) endRound(s);
    return s;
  }

  /* a met charter pays its biggest contributors: 5 VP, then 2 VP. Ties share the full amount. */
  function charters(s) {
    for (const c of s.charters) {
      if (c.done) continue; const what = D.charterById[c.id].what, n = s.players.map((_, i) => count(s, i, what)); if (n.reduce((a, b) => a + b, 0) < c.need) continue;
      const top = Math.max(...n), next = Math.max(0, ...n.filter(x => x < top)); c.done = n.map(x => x === top ? 5 : x && x === next ? 2 : 0);
      say(s, -1, 'The colony completes the “' + D.charterById[c.id].name + '” charter.');
      c.done.forEach((v, i) => { if (v) { s.players[i].vp += v; say(s, i, 'earns ' + v + ' VP from the charter'); } });
    }
  }
  function stormNext(s) {
    let at = s.storm.at;
    for (let n = 0; n < 2; n++) { const [q, r] = pos(at), d = DIRS[s.storm.dir], to = key(q + d[0], r + d[1]); at = s.hex[to] ? to : key(-q || 0, -r || 0); }
    return at;
  }
  function endRound(s) {
    s.storm.at = stormNext(s); s.storm.dir = ri(s, 6);
    const hit = ALL.filter(k => stormy(s, k));
    s.players.forEach((p, i) => {
      const mine = hit.filter(k => s.hex[k].b && s.hex[k].b.o === i);
      const frail = mine.filter(k => !(s.hex[k].b.m && D.modById[s.hex[k].b.m].proof)).length;
      if (frail && p.tech.storm < 1) { const pw = Math.min(frail, p.goods.power), lost = Math.min(p.vp, frail - pw); p.goods.power -= pw; p.vp -= lost; say(s, i, 'repairs storm damage: ' + pw + ' power' + (lost ? ', loses ' + lost + ' VP' : '')); }
      if (mine.length && p.tech.storm >= 3) { const v = Math.ceil(mine.length / 2); p.vp += v; say(s, i, 'rides out the storm for ' + v + ' VP'); }
      for (const k of buildings(s, i)) { const m = s.hex[k].b.m && D.modById[s.hex[k].b.m]; if (m && m.income) give(p, m.income); }
    });
    const bare = hit.filter(k => k !== '0,0' && !s.hex[k].b && !s.hex[k].find);
    if (bare.length) { const k = bare[ri(s, bare.length)], f = ['ice', 'ore', 'power', 'bio', 'data', 'vp'][ri(s, 6)]; s.hex[k].find = f; say(s, -1, 'The storm uncovers ' + D.FINDS[f].name.toLowerCase() + '.', k); }
    if (s.round >= s.rounds) return finish(s);
    s.round++; s.turn = 0; s.first = (s.first + 1) % s.players.length; s.visits = {}; s.tether = s.tether === 'orbit' ? 'basin' : 'orbit';
    if (s.mdeck.length) s.market.shift(); s.ships.shift(); refill(s);
    s.players.forEach(p => { p.crew = p.crewMax; p.rode = false; });
    say(s, -1, 'Round ' + s.round + '. The tether car is ' + (s.tether === 'orbit' ? 'in orbit' : 'in the basin') + '.');
  }

  function network(s, i) {
    const mine = new Set(buildings(s, i)); let best = 0;
    while (mine.size) { const q = [mine.values().next().value]; mine.delete(q[0]); let n = 0; while (q.length) { const k = q.pop(); n++; for (const x of NEAR[k]) if (mine.delete(x)) q.push(x); } best = Math.max(best, n); }
    return best;
  }
  function count(s, i, what) {
    const p = s.players[i], mine = buildings(s, i);
    if (D.BUILD[what]) return mine.filter(k => s.hex[k].b.k === what).length;
    if (what === 'linked') return mine.filter(k => feeder(s, k)).length;
    if (what === 'centre') return mine.filter(k => ring(k) === 1).length;
    if (what === 'rim') return mine.filter(k => ring(k) === 3).length;
    if (what === 'levels') return sum(p.tech);
    if (what === 'match') return mine.filter(k => s.hex[k].t === D.BUILD[s.hex[k].b.k].terrain).length;
    if (what === 'mixed') return mine.filter(k => NEAR[k].some(n => s.hex[n].b && s.hex[n].b.o !== i)).length;
    return p[what];
  }
  const goalVp = (s, i, id) => { const g = D.goalById[id]; return g ? Math.min(g.max, g.rate * count(s, i, g.what)) : 0; };
  function habitatVp(s, k) { return new Set(NEAR[k].map(n => s.hex[n].b && D.BUILD[s.hex[n].b.k].makes).filter(Boolean)).size; }
  function scoreOf(s, i) {
    const p = s.players[i], mine = buildings(s, i), r = { earned: p.vp };
    r.homes = mine.filter(k => s.hex[k].b.k === 'habitat').reduce((a, k) => a + habitatVp(s, k), 0);
    r.network = network(s, i);
    r.tech = D.TRACKS.reduce((a, t) => a + D.TECH_VP[p.tech[t]], 0);
    r.modules = mine.reduce((a, k) => { const m = s.hex[k].b.m && D.modById[s.hex[k].b.m]; return a + (m && m.per ? (m.rate || 1) * count(s, i, m.per) : 0); }, 0);
    r.goals = p.goals.reduce((a, g) => a + goalVp(s, i, g), 0);
    r.leftovers = Math.floor((sum(p.goods) + p.data) / 4);
    r.total = sum(r); return r;
  }
  function finish(s) {
    s.phase = 'end'; s.players.forEach((p, i) => { p.score = scoreOf(s, i); });
    const rank = ranking(s); say(s, rank[0], 'wins Hellas Deep with ' + s.players[rank[0]].score.total + ' VP');
  }
  const ranking = s => s.players.map((_, i) => i).sort((a, b) => s.players[b].score.total - s.players[a].score.total || buildings(s, b).length - buildings(s, a).length || sum(s.players[b].goods) - sum(s.players[a].goods) || a - b);

  /* what seat i may see: deck order, randomness and rival goals are hidden */
  function view(s, seat) {
    const v = clone(s); v.rng = 0; v.mdeck = v.mdeck.map(() => '?'); v.sdeck = v.sdeck.map(() => '?');
    if (v.phase === 'play') v.players.forEach((p, i) => { if (i !== seat) p.goals = p.goals.map(() => '?'); });
    v.seat = seat; return v;
  }

  const E = { R, DIRS, DIR_NAME, ALL, NEAR, pos, key, dist, ring, sum, create, apply, why, active, seatAt, cap, stormy, stormNext, crewCost, rideCost, costOf, afford, buildings, canPlace, output, run, feeder, lv, yieldOf, works, range, kinds, importN, stageNeed, built, count, goalVp, habitatVp, scoreOf, ranking, network, view, clone, list, turnsPer, maxBoost };
  root.HDEngine = E;
  if (typeof module !== 'undefined') module.exports = E;
})(typeof window !== 'undefined' ? window : globalThis);
