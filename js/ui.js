{
const D = HDData, E = HDEngine, B = HDBot, A = HDArt, N = HDNet;
const $ = id => document.getElementById(id);
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const store = { get(k) { try { return JSON.parse(localStorage.getItem('hellas.' + k)); } catch (e) { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem('hellas.' + k) : localStorage.setItem('hellas.' + k, JSON.stringify(v)); } catch (e) {} } };
const ic = (g, big) => `<svg class="g" role="img" aria-label="${g === 'vp' ? 'VP' : g === 'data' ? 'data' : g === 'crew' ? 'crew' : D.GOOD_NAME[g]}"><use href="#i-${g}"/></svg>`;
const cost = (c, p) => { const ks = Object.keys(c).filter(k => c[k] > 0); return ks.length ? `<span class="cost">${ks.map(k => `<span class="${p && p.goods[k] < c[k] ? 'short' : ''}">${+c[k]}${ic(k)}</span>`).join('')}</span>` : '<span class="cost">Free</span>'; };
const mark = i => `<svg viewBox="-9 -9 18 18" aria-hidden="true"><g fill="${A.COL[i]}" stroke="#2a1220" stroke-width="1.5">${A.mark(i, 5.5)}</g></svg>`;
const defNames = ['Ada', 'Bo', 'Cleo', 'Dev'], botNames = ['Juno', 'Orrin', 'Vesper', 'Tamsin'];

/* ---------- app state ---------- */
let S = null;            // current game state (a filtered view for guests)
let mode = 'local';      // local | host | guest
let seat = -1;           // my seat online
let sel = null;          // action being put together
let hist = [];           // undo (local only)
let licOpen = false, peek = false, tab = 'local', botTimer = 0, mapReady = false, ended = false, spot = null;
let net = null, room = null;   // room: {code, seats:[{name, kind, token, level, id}], rounds, status}
let form = store.get('form') || { rounds: 8, seats: [{ kind: 'human', name: 'Ada' }, { kind: 'bot2', name: 'Orrin' }, { kind: 'bot1', name: 'Vesper' }, { kind: 'off', name: 'Tamsin' }], name: '' };
const token = store.get('token') || (() => { const t = N.rid(16); store.set('token', t); return t; })();
const tidy = s => String(s || '').replace(/[<>&"`]/g, '').trim().slice(0, 16);

const humans = () => S.players.filter(p => p.kind === 'human').length;
const meIdx = () => { if (mode !== 'local') return seat; const a = E.active(S); if (a >= 0 && S.players[a].kind === 'human') return meIdx.last = a; const only = S.players.findIndex(p => p.kind === 'human'); return humans() > 1 && meIdx.last != null && S.players[meIdx.last] && S.players[meIdx.last].kind === 'human' ? meIdx.last : only; };
const myTurn = () => S.phase === 'play' && E.active(S) === meIdx() && S.players[E.active(S)].kind === 'human';

/* ---------- home screen ---------- */
function home() {
  clearTimeout(botTimer); $('home').hidden = false; $('game').hidden = true; S = null;
  $('poster').innerHTML = A.poster(); drawPane();
}
function drawPane() {
  for (const t of ['local', 'online']) $('tab-' + t).setAttribute('aria-selected', tab === t);
  const sv = store.get('save'), hs = store.get('hostsave');
  $('resume').hidden = !(sv && sv.s && sv.s.phase === 'play') && !(hs && hs.s && hs.s.phase === 'play') || !!room;
  $('resume').innerHTML = (sv && sv.s && sv.s.phase === 'play' ? `<div class="row"><span style="flex:1">Saved game: round ${+sv.s.round} of ${+sv.s.rounds}</span><button class="btn" data-do="resume">Continue</button></div>` : '') + (hs && hs.s && hs.s.phase === 'play' && N.supported() ? `<div class="row"><span style="flex:1">Your online room ${esc(hs.room.code)}: round ${+hs.s.round}</span><button class="btn" data-do="rehost">Reopen</button></div>` : '');
  const len = `<label>Length<select id="rounds" data-f="rounds">${[[6, 'Short: 6 rounds'], [8, 'Standard: 8 rounds'], [10, 'Long: 10 rounds']].map(o => `<option value="${o[0]}" ${+form.rounds === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select></label><label>Rules<select id="deep" data-f="deep"><option value="">Standard</option><option value="1" ${form.deep ? 'selected' : ''}>Expedition: heavier</option></select></label>`;
  if (tab === 'local') {
    $('pane').innerHTML = form.seats.map((p, i) => `<div class="seat">${mark(i)}<input type="text" id="nm${i}" data-f="name" data-i="${i}" maxlength="16" value="${esc(p.name)}" aria-label="Name of player ${i + 1}" ${p.kind === 'off' ? 'disabled' : ''}><select id="kd${i}" data-f="kind" data-i="${i}" aria-label="Who plays seat ${i + 1}">${[['human', 'Person'], ['bot1', 'Computer, easy'], ['bot2', 'Computer, hard'], ['off', 'Empty']].map(o => `<option value="${o[0]}" ${p.kind === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select></div>`).join('') + `<div class="row">${len}<button class="btn" data-do="start" style="flex:1 1 160px;align-self:end">Start game</button></div><p class="note" id="msg">Several people can share this screen and take turns.</p>`;
  } else if (!N.supported()) {
    $('pane').innerHTML = '<p>Online rooms need a direct connection between browsers, which this preview page does not allow. They work when the game is opened from GitHub Pages.</p>';
  } else if (!room) {
    $('pane').innerHTML = `<label>Your name<input type="text" id="myname" data-f="myname" maxlength="16" value="${esc(form.name)}" placeholder="Name"></label><div class="row"><button class="btn" data-do="host" style="flex:1 1 180px">Open a new room</button></div><div class="row"><label style="flex:1 1 140px">Room code<input type="text" id="code" maxlength="5" autocapitalize="characters" autocomplete="off" value="${esc(invite())}"></label><button class="btn alt" data-do="join" style="align-self:end">Join room</button></div><p class="note" id="msg">Whoever opens the room must keep their tab open while you play. Players’ browsers connect directly to each other, so people in a room can technically see each other’s network address.</p>`;
  } else lobby(len);
}
const invite = () => { const m = /^#join-([A-Z0-9]{5})$/i.exec(location.hash); return m ? m[1].toUpperCase() : ''; };
const STAT = { wait: 'Connecting…', open: 'Room is open.', taken: 'That room name is still being released. Trying again…', offline: 'Lost the matchmaking service. Reconnecting…', broker: 'The matchmaking service refused the connection.', blocked: 'This browser or network blocks direct connections.', nobody: 'No open room with that code yet. Still trying…', lost: 'Lost the host. Reconnecting…', full: 'That room is full or already playing.' };
function lobby(len) {
  const isHost = mode === 'host', link = location.href.split('#')[0] + '#join-' + room.code, n = room.seats.filter(x => x.kind !== 'open').length;
  $('pane').innerHTML = `<div class="row" style="justify-content:space-between"><div><p class="note">Room code</p><p class="code">${esc(room.code)}</p></div><button class="btn alt" data-do="copy" data-v="${esc(link)}">Copy invite link</button></div>` +
    room.seats.map((p, i) => `<div class="seat">${mark(i)}<b>${p.kind === 'open' ? '<span class="note">Waiting for a player</span>' : esc(p.name) + (p.kind === 'human' && p.on === false ? ' (away)' : '')}</b>${isHost && i ? `<select id="ls${i}" data-f="lseat" data-i="${i}" aria-label="Seat ${i + 1}">${[['open', 'Open seat'], ['bot1', 'Computer, easy'], ['bot2', 'Computer, hard']].concat(p.kind === 'human' ? [['human', 'Player']] : []).map(o => `<option value="${o[0]}" ${(p.kind === 'bot' ? 'bot' + p.level : p.kind) === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select>` : `<span class="note">${p.kind === 'bot' ? 'Computer' : i ? '' : 'Host'}</span>`}</div>`).join('') +
    `<div class="row">${isHost ? len + `<button class="btn" data-do="go" style="flex:1 1 140px;align-self:end" ${n < 2 ? 'disabled' : ''}>Start game</button>` : `<p style="flex:1">${room.deep ? 'Expedition rules. ' : ''}The host will start the game.</p>`}<button class="btn alt" data-do="leave" style="align-self:end">Leave</button></div><p class="note" id="msg">${STAT[room.status] || ''}</p>`;
}

/* ---------- online ---------- */
const pubSeats = () => room.seats.map(x => ({ name: x.name, kind: x.kind, level: x.level, on: x.kind === 'human' ? x.on : undefined }));
const pushLobby = () => { room.seats.forEach((x, i) => x.id && net.send(x.id, { k: 'lobby', seats: pubSeats(), rounds: +form.rounds, deep: !!form.deep, code: room.code, you: i })); if (!S) drawPane(); };
const pushState = () => { room.seats.forEach((x, i) => x.id && net.send(x.id, { k: 'state', s: E.view(S, i), on: room.seats.map(y => y.kind !== 'human' || y.on !== false) })); store.set('hostsave', S.phase === 'play' ? { s: S, room: { code: room.code, seats: room.seats.map(x => ({ name: x.name, kind: x.kind, level: x.level, token: x.token })) } } : null); };
function openRoom(code, seats) {
  mode = 'host'; seat = 0; room = { code, seats, status: 'wait' };
  net = N.host(code, {
    status(r) { room.status = r; if (S) { if (r !== 'open') toast(STAT[r]); } else drawPane(); },
    join() {},
    leave(id) { const x = room && room.seats.find(y => y.id === id); if (!x) return; x.id = null; x.on = false; if (S) { toast(x.name + ' lost connection'); pushState(); draw(); } else { Object.assign(x, { kind: 'open', name: '', token: null }); pushLobby(); } },
    msg(id, m) {
      if (m.k === 'hello') {
        const tk = String(m.token || ''); if (tk.length < 8) return;
        let i = room.seats.findIndex(x => x.token === tk);
        if (i < 0 && !S) i = room.seats.findIndex(x => x.kind === 'open');
        if (i < 1) { net.send(id, { k: 'full' }); return; }
        const x = room.seats[i]; if (!S) x.name = uniq(tidy(m.name) || 'Guest', i);
        Object.assign(x, { kind: 'human', token: tk, id, on: true });
        if (S) { S.players[i].kind = 'human'; toast(x.name + ' is back'); pushState(); draw(); } else pushLobby();
      } else if (m.k === 'act' && S) {
        const i = room.seats.findIndex(x => x.id === id); if (i < 0) return;
        if (E.active(S) !== i || S.players[i].kind !== 'human' || !m.a || typeof m.a !== 'object') { net.send(id, { k: 'state', s: E.view(S, i) }); return; }
        try { const next = E.apply(S, m.a); commit(next); } catch (e) { net.send(id, { k: 'err', m: 'That move was not accepted.' }); net.send(id, { k: 'state', s: E.view(S, i) }); }
      }
    }
  });
}
const uniq = (n, i) => { let m = n, c = 2; while (room.seats.some((x, j) => j !== i && x.name === m)) m = n.slice(0, 13) + ' ' + c++; return m; };
function joinRoom(code) {
  mode = 'guest'; room = { code, seats: [], status: 'wait' }; drawPane();
  net = N.join(code, {
    open() { net.send({ k: 'hello', name: form.name, token }); },
    status(r) { if (!room) return; room.status = r; if (S) toast(STAT[r]); else drawPane(); },
    msg(m) {
      if (!room) return;
      if (m.k === 'lobby' && Array.isArray(m.seats)) { room.seats = m.seats; room.deep = !!m.deep; room.status = 'joined'; seat = m.you | 0; if (!S) drawPane(); }
      else if (m.k === 'full') { leave(); tab = 'online'; drawPane(); $('msg').textContent = STAT.full; }
      else if (m.k === 'err') toast(m.m);
      else if (m.k === 'state' && m.s && Array.isArray(m.s.players)) { const first = !S; seat = m.s.seat | 0; room.on = m.on; S = m.s; sel = null; if (first) enter(); else draw(); }
    }
  });
}
function leave() { if (net) net.close(); net = null; room = null; mode = 'local'; seat = -1; S = null; home(); }

/* ---------- running a game ---------- */
function enter() { $('home').hidden = true; $('game').hidden = false; sel = null; hist = []; ended = false; meIdx.last = null; scrollTo(0, 0); draw(); }
function commit(next) {
  S = next; sel = null; peek = false; spot = null;
  if (mode === 'local') store.set('save', S.phase === 'play' ? { s: S } : null); else if (mode === 'host') pushState();
  draw();
}
function act(a) {
  const bad = E.why(S, a); if (bad) { toast(bad); return; }
  if (mode === 'guest') { net.send({ k: 'act', a }); sel = null; draw(); return; }
  if (mode === 'local') { hist.push(S); if (hist.length > 60) hist.shift(); }
  commit(E.apply(S, a));
}
function undo() { if (mode !== 'local' || !hist.length) return; clearTimeout(botTimer); ended = false; const s = hist.pop(); $('dlg').close(); commit(s); }
function runBots() {
  clearTimeout(botTimer); if (!S || mode === 'guest' || S.phase !== 'play' || S.players[E.active(S)].kind !== 'bot') return;
  const s = S; botTimer = setTimeout(() => { if (S !== s) return; const steps = B.plan(s); const go = () => { const a = steps.shift(); commit(E.apply(S, a)); if (steps.length) { clearTimeout(botTimer); const t = S; botTimer = setTimeout(() => S === t && go(), 650); } }; go(); }, 850);
}

/* ---------- drawing the table ---------- */
const boostN = () => sel ? Math.min(sel.boost || 0, E.maxBoost(sel.t)) : 0;
function targets() {
  if (!myTurn() || !sel || !D.ACTIONS[sel.t] || D.ACTIONS[sel.t].zone !== S.players[E.active(S)].zone) return [];
  if (sel.t === 'build' && sel.kind) return E.ALL.filter(k => E.canPlace(S, k));
  if (sel.t === 'survey') return E.ALL.filter(hex => !E.why(S, Object.assign({}, sel, { hex })));
  if (sel.t === 'install' && sel.card) return E.ALL.filter(hex => !E.why(S, Object.assign({}, sel, { hex })));
  return [];
}
function describe(k) {
  const h = S.hex[k]; if (k === '0,0') return 'Tether foot: the settlement starts here.';
  let t = D.TERRAIN[h.t]; const best = D.TYPES.find(x => D.BUILD[x].terrain === h.t);
  if (h.b) { const o = E.output(S, k), m = h.b.m && D.modById[h.b.m], mk = D.BUILD[h.b.k].makes; t = `${S.players[h.b.o].name}’s ${D.BUILD[h.b.k].name.toLowerCase()} on ${t.toLowerCase()}` + (mk ? `, makes ${o} ${D.goodWord(mk, o)}` : `, ${E.habitatVp(S, k)} VP from neighbours at the end`) + (S.deep && D.FEED[h.b.k] ? (E.feeder(S, k) ? ', linked' : `, needs 1 ${D.goodWord(D.FEED[h.b.k], 1)} to run`) : '') + (m ? `. ${m.name}: ${m.text}` : ''); }
  else t += best === 'habitat' ? ': no building makes extra here.' : `: ${D.BUILD[best].name.toLowerCase()}s make +1 here.`;
  if (h.find) t += ` ${D.FINDS[h.find].name}: ${E.list(D.FINDS[h.find].give)} for the first rover.`;
  return t + (E.stormy(S, k) ? ' Under the storm.' : '');
}
function drawMap() {
  if (!mapReady) { $('map').innerHTML = A.mapBase; mapReady = true; }
  const tr = k => { const [x, y] = A.xy(k); return `translate(${x.toFixed(1)} ${y.toFixed(1)})`; };
  const can = new Set(targets()), lastAt = S.log.length && S.log.slice(-3).map(l => l.at).filter(Boolean).pop(), focus = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.hex;
  $('tiles').innerHTML = E.ALL.map(k => `<g transform="${tr(k)}">${A.tile(S.hex[k].t)}</g>`).join('');
  $('pieces').innerHTML = E.ALL.map(k => { const h = S.hex[k]; return h.b ? `<g transform="${tr(k)}">${A.piece(h.b.k, h.b.o, h.b.m)}</g>` : h.find ? `<g transform="${tr(k)}">${A.find(h.find)}</g>` : ''; }).join('') +
    S.players.map((p, i) => { const same = S.players.filter((q, j) => j < i && q.rover === p.rover).length, [x, y] = A.xy(p.rover); return `<g transform="translate(${(x + (same % 2 ? 19 : -19)).toFixed(1)} ${(y + (same > 1 ? 24 : -26)).toFixed(1)})">${A.rover(i)}</g>`; }).join('');
  $('links').innerHTML = S.deep ? E.ALL.filter(k => E.feeder(S, k)).map(k => { const [x, y] = A.xy(k), [u, v] = A.xy(E.feeder(S, k)), l = `M${x.toFixed(1)} ${(y + 12).toFixed(1)}L${u.toFixed(1)} ${(v + 12).toFixed(1)}`; return `<path d="${l}" stroke="#2a1220" stroke-width="13"/><path d="${l}" stroke="${D.FEED[S.hex[k].b.k] === 'ice' ? '#c9f0fc' : '#ffd23f'}" stroke-width="7"/>`; }).join('') : '';
  const [sx, sy] = A.xy(S.storm.at), nx = E.stormNext(S), [ex, ey] = A.xy(nx);
  $('storm').style.transform = `translate(${sx}px,${sy}px)`;
  const dv = A.xy(E.DIRS[S.storm.dir].join(',')), ang = Math.atan2(dv[1], dv[0]);
  $('cast').innerHTML = S.phase === 'play' && nx !== S.storm.at ? `<g transform="translate(${ex.toFixed(1)} ${ey.toFixed(1)})"><circle r="118" fill="none" stroke="#fff3e4" stroke-width="3" stroke-dasharray="4 12" stroke-linecap="round"/><g transform="rotate(${(ang * 180 / Math.PI).toFixed(0)})"><path d="M-16-11 12 0-16 11z" fill="#fff3e4" stroke="#2a1220" stroke-width="2"/></g></g>` : '';
  $('over').innerHTML = E.ALL.map(k => `<g class="hex ${can.has(k) ? 'can' : ''} ${sel && sel.hex === k ? 'pick' : ''} ${!sel && lastAt === k ? 'last' : ''}" data-hex="${k}" data-do="hex" transform="${tr(k)}" ${can.has(k) ? 'tabindex="0" role="button"' : ''} aria-label="${esc(describe(k))}"><polygon class="ring" points="${A.hexPts(A.S - 5)}"/></g>`).join('');
  if (focus) { const f = $('over').querySelector(`[data-hex="${focus}"]`); if (f) f.focus({ preventScroll: true }); }
  $('info').textContent = spot ? describe(spot) : S.phase === 'end' ? 'Tap any hex to read it.' : `After this round the storm drifts ${E.DIR_NAME[S.storm.dir]}, to the dashed circle. Tap any hex to read it.`;
}
function drawZones() {
  const a = E.active(S), p = S.players[a >= 0 ? a : 0], mine = myTurn();
  for (const z of ['orbit', 'basin']) {
    $(z).innerHTML = `<header>${z === 'orbit' ? A.station.replace('<svg', '<svg class="st"') : ''}<h2>${z === 'orbit' ? 'High station' : 'Basin floor'}</h2><div class="who">${S.players.map((q, i) => q.zone === z ? `<span class="chip">${mark(i)}${esc(q.name)}</span>` : '').join('')}</div></header><div class="acts">${Object.keys(D.ACTIONS).filter(k => D.ACTIONS[k].zone === z).map(k => { const d = D.ACTIONS[k], c = E.crewCost(S, k); return `<button class="act ${mine && p.zone === z && c <= p.crew ? '' : 'off'} ${sel && sel.t === k ? 'sel' : ''}" id="act-${k}" data-do="act" data-v="${k}"><b>${d.name}</b><span>${d.hint}</span><span class="crew" aria-label="Costs ${c} crew">${`<svg aria-hidden="true"><use href="#i-crew"/></svg>`.repeat(c)}</span></button>`; }).join('')}</div>`;
  }
  const car = $('car'), up = S.tether === 'orbit'; car.className = up ? 'up' : 'down';
  const c = mine ? E.rideCost(S, p) : 0, bad = mine ? E.why(S, { t: 'ride' }) : 'x';
  car.disabled = !!bad; car.innerHTML = bad ? (mine && p.rode ? 'Already rode' : mine ? 'Needs 1 power' : 'Tether car') : `Ride ${p.zone === 'orbit' ? 'down' : 'up'}<br>${c ? '1 power' : 'free'}`;
}
const shipCard = (id, o = {}) => { const s = D.shipById[id]; return s ? `<button class="card ${o.sel ? 'sel' : ''} ${o.hot ? 'hot' : ''}" data-do="${o.act || 'ship'}" data-v="${id}" id="${o.pre || 's'}-${id}"><span class="top"><b>${D.SHIP_NAME[id]}</b><span class="vp">${s.vp} VP</span></span><span>${cost(o.cost || s.need, o.p)}</span>${Object.keys(s.gain).length ? `<small>Also gives ${E.list(s.gain)}</small>` : ''}</button>` : ''; };
const modCard = (id, o = {}) => { const m = D.modById[id]; return m ? `<button class="card ${o.sel ? 'sel' : ''}" data-do="${o.act || 'mod'}" data-v="${id}" id="${o.pre || 'm'}-${id}"><span class="top"><b>${m.name}</b><span class="vp">${m.vp} VP</span></span><span>${m.text}</span><small>For ${m.on === 'any' ? 'any building' : (m.on === 'drill' ? 'an ' : 'a ') + D.BUILD[m.on].name.toLowerCase()}${m.tier > 1 ? ', stage 2' : ''}</small><span>${cost(o.cost || m.cost, o.p)}</span></button>` : ''; };
function drawOffers() {
  const i = meIdx(), p = S.players[i];
  const ch = S.deep ? `<div class="wide"><h2>Town charters</h2><div class="cards three">${S.charters.map(c => { const C = D.charterById[c.id]; if (!C) return ''; const n = S.players.map((_, j) => E.count(S, j, C.what)), tot = E.sum(n); return `<div class="card still"><span class="top"><b>${C.name}</b><span class="vp">${c.done ? 'Met' : '5 / 2 VP'}</span></span><span>${c.done ? S.players.map((q, j) => c.done[j] ? `${esc(q.name)} +${+c.done[j]}` : '').filter(Boolean).join(', ') : `${tot} of ${+c.need} ${C.text}`}</span><span class="share" aria-hidden="true">${n.map((x, j) => `<i style="width:${Math.min(100, 100 * x / Math.max(c.need, tot))}%;background:${A.COL[j]}"></i>`).join('')}</span><small>${S.players.map((q, j) => `${esc(q.name)} ${n[j]}`).join(', ')}</small></div>`; }).join('')}</div></div>` : '';
  $('offers').innerHTML = ch + `<div><h2>Station orders</h2><div class="cards">${S.ships.map((s, j) => shipCard(s, { act: 'goship', pre: 'os', hot: p && E.afford(p, D.shipById[s].need) })).join('')}</div></div><div><h2>Modules to draft</h2><div class="cards">${S.market.map(m => modCard(m, { act: 'gomod', pre: 'om' })).join('')}</div></div>`;
}
function composer() {
  const a = E.active(S);
  if (S.phase === 'end') { const w = E.ranking(S)[0]; return `<h2>${esc(S.players[w].name)} wins</h2><p>The colony is built. See how the points fell.</p><button class="btn" data-do="results">Show final scores</button>`; }
  const p = S.players[a];
  if (!myTurn()) { const away = room && (mode === 'host' ? room.seats[a].kind === 'human' && room.seats[a].on === false : room.on && room.on[a] === false); return `<h2>${esc(p.name)} is ${p.kind === 'bot' ? 'planning' : 'choosing'}…</h2><p>${esc(lastLine())}</p>${away ? `<p class="err">${esc(p.name)} is disconnected.</p>${mode === 'host' ? '<button class="btn" data-do="sub">Let a computer play for them</button>' : ''}` : ''}`; }
  if (!sel) return `<h2>${humans() > 1 && mode === 'local' ? esc(p.name) + ', your turn' : 'Your turn'}</h2><p>${S.turn < S.players.length ? 'First' : 'Second'} action this round, with ${p.crew} crew ready. Choose an action ${p.zone === 'orbit' ? 'on the station, or ride down to the basin' : 'in the basin, or ride up to the station'}.</p><div><p style="margin-bottom:6px">Or rest, using no crew, for 1 good:</p><div class="seg">${D.GOODS.map(g => `<button data-do="rest" data-v="${g}" id="rest-${g}">${ic(g)} ${D.GOOD_NAME[g]}</button>`).join('')}</div></div>${licences(p, a)}`;
  const d = D.ACTIONS[sel.t], b = boostN(), act = Object.assign({}, sel, { boost: b }), base = E.crewCost(S, sel.t);
  const here = d.zone === p.zone; let body = '';
  const dis = b + E.importN(p);
  if (sel.t === 'import') body = `<div class="step">${D.GOODS.map(g => `<div>${ic(g)} ${+sel.goods[g] || 0}<div class="pm"><button data-do="dec" data-v="${g}" id="dec-${g}" aria-label="One less ${D.GOOD_NAME[g]}">−</button><button data-do="inc" data-v="${g}" id="inc-${g}" aria-label="One more ${D.GOOD_NAME[g]}">+</button></div></div>`).join('')}</div><p class="note">Choose ${dis} goods. You can store ${E.cap(p)} of each.</p>`;
  if (sel.t === 'research') body = `<p class="note">You will have ${p.data + 2 + 2 * b} data.</p><div class="cards one">${D.TRACKS.map(t => { const lv = p.tech[t], T = D.TECH[t], no = E.why(S, Object.assign({}, act, { track: t })); return `<button class="card ${sel.track === t ? 'sel' : ''}" data-do="set" data-k="track" data-v="${t}" id="tr-${t}" ${lv > 2 || (here && no) ? 'disabled' : ''}><span class="top"><b>${T.name} ${lvl(lv)}</b>${lv < 3 ? `<span>${D.TECH_COST[lv]} ${ic('data')}</span>` : ''}</span><span>${lv < 3 ? T.lv[lv] : 'Complete'}</span>${lv < 3 && lv + 1 > S.stage ? `<small>Opens at settlement stage ${lv + 1}</small>` : ''}</button>`; }).join('')}</div>`;
  if (sel.t === 'draft') body = `<div class="cards">${S.market.map(m => modCard(m, { sel: sel.card === m, act: 'setcard', pre: 'dm' })).join('')}</div>`;
  if (sel.t === 'deliver') body = `<div class="cards">${S.ships.map(s => shipCard(s, { sel: sel.ship === s, act: 'setship', pre: 'ds', p, cost: E.costOf(S, a, { t: 'deliver', ship: s, boost: b }) })).join('')}</div>`;
  if (sel.t === 'build') body = `<div class="cards one">${D.TYPES.map(k => { const B0 = D.BUILD[k], c = E.costOf(S, a, { t: 'build', kind: k, boost: b }); return `<button class="card ${sel.kind === k ? 'sel' : ''}" data-do="set" data-k="kind" data-v="${k}" id="bk-${k}"><span class="pick"><svg class="sp" viewBox="-40 -34 80 68" aria-hidden="true">${A.piece(k, a)}</svg><span style="flex:1"><span class="top"><b>${B0.name}</b><span class="vp">${B0.vp + (p.tech.fab >= 2 ? 1 : 0)} VP</span></span>${cost(c, p)}<br><small>${B0.makes ? `Makes ${D.GOOD_NAME[B0.makes].toLowerCase()}, best on ${D.TERRAIN[B0.terrain].toLowerCase()}${S.deep && D.FEED[k] ? `. Runs on ${D.GOOD_NAME[D.FEED[k]].toLowerCase()}` : ''}` : '+1 crew. End: 1 VP per kind of producer beside it'}</small></span></span></button>`; }).join('')}</div>`;
  if (sel.t === 'harvest') { const n = E.kinds(p) + b, R0 = E.run(S, a, sel.kinds); body = `<p class="note">Choose up to ${n} kinds.${S.deep ? ' Unlinked drills and quarries each use 1 power, unlinked glasshouses 1 ice. Solar arrays run first.' : ''}</p><div class="cards">${D.TYPES.filter(k => D.BUILD[k].makes).map(k => { const on = sel.kinds.includes(k), R1 = on ? R0 : E.run(S, a, sel.kinds.concat(k)), y = R1.made[k] || 0, idle = R1.idle[k] || 0, g = D.BUILD[k].makes, over = Math.max(0, p.goods[g] + y - E.cap(p)); return `<button class="card ${sel.kinds.includes(k) ? 'sel' : ''}" data-do="kindt" data-v="${k}" id="hk-${k}" ${y || on ? '' : 'disabled'}><b>${D.BUILD[k].name}s</b><span>${y ? `+${y} ${ic(g)}` : 'Nothing ready'}</span>${over && !S.deep ? `<small>${over} will not fit in storage</small>` : ''}${idle ? `<small>${idle} without ${D.GOOD_NAME[D.FEED[k]].toLowerCase()}</small>` : ''}</button>`; }).join('')}</div>${E.sum(R0.spent) ? `<p class="note">This uses ${E.list(R0.spent)}.</p>` : ''}`; }
  if (sel.t === 'survey') body = `<p>${sel.hex && S.hex[sel.hex].find ? `${D.FINDS[S.hex[sel.hex].find].name}: ${E.list(D.FINDS[S.hex[sel.hex].find].give)}.` : here && targets().length ? 'Tap a glowing find on the map.' : 'No find is in reach of your rover. Boosting adds range.'}</p>`;
  if (sel.t === 'install') body = p.hand.length ? `<div class="cards">${p.hand.map(m => modCard(m, { sel: sel.card === m, act: 'setcard', pre: 'im', p, cost: E.costOf(S, a, { t: 'install', card: m, boost: b }) })).join('')}</div>` : '';
  const why = E.why(S, act), max = E.maxBoost(sel.t);
  return `<div class="head"><h2>${d.name}</h2><button class="link" data-do="cancel">Back</button></div><p>${d.hint}</p>${body}<div><p style="margin-bottom:6px">Add crew to boost (you have ${p.crew}):</p><div class="seg">${Array.from({ length: max + 1 }, (_, i) => `<button class="${b === i ? 'sel' : ''}" data-do="boost" data-v="${i}" id="bo-${i}" ${base + i > p.crew && i ? 'disabled' : ''}>${i ? `+${i} crew<br>${boostText(d.boost, i)}` : 'No boost'}</button>`).join('')}</div></div><button class="btn" id="confirm" data-do="confirm" ${why ? 'disabled' : ''}>${confirmText(act)} for ${base + b} crew</button>${why ? `<p class="note" id="why">${esc(why)}</p>` : ''}`;
}
function licences(p, a) {
  if (!S.deep) return '';
  if (p.lic) return `<p><b>${D.TECH[p.lic.t].name} ${+p.lic.n}</b> is licensed for this action.</p>`;
  const best = D.TRACKS.map(t => { const lv = S.players.map((q, j) => j === a ? 0 : q.tech[t]), n = Math.max(...lv); return { t, n, from: lv.indexOf(n) }; }).filter(x => x.n > p.tech[x.t]);
  if (!best.length) return '';
  return `<details id="lics" ${licOpen ? 'open' : ''}><summary>License a rival technology: 1 data, for this action</summary><div class="cards one" style="margin-top:8px">${best.map(x => `<button class="card" id="li-${x.t}" data-do="lic" data-v="${x.t}" data-from="${x.from}" ${p.data < 1 ? 'disabled' : ''}><span class="top"><b>${D.TECH[x.t].name} ${x.n}</b><span>pays ${esc(S.players[x.from].name)}</span></span><small>${D.TECH[x.t].lv.slice(0, x.n).join('. ')}</small></button>`).join('')}</div></details>`;
}
const boostText = (t, i) => t.replace(/\d+/, n => n * i);
const confirmText = a => a.t === 'research' && !a.track ? 'Just gather data' : D.ACTIONS[a.t].name;
const lvl = n => `<span class="lv" aria-label="level ${+n}">${[1, 2, 3].map(i => `<i class="${n >= i ? 'on' : ''}"></i>`).join('')}</span>`;
const lastLine = () => { const l = S.log[S.log.length - 1]; return l ? (l.p >= 0 ? S.players[l.p].name + ' ' : '') + l.t + (/[.!]$/.test(l.t) ? '' : '.') : ''; };
function drawSide() {
  $('turn').innerHTML = composer();
  const i = meIdx(), p = S.players[i]; if (!p) { $('me').innerHTML = ''; }
  else {
    const show = peek || mode !== 'local' || humans() < 2, sc = E.sum(p.goods);
    $('me').innerHTML = `<div class="head"><h3>${mark(i)}${esc(p.name)}</h3><b>${+p.vp} VP</b></div><div class="store">${D.GOODS.map(g => `<div>${ic(g)} ${+p.goods[g]}<small>${D.GOOD_NAME[g]}</small></div>`).join('')}<div>${ic('data')} ${+p.data}<small>Data</small></div></div><div class="line"><span>${ic('crew')} ${+p.crew} of ${+p.crewMax} crew ready</span><span>Stores ${E.cap(p)} of each</span></div><div class="line">${D.TRACKS.map(t => `<span>${D.TECH[t].name} ${lvl(p.tech[t])}</span>`).join('')}</div>${p.hand.length ? `<div class="line">To install: ${p.hand.map(m => D.modById[m] ? D.modById[m].name : '').join(', ')}</div>` : ''}<div style="margin-top:10px"><div class="head"><b>Private goals, scored at the end</b>${show ? '' : '<button class="link" data-do="peek">Show</button>'}</div>${show ? p.goals.map(g => D.goalById[g] ? `<div class="goal"><span><b>${D.goalById[g].name}</b><br>${D.goalById[g].text}, up to ${D.goalById[g].max}</span><b>${E.goalVp(S, i, g)}</b></div>` : '').join('') : ''}</div>`;
  }
  $('rivals').innerHTML = `<h3>${mode === 'local' && humans() > 1 ? 'Other players' : 'Rivals'}</h3>` + S.players.map((q, j) => j === i ? '' : `<div class="riv"><div class="head"><h3>${mark(j)}${esc(q.name)}</h3><b>${+q.vp} VP</b></div><span class="cost">${D.GOODS.map(g => `<span>${+q.goods[g]}${ic(g)}</span>`).join('')}<span>${+q.data}${ic('data')}</span><span>${+q.crew}/${+q.crewMax}${ic('crew')}</span></span><div>${E.buildings(S, j).length} building${E.buildings(S, j).length === 1 ? '' : 's'}, ${D.TRACKS.filter(t => q.tech[t]).map(t => D.TECH[t].name + ' ' + (+q.tech[t])).join(', ') || 'no tech yet'}</div></div>`).join('');
  $('log').innerHTML = `<h3>What happened</h3><ol>${S.log.slice().reverse().map(l => `<li class="${l.p < 0 && /^Round/.test(l.t) ? 'rd' : ''}">${l.p >= 0 ? `<b>${esc(S.players[l.p] && S.players[l.p].name)}</b> ` : ''}${esc(l.t)}</li>`).join('')}</ol>`;
}
function drawBar() {
  const need = E.stageNeed(S), n = E.built(S), top = S.stage < 3 ? need[S.stage] : n, bot = need[S.stage - 1];
  $('bar').innerHTML = `<h1>Hellas Deep</h1><span class="k">Round ${+S.round} of ${+S.rounds}<span class="pips" aria-hidden="true">${Array.from({ length: Math.min(12, +S.rounds) }, (_, i) => `<i class="${i < S.round ? 'on' : ''}"></i>`).join('')}</span></span><span class="k">Settlement stage ${+S.stage}${S.stage < 3 ? `<span class="stage" aria-hidden="true"><b style="width:${Math.min(100, Math.max(0, 100 * (n - bot) / (top - bot)))}%"></b></span>${top - n} more to stage ${S.stage + 1}` : ''}</span>${room ? `<span class="k">Room ${esc(room.code)}</span>` : ''}<nav>${mode === 'local' ? `<button data-do="undo" ${hist.length ? '' : 'disabled'}>Undo</button>` : ''}<button data-do="rules">Rules</button><button data-do="quit">Leave</button></nav>`;
}
function draw() {
  if (!S) return;
  const f = document.activeElement && document.activeElement.id, sc = $('side').scrollTop, tc = $('turn').scrollTop;
  $('game').classList.toggle('composing', !!(sel && myTurn()));
  drawBar(); drawZones(); drawMap(); drawOffers(); drawSide();
  $('side').scrollTop = sc; $('turn').scrollTop = tc;
  if (f && f !== document.activeElement.id && $(f)) $(f).focus({ preventScroll: true });
  if (S.phase === 'end' && !ended) { ended = true; results(); }
  if (!(sel && myTurn())) runBots();
}

/* ---------- dialogs ---------- */
function dialog(html) { const d = $('dlg'); d.innerHTML = html; if (!d.open) d.showModal(); d.scrollTop = 0; }
function results() {
  const order = E.ranking(S), rows = [['earned', 'Earned in play'], ['homes', 'Habitat neighbours'], ['network', 'Largest network'], ['tech', 'Technology'], ['modules', 'Module bonuses'], ['goals', 'Private goals'], ['leftovers', 'Leftover goods']];
  dialog(`<h2>${esc(S.players[order[0]].name)} wins with ${+S.players[order[0]].score.total} VP</h2><div class="scroll"><table><thead><tr><th>Points</th>${order.map(i => `<th>${esc(S.players[i].name)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr><td>${r[1]}</td>${order.map(i => `<td>${+S.players[i].score[r[0]]}</td>`).join('')}</tr>`).join('')}<tr class="tot"><td>Total</td>${order.map(i => `<td>${+S.players[i].score.total}</td>`).join('')}</tr></tbody></table></div><div class="row" style="margin-top:18px">${mode === 'local' ? '<button class="btn" data-do="again">Play again</button>' : ''}<button class="btn alt" data-do="close">Look at the map</button></div>`);
}
function rules() {
  const a = (z) => Object.values(D.ACTIONS).filter(x => x.zone === z).map(x => `<li><b>${x.name}.</b> ${x.hint} Boost: ${x.boost}${x.max === 1 ? ' (once)' : ' for each extra crew, up to 2'}.</li>`).join('');
  dialog(`<div class="head"><h2>How to play</h2><button class="btn alt" data-do="close">Close</button></div>
  <p>You lead one of several crews sharing a colony. After the last round, the crew with the most victory points (VP) wins.</p>
  <h3>Your turn</h3><p>Everyone takes two turns a round: once around the table, then back in reverse order. On your turn, ride the tether if you want, then take one action where you are.</p>
  <ul><li>Actions use crew. The first visit to an action each round costs 1 crew, the second 2, and later ones 3. All crew return at the end of the round.</li><li>Add extra crew to boost an action.</li><li>The tether car changes ends each round. Riding is free from the end where the car waits, and costs 1 power from the other.</li><li>If you are stuck, rest: no crew, 1 good of your choice.</li></ul>
  <h3>On the high station</h3><ul>${a('orbit')}</ul><h3>On the basin floor</h3><ul>${a('basin')}</ul>
  <h3>Building</h3><ul><li>Build on an empty hex that touches any building or the tether foot. Hexes with a find must be surveyed first.</li><li>A producer makes 1 good when harvested, or 2 on its best terrain.</li><li>Good neighbours: when you build beside rival buildings, you and each owner gain 1 of what that building makes (data for habitats). At most two neighbours count.</li><li>Habitats give +1 crew for the rest of the game.</li></ul>
  <h3>Settlement stages</h3><p>With ${'2 buildings per player plus 1'} the settlement reaches stage 2; with 4 per player plus 1, stage 3. Whoever places that building earns 3 VP and everyone gains 1 data. Tech level 2 and advanced modules need stage 2. Tech level 3 needs stage 3.</p>
  <h3>The storm</h3><p>The storm covers seven hexes. Buildings under it make nothing. After each round it moves two hexes along the arrow, wrapping to the far side at the edge. Then each building under it needs 1 power in repairs, or costs its owner 1 VP. It also uncovers a new find.</p>
  <h3>Technology</h3><ul>${D.TRACKS.map(t => `<li><b>${D.TECH[t].name}.</b> ${D.TECH[t].lv.map((x, i) => `${i + 1}: ${x}`).join('. ')}.</li>`).join('')}</ul><p style="margin-top:6px">Levels cost 2, 4 and 6 data. A track is worth 1, 3 or 7 VP at the end for reaching level 1, 2 or 3.</p>
  <h3>Expedition rules (optional, heavier)</h3><ul><li><b>Supply lines.</b> Drills and quarries run on power; glasshouses run on ice. A building beside any building that makes what it needs, even a rival’s, is linked and runs free. Otherwise it uses 1 of that good each time you harvest it, or stays idle. Links are drawn on the map. Solar arrays always run free, and run first.</li><li><b>Licences.</b> Once a turn, before your action, pay a rival 1 data to use their level in one technology for that action.</li><li><b>Town charters.</b> Three targets for the whole colony. When one is met, the biggest contributor scores 5 VP and the next 2 VP. Ties all score.</li></ul>
  <h3>Final scoring</h3><ul><li>VP earned during play from buildings, orders, modules and finds</li><li>Each habitat: 1 VP for every different kind of producer beside it, whoever owns them</li><li>Your largest connected group of buildings: 1 VP per building</li><li>Technology, module bonuses and your two private goals</li><li>1 VP for every 4 goods and data left over</li></ul><p style="margin-top:10px">Ties go to the crew with more buildings, then more goods.</p>`);
}
let tt; function toast(t) { if (!t) return; $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), 3200); }

/* ---------- input ---------- */
function choose(t, extra) { if (!myTurn()) { toast(S.phase === 'end' ? 'The game is over.' : 'Wait for your turn.'); return; } clearTimeout(botTimer); sel = Object.assign({ t, boost: 0 }, t === 'import' ? { goods: {} } : t === 'harvest' ? { kinds: [] } : {}, extra); if (t === 'harvest') { const i = E.active(S), n = E.kinds(S.players[i]); sel.kinds = D.TYPES.filter(k => D.BUILD[k].makes && E.yieldOf(S, i, k)).slice(0, n); } spot = null; draw(); if (innerWidth > 860) $('side').scrollTop = 0; else { $('turn').scrollTop = 0; if (['build', 'survey', 'install'].includes(t)) scrollTo(0, $('map').getBoundingClientRect().top + scrollY - $('bar').offsetHeight); } }
function trim() { const p = S.players[E.active(S)]; if (sel.t === 'import') { let over = E.sum(sel.goods) - E.importN(p) - boostN(); for (const g of D.GOODS.slice().reverse()) while (over > 0 && sel.goods[g] > 0) { sel.goods[g]--; over--; } } if (sel.t === 'harvest') sel.kinds = sel.kinds.slice(0, E.kinds(p) + boostN()); if (sel.t === 'survey' && sel.hex && E.why(S, sel)) sel.hex = null; if (sel.t === 'research' && sel.track && E.why(S, sel)) sel.track = null; }
const DO = {
  tab(v) { if (room) return; tab = v; drawPane(); }, rules, results, undo,
  start() { const ps = form.seats.filter(x => x.kind !== 'off'); if (ps.length < 1) { $('msg').textContent = 'Fill at least one seat.'; $('msg').className = 'err'; return; } if (ps.length < 2) { $('msg').textContent = 'Add at least one rival: a person or a computer.'; $('msg').className = 'err'; return; } begin(ps); },
  resume() { const v = store.get('save'); mode = 'local'; S = v.s; enter(); },
  again() { $('dlg').close(); begin(form.seats.filter(x => x.kind !== 'off')); },
  close() { $('dlg').close(); },
  host() { form.name = tidy(form.name) || 'Host'; store.set('form', form); openRoom(N.rid(5), [{ name: form.name, kind: 'human', on: true }, { kind: 'open', name: '' }, { kind: 'open', name: '' }, { kind: 'open', name: '' }]); drawPane(); },
  rehost() { const h = store.get('hostsave'); const st = h.s; openRoom(h.room.code, h.room.seats.map((x, i) => Object.assign({ on: i === 0 || x.kind !== 'human' }, x))); S = st; enter(); },
  join() { const c = $('code').value.trim().toUpperCase(); if (!/^[A-Z0-9]{5}$/.test(c)) { $('msg').textContent = 'Room codes have 5 letters or digits.'; $('msg').className = 'err'; return; } form.name = tidy(form.name) || 'Guest'; store.set('form', form); joinRoom(c); },
  copy(v) { const ok = () => toast('Invite link copied'); navigator.clipboard ? navigator.clipboard.writeText(v).then(ok, () => toast(v)) : toast(v); },
  go() { const ps = room.seats.filter(x => x.kind !== 'open'); room.seats = ps; S = E.create({ seed: seed(), rounds: +form.rounds, deep: !!form.deep, players: ps.map(x => ({ name: x.name, kind: x.kind, level: x.level })) }); pushState(); enter(); },
  leave, sub() { const i = E.active(S), n = E.clone(S); n.players[i].kind = 'bot'; n.players[i].level = 2; commit(n); },
  quit() { dialog(`<h2>Leave this game?</h2><p>${mode === 'local' ? 'It is saved on this device, so you can continue later.' : mode === 'host' ? 'The room closes for everyone until you reopen it from the start page.' : 'You can rejoin with the same room code.'}</p><div class="row" style="margin-top:16px"><button class="btn" data-do="quityes">Leave</button><button class="btn alt" data-do="close">Stay</button></div>`); },
  quityes() { $('dlg').close(); if (room) leave(); else home(); },
  act(v) { sel && sel.t === v ? (sel = null, draw()) : choose(v); },
  goship(v) { choose('deliver', { ship: v }); }, gomod(v) { choose('draft', { card: v }); },
  lic(v, el) { sel = null; act({ t: 'lic', track: v, from: +el.dataset.from }); },
  ride() { sel = null; act({ t: 'ride' }); }, rest(v) { act({ t: 'rest', good: v }); },
  cancel() { sel = null; draw(); }, peek() { peek = true; draw(); },
  boost(v) { sel.boost = +v; trim(); draw(); },
  inc(v) { const p = S.players[E.active(S)]; if (E.sum(sel.goods) < E.importN(p) + boostN()) sel.goods[v] = (sel.goods[v] || 0) + 1; else toast('That is all you can carry.'); draw(); },
  dec(v) { sel.goods[v] = Math.max(0, (sel.goods[v] || 0) - 1); draw(); },
  set(v, el) { const k = el.dataset.k; sel[k] = k === 'track' && sel[k] === v ? null : v; draw(); },
  setcard(v) { sel.card = v; if (sel.hex && E.why(S, sel)) sel.hex = null; draw(); }, setship(v) { sel.ship = v; draw(); },
  kindt(v) { const p = S.players[E.active(S)], n = E.kinds(p) + boostN(); sel.kinds = sel.kinds.includes(v) ? sel.kinds.filter(x => x !== v) : sel.kinds.concat(v).slice(-n); draw(); },
  hex(_, el) { const k = el.dataset.hex; spot = k; if (targets().includes(k)) sel.hex = k; draw(); },
  confirm() { act(Object.assign({}, sel, { boost: boostN() })); }
};
const seed = () => crypto.getRandomValues(new Int32Array(1))[0] || 1;
function begin(ps) { store.set('form', form); mode = 'local'; S = E.create({ seed: seed(), rounds: +form.rounds, deep: !!form.deep, players: ps.map((x, i) => ({ name: tidy(x.name) || defNames[i], kind: x.kind === 'human' ? 'human' : 'bot', level: x.kind === 'bot2' ? 2 : 1 })) }); store.set('save', { s: S }); enter(); }
document.addEventListener('click', e => { const el = e.target.closest('[data-do]'); if (!el || el.disabled) return; const f = DO[el.dataset.do]; if (f) f(el.dataset.v, el); });
document.addEventListener('keydown', e => { const el = e.target.closest && e.target.closest('.hex'); if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); DO.hex(null, el); } if (e.key === 'Escape' && sel && !$('dlg').open) DO.cancel(); if (e.key === 'Enter' && e.target.id === 'code') DO.join(); });
document.addEventListener('input', e => {
  const k = e.target.dataset && e.target.dataset.f, i = +e.target.dataset.i, v = e.target.value; if (!k) return;
  if (k === 'name') form.seats[i].name = v; if (k === 'myname') form.name = v; if (k === 'rounds') form.rounds = +v; if (k === 'deep') { form.deep = v === '1'; if (room) pushLobby(); }
  if (k === 'kind') { const was = form.seats[i]; if ((was.kind === 'human') !== (v === 'human') && (botNames.includes(was.name) || defNames.includes(was.name))) was.name = (v === 'human' ? defNames : botNames)[i]; was.kind = v; drawPane(); }
  if (k === 'lseat') { const x = room.seats[i]; if (x.id && v !== 'human') { const id = x.id; x.id = null; net.send(id, { k: 'full' }); } Object.assign(x, v === 'open' ? { kind: 'open', name: '', token: null } : v === 'human' ? {} : { kind: 'bot', level: v === 'bot2' ? 2 : 1, name: uniq(botNames[i], i), token: null }); pushLobby(); }
  store.set('form', form);
});
$('map').addEventListener('pointerover', e => { const el = e.target.closest('.hex'); if (el && S && e.pointerType === 'mouse') $('info').textContent = describe(el.dataset.hex); });
document.addEventListener('toggle', e => { if (e.target.id === 'lics') licOpen = e.target.open; }, true);
addEventListener('beforeunload', e => { if (mode === 'host' && S && S.phase === 'play') e.preventDefault(); });
if (invite()) tab = 'online';
home();
}
