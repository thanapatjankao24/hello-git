'use strict';
/* ตารางทำนอง: แตะเพื่อเพิ่ม แตะโน้ตเพื่อลบ ลากเพื่อย้าย ลากปลายเพื่อยืด หรือวาดเส้น */
const Roll = (() => {
  let cv, g, api, W = 0, H = 0, LAB = 38, rows = [], bars = 4, page = 0, drag = null, cur = {s: 0, r: 5}, mode = 'edit', path = null, col = {}, foc = false, prev = null;
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  function resolve(n) { const e = document.createElement('i'); e.style.color = 'var(' + n + ')'; document.body.appendChild(e); const c = getComputedStyle(e).color; e.remove(); return c; }
  function setRows() {
    const S = api.song(), L = T.STYLES[S.style].lead, N = api.notes().map(n => n.n), sm = W < 480, lo0 = Math.min(...N, L.lo + 1), hi0 = Math.max(...N, L.hi - (sm ? 4 : 2)); let lo = lo0; if (!sm) while (((lo - S.key) % 12 + 12) % 12 !== 0 && lo > lo0 - 5) lo--;
    let sc = T.scaleNotes(S, lo, Math.max(hi0, lo + (sm ? 16 : 24))); if (sc.length > 19) sc = T.scaleNotes(S, lo0, hi0); rows = sc.reverse(); // มือถือโชว์แถวน้อยลงให้นิ้วแตะง่าย
  }
  function mount(el, a) { cv = el; g = cv.getContext('2d'); api = a; col = {}; for (const k of ['--base', '--panel', '--raise', '--edge', '--lead', '--soft', '--ink', '--led']) col[k] = resolve(k); size(); cv.onpointerdown = down; cv.onpointermove = move; cv.onpointerup = up; cv.onpointercancel = () => { if (drag) { api.revert(); drag = null; } path = null; draw(); }; cv.onkeydown = key; cv.onfocus = () => { foc = cv.matches(':focus-visible'); draw(); }; cv.onblur = () => { foc = false; draw(); }; }
  const tint = () => { if (!cv || !cv.isConnected) return; col = {}; for (const k of ['--base', '--panel', '--raise', '--edge', '--lead', '--soft', '--ink', '--led']) col[k] = resolve(k); draw(); };
  function size() { if (!cv || !cv.isConnected) return; W = cv.clientWidth || cv.parentElement.clientWidth; setRows(); bars = W >= 620 ? 4 : W >= 430 ? 2 : 1; if (W >= 330 && W < 430) bars = 2; page = Math.min(page, 4 / bars - 1); const rh = Math.max(19, Math.min(W < 480 ? 38 : 26, api.height() / rows.length)); H = Math.round(rh * rows.length); const d = Math.min(3, devicePixelRatio || 1); cv.width = Math.round(W * d); cv.height = Math.round(H * d); cv.style.height = H + 'px'; g.setTransform(d, 0, 0, d, 0, 0); draw(); }
  const st0 = () => page * bars * 16, cw = () => (W - LAB) / (bars * 16), rh = () => H / rows.length, X = s => LAB + (s - st0()) * cw(), Y = n => rows.indexOf(n) * rh();
  function rr(x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }
  function draw(pos = null) {
    if (!cv || !g) return; const S = api.song(), L = api.loop(), a = st0(), n = bars * 16, c = cw(), h = rh(); g.clearRect(0, 0, W, H); g.fillStyle = col['--base']; g.fillRect(0, 0, W, H); const cp = L.chords.map(id => T.pcs(S, id, Math.max(S.ext, 0)));
    for (let b = 0; b < bars; b++) { const B = page * bars + b; rows.forEach((m, i) => { const on = cp[B].includes(m % 12); g.fillStyle = on ? col['--raise'] : col['--panel']; g.globalAlpha = on ? 1 : .5; for (let k = 0; k < 4; k++) g.fillRect(LAB + (b * 16 + k * 4) * c + .75, i * h + .75, c * 4 - 1.5, h - 1.5); }); } g.globalAlpha = 1;
    g.strokeStyle = col['--base']; g.lineWidth = 1; g.globalAlpha = .55; g.beginPath(); for (let s = 0; s <= n; s += 2) if (s % 4) { const x = Math.round(LAB + s * c) + .5; g.moveTo(x, 0); g.lineTo(x, H); } g.stroke(); g.globalAlpha = 1;
    g.fillStyle = col['--soft']; for (let b = 1; b < bars; b++) g.fillRect(LAB + b * 16 * c - .75, 0, 1.5, H);
    g.textBaseline = 'middle'; g.textAlign = 'left'; rows.forEach((m, i) => { const root = ((m - S.key) % 12 + 12) % 12 === 0; g.fillStyle = root ? '#fff' : col['--soft']; g.font = root ? '700 ' + (h > 21 ? 18 : 16) + "px 'Grenze Gotisch',Anuphan,serif" : '500 13px Anuphan,sans-serif'; g.globalAlpha = root ? 1 : .8; g.fillText(T.nn(S, m), 8, i * h + h / 2 + 1); }); g.globalAlpha = 1;
    const p = pos === null ? prev : pos; prev = pos; for (const x of api.notes()) { if (x.s >= a + n || x.s + x.l <= a) continue; const i = rows.indexOf(x.n); if (i < 0) continue; const x0 = Math.max(LAB, X(x.s)), x1 = Math.min(W, X(x.s + x.l)), hot = p !== null && p >= x.s && p < x.s + x.l; g.fillStyle = hot ? '#fff' : col['--lead']; g.globalAlpha = hot ? 1 : .55 + .45 * x.v; rr(x0 + 1.5, i * h + 2, Math.max(4, x1 - x0 - 3), h - 4, 3); g.fill(); g.globalAlpha = 1; if (x1 - x0 > 15) { g.fillStyle = col['--base']; g.fillRect(x1 - 6, i * h + h / 2 - 4, 1.8, 8); } }
    if (p !== null && p >= a && p < a + n) { g.fillStyle = '#fff'; g.fillRect(X(p) - 1, 0, 2, H); }
    if (foc) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(X(cur.s) + 1, cur.r * h + 1, c * 2 - 2, h - 2); }
    if (path && path.length > 1) { g.strokeStyle = '#fff'; g.lineWidth = 4; g.lineCap = g.lineJoin = 'round'; g.beginPath(); path.forEach((q, i) => i ? g.lineTo(q.px, q.py) : g.moveTo(q.px, q.py)); g.stroke(); }
  }
  const at = e => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; return {x, y, s: st0() + (x - LAB) / cw(), r: Math.max(0, Math.min(rows.length - 1, Math.floor(y / rh())))}; };
  const find = (p, touch) => { const L = api.notes().slice().reverse(), n = L.find(n => rows[p.r] === n.n && p.s >= n.s - .15 && p.s < n.s + n.l + .15); if (n || !touch) return n; /* นิ้วใหญ่กว่าแถว: แตะเฉียดโน้ตก็นับว่าโดน */ return L.map(n => { const dx = Math.max(0, n.s - p.s, p.s - n.s - n.l) * cw(), dy = Math.abs(Y(n.n) + rh() / 2 - p.y); return {n, d: Math.hypot(dx, dy), ok: dx < 8 && dy < rh() * 1.2}; }).filter(x => x.ok).sort((a, b) => a.d - b.d).map(x => x.n)[0]; };
  function down(e) {
    if (e.button) return; const p = at(e); try { cv.setPointerCapture(e.pointerId); } catch (x) {} if (p.x < LAB) { api.sound(rows[p.r]); return; }
    if (mode === 'draw') { path = [{px: p.x, py: p.y, x: p.s, y: 1 - p.y / H}]; return; }
    const n = find(p, e.pointerType === 'touch'); api.begin(); if (n) { const edge = X(n.s + n.l) - p.x < Math.max(9, Math.min(15, n.l * cw() * .3)) && n.l * cw() > 15; drag = {n, k: edge ? 'len' : 'move', x: p.x, y: p.y, s0: n.s, l0: n.l, ds: p.s - n.s, moved: false}; }
    else { const s = Math.min(63, Math.max(0, Math.floor(p.s / 2 + .001) * 2 + (cw() > 15 && p.s % 2 >= 1 ? 1 : 0))), nn = {s, l: Math.min(api.len(), 64 - s), n: rows[p.r], v: s % 8 === 0 ? .95 : .82}; api.notes().push(nn); drag = {n: nn, k: 'new', x: p.x, y: p.y, s0: s, l0: nn.l, moved: false}; api.sound(nn.n); draw(); }
  }
  function move(e) {
    const p = at(e); if (path) { const l = path[path.length - 1]; if (p.x > l.px + 2) { path.push({px: p.x, py: Math.max(0, Math.min(H, p.y)), x: p.s, y: 1 - Math.max(0, Math.min(H, p.y)) / H}); draw(); } return; }
    if (!drag) { if (e.pointerType === 'mouse') cv.style.cursor = p.x < LAB ? 'pointer' : mode === 'draw' ? 'crosshair' : find(p) ? 'grab' : 'crosshair'; return; } const d = drag, n = d.n; if (!d.moved && Math.hypot(p.x - d.x, p.y - d.y) < 6) return; d.moved = true;
    if (d.k === 'move') { const s = Math.max(0, Math.min(64 - n.l, Math.round(p.s - d.ds))), m = rows[p.r]; if (m !== n.n) { n.n = m; api.sound(m); } n.s = s; } else n.l = Math.max(1, Math.min(64 - n.s, Math.round(p.s - n.s + (d.k === 'new' ? .5 : 0)))); draw();
  }
  function up() {
    if (path) { const p = path; path = null; if (p.length > 3) api.contour(p, st0(), st0() + bars * 16, rows[rows.length - 1], rows[0]); draw(); return; } if (!drag) return; const d = drag; drag = null;
    if (d.k !== 'new' && !d.moved) { const a = api.notes(); a.splice(a.indexOf(d.n), 1); } api.notes().sort((a, b) => a.s - b.s); const a = api.notes(); for (let i = a.length - 1; i >= 0; i--) if (a[i] !== d.n && a[i].n === d.n.n && a[i].s < d.n.s + d.n.l && a[i].s + a[i].l > d.n.s && a.includes(d.n)) a.splice(i, 1); api.done(d.k); draw();
  }
  function key(e) { const k = e.key, m = {ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[k]; if (m) { cur.s = Math.max(0, Math.min(62, cur.s + m[0])); cur.r = Math.max(0, Math.min(rows.length - 1, cur.r + m[1])); page = Math.floor(cur.s / 16 / bars); foc = true; api.paged(); if (m[1]) api.sound(rows[cur.r]); draw(); e.preventDefault(); } else if (k === 'Enter' || k === 'Delete' || k === 'Backspace') { const a = api.notes(), i = a.findIndex(n => n.n === rows[cur.r] && cur.s >= n.s && cur.s < n.s + n.l); api.begin(); if (i >= 0) a.splice(i, 1); else if (k === 'Enter') { a.push({s: cur.s, l: Math.min(api.len(), 64 - cur.s), n: rows[cur.r], v: .85}); a.sort((x, y) => x.s - y.s); } api.done('key'); draw(); e.preventDefault(); } }
  return {mount, size, draw, tint, get bars() { return bars; }, get page() { return page; }, set page(p) { page = Math.max(0, Math.min(4 / bars - 1, p)); draw(); }, set mode(m) { mode = m; }, get mode() { return mode; }, follow(p) { const q = Math.floor(p / 16 / bars); if (q !== page && !drag && !path) { page = q; return true; } return false; }, busy: () => !!(drag || path), range: () => [rows[rows.length - 1], rows[0]]};
})();
