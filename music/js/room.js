'use strict';
/* ธีมห้องตามอารมณ์ของคนทำเพลง ไม่เกี่ยวกับอารมณ์ของเพลง เลือกแล้วเพลงไม่เปลี่ยน
   led, led2 = สีไฟสองข้างห้อง   base = สีมืดสุดของห้อง   wall = ไฟเข้มแค่ไหนบนผนัง (%)
   fx = บรรยากาศบนผนังใน FX   beat = แนวกับอารมณ์เพลงที่เข้ากัน ใช้เมื่อกดให้แต่งบีตตามอารมณ์เท่านั้น */
const Room = (() => {
  const LIST = {
    sad:    {n: 'เศร้า',      d: 'ฝนเกาะกระจก',   led: '#2c67f8', led2: '#18a5b8', base: '#040a17', wall: 42, fx: 'rain',   beat: ['emo', 'sad']},
    lonely: {n: 'เหงา',      d: 'ไฟถนนตีสาม',    led: '#4a49cf', led2: '#ff9a3d', base: '#070716', wall: 36, fx: 'lamps',  beat: ['melodic', 'lonely']},
    tired:  {n: 'เหนื่อย',     d: 'โคมไฟหรี่ๆ',     led: '#a5673a', led2: '#6b4f86', base: '#0d0808', wall: 27, fx: 'dim',    beat: ['lofi', 'lonely']},
    stress: {n: 'เครียด',     d: 'ป่าในหมอก',     led: '#2f9d62', led2: '#5d6fd0', base: '#040a08', wall: 33, fx: 'forest', beat: ['dark', 'dark']},
    angry:  {n: 'โกรธ',      d: 'สะเก็ดไฟ',      led: '#ff2212', led2: '#ff7a00', base: '#120201', wall: 46, fx: 'embers', beat: ['hard', 'angry']},
    dream:  {n: 'ใจลอย',     d: 'ฟ้าก่อนเช้า',     led: '#6fa8ff', led2: '#ffa3d2', base: '#0e1236', wall: 44, fx: 'sky',    beat: ['plugg', 'dream']},
    chill:  {n: 'ชิล',       d: 'ทะเลตอนเย็น',    led: '#12a99b', led2: '#f29a63', base: '#04100f', wall: 40, fx: 'sea',    beat: ['lofi', 'dream']},
    happy:  {n: 'มีความสุข',   d: 'แดดลอดใบไม้',   led: '#35c24a', led2: '#ffcf2e', base: '#06120a', wall: 43, fx: 'sun',    beat: ['dance', 'love']},
    love:   {n: 'มีความรัก',   d: 'กลีบกุหลาบ',     led: '#ff4f86', led2: '#ffae91', base: '#1c0611', wall: 42, fx: 'petals', beat: ['rnb', 'love']},
    flex:   {n: 'มั่นใจ',      d: 'ทองบนดำ',      led: '#d69a1c', led2: '#f6dc96', base: '#080706', wall: 17, fx: 'gold',   beat: ['melodic', 'flex']},
    hype:   {n: 'คึก',       d: 'นีออนสองสี',     led: '#ff17ae', led2: '#12cfff', base: '#0b0322', wall: 40, fx: 'beams',  beat: ['rage', 'hype']},
    auto:   {n: 'ตามเพลง', d: 'สีเปลี่ยนเอง'}
  };
  const R = (a, b) => a + Math.random() * (b - a), many = (n, f) => Array.from({length: Math.max(1, Math.round(n))}, f);
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), WH = [255, 255, 255];
  const mix = (a, b, p) => a.map((v, i) => Math.round(v * (1 - p) + b[i] * p)), css = (c, a = 1) => `rgba(${c.join(',')},${a})`;

  /* ก้อนแสงนุ่มๆ (puff) กับแผ่นแสงขอบเบลอ (disc) วาดเก็บไว้ครั้งเดียวแล้วใช้ซ้ำ */
  const kept = {};
  function sprite(c, hard) {
    const k = c.join() + (hard ? 'd' : ''); if (kept[k]) return kept[k];
    const b = document.createElement('canvas'); b.width = b.height = 128; const x = b.getContext('2d'), q = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [p, a] of hard ? [[0, .8], [.72, 1], [1, 0]] : [[0, 1], [.45, .5], [1, 0]]) q.addColorStop(p, css(c, a));
    x.fillStyle = q; x.fillRect(0, 0, 128, 128); return kept[k] = b;
  }
  const puff = (g, c, x, y, rx, ry, a) => { g.globalAlpha = a; g.drawImage(sprite(c), x - rx, y - ry, rx * 2, ry * 2); };
  const disc = (g, c, x, y, r, a) => { g.globalAlpha = a; g.drawImage(sprite(c, 1), x - r, y - r, r * 2, r * 2); };

  /* แต่ละบรรยากาศ: init สร้างชิ้นส่วนตามขนาดผนัง, draw วาดหนึ่งภาพ (dt = วินาทีที่ผ่านไป, k = แรงกระเดื่อง 0-1) */
  const FX = {
    rain: {
      init(s) { s.p = many(s.W * s.H / 1500, () => ({x: R(-40, s.W), y: R(-s.H, s.H), l: R(9, 24), v: R(250, 420), a: R(.1, .3)})); s.q = many(s.W / 13, () => ({x: R(0, s.W), y: R(0, s.H), r: R(.9, 2.3), v: Math.random() < .25 ? R(3, 11) : 0})); },
      draw(s, dt) {
        const {g, W, H} = s; g.strokeStyle = g.fillStyle = css(mix(s.c2, WH, .7)); g.lineWidth = 1.2;
        for (const p of s.p) { p.y += p.v * dt; p.x += p.v * dt * .13; if (p.y > H + 20) { p.y = R(-60, -10); p.x = R(-40, W); } g.globalAlpha = p.a; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + p.l * .13, p.y + p.l); g.stroke(); }
        for (const q of s.q) { q.y += q.v * dt; if (q.y > H + 4) { q.y = -4; q.x = R(0, W); } g.globalAlpha = .3; g.beginPath(); g.arc(q.x, q.y, q.r, 0, 7); g.fill(); if (q.v) { g.globalAlpha = .1; g.fillRect(q.x - q.r * .5, q.y - 15, q.r, 15); } }
      }
    },
    lamps: {
      init(s) { const n = Math.max(5, Math.round(s.W / 72)); s.p = many(n, (_, i) => { const u = i / (n - 1); return {x: s.W * (.04 + .94 * u) + R(-9, 9), y: s.H * (.62 - .4 * u) + R(-7, 7), r: (9 + 30 * u + R(-3, 4)) * s.z, f: R(0, 9), w: R(.5, 1.5)}; }); s.car = -1; },
      draw(s, dt) {
        const {g, W, H, z} = s;
        for (const p of s.p) { const b = .82 + .18 * Math.sin(s.t * p.w + p.f); puff(g, s.c2, p.x, p.y, p.r * 2.1, p.r * 2.1, .34 * b); puff(g, mix(s.c2, WH, .6), p.x, p.y, p.r * .5, p.r * .5, .75 * b); }
        s.car += dt * .13; if (s.car > 1.8) s.car = -.35; const x = W * (1 - s.car); puff(g, WH, x, H * .84, 120 * z, 24 * z, .17); puff(g, WH, x - 14 * z, H * .84, 13 * z, 7 * z, .4); puff(g, WH, x + 10 * z, H * .84, 13 * z, 7 * z, .4);
      }
    },
    dim: {
      init(s) { s.p = many(s.W / 13, () => ({x: R(0, s.W), y: R(0, s.H), r: R(.6, 1.6), v: R(1.5, 6), f: R(0, 7), w: R(.2, .6)})); },
      draw(s, dt) {
        /* โคมหายใจช้าๆ รอบละ 8 วินาที ฝุ่นลอยเห็นเฉพาะใกล้แสง */
        const {g, W, H, z} = s, b = .5 - .5 * Math.cos(s.t * .785), x = W * .8, y = H * .34, rx = Math.max(W * .36, 130 * z), w = mix(s.c1, [255, 214, 160], .62);
        puff(g, s.c1, x, y, rx, H * 1.05, .5 + .28 * b); puff(g, w, x, y, 64 * z, 58 * z, .4 + .3 * b); g.fillStyle = css(w);
        for (const p of s.p) { p.y -= p.v * dt; p.x += Math.sin(s.t * p.w + p.f) * 4 * dt; if (p.y < -3) { p.y = H + 3; p.x = R(0, W); } const u = Math.max(0, 1 - Math.hypot((p.x - x) / rx, (p.y - y) / H)); if (!u) continue; g.globalAlpha = u * (.55 + .35 * b); g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); }
      }
    },
    forest: {
      soft: 1.25, // ฉากหมอกไม่ต้องคมมาก วาดหยาบลงให้เบาเครื่อง
      init(s) {
        const row = (step, lo, hi) => { const p = new Path2D(); for (let x = -step; x < s.W + step; x += step * R(.6, 1.25)) { const h = s.H * R(lo, hi), w = h * R(.17, .23), y0 = s.H + 2; p.moveTo(x, y0 - h); for (let i = 1; i <= 4; i++) { const y = y0 - h + h * i / 4.3; p.lineTo(x + w * i / 4, y); if (i < 4) p.lineTo(x + w * i / 7, y - h * .02); } p.lineTo(x + w, y0); p.lineTo(x - w, y0); for (let i = 4; i >= 1; i--) { const y = y0 - h + h * i / 4.3; if (i < 4) p.lineTo(x - w * i / 7, y - h * .02); p.lineTo(x - w * i / 4, y); } p.closePath(); } return p; };
        /* แนวต้นไม้วาดเป็นภาพครั้งเดียว ทุกเฟรมขยับแค่หมอก เครื่องเก่าจะได้ไม่หน่วง */
        const still = (p, c, a) => { const b = document.createElement('canvas'), d = Math.min(1.25, devicePixelRatio || 1), x = b.getContext('2d'); b.width = Math.ceil(s.W * d); b.height = Math.ceil(s.H * d); x.scale(d, d); x.globalAlpha = a; x.fillStyle = css(c); x.fill(p); return b; };
        s.far = still(row(24 * s.z, .42, .74), mix(s.b, s.c1, .34), .5); s.near = still(row(46 * s.z, .5, .98), mix(s.b, s.c1, .12), .62);
        s.p = many(8, (_, i) => ({x: R(0, s.W), y: s.H * (i % 2 ? R(.35, .6) : R(.72, 1)), r: R(.26, .5) * Math.max(s.W, 320 * s.z), v: R(5, 15) * (i % 4 < 2 ? 1 : -1), f: R(0, 7), c: i % 4 === 3, n: !(i % 2)}));
      },
      draw(s, dt) {
        const {g, W, H, z} = s, trees = b => { g.globalAlpha = 1; g.drawImage(b, 0, 0, W, H); }, fog = near => { for (const p of s.p) if (p.n === near) puff(g, p.c ? mix(s.c2, WH, .3) : mix(s.c1, WH, .45), p.x, p.y + Math.sin(s.t * .3 + p.f) * 7 * z, p.r, p.r * .24, .24 + .07 * Math.sin(s.t * .5 + p.f)); };
        for (const p of s.p) { p.x += p.v * z * dt; if (p.x > W + p.r) p.x = -p.r; if (p.x < -p.r) p.x = W + p.r; }
        trees(s.far); fog(false); trees(s.near); fog(true);
      }
    },
    embers: {
      init(s) { s.p = many(s.W / 10, () => ({x: R(0, s.W), y: R(0, s.H), r: R(.8, 2.4), v: R(24, 86), f: R(0, 7), w: R(1, 3)})); },
      draw(s, dt, k) {
        const {g, W, H} = s; puff(g, s.c2, W * .5, H * 1.12, W * .62, H * .5, .3 + .2 * k);
        for (const p of s.p) { p.y -= p.v * dt * (1 + k * .8); p.x += Math.sin(s.t * p.w + p.f) * 14 * dt; if (p.y < -5) { p.y = H + R(2, 26); p.x = R(0, W); } const u = Math.max(0, Math.min(1, p.y / H)); g.globalAlpha = .16 + .74 * u; g.fillStyle = css(mix(s.c2, [255, 236, 170], u * .75)); g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); }
      }
    },
    sky: {
      init(s) { s.p = many(s.W / 11, () => ({x: R(0, s.W), y: R(0, s.H * .7), r: R(.5, 1.5), f: R(0, 7), w: R(.6, 2)})); s.q = many(Math.max(3, s.W / 150), () => ({x: R(0, s.W), y: s.H * R(.45, .98), w: R(80, 150) * s.z, v: R(3, 9)})); },
      draw(s, dt) {
        const {g, W, H} = s, c = mix(s.c2, WH, .62); puff(g, s.c2, W * .5, H * 1.08, W * .75, H * .66, .5); g.fillStyle = '#fff';
        for (const p of s.p) { g.globalAlpha = .35 + .5 * Math.abs(Math.sin(s.t * p.w * .5 + p.f)); g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); }
        for (const q of s.q) { q.x += q.v * dt; if (q.x > W + q.w) q.x = -q.w; puff(g, c, q.x, q.y, q.w, q.w * .17, .34); puff(g, c, q.x - q.w * .22, q.y - q.w * .07, q.w * .46, q.w * .16, .36); puff(g, c, q.x + q.w * .26, q.y - q.w * .04, q.w * .4, q.w * .13, .32); }
      }
    },
    sea: {
      init(s) { s.q = many(26, () => ({x: R(-1, 1), y: Math.random(), l: R(5, 17), f: R(0, 7), w: R(.7, 1.9)})); },
      draw(s) {
        /* พระอาทิตย์แตะขอบน้ำ คลื่นสามชั้น และแสงสะท้อนใต้ดวงอาทิตย์ */
        const {g, W, H, z} = s, y0 = H * .55, sx = W * .76, sun = mix(s.c2, [255, 240, 205], .5);
        puff(g, s.c2, sx, y0, Math.max(W * .4, 90 * z), H * .7, .62); g.save(); g.beginPath(); g.rect(0, 0, W, y0); g.clip(); disc(g, sun, sx, y0 + 3 * z, 27 * z, .85); g.restore();
        [[.0, .010, 2.2, .34, .5], [.17, .015, 3.4, -.46, .55], [.36, .020, 4.6, .6, .6]].forEach(([d, f, a, v, o], i) => { g.beginPath(); for (let x = 0; x <= W + 8; x += 8) { const y = y0 + d * H + (Math.sin(x * f / z + s.t * v) * a + Math.sin(x * f * 2.3 / z - s.t * v * 1.4 + i) * a * .5) * z; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.strokeStyle = css(mix(s.c1, WH, .62)); g.lineWidth = 1.2; g.globalAlpha = .5; g.stroke(); g.lineTo(W + 8, H + 2); g.lineTo(0, H + 2); g.fillStyle = css(mix(s.b, s.c1, .52 - i * .13)); g.globalAlpha = o; g.fill(); });
        g.fillStyle = css(sun); for (const q of s.q) { const u = q.y; g.globalAlpha = Math.max(0, Math.sin(s.t * q.w + q.f)) * (.75 - .45 * u); g.fillRect(sx + q.x * (12 + 46 * u) * z - q.l * z / 2, y0 + (5 + u * (H - y0 - 8)), q.l * z, 1.6); }
      }
    },
    sun: {
      init(s) { s.p = many(s.W / 14, () => ({x: R(-10, s.W + 10), y: R(-6, s.H + 6), r: R(6, 23) * s.z, f: R(0, 7), w: R(.25, .7), a: R(.12, .3)})); },
      draw(s) {
        /* แดดส่องลงมาเป็นลำ แล้วตกเป็นวงๆ บนผนัง ไหวตามลม */
        const {g, W, H, z} = s, c = mix(s.c2, WH, .45), sway = Math.sin(s.t * .55) * 9 * z;
        for (let i = 0; i < 4; i++) { const x = W * (.2 + i * .28) + sway * 1.5, w = (26 + i * 9) * z, q = g.createLinearGradient(x, 0, x - H * .5, H); q.addColorStop(0, css(c, .3)); q.addColorStop(1, css(c, 0)); g.globalAlpha = .6 + .3 * Math.sin(s.t * .4 + i * 2); g.fillStyle = q; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w, 0); g.lineTo(x + w * 1.7 - H * .6, H); g.lineTo(x - H * .6, H); g.fill(); }
        for (const p of s.p) disc(g, c, p.x + sway * p.r / (14 * z), p.y + Math.cos(s.t * p.w * .8 + p.f) * 3 * z, p.r, p.a * (.6 + .4 * Math.sin(s.t * p.w + p.f)));
      }
    },
    petals: {
      init(s) { s.p = many(s.W / 19, () => ({x: R(0, s.W), y: R(-20, s.H), r: R(4, 9), v: R(9, 25), f: R(0, 7), w: R(.4, 1.1), a: R(.35, .75), z: Math.random() < .5})); },
      draw(s, dt) {
        const {g, W, H} = s; puff(g, s.c2, W * .86, H * .05, W * .3, H * .75, .3);
        for (const p of s.p) { p.y += p.v * dt; p.x += Math.sin(s.t * p.w + p.f) * 11 * dt + 4 * dt; if (p.y > H + 10) { p.y = -10; p.x = R(-20, W); } g.save(); g.translate(p.x, p.y); g.rotate(s.t * p.w * .7 + p.f); g.scale(.55 + .45 * Math.abs(Math.sin(s.t * p.w + p.f)), 1); g.globalAlpha = p.a; g.fillStyle = css(p.z ? mix(s.c1, WH, .28) : s.c2); const q = p.r; g.beginPath(); g.moveTo(0, q); g.bezierCurveTo(q * 1.15, q * .3, q * .95, -q * .95, q * .3, -q * .95); g.quadraticCurveTo(0, -q * .5, -q * .3, -q * .95); g.bezierCurveTo(-q * .95, -q * .95, -q * 1.15, q * .3, 0, q); g.fill(); g.restore(); }
      }
    },
    gold: {
      init(s) { s.p = many(s.W / 9, () => ({x: R(0, s.W), y: R(0, s.H), r: R(1.6, 5.2), f: R(0, 7), w: R(.7, 2.1)})); },
      draw(s) {
        const {g, W, H} = s, x = ((s.t / 7) % 1.5 - .25) * W, q = g.createLinearGradient(x - 74, 0, x + 74, 36); q.addColorStop(0, css(s.c2, 0)); q.addColorStop(.5, css(s.c2, .3)); q.addColorStop(1, css(s.c2, 0)); g.globalAlpha = 1; g.fillStyle = q; g.fillRect(0, 0, W, H); g.fillStyle = css(mix(s.c2, WH, .45));
        for (const p of s.p) { const a = Math.sin(s.t * p.w + p.f); if (a < .1) continue; const r = p.r * a; g.globalAlpha = a * .8; g.beginPath(); g.moveTo(p.x, p.y - r); g.quadraticCurveTo(p.x, p.y, p.x + r, p.y); g.quadraticCurveTo(p.x, p.y, p.x, p.y + r); g.quadraticCurveTo(p.x, p.y, p.x - r, p.y); g.quadraticCurveTo(p.x, p.y, p.x, p.y - r); g.fill(); }
      }
    },
    beams: {
      init(s) { s.p = many(8, (_, i) => ({u: i / 7, f: R(0, 7), w: R(.35, .8), c: i % 2})); },
      draw(s, dt, k) {
        const {g, W, H} = s, L = Math.hypot(W, H);
        for (const p of s.p) { const x = W * (p.c ? 1 - p.u * .34 : p.u * .34), a = Math.sin(s.t * p.w + p.f) * .8 + (p.c ? -.75 : .75), c = p.c ? s.c2 : s.c1, ex = x + Math.sin(a) * L, ey = Math.cos(a) * L, q = g.createLinearGradient(x, 0, ex, ey); q.addColorStop(0, css(mix(c, WH, .35), .55)); q.addColorStop(.75, css(c, 0)); g.globalAlpha = .5 + .3 * k; g.fillStyle = q; g.beginPath(); g.moveTo(x - 1, -2); g.lineTo(ex - 13, ey); g.lineTo(ex + 13, ey); g.lineTo(x + 1, -2); g.fill(); }
      }
    }
  };
  /* z = ย่อส่วนชิ้นใหญ่ๆ ในภาพตัวอย่าง ให้เห็นทั้งฉาก */
  const start = (g, W, H, th, z = 1) => { const s = {g, W, H, z, t: R(20, 60), c1: rgb(th.led), c2: rgb(th.led2), b: rgb(th.base)}; FX[th.fx].init(s); return s; };

  /* ภาพตัวอย่างในหน้าเลือกอารมณ์: ผนังห้องของธีมนั้นย่อส่วน */
  function thumb(cv, id, leds) {
    const W = cv.clientWidth || 118, H = cv.clientHeight || 74, d = Math.min(2, devicePixelRatio || 1), g = cv.getContext('2d'), th = LIST[id]; cv.width = Math.round(W * d); cv.height = Math.round(H * d); g.setTransform(d, 0, 0, d, 0, 0);
    if (!th.fx) { leds.forEach((c, i) => { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, css(mix(rgb(c), [20, 4, 10], .15))); q.addColorStop(1, css(mix(rgb(c), [20, 4, 10], .78))); g.fillStyle = q; g.fillRect(i * W / leds.length, 0, W / leds.length + 1, H); }); return; }
    const b = rgb(th.base), p = th.wall / 100, q = g.createLinearGradient(0, 0, W, H * .4); q.addColorStop(0, css(mix(b, rgb(th.led), p))); q.addColorStop(1, css(mix(b, rgb(th.led2), p))); g.fillStyle = q; g.fillRect(0, 0, W, H);
    puff(g, rgb(th.led), W * .22, -H * .15, W * .6, H * .8, .45); puff(g, rgb(th.led2), W * .78, -H * .15, W * .6, H * .8, .45); const s = start(g, W, H, th, .5); s.car = .45; FX[th.fx].draw(s, .001, 0);
    const l = g.createLinearGradient(0, 0, W, 0); l.addColorStop(0, th.led); l.addColorStop(1, th.led2); g.globalAlpha = 1; g.fillStyle = l; g.fillRect(0, 0, W, 3);
  }

  /* จำไว้ในเครื่องนี้: ธีมที่เลือก, วันที่ถามล่าสุด, และจะให้ถามใหม่ทุกวันไหม */
  const KEY = 'hongat.theme', today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  let mem = {id: 'auto', day: '', ask: 1}, keeps = true;
  const keep = o => { Object.assign(mem, o); try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { keeps = false; } };
  function recall() { try { const m = JSON.parse(localStorage.getItem(KEY)); if (m) mem = {id: LIST[m.id] ? m.id : 'auto', day: String(m.day || ''), ask: m.ask ? 1 : 0}; localStorage.setItem(KEY + '.t', '1'); localStorage.removeItem(KEY + '.t'); } catch (e) { keeps = false; } }

  /* บรรยากาศบนผนังจริง: ขยับตอนเพลงเล่น กับอีกไม่กี่วินาทีหลังแตะ จะได้ไม่กินแบต */
  const calm = matchMedia('(prefers-reduced-motion: reduce)'); let cv = null, s = null, last = 0, until = 0, k = 0, live = () => false;
  function size() {
    cv = cv || document.getElementById('fx'); if (!cv) return; const th = LIST[mem.id], W = cv.clientWidth, H = cv.clientHeight, d = Math.min(th.fx && FX[th.fx].soft || 2, devicePixelRatio || 1); if (s && s.id === mem.id && s.W === W && s.H === H) return;
    const g = cv.getContext('2d'); cv.width = Math.round(W * d); cv.height = Math.round(H * d); s = null; if (!th.fx || !W || !H) return; g.setTransform(d, 0, 0, d, 0, 0); s = start(g, W, H, th); s.id = mem.id; paint(.001);
  }
  function paint(dt) { s.t += dt; s.g.globalAlpha = 1; s.g.clearRect(0, 0, s.W, s.H); FX[LIST[mem.id].fx].draw(s, dt, k); }
  function loop(now) { requestAnimationFrame(loop); if (!s || document.hidden || calm.matches || now - last < 30 || !(live() || now < until)) return; const dt = Math.min(.06, (now - last) / 1000); last = now; paint(dt); }
  const wake = (ms = 7000) => { until = performance.now() + ms; };
  function set(id) { keep({id: LIST[id] ? id : 'auto', day: today()}); size(); wake(); }
  function init(o) { live = o.live; recall(); size(); wake(); requestAnimationFrame(loop); addEventListener('pointerdown', () => wake(), {passive: true}); }
  return {
    LIST, set, init, size, thumb, beat(v) { k = v; },
    get id() { return mem.id; }, get theme() { return LIST[mem.id]; }, get asks() { return !!mem.ask; }, ask(v) { keep({ask: v ? 1 : 0}); }, seen() { keep({day: today()}); },
    /* วันแรกที่เข้ามาและวันใหม่ทุกวัน ให้ถามก่อนว่ารู้สึกยังไง ถ้าเครื่องจำค่าไม่ได้จะไม่ถาม ไม่งั้นจะโดนถามทุกครั้งที่เปิด */
    due: () => keeps && !!mem.ask && mem.day !== today()
  };
})();
