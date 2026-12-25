'use strict';
/* เก็บเพลง: ร่างล่าสุดในเบราว์เซอร์ + คลังเพลงส่วนตัวที่ตามไปทุกเครื่อง, และการคุยกับ Claude */
const St = (() => {
  const K = 'hongat.draft', KL = 'hongat.lib', cap = {db: null, user: null, dl: null, ai: null, uid: null}; const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  let lib = get(KL, {}), synced = false, on = () => {}, busy = false, col = null, rt = null; const q = new Map(), sent = {};
  const use = async n => { try { return window.claude && window.claude.use ? await window.claude.use(n) : null; } catch (e) { return null; } };
  const got = {}; const cp = (k, n) => got[k] = use(n).then(v => { cap[k] = v; if (k === 'ai' && v) on('cap'); return v; });
  cp('ai', 'sample'); cp('dl', 'downloads');
  const ready = (async () => {
    const [db, user] = await Promise.all([cp('db', 'db'), cp('user', 'user')]); if (!db || !user) return; try { cap.uid = await user.id(); } catch (e) {} if (!cap.uid) return; const tm = setTimeout(() => on('off'), 10000);
    try { col = db.collection('data/users/' + cap.uid); col.onSnapshot(s => { if (!s.metadata.fromCache) { clearTimeout(tm); merge(s); } }, () => { clearTimeout(tm); synced = false; on('off'); }); } catch (e) { clearTimeout(tm); col = null; }
  })();
  /* รวมคลังในเครื่องกับคลังในบัญชี: เวอร์ชันที่แก้ล่าสุดชนะ */
  function merge(s) {
    const first = !synced, seen = {}; synced = true;
    for (const d of s.docs) { const v = d.data(); if (!v || !v.song) continue; seen[d.id] = 1; sent[d.id] = v.updated; const l = lib[d.id]; if (!l || (l.updated || 0) < (v.updated || 0)) lib[d.id] = JSON.parse(JSON.stringify(v.song)); else if (first && (l.updated || 0) > (v.updated || 0)) q.set(d.id, l); }
    for (const id in lib) { if (seen[id]) lib[id]._c = 1; else if (lib[id]._c) delete lib[id]; else if (first) q.set(id, lib[id]); } put(KL, lib); on('lib'); if (first) on('sync'); drain();
  }
  function push(s) { if (sent[s.id] === s.updated) { on('saved'); return; } q.set(s.id, s); drain(); }
  async function drain() { if (busy || !col || !synced || !q.size) return; busy = true; clearTimeout(rt); while (q.size) { const [id, s] = q.entries().next().value; q.delete(id); on('saving'); try { const {_c, ...x} = s; await col.doc(id).set({title: s.title || '', updated: s.updated || Date.now(), song: x}); sent[id] = s.updated; if (lib[id]) lib[id]._c = 1; on('saved'); } catch (e) { if (!q.has(id)) q.set(id, s); on('off'); rt = setTimeout(drain, 20000); break; } } busy = false; }
  let t1, t2, pend; function save(S, dirty, ui) { clearTimeout(t1); t1 = setTimeout(() => put(K, {song: S, dirty, ui}), 250); if (!dirty) return; clearTimeout(t2); pend = S.id; t2 = setTimeout(() => { const ok = keep(S); if (col) push(lib[S.id]); else on(ok ? 'local' : 'none'); }, 1800); }
  const keep = S => { const c = lib[S.id] && lib[S.id]._c; lib[S.id] = JSON.parse(JSON.stringify(S)); if (c) lib[S.id]._c = 1; const ok = put(KL, lib); on('lib'); return ok; };
  function flush(S, dirty, ui) { clearTimeout(t1); put(K, {song: S, dirty, ui}); if (dirty) { clearTimeout(t2); keep(S); if (col) push(lib[S.id]); } }
  async function remove(id) { const vs = (lib[id] && lib[id].vocals) || []; delete lib[id]; delete sent[id]; q.delete(id); if (pend === id) clearTimeout(t2); put(KL, lib); on('lib'); const used = new Set(Object.values(lib).flatMap(x => (x.vocals || []).map(v => v.id))); for (const v of vs) if (!used.has(v.id)) V.del(v.id); if (col) try { await col.doc(id).delete(); } catch (e) {} }
  const list = () => Object.values(lib).sort((a, b) => (b.updated || 0) - (a.updated || 0));
  /* บันทึกไฟล์ลงเครื่อง */
  const solo = !(window.claude && window.claude.use) && window.top === window.self; // เปิดเป็นเว็บธรรมดา ไม่ได้อยู่ในหน้าอาร์ติแฟกต์
  const canSave = () => solo ? Promise.resolve(true) : Promise.race([got.dl, new Promise(r => setTimeout(r, 2500))]).then(v => v !== null);
  if (solo) try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
  async function file(name, data) { const d = cap.dl || await Promise.race([got.dl, new Promise(r => setTimeout(r, 6000))]); if (d) return d.save({filename: name, data});
    /* เปิดนอกอาร์ติแฟกต์: ใช้หน้าต่างแชร์ของมือถือ หรือดาวน์โหลดแบบเว็บทั่วไป */
    try { const f = new File([data], name, {type: data.type || 'application/octet-stream'}); if (navigator.canShare && navigator.canShare({files: [f]}) && matchMedia('(pointer: coarse)').matches) { await navigator.share({files: [f]}); return {status: 'saved'}; } } catch (e) { if (e && e.name === 'AbortError') throw {code: 'declined'}; }
    const a = document.createElement('a'), u = URL.createObjectURL(data); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); return {status: 'tried'}; }
  const dlErr = e => ({declined: 'ยังไม่ได้บันทึก กดบันทึกอีกครั้งเมื่อพร้อม', rate_limited: 'มีหน้าต่างบันทึกเปิดอยู่แล้ว รอสักครู่แล้วลองใหม่', too_large: 'ไฟล์ใหญ่เกินไป ลองเลือกแบบ MP3', host_unavailable: 'แอปนี้บันทึกไฟล์ไม่ได้ เปิดหน้านี้ในเบราว์เซอร์แล้วลองใหม่'}[e && e.code] || 'บันทึกไฟล์จากหน้านี้ไม่ได้ ลองเปิดในเบราว์เซอร์แล้วกดอีกครั้ง');
  const aiErr = e => ({not_granted: 'ยังไม่ได้อนุญาตให้หน้านี้ใช้ Claude', sampling_disabled: 'บัญชีนี้ใช้ Claude ในหน้านี้ไม่ได้', rate_limited: 'ใช้ Claude ถี่เกินไป พักสักครู่แล้วลองใหม่', refused: 'Claude ไม่ช่วยเรื่องนี้ ลองเปลี่ยนไอเดีย', cancelled: 'หยุดแล้ว', session_expired: 'ต้องเข้าสู่ระบบ Claude ใหม่ก่อน'}[e && e.code] || 'Claude ตอบไม่สำเร็จ ลองกดอีกครั้ง');
  const about = S => { const st = T.STYLES[S.style]; return `แนว ${st.n} (${st.d}) อารมณ์${T.MOODS[S.mood].n} ความเร็ว ${S.bpm} BPM คีย์ ${T.nn(S, S.key)}${S.mode === 'min' ? ' minor' : ' major'} คอร์ด ${S.loops.A.chords.map(c => T.chordName(S, c)).join(' ')}`; };
  async function compose(idea, lang) {
    const keys = T.ORDER.map(k => `${k} = ${T.STYLES[k].n}: ${T.STYLES[k].d} (แนวเดียวกับ ${T.STYLES[k].who}) ปกติ ${T.STYLES[k].bpm} BPM`).join('\n'), moods = Object.entries(T.MOODS).map(([k, v]) => `${k} (${v.n})`).join(', ');
    return cap.ai.json(`คุณคือโปรดิวเซอร์เพลงแทร็ป/อีโมแรป กำลังช่วยคนที่ไม่เคยทำเพลงมาก่อน อ่านไอเดียแล้ววางแผนเพลงให้หนึ่งเพลง\n\nไอเดีย:\n"""${idea.slice(0, 1200)}"""\n\nเลือก style จากรายการนี้เท่านั้น:\n${keys}\nmood: ${moods}\nถ้า mode เป็น min ใช้คอร์ดได้เฉพาะ i VI III VII iv v V bII ถ้าเป็น maj ใช้ได้เฉพาะ I vi IV V ii iii iv bVII\nภาษาเนื้อเพลง: ${lang}\n\nเขียนเนื้อเพลงใหม่ทั้งหมด ห้ามลอกเพลงที่มีอยู่ ใช้ภาพเฉพาะเจาะจงจากไอเดีย ไม่ใช้คำสำเร็จรูป แต่ละบรรทัดยาวประมาณ 7-13 พยางค์ ฮุกจำง่ายและมีประโยคที่ซ้ำ\n\nตอบเป็น JSON อย่างเดียว รูปแบบ:\n{"title":"ชื่อเพลงสั้นๆ","style":"emo","mood":"sad","mode":"min","key":0-11 (0=C),"bpm":148,"chords":["i","VI","III","VII"],"why":"หนึ่งประโยคว่าทำไมเลือกแบบนี้","hook":["8 บรรทัด"],"v1":["8 บรรทัด"],"v2":["8 บรรทัด"]}`, {cache: false});
  }
  async function lyric(S, part, cur, lang, ex, onText, signal) {
    return cap.ai(`ช่วยเขียนเนื้อเพลงท่อน${part}ให้คนที่เพิ่งเคยทำเพลงครั้งแรก\nเพลง: ${S.title || 'ยังไม่มีชื่อ'} ${about(S)}\nไอเดีย: ${(S.idea || 'ไม่ได้บอก').slice(0, 800)}\n${ex}\nที่เขียนไว้แล้วในท่อนนี้:\n${cur || '(ยังว่าง)'}\n\nภาษา: ${lang}\n${cur.trim() ? 'เขียนต่ออีก 4 บรรทัดให้เข้ากับที่มีอยู่' : 'เขียน 8 บรรทัด'} แต่ละบรรทัดประมาณ 7-13 พยางค์ มีสัมผัสท้ายบรรทัด ภาพเฉพาะเจาะจง ห้ามลอกเพลงที่มีอยู่ ตอบเฉพาะเนื้อเพลง บรรทัดละหนึ่งบาร์ ไม่ต้องมีหัวข้อหรือคำอธิบาย`, {cache: false, onText, signal});
  }
  async function ask(S, q, tab, onText, signal) {
    return cap.ai(`คุณคือครูสอนทำบีตที่ใจดี กำลังสอนคนที่เพิ่งใช้โปรแกรมทำเพลงเป็นครั้งแรก ตอบเป็นภาษาไทยสั้นๆ ไม่เกิน 5 บรรทัด บอกว่าต้องกดอะไรในเว็บนี้ ไม่ใช้ศัพท์ที่ไม่อธิบาย\n\nเว็บนี้มีหน้า: ไอเดีย (เลือกแนว อารมณ์ สุ่มบีต), ต่อเพลง (เส้นเวลาของทั้งเพลง แถวละเสียง: กลอง กระทบ เบส คอร์ด ทำนอง เสริม เสียงอื่น ร้อง คลังเสียงอยู่ข้างล่างแยกหมวดและค้นหาได้ แตะเสียงเพื่อฟัง ลากขึ้นไปวางเป็นบล็อก แตะบล็อกแล้วลากย้าย ดึงขอบให้ยาว หรือกดเอาออก แตะชื่อท่อนเพื่อเพิ่มห้อง ทำซ้ำ หรือตั้งค่าลูกส่ง แตะชื่อแถวเพื่อปิดหรือปรับความดัง), ร้อง (เนื้อเพลง อัดเสียง ออโต้จูน), แก้ละเอียด ซึ่งมีหน้าย่อย กลอง (ตารางกลอง + 808 มีแปรงรัว 2/3/4 และสไลด์) คอร์ด (4 ช่อง + ชุดสำเร็จรูป + ชั้นเสริม) ทำนอง (แตะเติมโน้ต ช่องสว่างคือโน้ตในคอร์ด, แต่งใหม่, ฮัม, วาดเส้น) มิกซ์ (ความดัง ความก้อง ความแตก) ปุ่มส่งออกอยู่มุมขวาบน\nตอนนี้อยู่หน้า: ${tab}\nเพลง: ${about(S)} เสียงคอร์ด ${T.INST[S.inst.chords].n} ทำนอง ${T.INST[S.inst.lead].n} เบส ${T.INST[S.inst.bass].n}\nโครงเพลง: ${S.sections.map(q => T.SEC[q.t] + q.bars + 'ห้อง[' + [...T.ROWS.map(k => [k, [...new Set(T.heard(q, k).filter(Boolean))].map(v => Board.name(v, k, S))]).filter(x => x[1].length).map(x => T.TRACKS[x[0]] + ' ' + x[1].join('+')), ...(q.sx && q.sx.length ? ['เสียงอื่น ' + [...new Set(q.sx.map(x => Board.name(x.i, 'sfx', S)))].join('+')] : [])].join(', ') + ']').join(' > ')}\nมิกซ์: ${Object.entries(S.mix).map(([k, m]) => T.TRACKS[k] + ' ' + Math.round(m.v * 100)).join(', ')}\n\nคำถาม: ${q.slice(0, 600)}`, {cache: false, onText, signal});
  }
  return {cap, solo, ready, save, flush, remove, list, get: id => lib[id], draft: () => get(K, null), file, canSave, dlErr, aiErr, compose, lyric, ask, set on(f) { on = f; }, get cloud() { return !!col && synced; }};
})();
