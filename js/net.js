/* Online rooms with no server of our own: browsers talk directly over WebRTC.
   The free public PeerJS broker is used only to introduce them to each other. */
(function (root) {
  const BROKER = 'wss://0.peerjs.com/peerjs', PREFIX = 'hellasdeep-';
  const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }] };
  const rid = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[b % 31]).join('');
  /* strip markup characters from anything another browser sends */
  function clean(v, d) { d = d || 0; if (d > 12) return null; if (typeof v === 'string') return v.slice(0, 400).replace(/[<>&"`]/g, ''); if (Array.isArray(v)) return v.slice(0, 500).map(x => clean(x, d + 1)); if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v).slice(0, 500)) if (k !== '__proto__') o[clean(k, 12 - 1)] = clean(v[k], d + 1); return o; } return v; }

  function signal(id, on) {
    let ws, beat, dead = false, tries = 0; const token = rid(10), queue = [];
    function open() {
      try { ws = new WebSocket(`${BROKER}?key=peerjs&id=${id}&token=${token}&version=1.5.4`); } catch (e) { on.fail('blocked'); return; }
      ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; }
        if (m.type === 'OPEN') { tries = 0; clearInterval(beat); beat = setInterval(() => ws.readyState === 1 && ws.send('{"type":"HEARTBEAT"}'), 5000); while (queue.length) ws.send(queue.shift()); on.open(); }
        else if (m.type === 'ID-TAKEN') { ws.onclose = null; ws.close(); if (tries++ < 8) setTimeout(() => !dead && open(), 4000); on.fail('taken'); }
        else if (m.type === 'ERROR' || m.type === 'INVALID-KEY') on.fail('broker');
        else on.msg(m); };
      ws.onclose = () => { clearInterval(beat); if (dead) return; on.fail('offline'); setTimeout(() => !dead && open(), Math.min(15000, 1500 * ++tries)); };
    }
    open();
    return { send(type, dst, payload) { const t = JSON.stringify({ type, dst, payload }); if (ws && ws.readyState === 1) ws.send(t); else queue.push(t); }, close() { dead = true; clearInterval(beat); if (ws) ws.close(); } };
  }
  /* messages use the PeerJS payload shape, which the broker requires */
  function peer(sig, dst, cid, on) {
    const pc = new RTCPeerConnection(ICE), wait = []; let ch, ready = false, gone = false;
    const bye = () => { if (gone) return; gone = true; on.close(); try { pc.close(); } catch (e) {} };
    pc.onicecandidate = e => e.candidate && sig.send('CANDIDATE', dst, { candidate: e.candidate.toJSON(), type: 'data', connectionId: cid });
    pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState)) bye(); };
    const bind = c => { ch = c; c.onopen = () => on.open(); c.onclose = bye; c.onmessage = e => { if (typeof e.data !== 'string' || e.data.length > 200000) return; let m; try { m = clean(JSON.parse(e.data)); } catch (x) { return; } if (m && typeof m === 'object') on.msg(m); }; };
    pc.ondatachannel = e => bind(e.channel);
    const flush = async () => { ready = true; for (const c of wait.splice(0)) try { await pc.addIceCandidate(c); } catch (e) {} };
    /* wait briefly for our own addresses so the first message already carries them */
    const gathered = () => new Promise(r => { if (pc.iceGatheringState === 'complete') return r(); const t = setTimeout(r, 1500); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); r(); } }); });
    const sdp = () => ({ type: pc.localDescription.type, sdp: pc.localDescription.sdp });
    return {
      cid,
      async offer() { bind(pc.createDataChannel('game')); await pc.setLocalDescription(await pc.createOffer()); await gathered(); if (!gone) sig.send('OFFER', dst, { sdp: sdp(), type: 'data', connectionId: cid, label: cid, reliable: true, serialization: 'json', metadata: null }); },
      async accept(d) { await pc.setRemoteDescription(d); await flush(); await pc.setLocalDescription(await pc.createAnswer()); await gathered(); if (!gone) sig.send('ANSWER', dst, { sdp: sdp(), type: 'data', connectionId: cid }); },
      async answer(d) { await pc.setRemoteDescription(d); await flush(); },
      ice(c) { if (ready) pc.addIceCandidate(c).catch(() => {}); else wait.push(c); },
      send(m) { if (ch && ch.readyState === 'open') ch.send(JSON.stringify(m)); }, close: bye
    };
  }
  /* on: {status(text), join(id), msg(id,m), leave(id)} */
  function host(code, on) {
    const peers = {};
    const sig = signal(PREFIX + code, { open: () => on.status('open'), fail: r => on.status(r), msg(m) {
      const id = String(m.src || '');
      if (m.type === 'OFFER' && m.payload && m.payload.sdp) { if (Object.keys(peers).length > 12) return; const p = peers[id] = peer(sig, id, String(m.payload.connectionId), { open: () => on.join(id), msg: x => on.msg(id, x), close: () => { if (peers[id] === p) { delete peers[id]; on.leave(id); } } }); p.accept(m.payload.sdp).catch(() => p.close()); }
      else if (m.type === 'CANDIDATE' && peers[id] && m.payload && m.payload.connectionId === peers[id].cid) peers[id].ice(m.payload.candidate);
    } });
    return { send: (id, m) => peers[id] && peers[id].send(m), all: m => Object.values(peers).forEach(p => p.send(m)), kick: id => peers[id] && peers[id].close(), close() { sig.close(); Object.values(peers).forEach(p => p.close()); } };
  }
  function join(code, on) {
    let p, dead = false, up = false, timer;
    const again = ms => { clearTimeout(timer); if (!dead) timer = setTimeout(dial, ms); };
    function dial() {
      if (dead || up) return; if (p) { const old = p; p = null; old.close(); }
      let q; q = p = peer(sig, PREFIX + code, 'dc_' + rid(12).toLowerCase(), { open() { up = true; clearTimeout(timer); on.open(); }, msg: on.msg, close() { if (q !== p) return; const was = up; up = false; p = null; if (was) on.status('lost'); again(2500); } });
      q.offer().catch(() => on.status('blocked')); again(12000);
    }
    const sig = signal('hd-' + rid(16), { open: () => { if (up) return; on.status('wait'); if (!p) dial(); }, fail: r => { if (!up) on.status(r); }, msg(m) {
      if (m.type === 'EXPIRE') { if (!up) on.status('nobody'); return; }
      if (m.src !== PREFIX + code || !p || !m.payload || m.payload.connectionId !== p.cid) return;
      if (m.type === 'ANSWER') p.answer(m.payload.sdp).catch(() => {}); else if (m.type === 'CANDIDATE') p.ice(m.payload.candidate);
    } });
    return { send: m => p && p.send(m), close() { dead = true; clearTimeout(timer); sig.close(); if (p) { const o = p; p = null; o.close(); } } };
  }
  const supported = () => typeof RTCPeerConnection !== 'undefined' && !/claude/.test(location.hostname);
  root.HDNet = { host, join, rid, clean, supported };
})(window);
