'use strict';
/* วิธีใช้แบบพาทำ: ส่องไฟที่ปุ่มจริงทีละปุ่ม ทำตามแล้วไปขั้นถัดไปเอง ปิดหรือข้ามได้ทุกเมื่อ
   ตัวนี้ไม่แตะเพลงเอง ทุกอย่างที่เปลี่ยนมาจากนิ้วของผู้ใช้ */
const Guide = (() => {
  /* tab, sub = หน้าที่ต้องเปิดก่อน   q = ปุ่มที่ส่องไฟ (q2 = ส่องรวมไปถึงชิ้นนี้)   h, t = หัวข้อกับคำบอก
     bar = ป้ายแบบแถบเตี้ยไว้เหนือจุดที่ส่อง ใช้กับขั้นที่ต้องลาก ป้ายจะได้ไม่บังทั้งต้นทางและปลายทาง
     ok = ทำขั้นนี้แล้วหรือยัง ถ้าไม่มีให้กด "ต่อไป" เอง   m = ค่าตอนเริ่มขั้นนั้นไว้เทียบ */
  const HOME = {h: 'เก็บเว็บไว้ที่หน้าจอโฮมก่อน', t: 'แตะปุ่มแชร์ของ Safari เลือก “เพิ่มไปยังหน้าจอโฮม” แล้วเปิดจากไอคอนนั้นทุกครั้ง เพลงที่ทำจะไม่หาย และได้เต็มจอ'};
  const STEPS = [
    {q: '#play', h: 'ฟังบีตก่อน', t: 'แตะปุ่มนี้ เว็บแต่งบีตตัวอย่างไว้ให้แล้ว', ok: a => a.on()},
    {tab: 'idea', q: '.styles', h: 'เลือกแนวที่ชอบ', t: 'ฟังไปด้วยแล้วแตะแนวไหนก็ได้ บีตเปลี่ยนทันที ยังไม่โดนกด “สุ่มบีตใหม่” ได้เรื่อยๆ', ok: (a, m) => a.song().seed !== m.seed},
    {q: '#tab-arr', h: 'ไปต่อเพลง', t: 'หน้านี้คือเพลงทั้งเพลงของคุณ ลากเสียงมาใส่เพิ่มได้', ok: a => a.tab() === 'arr'},
    {tab: 'arr', q: '#bdcat', q2: '#bdtiles', h: 'แตะเพื่อฟังเสียง', t: 'แถบบนคือหมวด แถบล่างคือเสียงในหมวดนั้น แตะเสียงไหนก็ได้เพื่อฟัง', ok: a => a.heard()},
    {tab: 'arr', q: '#bdp', bar: 1, h: 'ลากไปวางในเพลง', t: a => a.low() ? 'กดเสียงค้างแล้วลากไปทางซ้าย ปล่อยในแถวของมัน หรือแตะเสียงแล้วแตะช่องว่าง' : 'กดเสียงแล้วลากขึ้นไปปล่อยในแถวของมัน หรือแตะเสียงแล้วแตะช่องว่าง', ok: (a, m) => a.placed() > m.put},
    {q: '#tab-voice', h: 'ใส่เสียงตัวเอง', t: 'แตะ “ร้อง” เพื่อเขียนเนื้อและอัดเสียง', ok: a => a.tab() === 'voice'},
    {tab: 'voice', sub: 0, q: '#lyr', h: 'พิมพ์เนื้อเพลง', t: 'อยากพูดอะไรก็พิมพ์ บรรทัดละประโยค ไม่ต้องคล้องจองก็ได้ ยังไม่มีเนื้อก็กดต่อไป'},
    {tab: 'voice', sub: 1, q: '#rec', h: 'อัดเสียงร้อง', t: a => a.rec() ? 'กำลังอัด ร้องตามบีตได้เลย ร้องจบแล้วแตะ “หยุดอัด” ตรงนี้' : 'ใส่หูฟัง แตะ “อัดเสียง” รอเสียงนับแล้วร้องตามบีต ยังไม่พร้อมร้องก็ข้ามได้', ok: (a, m) => a.song().vocals.length > m.vox},
    {q: a => a.mode() === 'song' ? '#play' : '#mode [data-v="song"]', h: 'ฟังทั้งเพลง', t: a => a.mode() === 'song' ? 'แตะเล่น ฟังตั้งแต่ต้นจนจบ' : 'แตะ “ทั้งเพลง” จะได้ฟังตั้งแต่ต้นจนจบ', pre: a => a.rewind(), ok: a => a.on() && a.mode() === 'song'},
    {q: '.acts [data-a="export"]', h: 'เก็บเป็นไฟล์เพลง', t: 'แตะตรงนี้ เลือก MP3 กด “เริ่มทำไฟล์” แล้วกดบันทึก ส่งให้เพื่อนฟังได้เลย', ok: a => a.dialog()}
  ];
  /* หน้าไหนทำอะไร และปุ่มไอคอนด้านบนคืออะไร ใช้ในแผ่นวิธีใช้ */
  const PAGES = [['idea', 'เริ่มที่นี่ เลือกแนว สุ่มบีต หรือพิมพ์ไอเดีย'], ['arr', 'เพลงทั้งเพลง ลากเสียงจากทั่วโลกมาวาง ย้าย ยืด หรือเอาออก'], ['voice', 'พิมพ์เนื้อ อัดเสียง ใส่ออโต้จูน'], ['beat', 'แก้จังหวะทีละช่อง อยู่ในแก้ละเอียด'], ['chord', 'เปลี่ยนความรู้สึกของเพลง'], ['lead', 'แต่งทำนองใหม่ ฮัมใส่ หรือวาดเอง'], ['mix', 'ปรับความดังของแต่ละเสียง']];
  const TOP = [['undo', 'เลิกทำ กดพลาดแตะตรงนี้'], ['redo', 'เอาสิ่งที่เลิกทำกลับมา'], ['lib', 'เพลงของฉัน เปิดเพลงเก่าหรือเริ่มเพลงใหม่'], ['out', 'ส่งออก เก็บเพลงเป็นไฟล์ MP3']];

  const KEY = 'hongat.tour', $ = s => document.querySelector(s); let api = null, list = [], at = -1, m = null, box = null, tip = null, key = '', text = '', okAt = 0, moveTill = 0;
  const seen = () => { try { return localStorage.getItem(KEY); } catch (e) { return '1'; } }, note = () => { try { localStorage.setItem(KEY, '1'); } catch (e) {} };
  const val = f => typeof f === 'function' ? f(api) : f;

  function start(a) {
    stop(); api = a; note(); list = a.homeTip ? [HOME, ...STEPS] : STEPS;
    box = document.createElement('div'); box.id = 'spot'; tip = document.createElement('div'); tip.id = 'tip'; tip.setAttribute('role', 'region'); tip.setAttribute('aria-label', 'วิธีใช้ทีละขั้น'); tip.setAttribute('aria-live', 'polite');
    tip.onclick = e => { e.stopPropagation(); const b = e.target.closest('[data-g]'); if (!b) return; if (b.dataset.g === 'x') { stop(); api.quit(); } else step(at + (b.dataset.g === 'back' ? -1 : 1)); };
    document.body.append(box, tip); step(0); requestAnimationFrame(tick);
  }
  function stop() { if (!box) return; box.remove(); tip.remove(); box = tip = null; at = -1; if (api) api.ended(); }
  function step(i) {
    if (i >= list.length) return stop(); at = Math.max(0, i); const p = list[at]; okAt = 0; key = text = ''; moveTill = performance.now() + 320; box.classList.add('mv'); api.open(p.tab, p.sub); if (p.pre) p.pre(api); m = {seed: api.song().seed, vox: api.song().vocals.length, put: api.placed()};
    const el = $(val(p.q) || '#none'), v = $('#view'); if (el && v.contains(el)) { const r = el.getBoundingClientRect(), w = v.getBoundingClientRect(); if (r.top < w.top || r.top > w.bottom - 60) el.scrollIntoView({block: 'center'}); }
  }
  /* ถ้าผู้ใช้เปิดไปหน้าอื่นกลางคัน ให้ส่องทางกลับแทน */
  function target(p) {
    const q = val(p.q); if (!q) return {}; const el = $(q); if (el && el.getClientRects().length && (!p.tab || api.tab() === p.tab)) return {el};
    const back = p.tab && api.tab() === p.tab && p.sub != null ? $(`[data-a="sub"][data-v="${p.sub}"]`) : p.tab && ($('#tab-' + p.tab) || $('#tab-fine')); return {el: back, lost: 1};
  }
  function write(p, lost) {
    const need = p.ok && !lost, last = at === list.length - 1, t = lost ? 'แตะตรงนี้เพื่อกลับมาทำต่อ' : val(p.t), bar = p.bar && !lost, html = bar ? `<div><b><span>${at + 1} จาก ${list.length}</span>${p.h}</b><p>${t}</p></div><div class="tb"><button data-g="next">ข้าม</button><button data-g="x">ปิด</button></div>` : `<div class="th"><span>${at + 1} จาก ${list.length}</span><button data-g="x">ปิด</button></div><b>${p.h}</b><p>${t}</p><div class="tb">${at ? '<button data-g="back">ย้อนกลับ</button>' : ''}<button data-g="next" class="${need ? '' : 'go'}">${last ? 'จบ' : need ? 'ข้าม' : 'ต่อไป'}</button></div>`;
    if (html !== text) { text = html; tip.innerHTML = html; tip.className = bar ? 'bar' : ''; key = ''; }
  }
  function tick(now) {
    if (!box) return; requestAnimationFrame(tick); const p = list[at], {el, lost} = target(p); const cover = api.dialog(); box.hidden = tip.hidden = cover;
    if (!lost && p.ok && p.ok(api, m)) { if (!okAt) okAt = now; if (now - okAt > (cover ? 0 : 420)) { step(at + 1); return; } } else okAt = 0;
    if (cover) return; write(p, lost); if (now > moveTill) box.classList.remove('mv');
    let r = null; if (el) { const q = el.getBoundingClientRect(), v = $('#view'), w = v.contains(el) ? v.getBoundingClientRect() : {top: 0, bottom: innerHeight, left: 0, right: innerWidth}; r = {l: Math.max(q.left, w.left) - 6, t: Math.max(q.top, w.top) - 6, r: Math.min(q.right, w.right) + 6, b: Math.min(q.bottom, w.bottom) + 6}; if (r.b - r.t < 20) r = null; const e2 = r && !lost && p.q2 && $(p.q2); if (e2) { const z = e2.getBoundingClientRect(); r = {l: Math.min(r.l, Math.max(z.left, w.left) - 6), t: Math.min(r.t, Math.max(z.top, w.top) - 6), r: Math.max(r.r, Math.min(z.right, w.right) + 6), b: Math.max(r.b, Math.min(z.bottom, w.bottom) + 6)}; } }
    const k = (r ? [r.l, r.t, r.r, r.b].map(Math.round).join() : '-') + innerWidth + ',' + innerHeight; if (k === key) return; key = k;
    const W = tip.offsetWidth, Hh = tip.offsetHeight, G = 14; let x, y, side = '';
    if (!r) { box.style.cssText = `left:50%;top:-40px;width:0;height:0`; x = (innerWidth - W) / 2; y = innerHeight - Hh - 24; }
    else {
      box.style.cssText = `left:${r.l}px;top:${r.t}px;width:${r.r - r.l}px;height:${r.b - r.t}px;border-radius:${el.id === 'play' ? '50%' : '10px'}`; const cx = (r.l + r.r) / 2; x = Math.max(12, Math.min(innerWidth - W - 12, cx - W / 2));
      if (p.bar && !lost) { y = Math.max(8, r.t - G - Hh); side = r.t - G - Hh > 8 ? 'down' : ''; }
      else if (r.b + G + Hh < innerHeight - 8) { y = r.b + G; side = 'up'; } else if (r.t - G - Hh > 8) { y = r.t - G - Hh; side = 'down'; }
      else { /* จอแนวนอนเตี้ยเกินไป วางข้างๆ ปุ่มแทน */
        const cy = (r.t + r.b) / 2; y = Math.max(8, Math.min(innerHeight - Hh - 8, cy - Hh / 2)); if (r.l - G - W > 8) { x = r.l - G - W; side = 'left'; } else if (r.r + G + W < innerWidth - 8) { x = r.r + G; side = 'right'; } else y = innerHeight - Hh - 12;
        tip.style.setProperty('--ay', Math.max(18, Math.min(Hh - 18, cy - y)) + 'px');
      }
      tip.style.setProperty('--ax', Math.max(18, Math.min(W - 18, cx - x)) + 'px');
    }
    tip.dataset.side = side; tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }
  return {start, stop, seen, PAGES, TOP, STEPS, get on() { return !!box; }, get at() { return at; }};
})();
