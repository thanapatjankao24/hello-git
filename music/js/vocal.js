'use strict';
/* เสียงร้อง: อัด นำเข้า จับระดับเสียง ออโต้จูน แปลงเสียงฮัมเป็นโน้ต */
const V = (() => {
  const mid = f => 69 + 12 * Math.log2(f / 440), hz = m => 440 * 2 ** ((m - 69) / 12);
  const mono = b => { const a = b.getChannelData(0); if (b.numberOfChannels < 2) return Float32Array.from(a); const c = b.getChannelData(1), o = new Float32Array(a.length); for (let i = 0; i < o.length; i++) o[i] = (a[i] + c[i]) / 2; return o; };
  const idle = () => new Promise(r => setTimeout(r));
  /* จับความสูงเสียงทุก 10 มิลลิวินาที (วิธี YIN: หยาบที่ความถี่ต่ำก่อน แล้วละเอียดที่ความถี่เต็ม) */
  async function track(x, sr, onp) {
    const D = 4, n4 = Math.floor(x.length / D), y = new Float32Array(n4); let a = 0, b = 0; const k = 1 - Math.exp(-2 * Math.PI * 1500 / sr); for (let i = 0; i < n4 * D; i++) { a += k * (x[i] - a); b += k * (a - b); if (i % D === D - 1) y[(i / D) | 0] = b; }
    const s4 = sr / D, hop = Math.round(sr * .01), h4 = hop / D, W = 320, t0 = Math.floor(s4 / 900), t1 = Math.ceil(s4 / 68), N = Math.max(0, Math.floor((n4 - W - t1 - 2) / h4)), f = new Float32Array(N), r = new Float32Array(N); let mx = 0;
    for (let i = 0; i < N; i++) { let e = 0; const p = Math.floor(i * h4); for (let j = 0; j < W; j++) e += y[p + j] * y[p + j]; r[i] = Math.sqrt(e / W); if (r[i] > mx) mx = r[i]; }
    const gate = Math.max(.0022, mx * .045), d = new Float32Array(t1 + 2);
    for (let i = 0; i < N; i++) {
      if (i % 600 === 599) { onp && onp(i / N); await idle(); } if (r[i] < gate) continue; const p = Math.floor(i * h4); let sum = 0, best = -1, bv = 1e9; d[0] = 1;
      for (let t = 1; t <= t1 + 1; t++) { let s = 0; for (let j = 0; j < W; j += 1) { const q = y[p + j] - y[p + j + t]; s += q * q; } sum += s; d[t] = s * t / (sum + 1e-12); }
      let gm = 9; for (let t = t0; t <= t1; t++) if (d[t] < gm) gm = d[t]; if (gm > .32) continue; const th = gm + .055; for (let t = t0; t <= t1; t++) if (d[t] <= th && d[t] <= d[t + 1]) { best = t; bv = d[t]; break; } if (best < 0) continue;
      const u = d[best - 1], v = d[best], w = d[best + 1], q = u - 2 * v + w; let T = (best + (Math.abs(q) > 1e-9 ? .5 * (u - w) / q : 0)) * D;
      const P = p * D, L = 900, c = Math.round(T); let bs = -1, bt = c; const lo = Math.max(2, c - 5), hi = c + 5, co = []; for (let t = lo; t <= hi; t++) { let xy = 0, yy = 0, xx = 0; for (let j = 0; j < L; j += 2) { const m = x[P + j] || 0, n = x[P + j + t] || 0; xy += m * n; yy += n * n; xx += m * m; } const s = xy / Math.sqrt(xx * yy + 1e-12); co.push(s); if (s > bs) { bs = s; bt = t; } }
      const ci = bt - lo; if (ci > 0 && ci < co.length - 1) { const A = co[ci - 1], B = co[ci], C = co[ci + 1], Q = A - 2 * B + C; T = bt + (Math.abs(Q) > 1e-9 ? .5 * (A - C) / Q : 0); } else T = bt; f[i] = mid(sr / T);
    }
    const g = f.slice(); for (let i = 2; i < N - 2; i++) { const w = [f[i - 2], f[i - 1], f[i], f[i + 1], f[i + 2]].filter(z => z > 0).sort((p, q) => p - q); if (f[i] > 0 && w.length > 2) { const m = w[w.length >> 1]; if (Math.abs(f[i] - m) > .8) g[i] = m; } else if (f[i] > 0 && w.length < 2) g[i] = 0; }
    const h0 = g.slice(); for (let i = 0; i < N; i++) if (h0[i]) { const w = []; for (let j = Math.max(0, i - 14); j <= Math.min(N - 1, i + 14); j++) if (h0[j]) w.push(h0[j]); w.sort((p, q) => p - q); const m = w[w.length >> 1], e = h0[i] - m; if (Math.abs(Math.abs(e) - 12) < 1.6) g[i] = h0[i] - 12 * Math.sign(e); }
    for (let i = 1; i < N - 1; i++) if (!g[i] && g[i - 1] && g[i + 1] && Math.abs(g[i - 1] - g[i + 1]) < 1) g[i] = (g[i - 1] + g[i + 1]) / 2;
    return {hop, f: g, r, gate};
  }
  /* เป้าหมายของออโต้จูน: โน้ตในคีย์ที่ใกล้ที่สุด พร้อมกันสั่นไปมาระหว่างสองโน้ต */
  function targets(tk, S) {
    const sc = new Set(T.SCALE[S.mode].map(d => (d + S.key) % 12)), N = tk.f.length, o = new Float32Array(N); const nearest = m => { let b = Math.round(m), e = 9; for (let n = Math.floor(m) - 2; n <= Math.ceil(m) + 2; n++) if (sc.has(((n % 12) + 12) % 12) && Math.abs(n - m) < e) { e = Math.abs(n - m); b = n; } return b; };
    let cur = 0, hold = 0; for (let i = 0; i < N; i++) { if (!tk.f[i]) { cur = 0; continue; } let s = 0, c = 0; for (let j = Math.max(0, i - 3); j <= Math.min(N - 1, i + 3); j++) if (tk.f[j]) { s += tk.f[j]; c++; } const m = s / c, n = nearest(m); if (!cur) { cur = n; hold = 0; } else if (n !== cur) { if (Math.abs(m - cur) - Math.abs(m - n) > .25) hold++; if (hold > 3 || Math.abs(m - cur) > 1.6) { cur = n; hold = 0; } } else hold = 0; o[i] = cur; } return o;
  }
  /* TD-PSOLA: เลื่อนระดับเสียงโดยไม่เปลี่ยนเนื้อเสียง */
  async function tune(x, sr, tk, S, {amt = 1, speed = 0, shift = 0} = {}, onp) {
    const tg = targets(tk, S), N = tk.f.length, hop = tk.hop, sh = new Float32Array(N); let c = 0, was = false; const k = speed <= 0 ? 1 : 1 - Math.exp(-10 / (speed * 1000));
    for (let i = 0; i < N; i++) { if (!tk.f[i]) { was = false; sh[i] = shift; continue; } const d = (tg[i] - tk.f[i]) * amt; c = was ? c + k * (d - c) : (speed > 0 ? d * .5 : d); was = true; sh[i] = Math.max(-7, Math.min(7, c)) + shift; }
    const at = (a, p) => { const i = Math.min(N - 1, Math.max(0, p / hop)), j = Math.floor(i); return a[j]; }, U = Math.round(sr * .005), marks = [], per = [], vo = []; let p = U; const L = x.length;
    while (p < L - U * 4) { const f = at(tk.f, p); if (!f) { p = Math.round(p); marks.push(p); per.push(U); vo.push(0); p += U; continue; } const P = sr / hz(f), first = !vo.length || !vo[vo.length - 1]; let a = first ? p : p - P * .22, b = first ? p + P : p + P * .22, bi = p, bv = -1e9; for (let i = Math.max(0, Math.floor(a)); i < Math.min(L, b); i++) { const v = x[i] - Math.abs(i - p) / P * .02; if (v > bv) { bv = v; bi = i; } } marks.push(bi); per.push(P); vo.push(1); p = bi + P; }
    const y = new Float32Array(L), w = new Float32Array(L); let t = marks[0] || 0, m = 0, it = 0;
    while (t < L - U * 2 && m < marks.length) { while (m + 1 < marks.length && Math.abs(marks[m + 1] - t) <= Math.abs(marks[m] - t)) m++; const P = per[m], c0 = marks[m], h = Math.floor(P), o = Math.round(t); for (let j = -h; j < h; j++) { const q = o + j, s = c0 + j; if (q < 0 || q >= L || s < 0 || s >= L) continue; const g = .5 + .5 * Math.cos(Math.PI * j / h); y[q] += x[s] * g; w[q] += g; } t += vo[m] ? P / 2 ** (at(sh, t) / 12) : P; if (m === marks.length - 1 && t > marks[m] + P) break; if (++it % 9000 === 0) { onp && onp(t / L); await idle(); } }
    for (let i = 0; i < L; i++) y[i] = w[i] > .02 ? y[i] / Math.max(.45, w[i]) : x[i]; return y;
  }
  /* เสียงฮัม → โน้ตบนตาราง */
  function toNotes(tk, sr, S, {lo, hi, grid = 2, offset = 0, bars = 4}) {
    const st = 60 / S.bpm / 4, spt = tk.hop / sr, tot = bars * 16, cells = []; const v = [...tk.f].filter(z => z > 0).sort((a, b) => a - b); if (v.length < 12) return []; let sft = Math.round(((lo + hi) / 2 - v[v.length >> 1]) / 12) * 12;
    for (let s = 0; s < tot; s += grid) { const a = Math.floor((s * st + offset) / spt), b = Math.floor(((s + grid) * st + offset) / spt), z = []; for (let i = Math.max(0, a); i < b && i < tk.f.length; i++) if (tk.f[i]) z.push(tk.f[i]); z.sort((p, q) => p - q); cells.push(z.length >= (b - a) * .42 ? z[z.length >> 1] : 0); }
    const sc = T.SCALE[S.mode].map(d => (d + S.key) % 12), out = []; let cur = null; const on = i => { const a = Math.floor((i * grid * st + offset) / spt), b = tk.r[a + 3] || 0, p = tk.r[Math.max(0, a - 5)] || 0; return p < b * .45; };
    cells.forEach((m, i) => { const s = i * grid; if (!m) { cur = null; return; } let n = T.near(Math.round(m + sft), sc); while (n > hi) n -= 12; while (n < lo) n += 12; if (cur && cur.n === n && !on(i)) cur.l += grid; else { cur = {s, l: grid, n, v: s % 8 === 0 ? .95 : .8}; out.push(cur); } }); return out;
  }

  /* ---------- อัดเสียง ---------- */
  let st = null;
  async function open() {
    const c = E.init(); if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw {name: 'NotSupported'}; try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch (e) {}
    let s; try { s = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1}}); } catch (e) { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (x) {} throw e; } if (c.state !== 'running') await c.resume(); return s;
  }
  async function record(onLevel) {
    const s = await open(), c = E.ctx, src = c.createMediaStreamSource(s), parts = []; let t0 = null, node, sink = c.createGain(); sink.gain.value = 0; sink.connect(c.destination);
    const push = (d, t) => { if (t0 === null) t0 = t; parts.push(d); let e = 0; for (let i = 0; i < d.length; i += 4) e = Math.max(e, Math.abs(d[i])); onLevel && onLevel(e); };
    try { await c.audioWorklet.addModule(window.INL ? INL.url('rec-worklet') : 'js/rec-worklet.js'); node = new AudioWorkletNode(c, 'rec'); node.port.onmessage = e => push(e.data.d, e.data.f / c.sampleRate); } catch (e) { node = c.createScriptProcessor(2048, 1, 1); node.onaudioprocess = e => push(new Float32Array(e.inputBuffer.getChannelData(0)), e.playbackTime - 4096 / c.sampleRate); }
    src.connect(node); node.connect(sink); let il = .015; try { il = s.getAudioTracks()[0].getSettings().latency || il; } catch (e) {}
    return st = {lat: () => (c.outputLatency || c.baseLatency || .01) + il, stop() { try { src.disconnect(); node.disconnect(); } catch (e) {} s.getTracks().forEach(t => t.stop()); try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {} let n = 0; for (const p of parts) n += p.length; const x = new Float32Array(n); let o = 0; for (const p of parts) { x.set(p, o); o += p.length; } st = null; return {x, t0: t0 ?? 0, sr: c.sampleRate}; }};
  }
  const toBuf = (x, sr) => { const c = E.init(), b = c.createBuffer(1, Math.max(1, x.length), sr); b.getChannelData(0).set(x); return b; };
  function resample(x, a, b) { if (a === b) return x; const n = Math.floor(x.length * b / a), o = new Float32Array(n), k = a / b; for (let i = 0; i < n; i++) { const p = i * k, j = Math.floor(p), u = p - j; o[i] = (x[j] || 0) * (1 - u) + (x[j + 1] || 0) * u; } return o; }
  async function fromFile(file) { const b = await E.dec(await file.arrayBuffer()); return {x: mono(b), sr: b.sampleRate}; }
  function peaks(x, n) { const o = new Float32Array(n), k = x.length / n; let m = 1e-6; for (let i = 0; i < n; i++) { let v = 0; for (let j = Math.floor(i * k); j < (i + 1) * k; j += 8) v = Math.max(v, Math.abs(x[j] || 0)); o[i] = v; m = Math.max(m, v); } return o.map(v => v / m); }

  /* ---------- เก็บเสียงไว้ในเครื่อง (IndexedDB) ---------- */
  const DB = () => new Promise((ok, no) => { const r = indexedDB.open('hongat-tisam', 1); r.onupgradeneeded = () => r.result.createObjectStore('vox'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const tx = async (mode, fn) => { const d = await DB(); return new Promise((ok, no) => { const t = d.transaction('vox', mode), q = fn(t.objectStore('vox')); t.oncomplete = () => ok(q.result); t.onerror = () => no(t.error); }); };
  const save = (id, x, sr) => { const p = new Int16Array(x.length); for (let i = 0; i < p.length; i++) p[i] = Math.max(-1, Math.min(1, x[i])) * 32767; return tx('readwrite', s => s.put({sr, p}, id)).catch(() => {}); };
  const get = async id => { try { const r = await tx('readonly', s => s.get(id)); if (!r) return null; const x = new Float32Array(r.p.length); for (let i = 0; i < x.length; i++) x[i] = r.p[i] / 32767; return {x, sr: r.sr}; } catch (e) { return null; } };
  const del = id => tx('readwrite', s => s.delete(id)).catch(() => {});
  async function retune(v, S, onp) { const b = E.vox[v.id]; if (!b) return; if (!v.tune || !v.tune.on) { b.play = b.buf; return; } if (!b.tk) b.tk = await track(b.x, b.sr, p => onp && onp(p * .6)); const y = await tune(b.x, b.sr, b.tk, S, {amt: v.tune.amt ?? 1, speed: v.tune.speed ?? 0}, p => onp && onp(.6 + p * .4)); b.play = toBuf(y, b.sr); }
  function put(id, x, sr) { return E.vox[id] = {x, sr, buf: toBuf(x, sr), play: null, pk: peaks(x, 160)}; }
  return {track, targets, tune, toNotes, record, fromFile, resample, peaks, save, get, del, retune, put, mono, toBuf, mid, hz, get rec() { return st; }};
})();
