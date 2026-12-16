/* Every picture in the game is drawn here as SVG. */
(function (root) {
  const D = root.HDData, E = root.HDEngine, S = 50, W = Math.sqrt(3) * S;
  const COL = ['#2f55e0', '#c91f78', '#0e7a62', '#fff8f0'];
  const INK = ['#fff', '#fff', '#fff', '#2a1220'];
  const xy = k => { const [q, r] = E.pos(k); return [W * (q + r / 2), S * 1.5 * r]; };
  const hexPts = s => [0, 1, 2, 3, 4, 5].map(i => { const a = Math.PI / 180 * (60 * i - 90); return (s * Math.cos(a)).toFixed(1) + ',' + (s * Math.sin(a)).toFixed(1); }).join(' ');
  const mark = (o, s) => [`<circle r="${s}"/>`, `<rect x="${-s}" y="${-s}" width="${2 * s}" height="${2 * s}"/>`, `<path d="M0 ${-s * 1.2}L${s * 1.2} ${s}H${-s * 1.2}z"/>`, `<path d="M0 ${-s * 1.4}L${s * 1.4} 0 0 ${s * 1.4} ${-s * 1.4} 0z"/>`][o];

  const TER = {
    frost:  ['#c4e4ec', '#93c3d4', '<path d="M-26 6-10-4-14-20M-10-4 8 4 28-6M8 4 4 24" fill="none" stroke="#fff" stroke-width="2.5"/><path d="M-30 20l10-5 8 6-12 6zM16-24l9-4 6 6-9 4z" fill="#eefafd"/>'],
    ridge:  ['#f2bb5f', '#d3913a', '<path d="M-36 12C-20-12-8-6 2-18S26-22 37-12L37 2C24-6 14 0 4 8S-18 10-36 24z" fill="#ffd98d"/><path d="M-36 24C-18 10-6 16 4 8S24-6 37 2" fill="none" stroke="#a8651f" stroke-width="2"/>'],
    vein:   ['#8f3d2d', '#642519', '<path d="M-30-12-8-4 4-20 26-14M-22 18 0 8 16 20 32 10" fill="none" stroke="#d98f6f" stroke-width="3.5"/><path d="M-12-22l6-4 5 5-6 4zM14 2l7-4 6 6-7 5zM-26 4l6-3 4 5-6 3z" fill="#f0d3c4"/>'],
    hollow: ['#6a3c5c', '#452340', '<ellipse cx="0" cy="3" rx="31" ry="23" fill="#3a1b35"/><path d="M-31 3a31 23 0 0 1 62 0c-6-12-18-16-31-16S-25-9-31 3z" fill="#8d5a7c"/><ellipse cx="4" cy="9" rx="17" ry="9" fill="#2a1126"/>'],
    flat:   ['#dc8b67', '#bf6d4c', '<path d="M-32-8c10-7 20-7 30 0M-4 14c10-7 22-7 32 0M4-20c6-4 14-4 20 0M-26 20c5-3 11-3 16 0" fill="none" stroke="#f4b394" stroke-width="3" stroke-linecap="round"/>'],
    pad:    ['#f3ddd0', '#c79f8b', '<circle r="30" fill="#4a2036"/><circle r="30" fill="none" stroke="#fff3ea" stroke-width="3" stroke-dasharray="10 6"/><circle r="11" fill="#fff3ea"/><path d="M-30 0h-9M30 0h9M0-30v-12M0 30v12" stroke="#4a2036" stroke-width="5"/>']
  };
  function tile(t) { const c = TER[t]; return `<polygon points="${hexPts(S - 1)}" fill="${c[1]}"/><polygon points="${hexPts(S - 5)}" transform="translate(0 -2)" fill="${c[0]}"/><g clip-path="url(#hx)">${c[2]}</g>`; }

  const BODY = {
    array: '<path d="M0 2v12" stroke="#f7ece4" stroke-width="4"/><path d="M-27 4-13-20h39L13 4z" fill="#22366e"/><path d="M-27 4-13-20h13L-14 4z" fill="#4768bd"/><path d="M-20-8h39M0-20-14 4M13-20-1 4" stroke="#b9ccff" stroke-width="1.5"/><path d="M-27 4-13-20h39" fill="none" stroke="#fff" stroke-width="2"/>',
    drill: '<path d="M8 12l8-8 10 6-4 8H10z" fill="#d9f3fb"/><path d="M-15 14-3-28h6l12 42" fill="none" stroke="#5a2b22" stroke-width="5" stroke-linejoin="round"/><path d="M-15 14-3-28h6l12 42M-11 0H11M-7-13H7M-11 0 7-13M11 0-7-13" fill="none" stroke="#fff1e6" stroke-width="2.5" stroke-linejoin="round"/><path d="M-3-26h6v34l-3 7-3-7z" fill="#8aa0a8"/>',
    quarry: '<path d="M6 14 16-4l12 18z" fill="#6f2c1f"/><path d="M6 14 16-4l3 18z" fill="#b86246"/><path d="M-26 14v-18h18l6 8v10z" fill="#e7d9cf"/><path d="M-8-4l6 8v10h-8z" fill="#a89286"/><path d="M-20-4-8-26l5 2L-12-4z" fill="#c9b5a8"/><path d="M-6-25 14-12" stroke="#fff1e6" stroke-width="4"/><path d="M14-12v8" stroke="#4a2036" stroke-width="2"/><rect x="-22" y="1" width="8" height="6" fill="#4a2036"/>',
    garden: '<path d="M-26 13a26 27 0 0 1 52 0z" fill="#d6f3e6"/><path d="M8-12a26 27 0 0 1 18 25H8z" fill="#a5d9c4"/><path d="M-13 13c0-9-6-10-9-10 0 6 2 10 9 10zm0 0c0-12 5-14 10-14 0 8-3 14-10 14zM9 13c0-14-7-15-9-15 0 9 2 15 9 15zm0 0c0-8 5-10 10-10 0 6-4 10-10 10z" fill="#3d9447"/><path d="M-26 13a26 27 0 0 1 52 0zM0-14v27M-14-10l3 23M14-10l-3 23" fill="none" stroke="#fff" stroke-width="2"/>',
    habitat: '<path d="M-29 13a13 14 0 0 1 26 0z" fill="#f1dfd3"/><path d="M6 13a12 12 0 0 1 24 0z" fill="#cbb0a2"/><path d="M-16 13a18 27 0 0 1 36 0z" fill="#fffaf5"/><path d="M6-13a18 27 0 0 1 14 26H6z" fill="#e0c9bb"/><path d="M-3 13V4a5 5 0 0 1 10 0v9z" fill="#4a2036"/><circle cx="-7" cy="-2" r="3" fill="#4fb3e6"/><circle cx="11" cy="-2" r="3" fill="#4fb3e6"/><path d="M2-14v-10" stroke="#4a2036" stroke-width="2"/><circle cx="2" cy="-25" r="2.5" fill="#d9336f"/>'
  };
  const piece = (kind, o, mod) => `<ellipse cx="3" cy="20" rx="34" ry="13" fill="#1b0a14" opacity=".35"/><ellipse cy="15" rx="34" ry="14" fill="${COL[o]}" stroke="#fff" stroke-width="2.5"/>${o === 3 ? '<ellipse cy="15" rx="31" ry="11.5" fill="none" stroke="#2a1220" stroke-width="1.5"/>' : ''}${BODY[kind]}<g transform="translate(0 22)" fill="${INK[o]}">${mark(o, 3.4)}</g>${mod ? '<g transform="translate(24 -20)"><circle r="9" fill="#d9336f" stroke="#fff" stroke-width="2"/><path d="M-4 0h8M0-4v8" stroke="#fff" stroke-width="2.5"/></g>' : ''}`;
  const rover = o => `<ellipse cx="1" cy="9" rx="15" ry="4" fill="#1b0a14" opacity=".4"/><path d="M-13 3V-5H2l6 5h5v4z" fill="${COL[o]}" stroke="#fff" stroke-width="1.8"/><path d="M-6-5v-7h5" fill="none" stroke="#fff" stroke-width="2"/><g fill="#2a1220" stroke="#fff" stroke-width="1.3"><circle cx="-9" cy="5" r="4"/><circle cx="1" cy="5" r="4"/><circle cx="10" cy="5" r="4"/></g>`;
  const find = f => `<circle cy="3" r="17" fill="#1b0a14" opacity=".35"/><circle r="17" fill="#fff6ee" stroke="#2a1220" stroke-width="2" stroke-dasharray="5 3"/><use href="#i-${f}" x="-11" y="-11" width="22" height="22"/>`;
  const swirl = (() => { let d = ''; for (let a = 0; a < 5; a++) { const pts = []; for (let i = 0; i <= 22; i++) { const r = 14 + i * 5, t = a * 2 * Math.PI / 5 + i * 0.16; pts.push((r * Math.cos(t)).toFixed(1) + ' ' + (r * Math.sin(t)).toFixed(1)); } d += 'M' + pts.join('L'); } return d; })();

  function blob(r, seed) { let d = []; for (let i = 0; i < 40; i++) { const a = i / 40 * 2 * Math.PI, m = r * (1 + 0.018 * Math.sin(a * 3 + seed) + 0.014 * Math.sin(a * 7 + seed * 2)); d.push((m * Math.cos(a)).toFixed(1) + ' ' + (m * 0.94 * Math.sin(a)).toFixed(1)); } return 'M' + d.join('L') + 'z'; }
  const mapBase = `<defs><clipPath id="hx"><polygon points="${hexPts(S - 6)}" transform="translate(0 -2)"/></clipPath><radialGradient id="dust"><stop offset="0" stop-color="#ffe2c4" stop-opacity=".8"/><stop offset=".7" stop-color="#eaa77c" stop-opacity=".62"/><stop offset="1" stop-color="#eaa77c" stop-opacity="0"/></radialGradient></defs>
    <path d="${blob(344, 1)}" fill="#8e3524"/><path d="${blob(330, 2)}" fill="#7b2b1e"/><path d="${blob(316, 3)}" fill="#651f19"/>
    <g id="tiles"></g><g id="links" pointer-events="none" stroke-linecap="round"></g><g id="storm" pointer-events="none"><circle r="134" fill="url(#dust)"/><path class="spin" d="${swirl}" fill="none" stroke="#fff3e4" stroke-width="5" stroke-linecap="round" opacity=".75"/></g><g id="pieces"></g><g id="cast" pointer-events="none"></g><g id="over"></g>`;

  const station = `<svg viewBox="0 0 300 120" aria-hidden="true"><path d="M30 60h240" stroke="#cdb9c4" stroke-width="6"/><g fill="#4768bd" stroke="#dfe8ff" stroke-width="2"><path d="M20 18h44v32H20zM20 70h44v32H20zM236 18h44v32h-44zM236 70h44v32h-44z"/><path d="M42 18v32M42 70v32M258 18v32M258 70v32"/></g><ellipse cx="150" cy="60" rx="66" ry="40" fill="none" stroke="#f7ece4" stroke-width="14"/><path d="M84 60a66 40 0 0 0 132 0" fill="none" stroke="#b79aa6" stroke-width="14"/><g fill="#4fb3e6"><circle cx="100" cy="36" r="3"/><circle cx="124" cy="25" r="3"/><circle cx="150" cy="21" r="3"/><circle cx="176" cy="25" r="3"/><circle cx="200" cy="36" r="3"/></g><rect x="130" y="40" width="40" height="42" rx="8" fill="#fff8f2"/><path d="M152 40h10a8 8 0 0 1 8 8v26a8 8 0 0 1-8 8h-10z" fill="#dcc3b8"/><circle cx="144" cy="58" r="7" fill="#4fb3e6"/><path d="M150 82v38" stroke="#f7ece4" stroke-width="3"/></svg>`;

  function poster() {
    let st = ''; let x = 7; const rr = () => (x = (x * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 90; i++) st += `<circle cx="${(rr() * 900).toFixed(0)}" cy="${(rr() * 330).toFixed(0)}" r="${(0.6 + rr() * 1.6).toFixed(1)}"/>`;
    const at = (k, o, px, py, s, m) => `<g transform="translate(${px} ${py}) scale(${s})">${piece(k, o, m)}</g>`;
    return `<svg viewBox="0 0 900 1000" preserveAspectRatio="xMidYMax slice"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d0d1c"/><stop offset=".5" stop-color="#6d2b3c"/><stop offset=".82" stop-color="#e0916a"/><stop offset="1" stop-color="#f6c79c"/></linearGradient><radialGradient id="sun"><stop offset="0" stop-color="#fff"/><stop offset=".14" stop-color="#e2f6ff"/><stop offset=".4" stop-color="#7cc8ea" stop-opacity=".8"/><stop offset="1" stop-color="#7cc8ea" stop-opacity="0"/></radialGradient></defs>
    <rect width="900" height="1000" fill="url(#sky)"/><g fill="#fff" opacity=".8">${st}</g>
    <circle cx="215" cy="590" r="190" fill="url(#sun)"/>
    <path d="M0 640 90 600l70 16 90-40 110 44 120-30 90 24 110-46 120 40 100-20v200H0z" fill="#cf7757"/><path d="M0 690c120-30 190 10 300-10s190-40 320-6 190-14 280-6v340H0z" fill="#b1543a"/>
    <path d="M0 770c160-40 260 20 420-4s300-50 480-6v240H0z" fill="#93402c"/>
    <g transform="translate(330 70) scale(1.15)">${station.replace('<svg viewBox="0 0 300 120" aria-hidden="true">', '<g>').replace('</svg>', '</g>')}</g>
    <path d="M502 206V806" stroke="#fff3ea" stroke-width="3"/><g transform="translate(502 430)"><rect x="-22" y="-32" width="44" height="64" rx="12" fill="#fff8f2"/><path d="M4-32h6a12 12 0 0 1 12 12v40a12 12 0 0 1-12 12H4z" fill="#dcc3b8"/><rect x="-13" y="-20" width="26" height="20" rx="5" fill="#4fb3e6"/></g>
    ${at('array', 0, 650, 742, 1.7)}${at('drill', 1, 300, 752, 1.8)}
    <ellipse cx="502" cy="818" rx="120" ry="30" fill="#5d1f1a"/><ellipse cx="502" cy="810" rx="104" ry="25" fill="#f3ddd0"/><ellipse cx="502" cy="808" rx="62" ry="14" fill="#4a2036"/>
    ${at('habitat', 2, 180, 872, 2.7)}${at('garden', 1, 742, 884, 3)}<g transform="translate(440 915) scale(3)">${rover(0)}</g></svg>`;
  }
  root.HDArt = { COL, INK, S, xy, hexPts, tile, piece, rover, find, mapBase, station, poster, mark };
})(window);
