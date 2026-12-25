'use strict';
/* หน้าต่อเพลง: เส้นเวลาของเพลงเป็นแถว แต่ละแถวคือเสียงหนึ่งชนิด ข้างล่างคือคลังเสียง
   แตะเสียงเพื่อฟัง ลากขึ้นไปวางเป็นบล็อก ทุกเสียงเข้าคีย์และจังหวะของเพลงเอง */
const Board = (() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const NM = {drums: 'กลอง', perc: 'กระทบ', bass: 'เบส', chords: 'คอร์ด', lead: 'ทำนอง', layer: 'เสริม', sfx: 'เสียงอื่น', vocal: 'ร้อง'}, ROW = Object.keys(NM), CELL = T.ROWS;
  /* z = ระดับซูม  cat = หมวดที่เปิดอยู่  sel = สิ่งที่เลือก  arm = เสียงที่ถือไว้รอแตะช่องวาง */
  const U = {z: 1, cat: 'perc', sel: null, arm: null, sx: 0, tx: {}}; let api = null, S = null, cw = 32, lw = 58, rh = 28, ru = 30, N = 0, G = [], drag = null, busyTill = 0, ghost = null, lit = null, pics = new Map(), pk = '', skip = 0, raf = 0;
  const Z = [0, 32, 72, 160];

  /* ---------- คลังเสียง ---------- */
  const BT = {...Object.fromEntries(T.BEATS.map((b, i) => ['bt' + i, b.n])), ...Object.fromEntries(T.ORDER.map(k => ['st_' + k, 'กลอง' + T.STYLES[k].n]))};
  const has = typeof LIB !== 'undefined';
  const meta = id => (has && (LIB.INS[id] || LIB.PER[id] || LIB.SFX[id] || (LIB.OLD[id] && {...LIB.OLD[id], n: T.INST[id].n}))) || (BT[id] ? {n: BT[id], f: 'beat', q: 'drum beat ' + id} : null);
  const lp = v => v === 'A' ? 'ฮุก' : 'แรป';
  function name(v, tr, s = S) {
    if (T.base(v)) return (tr === 'drums' ? 'กลอง' + T.KITS[s.kit] : T.INST[s.inst[tr]].n) + ' ' + v;
    const {id, n} = T.lid(v), m = meta(id); return (m ? m.n : id) + (n ? ' ' + (n + 1) : '');
  }
  const CATS = () => [['own', 'เพลงนี้'], ...(has ? LIB.FAM : [])];
  const inCat = {}; function tiles(cat) {
    if (cat === 'own') return ['drums', 'bass', 'chords', 'lead', 'layer'].filter(t => t !== 'layer' || S.pat.layer !== 'off').flatMap(t => [[t, 'A'], [t, 'B']]);
    if (!inCat[cat]) { const a = []; if (cat === 'beat') for (const k in BT) a.push(k); for (const src of [LIB.OLD, LIB.INS, LIB.PER, LIB.SFX]) for (const k in src) if (src[k].f === cat) a.push(k); for (const src of [LIB.INS, LIB.PER]) for (const k in src) if (src[k].f2 === cat) a.push(k); inCat[cat] = a.map(k => [T.rowOf(k), k]); } return inCat[cat];
  }
  const sub = (tr, v) => T.base(v) ? NM[tr] + lp(v) : NM[tr] + ((meta(v) || {}).sim ? ' จำลอง' : '');
  const tile = ([tr, v]) => `<button class="tl" data-b="tile" data-tr="${tr}" data-v="${v}" style="--k:var(--${tr})"><i></i><span><b>${esc(T.base(v) ? name(v, tr) : (meta(v) || {}).n || v)}</b><small>${sub(tr, v)}</small></span></button>`;

  /* ---------- รูปลายเสียงบนบล็อก ---------- */
  function pic(tr, v, hv) {
    const k = [tr, v, hv].join('|'); if (pics.has(k)) return pics.get(k); const w = Math.max(16, Math.min(160, Math.round(cw))), h = rh - 4, d = Math.min(2, devicePixelRatio || 1), c = document.createElement('canvas'); c.width = w * d; c.height = h * d; const g = c.getContext('2d'); g.scale(d, d); g.fillStyle = '#000'; const ev = T.phrase(S, v, tr, hv), x = t => t / 64 * w;
    if (tr === 'drums') { const Y = {hat: .12, ohat: .12, perc: .3, clap: .5, snare: .5, kick: .8}; for (const e of ev) { g.globalAlpha = .3 + .4 * e.v; g.fillRect(x(e.t), h * Y[e.l], e.l === 'kick' || e.l === 'snare' ? 1.5 : 1, h * .15); } }
    else if (tr === 'perc') { const L = [...new Set(ev.map(e => e.l))]; for (const e of ev) { g.globalAlpha = .25 + .5 * e.v; g.fillRect(x(e.t), h * (.12 + .7 * L.indexOf(e.l) / Math.max(1, L.length)), 1.3, h * .16); } }
    else { const n = ev.map(e => e.n), a = Math.min(...n), b = Math.max(...n), s = Math.max(b - a, 10); g.globalAlpha = tr === 'bass' ? .5 : .55; for (const e of ev) g.fillRect(x(e.t), h * .1 + (1 - (e.n - a) / s) * (h * .72), Math.max(1, x(e.d) - .6), Math.max(1.6, h * .09)); }
    const u = c.toDataURL(); pics.set(k, u); return u;
  }

  /* ---------- วาดเส้นเวลา ---------- */
  const secN = i => secName(S, i), px = t => t / 64 * cw, at = i => { let t = 0; for (let j = 0; j < i; j++) t += S.sections[j].bars * 16; return t; }, total = () => S.sections.reduce((a, q) => a + q.bars * 16, 0);
  function size() {
    const v = $('#view'), b = $('#bd'); if (!b) return; const sm = innerWidth <= 600, H = v.clientHeight, low = H < 330 && innerWidth > 640, st = getComputedStyle(v), free = H - parseFloat(st.paddingTop) - parseFloat(st.paddingBottom); lw = sm ? 56 : 92; const tr = low ? 0 : sm ? (H > 640 ? 3 : 2) : 0, gap = sm ? 6 : 8, trayH = tr ? tr * 52 - 6 : Math.max(118, Math.min(230, free * .28)), top = low ? 26 : 30, rest = low ? free - top : free - trayH - 44 - 36 - gap * 3 - top - 2;
    rh = Math.max(low ? 22 : 24, Math.min(sm ? 36 : 40, Math.floor(rest / ROW.length))); U.low = low; const p = $('#bdp'); p.style.setProperty('--rh', rh + 'px'); p.style.setProperty('--lw', lw + 'px'); p.style.setProperty('--tr', tr || 2); p.style.setProperty('--bh', Math.max(90, Math.min(rest, rh * ROW.length)) + top + 'px'); ru = top; p.classList.toggle('low', low); zoom();
  }
  function zoom() { const w = ($('#bd').clientWidth || 360) - lw; N = total() / 64; Z[0] = Math.max(9, Math.min(60, Math.floor((w - 4) / N * 10) / 10)); if (U.z && Z[U.z] <= Z[0]) U.z = Z.findIndex((z, i) => i && z > Z[0]); if (U.z < 0) U.z = 0; cw = Z[U.z]; $('#bdp').style.setProperty('--cw', cw + 'px'); }
  /* ช่องที่ติดกันและเป็นเสียงเดียวกันรวมเป็นบล็อกเดียวภายในท่อน */
  function runs(a) { const o = []; a.forEach((v, i) => { const l = o[o.length - 1]; if (l && l.v === v) l.n++; else o.push({v, a: i, n: 1}); }); return o.filter(r => r.v); }
  const isSel = o => U.sel && Object.keys(o).every(k => U.sel[k] === o[k]);
  function block(si, tr, r, q) {
    const sel = isSel({k: 'bk', id: q.id, tr, a: r.a}), hv = T.base(T.heard(q, 'chords')[r.a]) ? T.heard(q, 'chords')[r.a] : q.loop, w = r.n * cw - 2;
    return `<button class="bk${sel ? ' sel' : ''}" data-b="bk" data-si="${si}" data-tr="${tr}" data-a="${r.a}" data-n="${r.n}" style="left:${(px(at(si)) + r.a * cw).toFixed(1)}px;width:${w.toFixed(1)}px;--k:var(--${tr});--p:url(${pic(tr, r.v, hv)})" aria-label="${esc(name(r.v, tr))} ท่อน${secN(si)} ยาว ${r.n * 4} ห้อง"${sel ? ' aria-pressed="true"' : ''}>${w > 24 ? `<span>${esc(name(r.v, tr))}</span>` : ''}${sel ? '<i class="h l"></i><i class="h r"></i>' : ''}</button>`;
  }
  const durOf = (x, q) => { const m = has && LIB.SFX[x.i], st = 60 / S.bpm / 4; if (m && m.a) return Math.min(x.n || 1e9, q.bars * 16 - x.o); const n = T.FX4.includes(x.i) ? SAMPLES.fx.n.find(z => z.k === x.i) : SAMPLES[x.i] && SAMPLES[x.i].n[0]; return n ? n.d / st : 4; };
  function clips(si, q) {
    const a = (q.sx || []).map((x, j) => ({x, j, t: x.o, e: x.o + Math.max(durOf(x, q), 20 / cw * 64)})).sort((p, r) => p.t - r.t), ends = [-1, -1]; for (const c of a) { c.y = c.t >= ends[0] ? 0 : c.t >= ends[1] ? 1 : ends[0] <= ends[1] ? 0 : 1; ends[c.y] = c.e; } const two = a.some(c => c.y), room = c => { const n = a.filter(z => z.t > c.t && (z.y === c.y || !two)).map(z => z.t), nq = S.sections[si + 1], t = n.length ? Math.min(...n) : nq && nq.sx && nq.sx.length ? q.bars * 16 + Math.min(...nq.sx.map(z => z.o)) : 1e9; return px(t - c.x.o - durOf(c.x, q)); };
    return a.map(c => { const amb = has && LIB.SFX[c.x.i] && LIB.SFX[c.x.i].a, sel = isSel({k: 'cl', id: q.id, j: c.j}), w = Math.max(14, px(durOf(c.x, q)) - 1); return `<button class="bk cl${amb ? ' amb' : w < 64 && room(c) > 40 ? ' tiny' : w < 34 ? ' nl' : ''}${sel ? ' sel' : ''}" data-b="cl" data-si="${si}" data-tr="sfx" data-j="${c.j}" style="left:${(px(at(si) + c.x.o)).toFixed(1)}px;width:${w.toFixed(1)}px;--k:var(--sfx);${two ? `top:${c.y ? rh / 2 : 1}px;height:${rh / 2 - 1.5}px;font-size:11px;line-height:1` : ''}" aria-label="${esc(name(c.x.i))} ใน${secN(si)}"${sel ? ' aria-pressed="true"' : ''}><span>${esc(name(c.x.i))}</span>${sel && amb ? '<i class="h r"></i>' : ''}</button>`; }).join('');
  }
  /* เสียงเปิดและส่งท้ายท่อนที่ตั้งไว้ในท่อนนั้น */
  const marks = (si, q) => { const t0 = px(at(si)), t1 = px(at(si) + q.bars * 16), o = []; const a = [q.fx.crash && 'ฉาบ', q.fx.boom && 'ตูม'].filter(Boolean); if (a.length) o.push(`<i class="mk" style="left:${t0 + 1}px" title="เปิดท่อนด้วย${a.join('และ')}"></i>`); if (q.fx.riser) o.push(`<i class="mk up" style="left:${t1 - Math.min(26, cw)}px;width:${Math.min(26, cw) - 2}px" title="เสียงพุ่งขึ้นก่อนจบท่อน"></i>`); return o.join(''); };
  function vox() {
    const st = 60 / S.bpm / 4; if (!S.vocals.length) return `<button class="vadd" data-b="voice" style="left:4px">${ic('mic')}<span>อัดเสียงร้องใส่ตรงนี้</span></button>`; const ends = [-1, -1];
    const a = S.vocals.map((v, j) => { const b = E.vox[v.id], d = b ? b.buf.duration / st : 32; return {v, j, t: v.start, d, b}; }).sort((p, q) => p.t - q.t); for (const c of a) { c.y = c.t >= ends[0] - 2 ? 0 : 1; ends[c.y] = c.t + c.d; } const two = a.some(c => c.y);
    return a.map(c => { const sel = isSel({k: 'vx', id: c.v.id}), w = Math.max(18, px(c.d) - 1); return `<button class="bk vx${c.v.mute ? ' off' : ''}${sel ? ' sel' : ''}" data-b="vx" data-id="${c.v.id}" data-tr="vocal" style="left:${px(c.t).toFixed(1)}px;width:${w.toFixed(1)}px;--k:var(--vocal);${two ? `top:${c.y ? rh / 2 : 1}px;height:${rh / 2 - 1.5}px` : ''}" aria-label="เสียงร้อง ${esc(c.v.name)}"${sel ? ' aria-pressed="true"' : ''}>${c.b ? `<svg viewBox="0 0 160 20" preserveAspectRatio="none" aria-hidden="true"><path d="${[...c.b.pk].map((p, i) => `M${i} ${(10 - p * 9).toFixed(1)}v${Math.max(.6, p * 18).toFixed(1)}`).join('')}"/></svg>` : ''}${w < 44 ? '' : `<span>${esc(c.v.name)}</span>`}</button>`; }).join('');
  }
  function draw() {
    const b = $('#bd'); if (!b || drag) return; const k = [S.id, S.seed, S.key, S.mode, S.ext, S.kit, cw, rh, JSON.stringify(S.loops), JSON.stringify(S.inst), JSON.stringify(S.pat)].join(); if (k !== pk) { pk = k; pics.clear(); }
    N = total() / 64; if (!U.z) zoom(); G = S.sections.flatMap((q, si) => Array.from({length: q.bars / 4}, (_, a) => ({si, a, q}))); if (U.sel && !alive()) U.sel = null; const W = px(total()), solo = Object.values(S.mix).some(m => m.s), x = b.scrollLeft, y = b.scrollTop;
    b.innerHTML = `<div class="bdin" style="width:${Math.ceil(lw + W + 96)}px"><div class="rul"><button class="cor" data-b="zoom" title="ย่อขยาย" aria-label="ย่อขยายเส้นเวลา">${ic(U.z === 3 || (U.z === 2 && innerWidth <= 600) ? 'zout' : 'zin')}</button>${S.sections.map((q, i) => { const w = px(q.bars * 16); return `<button class="sh${isSel({k: 'se', id: q.id}) ? ' sel' : ''}" data-b="se" data-si="${i}" style="left:${(lw + px(at(i))).toFixed(1)}px;width:${(w - 1).toFixed(1)}px" aria-label="ท่อน${secN(i)} ${q.bars} ห้อง">${w > 26 ? `<span>${T.SEC[q.t]}</span>` : ''}${w > 74 ? `<small>${q.bars}</small>` : ''}</button>`; }).join('')}<button class="sh add" data-b="addSec" style="left:${lw + W + 6}px;width:84px">${ic('plus')}ท่อน</button></div>
      ${ROW.map(tr => { const m = S.mix[tr], off = m.m || (solo && !m.s); return `<div class="trk${off ? ' off' : ''}" data-tr="${tr}" style="--k:var(--${tr})"><button class="lb${isSel({k: 'tk', tr}) ? ' sel' : ''}" data-b="tk" data-tr="${tr}" aria-label="แถว${NM[tr]}${off ? ' ปิดอยู่' : ''}">${NM[tr]}</button><div class="ln2" data-tr="${tr}" style="width:${W}px">${tr === 'vocal' ? vox() : tr === 'sfx' ? S.sections.map((q, si) => marks(si, q) + clips(si, q)).join('') : S.sections.map((q, si) => runs(T.heard(q, tr)).map(r => block(si, tr, r, q)).join('')).join('')}${U.sel && U.sel.k === 'ce' && U.sel.tr === tr ? `<i class="cur" style="left:${px(at(U.sel.si)) + U.sel.a * cw}px;width:${cw}px"></i>` : ''}</div></div>`; }).join('')}
      ${S.sections.map((q, i) => i ? `<i class="sb" style="left:${(lw + px(at(i))).toFixed(1)}px"></i>` : '').join('')}<i id="bph"></i></div>`; b.scrollLeft = x; b.scrollTop = y; bar(); head();
  }
  const alive = () => { const s = U.sel; if (s.k === 'bk') { const q = S.sections.find(z => z.id === s.id); if (!q) return false; const r = runs(T.heard(q, s.tr)).find(r => r.a <= s.a && r.a + r.n > s.a); if (!r) return false; s.a = r.a; s.n = r.n; s.v = r.v; return true; } if (s.k === 'cl') { const q = S.sections.find(z => z.id === s.id); return !!(q && q.sx && q.sx[s.j]); } if (s.k === 'se') return S.sections.some(q => q.id === s.id); if (s.k === 'vx') return S.vocals.some(v => v.id === s.id); if (s.k === 'ce') return s.si < S.sections.length && s.a < S.sections[s.si].bars / 4; return true; };

  /* ---------- แถบคำสั่งของสิ่งที่เลือก ---------- */
  function bar() {
    const e = $('#bdbar'); if (!e) return; const s = U.sel, B = (a, i, t, x = '') => `<button data-b="${a}" ${x}>${i ? ic(i) : ''}<span>${t}</span></button>`; let h;
    if (s && s.k === 'bk') { const q = S.sections.find(z => z.id === s.id), same = S.sections.filter(z => z.t === q.t).length > 1; h = (same ? B('same', 'copy', 'ทุก' + T.SEC[q.t]) : '') + B('all', 'wide', 'ทั้งเพลง') + (T.base(s.v) ? B('fine', 't-mix', 'แก้เอง') : B('vary', 'dice', s.tr === 'lead' ? 'ทำนองใหม่' : 'แบบอื่น')) + B('del', 'bin', 'เอาออก'); }
    else if (s && s.k === 'cl') h = B('hearc', 'play', 'ฟัง') + `<div class="gn"><button data-b="gain" data-v="-1" aria-label="เบาลง">−</button><span>ดัง</span><button data-b="gain" data-v="1" aria-label="ดังขึ้น">+</button></div>` + B('same', 'copy', 'ทุก' + T.SEC[S.sections.find(z => z.id === s.id).t]) + B('del', 'bin', 'เอาออก');
    else if (s && s.k === 'se') { const q = S.sections.find(z => z.id === s.id); h = B('sePlay', 'play', 'ฟัง') + `<div class="gn"><button data-b="bars" data-v="-4" aria-label="สั้นลง 4 ห้อง">−</button><span>${q.bars} ห้อง</span><button data-b="bars" data-v="4" aria-label="ยาวขึ้น 4 ห้อง">+</button></div>` + B('dup', 'copy', 'ทำซ้ำ') + B('seMore', 't-mix', 'ตั้งค่า'); }
    else if (s && s.k === 'vx') { const v = S.vocals.find(z => z.id === s.id); h = B('voice', 'mic', 'แต่งเสียง') + B('vmute', v.mute ? 'play' : 'stop', v.mute ? 'เปิดเสียง' : 'ปิดเสียง') + B('del', 'bin', 'ลบ'); }
    else if (s && s.k === 'tk') { const m = S.mix[s.tr]; h = `<button data-a="mute" data-v="${s.tr}" aria-pressed="${!!m.m}">ปิด</button><button data-a="solo" data-v="${s.tr}" aria-pressed="${!!m.s}">เดี่ยว</button><input type="range" id="bv-${s.tr}" min="0" max="1" step=".01" value="${m.v}" data-r="vol" data-v="${s.tr}" aria-label="ความดัง${NM[s.tr]}" style="--c:var(--${s.tr});--v:${m.v * 100}%">${s.tr === 'vocal' ? '' : B('clear', 'bin', 'ล้างแถว')}`; }
    else if (U.arm) h = `<p><b>${esc(name(U.arm.v, U.arm.tr))}</b> แตะช่องในเพลงเพื่อวาง</p>${B('drop', 'x', 'พอ')}`;
    else if (s && s.k === 'ce') h = `<p>แตะเสียงข้างล่างเพื่อวางตรงนี้</p>${B('drop', 'x', 'พอ')}`;
    else h = `<p>${U.low ? 'แตะฟัง ลากไปวาง' : 'แตะเพื่อฟัง ลากขึ้นไปวาง' + (innerWidth > 600 ? ' ทุกเสียงเข้าคีย์และจังหวะเพลงให้เอง' : '')}</p>${B('menu', 'more', 'เพิ่มเติม', 'class="mo"')}`;
    e.className = s && s.k !== 'ce' ? 'on on-' + s.k : ''; e.innerHTML = h; lay();
  }
  /* แถบคำสั่งยาวเกินจอเล็ก: ซ่อนไอคอนก่อน */
  const lay = () => { const e = $('#bdbar'); e.classList.remove('tight'); if (e.scrollWidth > e.clientWidth + 1) e.classList.add('tight'); };

  /* ---------- ถาดเสียง ---------- */
  function tray() {
    const c = $('#bdcat'), t = $('#bdtiles'); if (!c) return; const old = c.scrollLeft; c.innerHTML = `<button class="fnd" data-b="find" aria-label="ค้นหาเสียงและดูทุกหมวด">${ic('find')}<span>ค้นหา</span></button>` + CATS().map(([k, n], i) => `${has && i === LIB.SND + 1 ? '<span class="dv">เสียงอื่น</span>' : ''}<button data-b="cat" data-v="${k}" aria-pressed="${U.cat === k}">${n}</button>`).join(''); c.scrollLeft = old;
    t.innerHTML = tiles(U.cat).map(tile).join(''); t.scrollLeft = U.tx[U.cat] || 0; t.scrollTop = U.tx[U.cat + 'y'] || 0; light();
  }
  function light() { $$('#bdtiles .tl').forEach(b => { b.classList.toggle('arm', !!U.arm && U.arm.v === b.dataset.v && U.arm.tr === b.dataset.tr); b.classList.toggle('hear', !!lit && lit.v === b.dataset.v && lit.tr === b.dataset.tr); b.classList.toggle('wait', !!lit && lit.wait && lit.v === b.dataset.v && lit.tr === b.dataset.tr); }); }
  const inView = (c, e) => { if (!e) return; const a = c.getBoundingClientRect(), b = e.getBoundingClientRect(); if (b.left < a.left + 8) c.scrollLeft -= a.left - b.left + 40; else if (b.right > a.right - 8) c.scrollLeft += b.right - a.right + 40; if (c.scrollHeight > c.clientHeight + 4) { if (b.top < a.top) c.scrollTop -= a.top - b.top + 8; else if (b.bottom > a.bottom) c.scrollTop += b.bottom - a.bottom + 8; } };
  /* แตะฟัง: หยุดอยู่ได้ฟังตัวเดียว เล่นเพลงอยู่ได้ฟังพร้อมเพลงโดยแทนแถวนั้นชั่วคราว */
  async function hear(v, tr) {
    if (lit && lit.v === v && lit.tr === tr && !lit.wait) { E.audStop(); lit = null; light(); return; }
    const me = lit = {v, tr, wait: !E.bank[T.lid(v).id] && !T.base(v)}; light(); const hv = U.sel && U.sel.k === 'ce' ? S.sections[U.sel.si].loop : T.base(v) ? v : 'A';
    try { await E.audition(v, tr, hv, () => { if (lit === me) { lit = null; light(); } }); if (lit === me) { lit.wait = false; light(); } } catch (e) { if (lit === me) { lit = null; light(); } api.toast('โหลดเสียงนี้ไม่สำเร็จ เช็กอินเทอร์เน็ตแล้วแตะอีกครั้ง'); }
  }

  /* ---------- แก้เพลง ---------- */
  function write(m) { /* m = [[เลขช่องทั้งเพลง, แถว, ค่า]] */ const by = new Map(); for (const [g, tr, v] of m) { const c = G[g]; if (!c) continue; const k = c.si + tr; if (!by.has(k)) by.set(k, {q: c.q, tr, l: []}); by.get(k).l.push([c.a, v]); } for (const q of new Set([...by.values()].map(x => x.q))) T.unbare(q); for (const {q, tr, l} of by.values()) { const a = T.cells(q, tr); for (const [i, v] of l) a[i] = v; T.setCells(q, tr, a); } T.keepPats(S); }
  const gi = (si, a) => G.findIndex(c => c.si === si && c.a === a);
  function commit(fn, k) { api.edit(fn); if (!E.ready(S)) E.ensure(S).then(m => { api.lack(m, E.P.on); E.changed(); }).catch(() => api.toast('โหลดเสียงไม่สำเร็จ เช็กอินเทอร์เน็ต')); if (k) api.mark(k); }
  function place(v, tr, si, a, o) {
    const q = S.sections[si]; if (tr === 'sfx') { commit(() => { (q.sx = q.sx || []).push({i: v, o, g: 1}); }, 'place'); U.sel = {k: 'cl', id: q.id, j: q.sx.length - 1}; }
    else { const n = q.bars / 4; commit(() => write(Array.from({length: n - a}, (_, i) => [gi(si, a + i), tr, v])), 'place'); U.sel = {k: 'bk', id: q.id, tr, a, n: n - a, v}; }
    U.arm = null; if (!E.P.on) api.cue(at(si) + (tr === 'sfx' ? Math.floor(o / 16) * 16 : a * 64)); light(); draw(); say(`วาง${name(v, tr)}ใน${secN(si)}แล้ว`);
  }
  let told = 0; const say = m => { const l = $('#bdlive'); if (l) l.textContent = m; if (!told && !E.P.on) { told = 1; api.toast('วางแล้ว กดปุ่มเล่นเพื่อฟังตรงนี้พร้อมทั้งเพลง', 3200); } };
  const act = {
    tile(v, b) { if (skip) return; const tr = b.dataset.tr; hear(v, tr); const s = U.sel;
      if (s && s.k === 'ce' && (T.base(v) ? s.tr === tr : true)) { const r = T.fits(v, s.tr) ? s.tr : tr; place(v, r, s.si, s.a, s.a * 64); return; }
      if (s && s.k === 'bk' && (T.base(v) ? s.tr === tr : T.fits(v, s.tr))) { const q = S.sections.find(z => z.id === s.id), si = S.sections.indexOf(q); if (s.v !== v) { commit(() => write(Array.from({length: s.n}, (_, i) => [gi(si, s.a + i), s.tr, v])), 'place'); s.v = v; } draw(); return; }
      U.sel = null; U.arm = {v, tr}; light(); draw(); },
    cat(v) { U.cat = v; tray(); inView($('#bdcat'), $(`#bdcat [data-v="${v}"]`)); }, drop() { U.arm = U.sel = null; E.audStop(); light(); draw(); },
    zoom() { const b = $('#bd'), mid = (b.scrollLeft + (b.clientWidth - lw) / 2) / cw, last = innerWidth <= 600 ? 2 : 3; U.z = U.z >= last ? 0 : U.z + 1; zoom(); if (cw === Z[0] && U.z) { U.z++; zoom(); } draw(); b.scrollLeft = U.sel && $('.sel', b) ? Math.max(0, $('.bk.sel,.sh.sel', b)?.offsetLeft - 40 || 0) : mid * cw - (b.clientWidth - lw) / 2; },
    bk(v, b) { if (skip) return; const q = S.sections[+b.dataset.si], s = {k: 'bk', id: q.id, tr: b.dataset.tr, a: +b.dataset.a, n: +b.dataset.n}; U.arm = null; U.sel = isSel({k: 'bk', id: s.id, tr: s.tr, a: s.a}) ? null : s; light(); draw(); },
    cl(v, b) { if (skip) return; const q = S.sections[+b.dataset.si], s = {k: 'cl', id: q.id, j: +b.dataset.j}; U.arm = null; U.sel = isSel(s) ? null : s; light(); draw(); },
    vx(v, b) { if (skip) return; const s = {k: 'vx', id: b.dataset.id}; U.arm = null; U.sel = isSel(s) ? null : s; light(); draw(); },
    se(v, b) { const s = {k: 'se', id: S.sections[+b.dataset.si].id}; U.arm = null; U.sel = isSel(s) ? null : s; light(); draw(); }, tk(v, b) { const s = {k: 'tk', tr: b.dataset.tr}; U.arm = null; U.sel = isSel(s) ? null : s; light(); draw(); },
    same() { const s = U.sel, q = S.sections.find(z => z.id === s.id), l = S.sections.filter(z => z.t === q.t && z !== q); if (s.k === 'cl') { const x = q.sx[s.j]; commit(() => { for (const z of l) if (x.o < z.bars * 16) (z.sx = z.sx || []).push({...x}); }); } else commit(() => { T.unbare(q); const a = T.cells(q, s.tr); for (const z of l) { T.unbare(z); T.setCells(z, s.tr, Array.from({length: z.bars / 4}, (_, i) => a[Math.min(i, a.length - 1)])); } T.keepPats(S); }); draw(); api.toast(l.length ? `ใส่ในทุก${T.SEC[q.t]}แล้ว` : `เพลงนี้มี${T.SEC[q.t]}ท่อนเดียว`); },
    all() { const s = U.sel; commit(() => write(G.map((c, i) => [i, s.tr, s.v]))); draw(); api.toast(`ใส่${name(s.v, s.tr)}ทั้งเพลงแล้ว`); },
    vary() { const s = U.sel, {id, n} = T.lid(s.v), v = id + '~' + (n + 1), si = S.sections.findIndex(z => z.id === s.id); commit(() => write(Array.from({length: s.n}, (_, i) => [gi(si, s.a + i), s.tr, v]))); s.v = v; draw(); lit = null; hear(v, s.tr); },
    fine() { const s = U.sel; api.fine({drums: 'beat', bass: 'beat', chords: 'chord', layer: 'chord', lead: 'lead'}[s.tr], s.v); },
    del() { const s = U.sel; if (s.k === 'vx') { api.voxDel(s.id); U.sel = null; draw(); return; } const q = S.sections.find(z => z.id === s.id), si = S.sections.indexOf(q); commit(() => { if (s.k === 'cl') { q.sx.splice(s.j, 1); if (!q.sx.length) delete q.sx; } else write(Array.from({length: s.n}, (_, i) => [gi(si, s.a + i), s.tr, ''])); }); U.sel = null; draw(); },
    clear() { const s = U.sel; commit(() => { if (s.tr === 'sfx') S.sections.forEach(q => { delete q.sx; }); else write(G.map((c, i) => [i, s.tr, ''])); }); draw(); api.toast(`ล้างแถว${NM[s.tr]}แล้ว กดเลิกทำเพื่อเอาคืน`); },
    hearc() { const s = U.sel, x = S.sections.find(z => z.id === s.id).sx[s.j]; lit = null; hear(x.i, 'sfx'); }, gain(v) { const s = U.sel, x = S.sections.find(z => z.id === s.id).sx[s.j]; commit(() => { x.g = Math.max(.15, Math.min(2, Math.round((x.g ?? 1) * (+v > 0 ? 1.25 : .8) * 100) / 100)); }); lit = null; hear(x.i, 'sfx'); },
    vmute() { api.voxMute(U.sel.id); draw(); }, voice() { const s = U.sel; api.voice(s && s.k === 'ce' ? S.sections[s.si].id : null); },
    sePlay() { api.play(at(S.sections.findIndex(q => q.id === U.sel.id))); }, bars(v) { const q = S.sections.find(z => z.id === U.sel.id), n = Math.max(4, Math.min(32, q.bars + +v)); if (n === q.bars) return; commit(() => T.setBars(q, n), 'sec'); draw(); }, dup() { api.dup(U.sel.id); draw(); }, seMore() { api.sec(U.sel.id); }, addSec(v, b) { setTimeout(() => api.addSec(b)); }, menu(v, b) { setTimeout(() => api.menu(b)); }, find() { finder(); },
    pickCat(v) { find.cat = v; find.q = ''; const i = $('#fq'); if (i) i.value = ''; found(); }, back() { find.cat = null; find.q = ''; const i = $('#fq'); if (i) i.value = ''; found(); }, fh(v, b) { hear(v, b.dataset.tr).then(() => fl()); fl(); },
    use(v, b) { const tr = b.dataset.tr, m = meta(v), c = m.f; dlgClose(); U.cat = c; tray(); inView($('#bdtiles'), $(`#bdtiles .tl[data-v="${v}"]`)); inView($('#bdcat'), $(`#bdcat [data-v="${c}"]`)); if (U.sel && U.sel.k === 'ce') { const s = U.sel; place(v, T.fits(v, s.tr) ? s.tr : tr, s.si, s.a, s.a * 64); return; } U.sel = null; U.arm = {v, tr}; light(); draw(); }
  };

  /* ---------- คลังเสียงทั้งหมด: หมวด + ค้นหา ---------- */
  const find = {q: '', cat: null}; let dlgClose = () => {}, idx = null;
  const norm = t => t.toLowerCase().replace(/[\s\-./()]+/g, '');
  function index() { if (idx) return idx; const f = Object.fromEntries(LIB.FAM); idx = []; const seen = new Set(); for (const [c] of LIB.FAM) for (const [tr, v] of tiles(c)) { if (seen.has(v)) continue; seen.add(v); const m = meta(v); idx.push({v, tr, m, t: norm(m.n + '|' + (m.q || '') + '|' + f[m.f] + '|' + (m.f2 ? f[m.f2] : ''))}); } return idx; }
  function finder() {
    find.q = ''; find.cat = null; dlgClose = api.open(`<div class="hd2"><h2 tabindex="-1" autofocus>คลังเสียง ${index().length} เสียง</h2><button class="ib" data-a="close" aria-label="ปิด">${ic('x')}</button></div><div class="fq"><label class="sr" for="fq">ค้นหาเสียง</label><input type="text" id="fq" autocomplete="off" placeholder="ค้นหา เช่น ระนาด ฝน แมว piano"></div><div id="fr"></div>`, 'lib'); $('#fq').oninput = e => { find.q = e.target.value; found(); }; found();
  }
  function found() {
    const r = $('#fr'); if (!r) return; const q = norm(find.q); if (!q && !find.cat) { const g = (a, h) => `<h3>${h}</h3><div class="fc">${a.map(([k, n]) => `<button data-b="pickCat" data-v="${k}"><b>${n}</b><small>${tiles(k).length} เสียง</small></button>`).join('')}</div>`; r.innerHTML = g(LIB.FAM.slice(0, LIB.SND), 'เครื่องดนตรี') + g(LIB.FAM.slice(LIB.SND), 'เสียงที่ไม่ใช่ดนตรี'); r.scrollTop = 0; return; }
    const l = q ? index().filter(x => x.t.includes(q)) : tiles(find.cat).map(([tr, v]) => ({v, tr, m: meta(v)}));
    r.innerHTML = `<div class="row fb"><button class="line" data-b="back">${ic('left')}ทุกหมวด</button><b>${q ? `เจอ ${l.length} เสียง` : LIB.FAM.find(f => f[0] === find.cat)[1]}</b></div>` + (l.length ? `<div class="fl">${l.map(x => `<div style="--k:var(--${x.tr})"><button class="fh" data-b="fh" data-v="${x.v}" data-tr="${x.tr}" aria-label="ฟัง ${esc(x.m.n)}">${ic('play')}<span><b>${esc(x.m.n)}</b><small>${NM[x.tr]}${x.m.sim ? ' เสียงจำลอง' : ''}</small></span></button><button data-b="use" data-v="${x.v}" data-tr="${x.tr}" aria-label="เลือก ${esc(x.m.n)} ไปวาง">วาง</button></div>`).join('')}</div>` : `<p class="empty">ไม่เจอ “${esc(find.q)}” ลองคำอื่น หรือพิมพ์เป็นภาษาอังกฤษ</p>`); r.scrollTop = 0; fl();
  }
  const fl = () => $$('#fr .fh').forEach(b => { const on = !!lit && lit.v === b.dataset.v; b.classList.toggle('hear', on); const u = $('use', b); if (u) u.setAttribute('href', on ? '#i-stop' : '#i-play'); });
  setInterval(() => { if ($('#fr .hear') && !lit) fl(); }, 250);

  /* ---------- ลากวาง ---------- */
  function hit(x, y) { const b = $('#bd'), r = b.getBoundingClientRect(); if (x < r.left || x > r.right || y < r.top - 6 || y > r.bottom + 4) return null; const X = x - r.left - lw + b.scrollLeft, Y = y - r.top - ru + b.scrollTop, t = Math.max(0, Math.min(total() - 1, X / cw * 64)); return {t, g: Math.max(0, Math.min(G.length - 1, Math.floor(X / cw))), tr: ROW[Math.max(0, Math.min(ROW.length - 1, Math.floor(Y / rh)))]}; }
  const snap = () => cw >= 64 ? 4 : cw >= 30 ? 16 : 32, secAt = t => { let a = 0; for (let i = 0; i < S.sections.length; i++) { const n = S.sections[i].bars * 16; if (t < a + n || i === S.sections.length - 1) return {si: i, o: Math.max(0, Math.min(n - 1, t - a))}; a += n; } };
  function land(h) { const z = $('#bd .lz') || (() => { const i = document.createElement('i'); i.className = 'lz'; $('#bd .bdin').append(i); return i; })(); if (!h) { z.hidden = true; $$('#bd .trk.to').forEach(e => e.classList.remove('to')); return; } z.hidden = false; z.style.cssText = `left:${lw + px(h.t)}px;width:${Math.max(6, px(h.d) - 1)}px;top:${ru + ROW.indexOf(h.tr) * rh}px;height:${rh}px;--k:var(--${h.tr})`; $$('#bd .trk').forEach(e => e.classList.toggle('to', e.dataset.tr === h.tr)); }
  function where() {
    const d = drag, h = hit(d.x, d.y - (d.touch && d.kind === 'tile' ? 30 : 0)); if (!h) return null;
    if (d.kind === 'tile') { const tr = !T.base(d.v) && T.fits(d.v, h.tr) ? h.tr : d.tr; if (tr === 'sfx') { const t = Math.round(h.t / snap() - .3) * snap(), {si, o} = secAt(Math.max(0, t)), q = S.sections[si], m = LIB.SFX[d.v]; return {tr, si, o, t: at(si) + o, d: m && m.a ? q.bars * 16 - o : durOf({i: d.v, o}, q)}; } const c = G[h.g], n = c.q.bars / 4; return {tr, si: c.si, a: c.a, t: h.g * 64, d: (n - c.a) * 64}; }
    if (d.kind === 'bk') { const tr = !T.base(d.s.v) && T.fits(d.s.v, h.tr) ? h.tr : d.s.tr, g = Math.max(0, Math.min(G.length - 1, d.g0 + Math.round((d.x + $('#bd').scrollLeft - d.x0 - d.sl) / cw))), n = Math.min(d.s.n, G.length - g); return {tr, g, n, t: g * 64, d: n * 64}; }
    if (d.kind === 'hl' || d.kind === 'hr') { const b = $('#bd'), e = d.g0 + d.s.n, g = Math.max(0, Math.min(G.length, Math.round((d.x - b.getBoundingClientRect().left - lw + b.scrollLeft) / cw))); return d.kind === 'hr' ? {tr: d.s.tr, g: d.g0, n: Math.max(1, g - d.g0), t: d.g0 * 64, d: Math.max(1, g - d.g0) * 64} : {tr: d.s.tr, g: Math.min(e - 1, g), n: e - Math.min(e - 1, g), t: Math.min(e - 1, g) * 64, d: (e - Math.min(e - 1, g)) * 64}; }
    const dt = (d.x + $('#bd').scrollLeft - d.x0 - d.sl) / cw * 64, sn = snap(); if (d.kind === 'cr') return {tr: 'sfx', t: d.t0, d: Math.max(sn, Math.round((d.len + dt) / sn) * sn)}; const t = Math.max(0, Math.min(total() - 1, Math.round((d.t0 + dt) / sn) * sn)); return {tr: d.kind === 'vx' ? 'vocal' : 'sfx', t, d: d.len};
  }
  function begin(d) { drag = d; d.on = 1; document.body.classList.add('dragging'); E.P.on || E.audStop(); lit = null; light(); if (d.kind === 'tile') { ghost = document.createElement('div'); ghost.className = 'gh'; ghost.style.setProperty('--k', `var(--${d.tr})`); ghost.textContent = name(d.v, d.tr); document.body.append(ghost); E.load(T.FX4.includes(d.v) ? 'fx' : /^(bt\d|st_|[AB]$)/.test(d.v) ? 'kits' : T.lid(d.v).id).catch(() => {}); } else if (d.el) d.el.classList.add('mv'); moved(); cancelAnimationFrame(raf); raf = requestAnimationFrame(edge); }
  function moved() { const d = drag; if (ghost) ghost.style.transform = `translate(${d.x}px,${d.y - (d.touch ? 34 : 0)}px) translate(-50%,-50%)`; d.to = where(); land(d.to); if (ghost) ghost.classList.toggle('no', !d.to); }
  /* ค้างนิ้วไว้ที่ขอบสักครู่ เส้นเวลาจะเลื่อนให้ */
  function edge(now) { if (!drag || !drag.on) return; const b = $('#bd'), r = b.getBoundingClientRect(), d = drag; if (d.y < r.top - 10 || d.y > r.bottom + 40) d.eg = 0; else { const v = d.x > r.right - 34 && d.x < r.right + 26 ? 7 : d.x < r.left + lw + 22 && d.x > r.left - 20 ? -7 : 0; if (!v) d.eg = 0; else if (!d.eg) d.eg = now; if (v && now - d.eg > 230) { const s = b.scrollLeft; b.scrollLeft += v; if (b.scrollLeft !== s) moved(); } } raf = requestAnimationFrame(edge); }
  function finish(ok) {
    const d = drag; drag = null; document.body.classList.remove('dragging'); if (ghost) { ghost.remove(); ghost = null; } if (d.el) d.el.classList.remove('mv'); land(null); skip = 1; setTimeout(() => { skip = 0; }, 60); const w = ok && d.to; if (!w) { draw(); return; }
    if (d.kind === 'tile') { place(d.v, w.tr, w.si, w.a, w.o); return; }
    if (d.kind === 'bk' || d.kind === 'hl' || d.kind === 'hr') { const v = d.s.v, same = w.g === d.g0 && w.n === d.s.n && w.tr === d.s.tr; if (!same) commit(() => write([...Array.from({length: d.s.n}, (_, i) => [d.g0 + i, d.s.tr, '']), ...Array.from({length: w.n}, (_, i) => [w.g + i, w.tr, v])]), 'move'); const c = G[w.g]; U.sel = {k: 'bk', id: c.q.id, tr: w.tr, a: c.a, n: w.n, v}; draw(); return; }
    if (d.kind === 'cr') { commit(() => { d.c.n = Math.min(w.d, d.q.bars * 16 - d.c.o); }, 'move'); draw(); return; }
    if (d.kind === 'cl') { const {si, o} = secAt(w.t), q = S.sections[si]; commit(() => { d.q.sx.splice(d.s.j, 1); if (!d.q.sx.length) delete d.q.sx; (q.sx = q.sx || []).push({...d.c, o}); }, 'move'); U.sel = {k: 'cl', id: q.id, j: q.sx.length - 1}; draw(); return; }
    api.voxMove(d.s.id, w.t); draw();
  }
  function down(e) {
    if (e.button || drag || !e.target.closest) return; const x = e.clientX, y = e.clientY, touch = e.pointerType !== 'mouse', t = e.target.closest('#bdtiles .tl'), h = e.target.closest('#bd .h'), b = e.target.closest('#bd .bk'); let d = null; if (e.target.closest('#bd')) busyTill = performance.now() + 5000;
    if (t) d = {kind: 'tile', v: t.dataset.v, tr: t.dataset.tr};
    else if (b && (!touch || b.classList.contains('sel'))) { const bd = $('#bd'); d = {el: b, sl: -0}; if (b.dataset.b === 'bk') { const q = S.sections[+b.dataset.si], a = +b.dataset.a; d.s = {id: q.id, tr: b.dataset.tr, a, n: +b.dataset.n, v: T.heard(q, b.dataset.tr)[a]}; d.g0 = gi(+b.dataset.si, a); d.kind = h ? (h.classList.contains('l') ? 'hl' : 'hr') : 'bk'; } else if (b.dataset.b === 'cl') { const si = +b.dataset.si, q = S.sections[si], c = q.sx[+b.dataset.j]; d.q = q; d.c = c; d.s = {j: +b.dataset.j}; d.t0 = at(si) + c.o; d.len = durOf(c, q); d.kind = h ? 'cr' : 'cl'; } else { const v = S.vocals.find(z => z.id === b.dataset.id), vb = E.vox[v.id]; d.s = {id: v.id}; d.t0 = v.start; d.len = vb ? vb.buf.duration / (60 / S.bpm / 4) : 32; d.kind = 'vx'; } d.sl = bd.scrollLeft; }
    if (!d) return; Object.assign(d, {x, y, x0: x, y0: y, id: e.pointerId, touch}); if (h || (touch && b)) { try { b.setPointerCapture(e.pointerId); } catch (z) {} }
    wait = d; clearTimeout(hold); if (t && touch) hold = setTimeout(() => { if (wait === d) { wait = null; begin(d); } }, 280);
  }
  let wait = null, hold = 0;
  function move(e) {
    if (drag && drag.id === e.pointerId) { drag.x = e.clientX; drag.y = e.clientY; moved(); return; } const d = wait; if (!d || d.id !== e.pointerId) return; d.x = e.clientX; d.y = e.clientY; const dx = Math.abs(d.x - d.x0), dy = Math.abs(d.y - d.y0);
    if (d.kind === 'tile' && d.touch) { /* แนวตั้งลากขึ้น แนวนอนลากไปทางซ้าย อีกทิศคือเลื่อนดูเสียง */ if (U.low ? d.x0 - d.x > 9 && dx > dy * .8 : d.y0 - d.y > 9 && dy > dx * .8) go(d); else if ((U.low ? dy : dx) > 12 || dx + dy > 18) { clearTimeout(hold); if ((U.low ? dy : dx) > 12) wait = null; } } else if (dx > 4 || dy > (d.kind === 'tile' ? 4 : 7)) go(d);
  }
  const go = d => { clearTimeout(hold); wait = null; begin(d); };
  const up = e => { if (wait && wait.id === e.pointerId) { wait = null; clearTimeout(hold); } if (drag && drag.id === e.pointerId) { drag.x = e.clientX || drag.x; drag.y = e.clientY || drag.y; moved(); finish(e.type === 'pointerup'); } };
  addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  document.addEventListener('touchmove', e => { if (drag) e.preventDefault(); }, {passive: false}); document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('#bdtiles,#bd')) e.preventDefault(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && drag) { finish(false); e.stopPropagation(); return; } const b = e.target.closest && e.target.closest('#bd .bk'); if (!b || !U.sel || !b.classList.contains('sel')) return; if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); act.del(); } else if (U.sel.k === 'bk' && /^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); const s = U.sel, si = S.sections.findIndex(q => q.id === s.id), g = gi(si, s.a), to = g + (e.key === 'ArrowLeft' ? -1 : 1); if (to < 0 || to + s.n > G.length) return; const v = s.v; commit(() => write([...Array.from({length: s.n}, (_, i) => [g + i, s.tr, '']), ...Array.from({length: s.n}, (_, i) => [to + i, s.tr, v])]), 'move'); const c = G[to]; U.sel = {k: 'bk', id: c.q.id, tr: s.tr, a: c.a, n: s.n, v}; draw(); $('#bd .bk.sel')?.focus(); } });

  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-b]'); if (b) { const f = act[b.dataset.b]; if (f) f(b.dataset.v, b); return; }
    const l = e.target.closest && e.target.closest('#bd .ln2'); if (!l || skip) return; const h = hit(e.clientX, e.clientY); if (!h) return; const c = G[h.g], tr = l.dataset.tr;
    if (U.arm) { const v = U.arm.v, r = !T.base(v) && T.fits(v, tr) ? tr : U.arm.tr, s = secAt(Math.floor(h.t / snap()) * snap()); if (r === 'sfx') place(v, r, s.si, 0, s.o); else place(v, r, c.si, c.a); return; }
    if (tr === 'vocal') { U.sel = null; api.voice(S.sections[c.si].id); return; } const n = {k: 'ce', si: c.si, a: c.a, tr}; U.sel = isSel(n) ? null : n; if (U.sel && has) { const want = {drums: 'beat', perc: 'perc', bass: 'bass', chords: 'key', lead: 'thai', layer: 'vox', sfx: 'nature'}[tr], cur = tiles(U.cat); if (!cur.some(([t, v]) => T.base(v) ? t === tr : T.fits(v, tr))) { U.cat = want; tray(); inView($('#bdcat'), $(`#bdcat [data-v="${want}"]`)); } } draw();
  });

  /* ---------- หัวเล่น ---------- */
  function head(p) { const h = $('#bph'); if (!h) return; if (p == null) p = api.pos(); const x = lw + px(p); h.style.transform = `translateX(${x.toFixed(1)}px)`; if (!E.P.on || drag || performance.now() < busyTill) return; const b = $('#bd'), a = x - b.scrollLeft; if (a > b.clientWidth - 24 || a < lw) b.scrollLeft = x - lw - 30; }
  const html = () => `<div class="bdp" id="bdp"><div id="bd" role="group" aria-label="เส้นเวลาของเพลง"></div><div id="bdbar" role="toolbar" aria-label="คำสั่ง"></div><div id="bdcat" role="group" aria-label="หมวดเสียง"></div><div id="bdtiles" role="group" aria-label="เสียงในหมวด"></div><p class="sr" id="bdlive" aria-live="polite"></p></div>`;
  function mount(a) {
    api = a; S = a.song(); size(); draw(); tray(); $('#bd').scrollLeft = U.sx; $('#bd').addEventListener('scroll', e => { U.sx = e.target.scrollLeft; }, {passive: true}); $('#bd').addEventListener('wheel', e => { busyTill = performance.now() + 4000; if (!e.shiftKey && Math.abs(e.deltaY) > Math.abs(e.deltaX) && $('#bd').scrollHeight <= $('#bd').clientHeight + 1) { $('#bd').scrollLeft += e.deltaY; e.preventDefault(); } }, {passive: false});
    $('#bdtiles').addEventListener('scroll', e => { U.tx[U.cat] = e.target.scrollLeft; U.tx[U.cat + 'y'] = e.target.scrollTop; }, {passive: true}); $('#bdcat').addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { $('#bdcat').scrollLeft += e.deltaY; e.preventDefault(); } }, {passive: false});
  }
  const refresh = s => { if (s) { if (S && s.id !== S.id) { U.sel = U.arm = null; U.sx = 0; } S = s; } if ($('#bd')) draw(); };
  return {html, mount, draw: refresh, size() { if ($('#bd')) { size(); draw(); } }, head, tiles, name, U, act, place, get dragging() { return !!drag; }, get lit() { return lit; }, hush() { lit = null; light(); fl(); }};
})();
