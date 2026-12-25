'use strict';
/* หน้าตาของแต่ละแท็บ */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const ic = n => `<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const LED = {emo:'#ff2d4f', melodic:'#ff7a2e', rage:'#ff1f9c', dark:'#7b5cff', plugg:'#ff86cc', rnb:'#c05cff', hard:'#ff3a12', rock:'#ffa61f', dance:'#17c49d', lofi:'#7aa2ff'};
const TABS = [['idea','ไอเดีย'],['arr','ต่อเพลง'],['voice','ร้อง'],['beat','กลอง'],['chord','คอร์ด'],['lead','ทำนอง'],['mix','มิกซ์']];
/* แถบล่างมีแค่ 4 หน้า หน้าที่เหลืออยู่ใต้ “แก้ละเอียด” */
const NAV = [['idea','ไอเดีย'],['arr','ต่อเพลง'],['voice','ร้อง'],['fine','แก้ละเอียด']], FINE = ['beat', 'chord', 'lead', 'mix'];
const fineNav = u => `<div class="seg wide fine" role="tablist" aria-label="แก้ละเอียด">${FINE.map(k => `<button role="tab" id="tab-${k}" aria-selected="${u.tab === k}" aria-pressed="${u.tab === k}" data-a="tab" data-v="${k}">${ic('t-' + k)}<span>${TABS.find(t => t[0] === k)[1]}</span></button>`).join('')}</div>`;
const LN = {hat:'ไฮแฮต', ohat:'แฮตเปิด', snare:'สแนร์', clap:'แคลป', perc:'ลูกเล่น', kick:'กระเดื่อง'};
const GL = {
  bpm:['BPM คือความเร็ว','จำนวนจังหวะใน 1 นาที แทร็ปมักอยู่ราว 130-160 แต่ฟังแล้วไม่รีบ เพราะสแนร์ลงแค่ครั้งเดียวต่อห้อง'],
  key:['คีย์คือโน้ตบ้านของเพลง','ร้องสูงไปหรือต่ำไปให้เลื่อนคีย์ คอร์ด เบส และทำนองจะขยับตามทั้งหมด'],
  loop:['ลูป','ท่อนสั้น 4 ห้องที่เล่นวน ลูป A ไว้ทำฮุก (แน่น) ลูป B ไว้ทำท่อนแรป (โล่ง เว้นที่ให้เสียงร้อง)'],
  b808:['808','เบสลึกที่ได้มาจากเครื่องกลอง Roland TR-808 ปกติลงพร้อมกระเดื่อง และขยับโน้ตตามคอร์ดให้เอง'],
  roll:['รัว','ตีถี่ๆ 2-4 ครั้งในช่องเดียว เป็นลายเซ็นของไฮแฮตแทร็ป ใส่นิดเดียวก่อนเปลี่ยนห้องก็พอ'],
  layer:['ชั้นเสริม','เสียงที่ปูอยู่ข้างหลังให้เพลงเต็มขึ้น เช่นเสียงประสานหรือแพด เปิดเฉพาะฮุกจะทำให้ฮุกดูใหญ่'],
  ext:['สีของคอร์ด','เพิ่มโน้ตในคอร์ดให้หวานขึ้น เรียบเหมาะกับแทร็ปดุๆ หวานกับหรูเหมาะกับพลักก์และอาร์แอนด์บี'],
  tune:['ออโต้จูน','ดึงเสียงร้องเข้าหาโน้ตในคีย์ ลากไปทางหุ่นยนต์จะได้เสียงแข็งแบบแรปเมโลดิก'],
  fill:['ลูกส่ง','การเปลี่ยนกลองในห้องสุดท้ายเพื่อบอกคนฟังว่ากำลังจะขึ้นท่อนใหม่'],
  duck:['เบสหลบกระเดื่อง','ทุกครั้งที่กระเดื่องลง เสียงอื่นจะเบาลงแวบเดียว ทำให้จังหวะกระแทกชัด'],
  lufs:['LUFS','หน่วยวัดความดังที่หูรู้สึก Spotify ปรับทุกเพลงมาที่ -14 LUFS อยู่แล้ว']
};
const q = k => `<button class="q" data-a="gloss" data-v="${k}" aria-label="อธิบาย ${esc(GL[k][0])}">?</button>`;
const opts = (o, v) => Object.entries(o).map(([k, n]) => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(n)}</option>`).join('');
function instOpts(v, f) { const g = {}; for (const k in T.INST) { const i = T.INST[k]; if (f(i, k)) (g[i.g] = g[i.g] || []).push([k, i.n]); } return Object.entries(g).map(([n, a]) => `<optgroup label="${n}">${a.map(([k, x]) => `<option value="${k}"${k === v ? ' selected' : ''}>${x}</option>`).join('')}</optgroup>`).join(''); }
const loopSeg = u => `<div class="seg" role="group" aria-label="กำลังแก้ลูปไหน"><button data-a="loop" data-v="A" aria-pressed="${u.loop === 'A'}">ลูป A ฮุก</button><button data-a="loop" data-v="B" aria-pressed="${u.loop === 'B'}">ลูป B แรป</button></div>${q('loop')}`;
function cover(k, on) { const d = T.STYLES[k].A.drums, c = LED[k]; let s = ''; const P = (i, r) => { const a = i / 32 * Math.PI * 2 - Math.PI / 2; return `cx="${(32 + Math.cos(a) * r).toFixed(1)}" cy="${(32 + Math.sin(a) * r).toFixed(1)}"`; }; const R = [0, 1, .7, 1.25, 1.25, 1.45, 1.6];
  for (let i = 0; i < 32; i++) { if (d.hat[i]) s += `<circle ${P(i, 27)} r="${(1.5 * R[d.hat[i]]).toFixed(2)}" fill="#fff" opacity=".75"/>`; if (d.ohat[i]) s += `<circle ${P(i, 27)} r="3" fill="none" stroke="#fff" stroke-width="1.3"/>`; if (d.snare[i] || d.clap[i]) s += `<circle ${P(i, 18.5)} r="${(3.4 * R[d.snare[i] || d.clap[i]]).toFixed(1)}" fill="#fff"/>`; if (d.kick[i]) s += `<circle ${P(i, 9.5)} r="${(2.3 * R[d.kick[i]]).toFixed(1)}" fill="#14040a"/>`; }
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" fill="${c}"/><circle cx="32" cy="32" r="31" fill="#14040a" opacity=".28"/>${s}</svg>`; }

/* แปรง: บนมือถือโชว์ทีละชุดตามแถวที่แตะล่าสุด */
const BR = [[1,'ปกติ'],[2,'เบา'],[3,'แรง'],[4,'รัว 2'],[5,'รัว 3'],[6,'รัว 4']], BB = [[1,'ราก'],[2,'คู่ 5'],[3,'สูง'],[4,'สไลด์'],[5,'หยุด']];
function brushHTML(u) {
  const sg = (a, l, cur, n) => `<div class="seg" role="group" aria-label="${n}">${l.map(([v, t]) => `<button data-a="${a}" data-v="${v}" aria-pressed="${cur === v}">${t}</button>`).join('')}</div>`, d = sg('brush', BR, u.brush, 'แปรงกลอง'), b = sg('bbrush', BB, u.bbrush, 'แปรง 808');
  if (u.sm) return `<div class="row bt"><div class="seg" role="group" aria-label="แปรงของแถวไหน"><button data-a="bt" data-v="d" aria-pressed="${u.bt !== 'b'}">กลอง</button><button data-a="bt" data-v="b" aria-pressed="${u.bt === 'b'}">808</button></div>${u.bt === 'b' ? b + q('b808') : d}</div>`;
  return `<div class="row"><span class="note">แปรงกลอง</span>${d}${q('roll')}</div><div class="row"><span class="note">แปรง 808</span>${b}${q('b808')}</div>`;
}

const Tab = {
  idea(S, u, cap) {
    return `<div class="tab"><div class="ask"><div><label for="ideaText" class="sr">เพลงนี้เกี่ยวกับอะไร</label><textarea id="ideaText" maxlength="1000" placeholder="เพลงนี้เกี่ยวกับอะไร เช่น ขับรถตอนตีสาม คิดถึงคนที่บล็อกเราไปแล้ว">${esc(S.idea)}</textarea></div>
      <div class="go"><button class="pri" data-a="fromIdea">${ic('t-idea')}แต่งบีตจากไอเดีย</button>${cap.ai ? `<button data-a="aiSong">${ic('ai')}<span>ให้ Claude แต่ง<span class="d">พร้อมเนื้อ</span><span class="m">เพลง</span></span></button>` : `<button data-a="reroll">${ic('dice')}สุ่มบีตใหม่</button>`}</div></div>
      <div class="row moodr"><h3 id="mh">อารมณ์เพลง</h3><div class="chips" role="radiogroup" aria-labelledby="mh">${Object.entries(T.MOODS).map(([k, m]) => `<button role="radio" aria-checked="${S.mood === k}" data-a="mood" data-v="${k}">${m.n}</button>`).join('')}</div></div>
      <div class="row"><h3 id="sh">แนว จากเพลย์ลิสต์ของคุณ</h3><span class="sp"></span>${cap.ai ? `<button data-a="reroll">${ic('dice')}<span>สุ่มบีตใหม่<span class="d">ในแนวนี้</span></span></button>` : ''}</div>
      <div class="styles" role="radiogroup" aria-labelledby="sh">${T.ORDER.map(k => { const s = T.STYLES[k]; return `<button class="sty" role="radio" aria-checked="${S.style === k}" data-a="style" data-v="${k}">${cover(k)}<span><b>${s.n}</b><span>${s.d}</span></span><i>${s.bpm}</i></button>`; }).join('')}</div>
      <p class="note">${esc(T.STYLES[S.style].n)}: ใกล้กับ ${esc(T.STYLES[S.style].who)} ความเร็วตั้งต้นมาจากเพลงจริงในเพลย์ลิสต์ บีตทุกอันแต่งขึ้นใหม่ ไม่ได้ก๊อปเพลงใคร</p></div>`;
  },
  beat(S, u) {
    const kit = `<label class="fld inl">ชุดกลอง<select id="kit" data-c="kit">${opts(T.KITS, S.kit)}</select></label>`;
    return `<div class="tab t-beat"><div class="row">${loopSeg(u)}<span class="sp"></span><span id="barsw" class="row"></span>${u.sm ? '' : kit}</div>
      <div class="brush" id="brush">${brushHTML(u)}</div>
      <div class="grid" id="grid"></div>
      <div class="scroll" role="group" aria-label="ลายกลองสำเร็จรูป">${T.BEATS.map((b, i) => `<button data-a="preset" data-v="${i}">${b.n}</button>`).join('')}<button class="line" data-a="beatMix">${ic('dice')}ดัดแปลงนิดหน่อย</button><button class="line" data-a="copyLoop">${ic('copy')}ใช้กลองเดียวกับลูป ${u.loop === 'A' ? 'B' : 'A'}</button><button class="line" data-a="clearBeat">${ic('bin')}ล้างกลอง</button></div>${u.sm ? `<div class="row">${kit}<button class="line" data-a="copyBar">${ic('copy')}สองห้องให้เหมือนกัน</button></div>` : ''}</div>`;
  },
  chord(S, u) {
    const L = S.loops[u.loop], C = T.CHORDS[S.mode], P = T.PROGS[S.mode], same = p => p.c.every((x, i) => x === L.chords[i]);
    return `<div class="tab"><div class="row">${loopSeg(u)}<span class="sp"></span><label class="row" style="font-size:15px"><input type="checkbox" id="linkc" data-c="link" ${u.link ? 'checked' : ''}>${u.sm ? 'ใช้ทั้งสองลูป' : 'ใช้คอร์ดเดียวกันทั้งสองลูป'}</label></div>
      <div class="slots">${L.chords.map((c, i) => `<button class="slot${u.slot === i ? ' sel' : ''}" data-a="slot" data-v="${i}" aria-pressed="${u.slot === i}"><b>${esc(T.chordName(S, c))}</b><span>${T.chord(S, c).f}</span></button>`).join('')}</div>
      <div class="pal" role="group" aria-label="เปลี่ยนคอร์ดช่องที่ ${u.slot + 1}">${Object.entries(C).map(([k, c]) => `<button data-a="setchord" data-v="${k}" class="${L.chords[u.slot] === k ? 'in' : ''}"><b>${esc(T.chordName(S, k))}</b><span>${c.f}</span><small>${c.t}</small></button>`).join('')}</div>
      <div class="scroll" role="group" aria-label="ชุดคอร์ดสำเร็จรูป">${P.map((p, i) => `<button class="prog${same(p) ? ' on' : ''}" data-a="prog" data-v="${i}"><b>${p.n}</b><span>${esc(p.c.map(c => T.chordName(S, c, 0)).join('  '))}</span></button>`).join('')}</div>
      <div class="sets"><label class="fld">เสียงคอร์ด<select id="ichords" data-c="inst" data-v="chords">${instOpts(S.inst.chords, i => !i.bass)}</select></label><label class="fld">วิธีเล่น<select id="pchords" data-c="pat" data-v="chords">${opts(T.CPAT, S.pat.chords)}</select></label>
      <div class="fld"><span>สีของคอร์ด ${q('ext')}</span><div class="seg" role="group">${['เรียบ','หวาน','หรู'].map((n, i) => `<button data-a="ext" data-v="${i}" aria-pressed="${S.ext === i}">${n}</button>`).join('')}</div></div>
      <div class="fld"><span>ชั้นเสริม ${q('layer')}</span><select id="player" data-c="pat" data-v="layer" aria-label="ชั้นเสริมเล่นแบบไหน">${opts(T.LPAT, S.pat.layer)}</select></div><label class="fld">เสียงชั้นเสริม<select id="ilayer" data-c="inst" data-v="layer" ${S.pat.layer === 'off' ? 'disabled' : ''}>${instOpts(S.inst.layer, i => !i.bass)}</select></label><label class="fld">เสียงเบส<select id="ibass" data-c="inst" data-v="bass">${instOpts(S.inst.bass, i => i.bass)}</select></label></div></div>`;
  },
  lead(S, u) {
    return `<div class="tab t-lead"><div class="row">${loopSeg(u)}<span class="sp"></span> <label class="fld inl"><span class="d">เสียง</span><select id="ilead" aria-label="เสียงทำนอง" data-c="inst" data-v="lead">${instOpts(S.inst.lead, i => !i.bass)}</select></label></div>
      <div class="row"><button class="pri" data-a="genLead">${ic('dice')}แต่งทำนองใหม่</button><div class="seg" role="group" aria-label="โน้ตเยอะแค่ไหน">${[['0','น้อย'],['1','กลาง'],['2','เยอะ']].map(([v, n]) => `<button data-a="dens" data-v="${v}" aria-pressed="${u.dens === +v}">${n}</button>`).join('')}</div><button data-a="hum">${ic('mic')}<span>ฮัม<span class="d">ทำนอง</span></span></button><button data-a="draw" aria-pressed="${u.draw}" class="${u.draw ? 'pri' : ''}">${ic('draw')}<span>วาด<span class="d">เส้น</span></span></button><span class="sp"></span><span id="pager" class="row"></span></div>
      <div class="row"><div class="seg" role="group" aria-label="ความยาวโน้ตใหม่">${[[1,'สั้น'],[2,'กลาง'],[4,'ยาว'],[8,'ยาวมาก']].map(([v, n]) => `<button data-a="len" data-v="${v}" aria-pressed="${u.len === v}">${n}</button>`).join('')}</div><span class="sp"></span><button class="line ic1" data-a="octd" title="ลดลงหนึ่งช่วงเสียง" aria-label="ต่ำลงหนึ่งช่วงเสียง">${ic('down')}<span class="d">ต่ำลง</span></button><button class="line ic1" data-a="octu" title="เพิ่มขึ้นหนึ่งช่วงเสียง" aria-label="สูงขึ้นหนึ่งช่วงเสียง">${ic('up')}<span class="d">สูงขึ้น</span></button><button class="line ic1" data-a="clearLead" aria-label="ล้างทำนอง">${ic('bin')}<span class="d">ล้าง</span></button></div>
      <div class="rollwrap"><canvas id="roll" tabindex="0" role="application" aria-label="ตารางทำนอง ลูกศรเพื่อเลื่อน Enter เพื่อเพิ่มหรือลบโน้ต"></canvas><div class="tip" id="rtip" ${u.draw ? '' : 'hidden'}>ลากนิ้วจากซ้ายไปขวา สูงคือเสียงสูง ต่ำคือเสียงต่ำ</div></div>
      <p class="note">ช่องสว่างคือโน้ตที่อยู่ในคอร์ด ลงตรงนั้นเข้ากันแน่นอน ช่องมืดก็อยู่ในคีย์ ใช้เป็นทางผ่านได้</p></div>`;
  },
  voice(S, u, cap) {
    const parts = lyrParts(S), P = parts.find(p => p.k === u.part) || parts[0]; u.part = P ? P.k : null; const st = S.sections.map((s, i) => ({s, i}));
    const sub = u.sm ? `<div class="seg wide" role="group" aria-label="เลือกหน้า"><button data-a="sub" data-v="0" aria-pressed="${!u.sub}">เนื้อเพลง</button><button data-a="sub" data-v="1" aria-pressed="${!!u.sub}">เสียงร้อง${S.vocals.length ? ' ' + S.vocals.length : ''}</button></div>` : '';
    return `<div class="tab two">${sub}<section class="tab"${u.sm && u.sub ? ' hidden' : ''}><div class="row"><h3 class="d">เนื้อเพลง</h3><span class="sp"></span><div class="seg" role="group" aria-label="ท่อน">${parts.map(p => `<button data-a="part" data-v="${p.k}" aria-pressed="${p.k === u.part}">${p.n}</button>`).join('')}</div></div>
      <div class="lyr"><label class="sr" for="lyr">เนื้อท่อน${P ? P.n : ''}</label><textarea id="lyr" spellcheck="false" placeholder="พิมพ์บรรทัดละประโยค&#10;1 บรรทัด = ${lineBars(S)} ห้อง">${esc(P ? S.lyrics[P.k] || '' : '')}</textarea><div class="cnt" id="cnt" aria-hidden="true"></div></div>
      <div class="row"><p class="note" id="lnote" style="flex:1 1 200px">บรรทัดละราว ${sylRange(S).join('-')} พยางค์กำลังร้องสบายที่ ${S.bpm} BPM</p>${cap.ai ? `<select id="lang" data-c="lang" aria-label="ภาษาเนื้อ" style="min-width:0">${opts({mix:'ไทยปนอังกฤษ', th:'ไทย', en:'อังกฤษ'}, u.lang)}</select><button data-a="aiLyric" id="aiLyric">${ic('ai')}ให้ Claude ช่วยคิด</button>` : ''}</div></section>
      <section class="tab"${u.sm && !u.sub ? ' hidden' : ''}><div class="row"><h3 class="d">เสียงร้อง</h3><span class="sp d"></span><label class="row note">เริ่มที่<select id="vsec" data-c="vsec">${st.map(({s, i}) => `<option value="${s.id}"${u.vsec === s.id ? ' selected' : ''}>${secName(S, i)}</option>`).join('')}</select></label></div>
      <div class="row"><button class="rec" data-a="rec" id="rec">${ic('mic')}<span>อัดเสียง</span></button><button data-a="impVox">${ic('file')}ใช้ไฟล์เสียง</button></div><div class="lv" id="lv" hidden><i></i></div>
      <p class="note" id="vnote">ใส่หูฟังก่อนอัด เสียงบีตจะได้ไม่เข้าไมค์ ถ้าอัดไม่ได้ ใช้แอปเสียงบันทึกในมือถือแล้วส่งไฟล์เข้ามาแทน</p>
      <div class="tab" id="takes" style="gap:8px">${S.vocals.map(v => takeHTML(S, v)).join('') || ''}</div></section></div>`;
  },
  arr: () => Board.html(),
  mix(S, u) {
    const K = [['reverb','ความก้อง','แห้งติดหู','ลอยไกล'],['delay','เสียงสะท้อน','ไม่มี','ชัด'],['dirt','ความแตก','สะอาด','แตกพร่า'],['tone','โทนเสียง','มืด','ใส'],['duck','เบสหลบกระเดื่อง','น้อย','เยอะ'],['vinyl','เสียงแผ่นเสียงเก่า','ปิด','ชัด'],['rain','เสียงฝน','ปิด','ชัด'],['swing','จังหวะเหวี่ยง','ตรงเป๊ะ','โยก']];
    const sub = u.sm ? `<div class="seg wide" role="group" aria-label="เลือกหน้า"><button data-a="sub" data-v="0" aria-pressed="${!u.sub}">ความดัง</button><button data-a="sub" data-v="1" aria-pressed="${!!u.sub}">บรรยากาศ</button></div>` : '';
    return `<div class="tab two">${sub}<section class="tab" style="gap:6px"${u.sm && u.sub ? ' hidden' : ''}><h3 class="d">ความดังแต่ละเสียง</h3>${Object.keys(T.TRACKS).filter(k => T.has(S, k)).map(k => { const m = S.mix[k]; return `<div class="ch" style="--k:var(--${k})"><b>${T.TRACKS[k]}</b><button class="ms" data-a="mute" data-v="${k}" aria-pressed="${!!m.m}" title="ปิดเสียงนี้">ปิด</button><button class="ms" data-a="solo" data-v="${k}" aria-pressed="${!!m.s}" title="ฟังเสียงนี้เสียงเดียว">เดี่ยว</button><input type="range" id="v-${k}" min="0" max="1" step=".01" value="${m.v}" data-r="vol" data-v="${k}" aria-label="ความดัง${T.TRACKS[k]}" style="--c:var(--${k});--v:${m.v * 100}%"><input class="rv" type="range" id="r-${k}" min="0" max="1" step=".01" value="${m.r || 0}" data-r="snd" data-v="${k}" aria-label="ส่ง${T.TRACKS[k]}เข้าห้องก้อง" title="ความก้องของเสียงนี้" style="--c:var(--soft);--v:${(m.r || 0) * 100}%"></div>`; }).join('')}<p class="note rvn">แถบยาวคือความดัง แถบสั้นคือความก้องของเสียงนั้น</p>${u.sm ? `<button class="pri" data-a="export">${ic('out')}ส่งออกเป็นไฟล์เพลง</button>` : ''}</section>
      <section class="tab"${u.sm && !u.sub ? ' hidden' : ''}><h3 class="d">บรรยากาศทั้งเพลง</h3><div class="knobs">${K.map(([k, n, a, b]) => { const v = k === 'duck' ? S.duck : k === 'swing' ? S.swing / .5 : S.fx[k] || 0; return `<label for="f-${k}"><span>${n} ${k === 'duck' ? q('duck') : ''}</span><small>${a} – ${b}</small><input type="range" id="f-${k}" min="0" max="1" step=".01" value="${v}" data-r="fx" data-v="${k}" style="--v:${v * 100}%"></label>`; }).join('')}</div><div class="row"><button class="pri" data-a="export">${ic('out')}ส่งออกเป็นไฟล์เพลง</button><button class="line" data-a="mixReset">คืนค่าของแนวนี้</button></div></section></div>`;
  }
};
/* ท่อนที่มีเนื้อ */
function lyrParts(S) { const o = [], seen = new Set(); let v = 0; S.sections.forEach(s => { if (s.t === 'intro' || s.t === 'outro') return; if (s.t === 'hook') { s.lyr = 'hook'; } else if (!s.lyr || s.lyr === 'hook' || seen.has(s.lyr)) { let k; do { k = (s.t === 'bridge' ? 'b' : 'v') + (++v); } while (seen.has(k) || S.sections.some(x => x !== s && x.lyr === k)); s.lyr = k; } if (seen.has(s.lyr)) return; seen.add(s.lyr); o.push({k: s.lyr, t: s.t, s}); }); let n = 0, m = 0; const V = o.filter(p => p.t === 'verse').length; o.forEach(p => { p.n = p.t === 'hook' ? 'ฮุก' : p.t === 'verse' ? (V > 1 ? 'แรป ' + (++n) : 'แรป') : 'บริดจ์' + (++m > 1 ? ' ' + m : ''); }); return o; }
const lineBars = S => S.bpm >= 115 ? 2 : 1;
const sylRange = S => { const d = lineBars(S) * 240 / S.bpm; return [Math.round(d * 2.3), Math.round(d * 4.4)]; };
function secName(S, i) { const s = S.sections[i], same = S.sections.filter(x => x.t === s.t); return T.SEC[s.t] + (same.length > 1 ? ' ' + (same.indexOf(s) + 1) : ''); }
function takeHTML(S, v) {
  const b = E.vox[v.id], si = S.sections.findIndex((s, i) => { let t = 0; for (let j = 0; j < i; j++) t += S.sections[j].bars * 16; return v.start >= t && v.start < t + s.bars * 16; });
  const pk = b ? `<svg class="pk" viewBox="0 0 160 34" preserveAspectRatio="none" aria-hidden="true">${[...b.pk].map((p, i) => `<rect x="${i}" y="${(17 - p * 16).toFixed(1)}" width=".7" height="${Math.max(1, p * 32).toFixed(1)}" fill="#fff" opacity="${v.mute ? .3 : .85}"/>`).join('')}</svg>` : `<p class="note">ไฟล์เสียงนี้อยู่ในเครื่องที่อัดไว้ เปิดเพลงนี้จากเครื่องนั้นเพื่อฟัง</p>`;
  const t = v.tune || {}; return `<div class="take" data-id="${v.id}"><div class="row"><b>${esc(v.name)}</b><span class="note">เริ่มที่${si >= 0 ? secName(S, si) : 'ท้ายเพลง'}</span><span class="sp"></span><button class="ib" data-a="voxMute" data-id="${v.id}" aria-pressed="${!!v.mute}" style="font-size:14px">${v.mute ? 'เปิดเสียง' : 'ปิดเสียง'}</button><button class="ib" data-a="voxDel" data-id="${v.id}" aria-label="ลบเสียงนี้">${ic('bin')}</button></div>${pk}
    ${b ? `<div class="row"><label class="row" style="font-size:15px"><input type="checkbox" data-c="tuneOn" data-id="${v.id}" id="tn-${v.id}" ${t.on ? 'checked' : ''}>ออโต้จูน</label>${q('tune')}<label class="row" style="font-size:15px;margin-inline-start:10px"><input type="checkbox" data-c="dbl" data-id="${v.id}" id="db-${v.id}" ${v.dbl ? 'checked' : ''}>ซ้อนเสียงให้กว้าง</label></div>
    ${t.on ? `<label class="sl">ธรรมชาติ<input type="range" min="0" max="1" step=".05" id="tr-${v.id}" value="${t.r ?? .8}" data-r="tune" data-id="${v.id}" style="--v:${(t.r ?? .8) * 100}%">หุ่นยนต์</label>` : ''}
    <label class="sl">ความดัง<input type="range" min="0" max="2" step=".02" id="vg-${v.id}" value="${v.gain ?? 1}" data-r="vgain" data-id="${v.id}" style="--v:${(v.gain ?? 1) * 50}%"><span></span></label>
    <div class="row note">ร้องไม่ตรงจังหวะ <button class="line" data-a="nudge" data-id="${v.id}" data-v="-20">เลื่อนมาก่อน</button><button class="line" data-a="nudge" data-id="${v.id}" data-v="20">เลื่อนไปหลัง</button><span>${v.nudge ? (v.nudge > 0 ? '+' : '') + v.nudge + ' มิลลิวินาที' : 'ตรงเดิม'}</span></div>` : ''}</div>`;
}
/* ครูประจำแต่ละแท็บ */
const COACH = {
  idea: {h:'เริ่มตรงนี้', s:[['play','กดปุ่มเล่นสีขาวด้านบน ฟังบีตตัวอย่างก่อน'],['style','แตะแนวเพลงที่ใช่ บีตจะเปลี่ยนทันที'],['reroll','ยังไม่โดน กดสุ่มบีตใหม่ได้เรื่อยๆ']], w:'ได้บีตที่ชอบแล้วไปหน้าต่อเพลง ลากเสียงอื่นมาใส่เพิ่ม หรือจะข้ามไปร้องเลยก็ได้'},
  beat: {h:'ทำให้บีตเป็นของคุณ', s:[['cell','แตะช่องว่างแถวกระเดื่อง 1 ช่อง แล้วฟังว่าเปลี่ยนไปยังไง'],['roll','เลือกแปรง “รัว 3” แล้วแตะแถวไฮแฮต'],['slide','เลือกแปรง 808 “สไลด์” แล้วแตะแถว 808']], w:'สแนร์ที่จังหวะ 3 คือหัวใจของแทร็ป ทำให้เพลง 140 กว่า BPM ฟังช้าและหนัก ส่วน 808 ให้ลงพร้อมกระเดื่องไว้ก่อน'},
  chord: {h:'เลือกอารมณ์ของเพลง', s:[['prog','แตะชุดคอร์ดสำเร็จรูป 2-3 ชุด แล้วเลือกอันที่ตรงใจ'],['chord','แตะช่องที่ 4 แล้วเปลี่ยนเป็นคอร์ดอื่น'],['cpat','ลองเปลี่ยนวิธีเล่นคอร์ด']], w:'คอร์ดคือความรู้สึกของเพลง เบสกับทำนองจะขยับตามให้เอง ทุกตัวในหน้านี้อยู่ในคีย์แล้ว เลือกผิดไม่มี'},
  lead: {h:'หาเมโลดี้ที่ติดหู', s:[['gen','กดแต่งทำนองใหม่จนเจออันที่ฮัมตามได้'],['note','แตะช่องสว่างเพื่อเพิ่มโน้ต แตะโน้ตเดิมเพื่อลบ'],['own','มีทำนองในหัวอยู่แล้ว ใช้ฮัมหรือวาดเส้น']], w:'ทำนองที่จำง่ายมักซ้ำท่อนเดิมแล้วเปลี่ยนตอนท้ายนิดเดียว โน้ตน้อยแต่ถูกที่ชนะโน้ตเยอะ'},
  voice: {h:'ใส่ตัวเองลงไป', s:[['lyric','เขียนฮุกก่อน 4 บรรทัด เอาประโยคที่อยากให้คนจำ'],['rec','อัดเสียงหรือใส่ไฟล์เสียงร้อง 1 ท่อน'],['tune','เปิดออโต้จูน แล้วลากไปทางหุ่นยนต์']], w:'ฮุกคือประโยคที่คนฟังจำกลับบ้าน พูดเรื่องเดียวให้ชัด ท่อนแรปค่อยเล่ารายละเอียด'},
  arr: {h:'ลากเสียงมาวาง', s:[['place','แตะเสียงข้างล่างเพื่อฟัง ชอบอันไหนลากขึ้นไปวางในเพลง'],['move','แตะบล็อกที่วางแล้ว ลากไปที่อื่น หรือดึงขอบให้ยาวขึ้น'],['full','กดเล่น ฟังทั้งเพลงตั้งแต่ต้นจนจบ']], w:'แถวหนึ่งคือเสียงหนึ่งชนิด เวลาเดินจากซ้ายไปขวา วางแล้วไม่ชอบ แตะบล็อกนั้นแล้วกดเอาออก ทุกเสียงเข้าคีย์และจังหวะเพลงให้เอง'},
  mix: {h:'เก็บงานแล้วส่งออก', s:[['vol','ลากความดังเบสขึ้นลง ฟังทั้งหูฟังและลำโพงมือถือ'],['fxx','ลองเพิ่มความก้องหรือความแตก'],['export','ส่งออกเป็น MP3 แล้วส่งให้เพื่อนฟัง']], w:'เสียงร้องหรือทำนองหลักควรได้ยินชัดที่สุด ถ้าฟังแล้วอื้อ ให้ลดเบสหรือชั้นเสริมก่อนเพิ่มอย่างอื่น'}
};
