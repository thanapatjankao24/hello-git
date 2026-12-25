'use strict';
/* เครื่องเล่นเสียง: โหลดเสียงเครื่องดนตรี ผสมเสียง เล่นสด และเรนเดอร์เป็นไฟล์ */
const E = (() => {
  const AC = window.AudioContext || window.webkitAudioContext, OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const bank = {}, loading = {}, prog = {}, last = {}; let clk = 0; let ctx = null, G = null, S = null, onLoad = () => {};
  const LANE = {kick:1, snare:.95, clap:.62, hat:.4, ohat:.37, perc:.4}, PAN = {hat:.14, ohat:-.16, perc:.3, clap:-.05};
  const SIZE = {gtr:499,nylon:416,dist:320,piano:513,felt:419,ep:541,chime:369,mbox:257,harp:299,kal:151,flute:251,strings:462,pizz:109,choir:257,brass:94,ebass:258,bell:226,fmbell:209,pluck:142,rage:210,sine:192,pad:349,dark:296,reese:144,s808:62,h808:62,d808:62,kits:255,fx:315};

  /* ---------- โหลดเสียง ---------- */
  const dec = ab => new Promise((ok, no) => { const c = new OAC(1, 1, 44100); const p = c.decodeAudioData(ab, ok, no); if (p && p.catch) p.catch(no); });
  async function load(id) {
    last[id] = ++clk; if (bank[id]) return bank[id]; if (loading[id]) return loading[id];
    return loading[id] = (async () => {
      try {
        let ab, r; const lib = typeof LIB !== 'undefined' && LIB.HAS.has(id), tot = (SIZE[id] || (lib && (LIB.INS[id] || LIB.SFX[id] || LIB.PER[id] || LIB.PER[id.slice(2)] || {}).kb) || 300) * 1024; prog[id] = {got: 0, tot};
        if (window.INL) ab = await INL.bytes(id); else { r = await fetch(lib ? 'lib/' + id + '.mp3' + LIB.V : 'samples/' + id + '.mp3'); if (!r.ok) throw new Error('โหลดเสียง ' + id + ' ไม่ได้'); }
        if (ab) onLoad(progress()); else if (r.body && r.body.getReader) { const rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const {done, value} = await rd.read(); if (done) break; parts.push(value); n += value.length; prog[id].got = Math.min(n, tot); onLoad(progress()); } const u = new Uint8Array(n); let o = 0; for (const p of parts) { u.set(p, o); o += p.length; } ab = u.buffer; } else ab = await r.arrayBuffer();
        const buf = await dec(ab), d = buf.getChannelData(0), sr = buf.sampleRate; let p = 0, k = 0;
        for (let i = 0; i < .24 * sr; i++) { const a = Math.abs(d[i]); if (a > p) { p = a; k = i; } }
        const m = SAMPLES[id], b = {buf, off: k / sr - .1, n: m.n, g: m.g || 1}; if (m.n[0].k) { b.map = {}; for (const n of m.n) b.map[n.k] = n; }
        prog[id].got = tot; bank[id] = b; delete loading[id]; trim(); onLoad(progress()); return b;
      } catch (e) { delete loading[id]; delete prog[id]; throw e; }
    })();
  }
  /* มือถือความจำน้อย: เก็บเสียงที่ลองฟังล่าสุดไว้พอประมาณ เสียงที่เพลงใช้อยู่ไม่ทิ้ง */
  function trim(max = 36) { const k = Object.keys(bank); if (k.length <= max) return; const u = new Set(S ? need(S) : []); k.filter(i => !u.has(i)).sort((a, b) => last[a] - last[b]).slice(0, k.length - max).forEach(i => { delete bank[i]; delete prog[i]; }); }
  const progress = () => { let g = 0, t = 0; for (const p of Object.values(prog)) { g += p.got; t += p.tot; } return {got: g, tot: t}; };
  const need = s => [...new Set(['kits', 'fx', s.inst.bass, s.inst.chords, s.inst.lead, ...(s.pat.layer === 'off' ? [] : [s.inst.layer]), ...T.used(s)])];
  const ready = s => need(s).every(i => bank[i]);
  /* เน็ตมือถือหลุดเป็นช่วงๆ: ลองใหม่ให้เองสองครั้ง ถ้าเสียงที่ลากมาวางบางเสียงยังไม่มา ให้เล่นเพลงไปก่อนโดยขาดแค่เสียงนั้น แล้วคืนรายชื่อไปบอกผู้ใช้
     strict = ตอนทำไฟล์ส่งออก ขาดแม้แต่เสียงเดียวไม่ได้ */
  const pull = async id => { for (let i = 0; ; i++) try { return await load(id); } catch (e) { if (i > 1) throw e; await new Promise(r => setTimeout(r, 350 * (i + 1))); } };
  async function ensure(s, strict) { const core = new Set(['kits', 'fx', s.inst.bass, s.inst.chords, s.inst.lead, s.inst.layer]), miss = []; let err = null; await Promise.all(need(s).map(id => pull(id).catch(e => { if (strict || core.has(id)) err = e; else miss.push(id); }))); if (err) { err.net = 1; throw err; } return miss; }

  /* ---------- กราฟเสียง ---------- */
  let irBuf = null;
  function ir(c) { // ห้องก้องแบบสังเคราะห์
    if (irBuf && irBuf.sampleRate === c.sampleRate) return irBuf; const sr = c.sampleRate, n = Math.floor(sr * 2.7), b = c.createBuffer(2, n, sr); let s = 12345; const r = () => { s = (s * 16807) % 2147483647; return s / 1073741823.5 - 1; };
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let lp = 0, lp2 = 0; for (let i = 0; i < n; i++) { const t = i / sr, e = Math.exp(-t * 2.5) * Math.min(1, t / .004), k = .62 * Math.exp(-t * 1.25) + .06; lp += k * (r() - lp); lp2 += .5 * (lp - lp2); d[i] = (lp + lp2) * .5 * e; }
      for (const [ms, g] of [[11, .5], [19, .42], [27, -.36], [41, .3], [58, -.22]]) { const i = Math.floor(sr * (ms + ch * 3.7) / 1000); d[i] += g; } let e = 0; for (let i = 0; i < n; i++) e += d[i] * d[i]; e = 1 / Math.sqrt(e) * .9; for (let i = 0; i < n; i++) d[i] *= e; }
    return irBuf = b;
  }
  const curve = d => { const n = 1025, a = new Float32Array(n), k = 1 + d * 7, m = Math.tanh(k); for (let i = 0; i < n; i++) { const x = i / 512 - 1; a[i] = d < .01 ? x : Math.tanh(x * k) / m * (1 - d * .28); } return a; };
  const clipCurve = (() => { const n = 2049, a = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / 1024 - 1) * 1.5; a[i] = Math.abs(x) < .7 ? x : Math.sign(x) * (.7 + .28 * Math.tanh((Math.abs(x) - .7) / .28)); } return a; })();
  function graph(c, s) {
    const g = {c, tr: {}, live: new Set()}, N = v => { const n = c.createGain(); n.gain.value = v; return n; }, F = (t, f, q = .7, dB = 0) => { const n = c.createBiquadFilter(); n.type = t; n.frequency.value = f; n.Q.value = q; n.gain.value = dB; return n; };
    const pan = v => { if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = v; return p; } return N(1); };
    const comp = (th, ra, at, re, kn) => { const n = c.createDynamicsCompressor(); n.threshold.value = th; n.ratio.value = ra; n.attack.value = at; n.release.value = re; n.knee.value = kn; return n; };
    g.master = N(1); g.lo = F('lowshelf', 90, .7, 0); g.mid = F('peaking', 320, .8, -1.2); g.hi = F('highshelf', 7500, .7, 0); g.glue = comp(-16, 2.2, .012, .16, 8); g.clip = c.createWaveShaper(); g.clip.curve = clipCurve; g.pre = N(.66); g.lim = comp(-1.6, 20, .0015, .09, 0); g.out = N(.86);
    g.master.connect(g.lo).connect(g.mid).connect(g.hi).connect(g.glue).connect(g.pre).connect(g.clip).connect(g.lim).connect(g.out).connect(c.destination);
    if (c.createAnalyser && c === ctx) { g.an = c.createAnalyser(); g.an.fftSize = 1024; g.out.connect(g.an); }
    // ส่งไปห้องก้อง + ดีเลย์
    g.rIn = N(1); const conv = c.createConvolver(); conv.normalize = false; conv.buffer = ir(c); g.rOut = N(1); g.rIn.connect(F('highpass', 260)).connect(conv).connect(F('lowpass', 8200)).connect(g.rOut);
    g.dIn = N(1); g.dL = c.createDelay(2); g.dR = c.createDelay(2); const fb = N(.36), dl = F('lowpass', 3000), dh = F('highpass', 350); g.dIn.connect(dh).connect(g.dL); g.dL.connect(dl).connect(g.dR); g.dR.connect(fb).connect(g.dL); const pl = pan(-.65), pr = pan(.65); g.dOut = N(1); g.dL.connect(pl).connect(g.dOut); g.dR.connect(pr).connect(g.dOut); g.dOut.connect(g.rIn);
    g.mus = N(1); g.filt = F('lowpass', 20000, .5); g.duck = N(1); g.mus.connect(g.filt).connect(g.duck).connect(g.master); g.rOut.connect(g.duck); g.dOut.connect(g.duck);
    g.bDuck = N(1); g.bDuck.connect(g.master); g.drum = N(1); const dc = comp(-14, 3, .008, .12, 6); g.dSat = c.createWaveShaper(); g.dSat.oversample = '2x'; g.drum.connect(g.dSat).connect(dc); const dg = N(.72); dc.connect(dg).connect(g.master);
    g.bSat = c.createWaveShaper(); g.bSat.oversample = '2x'; const bl = F('lowpass', 5200, .5); g.bSat.connect(bl).connect(g.bDuck);
    // ฮาร์มอนิกของ 808 ให้ได้ยินบนลำโพงมือถือ
    const gr = c.createWaveShaper(); gr.curve = (() => { const n = 1025, a = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / 512 - 1; a[i] = Math.tanh(x * 7) * .8 + .2 * Math.tanh(x * x * 6); } return a; })(); gr.oversample = '2x'; g.growl = N(.1); g.bSat.connect(gr).connect(F('highpass', 210, .7)).connect(F('lowpass', 2300, .7)).connect(g.growl).connect(g.bDuck);
    // ทำให้เสียงดนตรีกว้างออกซ้ายขวา
    const wide = (src, amt) => { const o = N(1), a = N(amt), dl = c.createDelay(.05), dr = c.createDelay(.05), l = c.createOscillator(), k = N(.0008), k2 = N(-.0008), pL = pan(-1), pR = pan(1); dl.delayTime.value = .0093; dr.delayTime.value = .0141; l.frequency.value = .37; l.connect(k).connect(dl.delayTime); l.connect(k2).connect(dr.delayTime); l.start(); g.lfo = (g.lfo || []).concat(l); src.connect(o); src.connect(a); a.connect(dl).connect(pL).connect(o); a.connect(dr).connect(pR).connect(o); return o; };
    for (const t of Object.keys(T.TRACKS)) { const x = {in: N(1), g: N(.8), p: pan(0), r: N(0), d: N(0)}; x.in.connect(x.g).connect(x.p); x.p.connect(t === 'drums' ? g.drum : t === 'bass' ? g.bSat : ['vocal', 'perc', 'sfx'].includes(t) ? g.master : g.mus); x.p.connect(x.r).connect(g.rIn); x.p.connect(x.d).connect(g.dIn); g.tr[t] = x; }
    // กันโทนต่ำของคอร์ดชนกับ 808 และช่องว่างสำหรับเสียงร้อง
    const hpC = F('highpass', 150, .6); g.tr.chords.p.disconnect(g.mus); g.tr.chords.p.connect(hpC); wide(hpC, .5).connect(g.mus); const hpL = F('highpass', 220, .6); g.tr.layer.p.disconnect(g.mus); g.tr.layer.p.connect(hpL); wide(hpL, .7).connect(g.mus); g.tr.lead.p.disconnect(g.mus); wide(g.tr.lead.p, .3).connect(g.mus);
    apply(g, s); return g;
  }
  function apply(g, s, now) {
    const c = g.c, set = (p, v) => { if (now) p.setTargetAtTime(v, c.currentTime, .015); else p.value = v; }; const solo = Object.values(s.mix).some(m => m.s), f = s.fx;
    for (const t in g.tr) { const m = s.mix[t] || {v: .6}, x = g.tr[t], off = m.m || (solo && !m.s); set(x.g.gain, off ? 0 : m.v * m.v * 1.45); if (x.p.pan) set(x.p.pan, m.p || 0); set(x.r.gain, (m.r || 0) * f.reverb * 1.9); set(x.d.gain, t === 'drums' || t === 'bass' ? 0 : (t === 'lead' || t === 'vocal' ? .5 : .16) * f.delay); }
    const st = 60 / s.bpm / 4; set(g.dL.delayTime, Math.min(1.9, st * 3)); set(g.dR.delayTime, Math.min(1.9, st * 3)); g.dSat.curve = curve(f.dirt * .32); g.bSat.curve = curve(f.dirt * .75); set(g.growl.gain, .15 + f.dirt * .24);
    set(g.lo.gain, 1.2 + (0.5 - f.tone) * 4); set(g.hi.gain, 1 + (f.tone - .5) * 7); g.swg = s.duck ?? .4;
  }

  /* ---------- เล่นเสียงแต่ละตัว ---------- */
  function hit(g, kit, lane, t, v) {
    const k = bank.kits; if (!k) return; const n = k.map[kit + '.' + lane]; if (!n) return; const c = g.c, s = c.createBufferSource(), a = c.createGain(); s.buffer = k.buf; a.gain.value = v * v * LANE[lane] * 1.15; let o = a;
    if (PAN[lane] && c.createStereoPanner) { o = c.createStereoPanner(); o.pan.value = PAN[lane]; a.connect(o); } s.connect(a); o.connect(g.tr.drums.in);
    if (lane === 'hat' && g.oh && g.oh.t < t) { g.oh.a.gain.setTargetAtTime(0, t, .012); g.oh = null; } if (lane === 'ohat') g.oh = {a, t}; keep(g, s); s.start(t, n.o + k.off, n.d);
    if (lane === 'kick') { const d = g.swg; g.duck.gain.setTargetAtTime(1 - d * .75, t, .004); g.duck.gain.setTargetAtTime(1, t + .045, .075); g.bDuck.gain.setTargetAtTime(1 - Math.min(.5, d * .7), t, .002); g.bDuck.gain.setTargetAtTime(1, t + .02, .03); }
  }
  const keep = (g, s) => { g.live.add(s); s.onended = () => { g.live.delete(s); s.disconnect(); }; };
  function note(g, tr, inst, midi, t, d, v, slideTo, st = .1) {
    const b = bank[inst]; if (!b) return; let z = b.n[0], e = 99; for (const n of b.n) { const q = Math.abs(n.m - midi); if (q < e) { e = q; z = n; } }
    const c = g.c, I = T.INST[inst], s = c.createBufferSource(), a = c.createGain(), r = 2 ** ((midi - z.m) / 12), lv = b.g * v * 1.55, atk = I.atk || .002, rel = I.rel; s.buffer = b.buf; s.playbackRate.setValueAtTime(r, t); const o0 = z.o + b.off;
    if (z.ls != null) { s.loop = true; s.loopStart = o0 + z.ls; s.loopEnd = o0 + z.le; } const max = z.ls != null ? 1e9 : z.d / r - .01, hold = Math.min(d, max);
    a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(lv, t + atk); a.gain.setValueAtTime(lv, t + Math.max(atk, hold)); a.gain.setTargetAtTime(0, t + Math.max(atk, hold), rel / 3);
    if (slideTo) { const r2 = 2 ** ((slideTo - z.m) / 12), t1 = t + Math.max(.06, d - st * 2); s.playbackRate.setValueAtTime(r, t1); s.playbackRate.exponentialRampToValueAtTime(r2, t1 + Math.min(.16, st * 1.3)); }
    let out = a; if (!I.bass && v < .9 && I.g !== 'ซินธ์') { out = c.createBiquadFilter(); out.type = 'lowpass'; out.Q.value = .3; out.frequency.value = 1800 + 9000 * v * v; a.connect(out); }
    s.connect(a); out.connect(g.tr[tr].in); keep(g, s); s.start(t, o0); s.stop(t + hold + rel * 1.6 + .02);
  }
  function fxHit(g, l, t, v, end) { const k = bank.fx; if (!k) return; const n = k.map[l], c = g.c, s = c.createBufferSource(), a = c.createGain(); s.buffer = k.buf; a.gain.value = v; s.connect(a); a.connect(g.master); const r = c.createGain(); r.gain.value = .25; a.connect(r).connect(g.rIn); let st = end ? t - n.d : t, off = 0; if (st < c.currentTime) { off = c.currentTime - st; st = c.currentTime; } if (off > n.d - .05) return; keep(g, s); s.start(st, n.o + k.off + off, n.d - off); }
  function bed(g, s, t) { // เสียงแผ่นเสียง / ฝน ที่ปูอยู่ข้างหลัง
    const k = bank.fx; if (!k) return; for (const id of ['vinyl', 'rain']) { const v = s.fx[id] || 0; if (!g.bed) g.bed = {}; if (g.bed[id]) { g.bed[id].a.gain.setTargetAtTime(v * v * (id === 'rain' ? .5 : .7), g.c.currentTime, .05); continue; } if (!v) continue; const n = k.map[id], x = g.c.createBufferSource(), a = g.c.createGain(); x.buffer = k.buf; x.loop = true; x.loopStart = n.o + k.off + n.ls; x.loopEnd = n.o + k.off + n.le; a.gain.value = v * v * (id === 'rain' ? .5 : .7); x.connect(a).connect(g.master); x.start(t, n.o + k.off + .05); g.bed[id] = {x, a}; }
  }
  /* เครื่องกระทบทั่วโลก: ตัวอักษร = วิธีตี */
  function tap(g, id, l, t, v) { const b = bank[id]; if (!b || !b.map) return; const n = b.map[l]; if (!n) return; const c = g.c, s = c.createBufferSource(), a = c.createGain(); s.buffer = b.buf; a.gain.value = v * v * b.g * 1.25; let o = a; if (c.createStereoPanner) { o = c.createStereoPanner(); o.pan.value = ((id.charCodeAt(2) + id.length) % 5 - 2) * .13; a.connect(o); } s.connect(a); o.connect(g.tr.perc.in); keep(g, s); s.start(t, n.o + b.off, n.d); }
  /* เสียงที่ไม่ใช่ดนตรี: เสียงสั้นเล่นจนจบ เสียงบรรยากาศวนตามความยาวบล็อก  off = เริ่มกลางคัน */
  function sound(g, id, t, v, d, off = 0) {
    let b = bank[id], n = b && b.n[0], lv; if (T.FX4.includes(id)) { b = bank.fx; n = b && b.map[id]; lv = .5; } if (!b || !n) return; const c = g.c, s = c.createBufferSource(), a = c.createGain(); lv = (lv || b.g) * v; s.buffer = b.buf; s.connect(a).connect(g.tr.sfx.in); keep(g, s);
    if (d != null) { s.loop = true; s.loopStart = n.o + b.off + n.ls; s.loopEnd = n.o + b.off + n.le; const f = Math.min(.5, d / 4), i = off ? .05 : Math.min(.12, d / 4); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(lv, t + i); a.gain.setValueAtTime(lv, t + Math.max(i, d - f)); a.gain.linearRampToValueAtTime(0, t + Math.max(i + .02, d)); s.start(t, n.o + b.off + (off ? n.ls + off % (n.le - n.ls) : .005)); s.stop(t + d + .03); }
    else { if (off > n.d - .05) return; a.gain.value = lv; s.start(t, n.o + b.off + off, n.d - off); }
  }
  const stopBed = g => { if (g.bed) for (const k in g.bed) { try { g.bed[k].x.stop(); } catch (e) {} } g.bed = null; };
  function fire(g, s, e, t, st) {
    if (e.k === 'd') hit(g, e.kit || s.kit, e.l, t, e.v);
    else if (e.k === 'n') note(g, e.tr, e.i || s.inst[e.tr], e.n, t, e.d * st, e.v, e.sl, st);
    else if (e.k === 'p') tap(g, e.f, e.l, t, e.v);
    else if (e.k === 'x') sound(g, e.i, t, e.g, e.d == null ? null : e.d * st);
    else if (e.k === 'fx') fxHit(g, e.l, t, e.v, e.end);
    else if (e.k === 'filt') { const f = g.filt.frequency; f.setValueAtTime(e.a, t); f.exponentialRampToValueAtTime(e.b, t + e.d * st * .97); f.setValueAtTime(20000, t + e.d * st); }
  }

  /* ---------- เล่นสด ---------- */
  const P = {on: false, mode: 'loop', loop: 'A', ev: [], len: 64, secs: [], aT: 0, aS: 0, next: 0, from: 0, click: 0}; let timer = null, onStop = () => {};
  const step = () => 60 / S.bpm / 4, timeOf = s => P.aT + (s - P.aS) * step();
  function init() { if (ctx) return ctx; try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {} ctx = new AC({latencyHint: 'interactive'}); return ctx; }
  function compile() { if (P.mode === 'song') { const r = T.songEvents(S, P.ov); P.ev = r.ev; P.len = r.len; P.secs = r.secs; } else { P.ev = P.ov ? T.loopEvents(S, P.loop, {...T.ALL, [P.ov.tr]: 0}, null).concat(T.phrase(S, P.ov.v, P.ov.tr, P.loop)).sort((a, b) => a.t - b.t) : T.loopEvents(S, P.loop, T.ALL, null); P.len = 64; } }
  const lat = () => (ctx.outputLatency || ctx.baseLatency || 0);
  function pos() { if (!P.on) return P.from; const p = P.aS + (ctx.currentTime - lat() - P.aT) / step(); return Math.max(P.from, p); }
  function tick() {
    if (!P.on) return; const hor = ctx.currentTime + (document.hidden ? 1.4 : .16), st = step(); let end = P.aS + (hor - P.aT) / st; if (end <= P.next) return;
    if (P.mode === 'song') { if (P.next >= P.len) { if (ctx.currentTime > timeOf(P.len) + 1.6) { stop(); onStop(true); } return; } end = Math.min(end, P.len + .001); }
    const L = P.len, k0 = P.mode === 'song' ? 0 : Math.floor(P.next / L), k1 = P.mode === 'song' ? 0 : Math.floor(end / L);
    for (let k = k0; k <= k1; k++) { const a = P.next - k * L, b = end - k * L; let lo = 0, hi = P.ev.length; while (lo < hi) { const m = lo + hi >> 1; if (P.ev[m].t < a) lo = m + 1; else hi = m; } for (let i = lo; i < P.ev.length && P.ev[i].t < b; i++) { const e = P.ev[i]; if (e.end) continue; fire(G, S, e, Math.max(ctx.currentTime + .002, timeOf(e.t + k * L)), st); } }
    if (P.mode === 'song') for (const e of P.ev) if (e.end) { const s0 = e.t - bank.fx.map[e.l].d / st; if (s0 >= P.next && s0 < end) fxHit(G, e.l, timeOf(e.t), e.v, 1); }
    if (P.click) for (let s = Math.ceil(P.next / 4) * 4; s < end; s += 4) if (s >= 0) tock(timeOf(s), s % 16 === 0);
    P.next = end;
  }
  function tock(t, hi) { const o = ctx.createOscillator(), a = ctx.createGain(); o.frequency.value = hi ? 1760 : 1175; a.gain.setValueAtTime(.22, t); a.gain.exponentialRampToValueAtTime(.001, t + .05); o.connect(a).connect(ctx.destination); o.start(t); o.stop(t + .06); }
  function play(opt = {}) {
    init(); if (ctx.state !== 'running') ctx.resume(); if (au) audStop(); if (P.on) stop(1); if (G) kill(G); G = graph(ctx, S); if (opt.mode) P.mode = opt.mode; if (opt.loop) P.loop = opt.loop; compile();
    P.from = opt.from ?? 0; if (P.mode === 'song' && P.from >= P.len - 1) P.from = 0; const lead = opt.count ? opt.count * 16 : 0; P.aS = P.from - lead; P.aT = ctx.currentTime + .12; P.next = P.aS; P.on = true; P.click = opt.click || 0; bed(G, S, P.aT);
    if (lead) { for (let i = 0; i < lead; i += 4) tock(timeOf(P.aS + i), i % 16 === 0); P.next = P.from; }
    enter(); clearTick(); timer = ticker(tick); tick(); return timeOf(P.from);
  }
  function enter() { if (P.mode !== 'song') return; const st = step(); for (const e of P.ev) if (e.k === 'x' && e.t < P.from) { const o = P.from - e.t; if (e.d == null ? o * st < 12 : o < e.d) sound(G, e.i, timeOf(P.from), e.g, e.d == null ? null : (e.d - o) * st, o * st); } for (const e of P.ev) if (e.k === 'filt' && e.t < P.from && e.t + e.d > P.from) { const u = (P.from - e.t) / e.d; fire(G, S, {...e, a: e.a * (e.b / e.a) ** u, d: e.d * (1 - u)}, timeOf(P.from), step()); } vocals(G, S, P.from, timeOf(P.from)); }
  /* เปลี่ยนเพลงทั้งก้อนขณะเล่นแบบไม่สะดุด: ของใหม่เริ่มที่ช่องถัดไปตรงจังหวะเดิม แล้วของเก่าค่อยเงียบ */
  function swap(s) {
    if (!P.on) { S = s; return; } const ng = graph(ctx, s), st = step(), q = Math.ceil(P.aS + (ctx.currentTime + .07 - P.aT) / st), at = timeOf(q), old = G; S = s; G = ng; compile();
    const n = P.mode === 'loop' ? ((q % 64) + 64) % 64 : q < P.len - 8 ? Math.max(0, q) : 0; P.aS = P.next = P.from = n; P.aT = at; bed(G, S, at); enter(); kill(old, at); tick();
  }
  /* เลิกทำหรือทำซ้ำขณะเล่น: ถ้าความเร็วไม่เท่าเดิม ให้ต่อจังหวะจากจุดที่ตั้งเวลาไว้แล้ว */
  function setSong(s) { if (P.on && S && s.bpm !== S.bpm) { const n = Math.max(P.next, P.aS), t = timeOf(n); S = s; P.aS = n; P.aT = t; } else S = s; }
  function vocals(g, s, from, t0) { const st = 60 / s.bpm / 4; for (const v of s.vocals) { const b = vox[v.id]; if (!b || v.mute) continue; const at = t0 + (v.start - from) * st + (v.nudge || 0) / 1000; vocalOut(g, b.play || b.buf, at, v); } }
  const vox = {};
  function vocalOut(g, buf, at, v) {
    const c = g.c, s = c.createBufferSource(), a = c.createGain(); s.buffer = buf; a.gain.value = (v.gain ?? 1) * 1.1; const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 95; const pk = c.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 3400; pk.Q.value = .8; pk.gain.value = 2.5; const cp = c.createDynamicsCompressor(); cp.threshold.value = -26; cp.ratio.value = 3.5; cp.attack.value = .006; cp.release.value = .12;
    s.connect(hp).connect(pk).connect(cp).connect(a).connect(g.tr.vocal.in); const now = c.currentTime, off = Math.max(0, now - at); if (off >= buf.duration) return; keep(g, s); s.start(Math.max(now, at), off);
    if (v.dbl) for (const [ms, cents, p] of [[17, 9, -.7], [26, -9, .7]]) { const d = c.createBufferSource(), q = c.createGain(), pn = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); d.buffer = buf; d.playbackRate.value = 2 ** (cents / 1200); q.gain.value = .32; if (pn.pan) pn.pan.value = p; d.connect(q).connect(pn).connect(hp); keep(g, d); d.start(Math.max(now, at + ms / 1000), off); }
  }
  let wk = null;
  function ticker(fn) { try { if (!wk) wk = new Worker(URL.createObjectURL(new Blob(['let i;onmessage=e=>{clearInterval(i);if(e.data)i=setInterval(()=>postMessage(0),e.data)}'], {type: 'text/javascript'}))); wk.onmessage = fn; wk.postMessage(30); const iv = setInterval(fn, 120); return () => { wk.postMessage(0); clearInterval(iv); }; } catch (e) { const i = setInterval(fn, 30); return () => clearInterval(i); } }
  const clearTick = () => { if (timer) { timer(); timer = null; } };
  function kill(g, at) { const now = g.c.currentTime, t = Math.max(now, (at || now) - .012), o = g.out; o.gain.setTargetAtTime(0, t, .012); setTimeout(() => { stopBed(g); const l = [...g.live]; for (const s of l) { try { s.onended = null; s.stop(); s.disconnect(); } catch (e) {} } for (const l of g.lfo || []) { try { l.stop(); } catch (e) {} } try { o.disconnect(); g.rIn.disconnect(); } catch (e) {} }, (t - now) * 1000 + 90); }
  function stop(quiet) { if (au) audStop(); if (!P.on) return; const p = pos(); P.on = false; clearTick(); if (G) { kill(G); G = null; } P.from = P.mode === 'song' ? Math.min(p, P.len) : 0; if (!quiet) onStop(false); }
  function changed(lite) { if (P.on) { if (!lite) compile(); apply(G, S, 1); bed(G, S, ctx.currentTime); } }
  function tempo(b) { if (P.on) { const n = Math.max(P.next, P.aS); const t = timeOf(n); S.bpm = b; P.aS = n; P.aT = t; apply(G, S, 1); } else S.bpm = b; }
  /* ลองฟังเสียงจากคลัง: หยุดอยู่ = เล่นวลีสั้นๆ ตัวเดียว   กำลังเล่นเพลง = แทนแถวนั้นชั่วคราวให้ฟังพร้อมเพลง */
  let au = null; const srcs = v => { const {id} = T.lid(v); return /^(bt\d|st_)/.test(id) ? ['kits'] : T.FX4.includes(id) ? ['fx'] : T.base(v) ? [] : [id]; };
  function audStop() { if (!au) return; const a = au; au = null; clearTimeout(a.tm); if (a.ov) { if (P.ov) { P.ov = null; if (P.on) compile(); } } else if (a.live) { const g = a.g, l = a.live, n = ctx.currentTime; if (g === PG) { g.out.gain.cancelScheduledValues(n); g.out.gain.setTargetAtTime(0, n, .008); g.out.gain.setValueAtTime(.86, n + .07); } setTimeout(() => { for (const s of l) { try { s.onended = null; s.stop(); s.disconnect(); } catch (e) {} g.live.delete(s); } }, 45); } if (a.end) a.end(); }
  async function audition(v, tr, hv, end) {
    audStop(); init(); if (ctx.state !== 'running') ctx.resume(); const me = au = {end}; const extra = T.base(v) ? need(S) : srcs(v); try { await Promise.all(extra.map(pull)); } catch (e) { if (au === me) { au = null; end && end(e); } throw e; } if (au !== me) return 0;
    const st = step(); if (P.on && tr !== 'sfx') { me.ov = 1; P.ov = {tr, v}; compile(); me.tm = setTimeout(audStop, 64 * st * 1000); return 64 * st; }
    let len; const g = P.on ? G : (PG ? (apply(PG, S, 1), PG) : PG = graph(ctx, S)), t0 = ctx.currentTime + .1, mu = g.tr[tr].g.gain, old = S.mix[tr]; me.live = []; me.g = g;
    if (!P.on && (old.m || Object.values(S.mix).some(m => m.s))) mu.setValueAtTime(old.v * old.v * 1.45, ctx.currentTime); /* ปิดเสียงแถวนี้ไว้ก็ยังลองฟังได้ */
    const had = new Set(g.live); if (tr === 'sfx') { const n = T.FX4.includes(v) ? bank.fx.map[v] : bank[v].n[0], amb = n.ls != null; len = amb ? 5 : n.d; sound(g, v, t0, 1, amb ? 5 : null); }
    else { const cut = ['drums', 'perc', 'bass'].includes(tr) ? 32 : 64, ev = T.phrase(S, v, tr, hv).filter(e => e.t < cut); len = cut * st; for (const e of ev) fire(g, S, e.d && e.t + e.d > cut ? {...e, d: cut - e.t} : e, t0 + e.t * st, st); }
    for (const s of g.live) if (!had.has(s)) me.live.push(s); me.tm = setTimeout(() => { if (au === me) { au = null; end && end(); } }, (len + .25) * 1000); return len;
  }
  let PG = null; // กราฟสำหรับลองฟังทีละเสียง
  function pre() { init(); if (ctx.state !== 'running') ctx.resume(); if (P.on && G) return G; if (!PG) PG = graph(ctx, S); else apply(PG, S, 1); return PG; }
  async function tryDrum(l, v = 1) { await load('kits'); hit(pre(), S.kit, l, ctx.currentTime + .004, v); }
  async function tryNote(tr, n, d = .45, v = .9, inst) { inst = inst || S.inst[tr]; await load(inst); note(pre(), tr, inst, n, ctx.currentTime + .004, d, v); }
  async function tryChord(id, d = 1.1) { await load(S.inst.chords); const g = pre(); T.voicing(S, id).forEach((n, i) => note(g, 'chords', S.inst.chords, n, ctx.currentTime + .004 + i * .018, d, .85)); }

  /* ---------- เรนเดอร์เป็นไฟล์ ---------- */
  async function render(s, {only = null, onp = () => {}, tail = 2.6} = {}) {
    await ensure(s, 1); const r = T.songEvents(s), st = 60 / s.bpm / 4, dur = r.len * st + tail, sr = 44100, c = new OAC(2, Math.ceil(dur * sr), sr), q = only ? {...s, mix: Object.fromEntries(Object.entries(s.mix).map(([k, m]) => [k, {...m, m: k === only ? 0 : 1, s: 0}])), fx: {...s.fx, vinyl: only === 'layer' ? s.fx.vinyl : 0, rain: only === 'layer' ? s.fx.rain : 0}} : s, g = graph(c, q), t0 = .02;
    bed(g, q, 0); vocals(g, q, 0, t0); const ev = r.ev.map(e => e.end ? {...e, x: e.t - bank.fx.map[e.l].d / st} : e).sort((a, b) => (a.x ?? a.t) - (b.x ?? b.t)); let i = 0; const chunk = 5; const put = to => { while (i < ev.length) { const e = ev[i], t = t0 + (e.x ?? e.t) * st; if (t >= to) break; if (!(only && e.k === 'fx')) { if (e.end) fxHit(g, e.l, t0 + e.t * st, e.v, 1); else fire(g, q, e, t0 + e.t * st, st); } i++; } };
    let sus = typeof c.suspend === 'function'; if (sus) { try { for (let t = chunk; t < dur - .2; t += chunk) { const at = t; const p = c.suspend(at); p.then(() => { put(at + chunk + .3); onp(at / dur); c.resume(); }); } put(chunk + .3); } catch (e) { sus = false; } } if (!sus) put(1e9);
    const buf = await new Promise((ok, no) => { c.oncomplete = e => ok(e.renderedBuffer); const p = c.startRendering(); if (p && p.then) p.then(ok, no); }); onp(1); return buf;
  }
  return {init, load, ensure, ready, need, progress, play, stop, pos, P, changed, tempo, tryDrum, tryNote, tryChord, audition, audStop, get aud() { return !!au; }, trim, render, vox, tock, get ctx() { return ctx; }, get G() { return G; }, setSong, swap, set onLoad(f) { onLoad = f; }, set onStop(f) { onStop = f; }, bank, timeOf, dec, step};
})();
