'use strict';
/* ทฤษฎีดนตรี + ตัวแต่งบีต: คอร์ด จังหวะ เบส ทำนอง โครงเพลง */
const T = (() => {
  const NOTE = ['C','C♯','D','E♭','E','F','F♯','G','G♯','A','B♭','B'];
  const SHARP = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'], FLAT = ['C','D♭','D','E♭','E','F','G♭','G','A♭','A','B♭','B'];
  const nn = (S, pc, flat) => ((flat || [5,10,3,8,1].includes((S.key + (S.mode === 'min' ? 3 : 0)) % 12)) ? FLAT : SHARP)[((pc % 12) + 12) % 12];
  const SCALE = { min:[0,2,3,5,7,8,10], maj:[0,2,4,5,7,9,11] };
  const TRI = { min:[0,3,7], maj:[0,4,7] };
  const CHORDS = {
    min: {
      i:  {o:0, q:'min', f:'บ้าน',      t:'นิ่ง เศร้า กลับมาพัก'},
      VI: {o:8, q:'maj', f:'อบอุ่น',     t:'อุ่นแต่ยังเศร้าอยู่'},
      III:{o:3, q:'maj', f:'มีหวัง',     t:'สว่างขึ้นมานิดนึง'},
      VII:{o:10,q:'maj', f:'ไปต่อ',      t:'เปิดกว้าง พาไปข้างหน้า'},
      iv: {o:5, q:'min', f:'ดิ่ง',       t:'ใจหล่นวูบ'},
      v:  {o:7, q:'min', f:'ลอย',       t:'ค้างกลางอากาศ'},
      V:  {o:7, q:'maj', f:'ตึง',        t:'ลุ้น อยากกลับบ้านมาก'},
      bII:{o:1, q:'maj', f:'หลอน',      t:'อันตราย น่ากลัว'}
    },
    maj: {
      I:  {o:0, q:'maj', f:'บ้าน',      t:'สบายใจ จบสวย'},
      vi: {o:9, q:'min', f:'เหงา',       t:'เศร้าเบาๆ'},
      IV: {o:5, q:'maj', f:'อบอุ่น',     t:'ใจฟู'},
      V:  {o:7, q:'maj', f:'พุ่ง',        t:'ลุ้น อยากกลับบ้าน'},
      ii: {o:2, q:'min', f:'นุ่ม',        t:'ละมุน เตรียมไปต่อ'},
      iii:{o:4, q:'min', f:'คิดถึง',      t:'หม่นนิดๆ'},
      iv: {o:5, q:'min', f:'ใจหาย',     t:'ยิ้มอยู่แล้วน้ำตาซึม'},
      bVII:{o:10,q:'maj',f:'เท่',        t:'กว้าง แบบร็อก'}
    }
  };
  const PROGS = {
    min: [
      {c:['i','VI','III','VII'], n:'เศร้าแต่ไปต่อ',      m:['sad','hype','love']},
      {c:['i','VII','VI','V'],   n:'ดิ่งลงทีละขั้น',       m:['sad','dark']},
      {c:['i','i','VI','VI'],    n:'วนอยู่ที่เดิม',         m:['lonely','dream','flex']},
      {c:['VI','VII','i','i'],   n:'พุ่งแล้วตก',          m:['sad','hype']},
      {c:['i','iv','VI','V'],    n:'ใจหาย',              m:['sad','lonely']},
      {c:['i','i','bII','i'],    n:'หลอน',               m:['dark','angry']},
      {c:['i','i','iv','V'],     n:'กดดัน',              m:['angry','dark']},
      {c:['i','III','VII','VI'], n:'สู้กลับ',              m:['hype','flex','sad']},
      {c:['VI','v','i','VII'],   n:'ลอยคว้าง',           m:['lonely','dream']},
      {c:['iv','VI','i','VII'],  n:'คิดถึง',              m:['love','lonely']},
      {c:['i','VI','iv','V'],    n:'รักที่จบไปแล้ว',       m:['sad','love']},
      {c:['iv','v','i','i'],     n:'นุ่มแบบอาร์แอนด์บี',   m:['love','dream','flex']},
      {c:['i','i','i','VI'],     n:'นิ่งแต่ดุ',            m:['angry','flex','dark']}
    ],
    maj: [
      {c:['I','V','vi','IV'],   n:'สี่คอร์ดยอดฮิต',       m:['love','hype','flex']},
      {c:['vi','IV','I','V'],   n:'เริ่มจากเศร้า',         m:['sad','hype','love']},
      {c:['I','vi','IV','V'],   n:'หวานย้อนยุค',         m:['love']},
      {c:['IV','V','iii','vi'], n:'แบบเพลงอนิเมะ',      m:['dream','love','lonely']},
      {c:['IV','I','V','vi'],   n:'ไม่ยอมจบ',            m:['dream','hype']},
      {c:['I','I','IV','iv'],   n:'ยิ้มทั้งน้ำตา',          m:['lonely','sad']},
      {c:['ii','V','I','vi'],   n:'นุ่มแบบแจ๊ซ',          m:['love','flex','dream']}
    ]
  };
  const MOODS = {
    sad:   {n:'เศร้า',   maj:.05, bpm:-4, dens:-.1, reg:0,  rev:.06, dirt:0},
    lonely:{n:'เหงา',   maj:.15, bpm:-6, dens:-.3, reg:0,  rev:.16, dirt:-.05},
    angry: {n:'โกรธ',   maj:0,   bpm:6,  dens:.15, reg:-1, rev:-.1, dirt:.3},
    flex:  {n:'มั่นใจ',   maj:.15, bpm:0,  dens:.05, reg:0,  rev:-.05,dirt:.1},
    dark:  {n:'หลอน',   maj:0,   bpm:0,  dens:-.1, reg:-1, rev:.12, dirt:.12},
    love:  {n:'รัก',     maj:.5,  bpm:-2, dens:0,   reg:0,  rev:.05, dirt:-.1},
    dream: {n:'ลอยๆ',   maj:.45, bpm:-2, dens:-.2, reg:1,  rev:.2,  dirt:-.1},
    hype:  {n:'มันส์',    maj:.2,  bpm:4,  dens:.25, reg:0,  rev:-.08,dirt:.12}
  };
  /* ลายกลอง 2 ห้อง: . ว่าง  x ปกติ  o เบา  X แรง  2/3/4 รัว   เบส: r ราก  f คู่ห้า  o อ็อกเทฟ  s สไลด์  - หยุด */
  const DC = {'.':0,x:1,o:2,X:3,'2':4,'3':5,'4':6}, BC = {'.':0,r:1,f:2,o:3,s:4,'-':5};
  const LANES = ['hat','ohat','snare','clap','perc','kick'];
  const dp = s => { s = s.replace(/[| ]/g,''); if (s.length === 16) s += s; return [...s].map(c => DC[c]); };
  const bp = s => { s = s.replace(/[| ]/g,''); if (s.length === 16) s += s; return [...s].map(c => BC[c]); };
  const E0 = '................';
  const beat = o => { const d = {}; for (const l of LANES) d[l] = dp(o[l] || E0); return {drums:d, bass:bp(o.bass || E0)}; };
  const STYLES = {
    emo: {n:'อีโมแทร็ป', d:'กีตาร์เศร้า 808 หนัก', who:'Trippie Redd, XXXTENTACION', bpm:148, maj:.03, kit:'trap', swing:0, ext:0,
      inst:{bass:'h808',chords:'gtr',lead:'bell',layer:'choir'}, pat:{chords:'pick',layer:'pad'}, lead:{t:'sparse',lo:67,hi:86,d:.45},
      mood:'sad', fx:{reverb:.42,delay:.32,dirt:.28}, duck:.45,
      A:beat({hat:'x.x.x.x.x.x.x.3. x.x.x.x.x.2.x.4.', ohat:'................ ......x.........', snare:'........X.......', clap:'........x.......', perc:'..............o. ...o............', kick:'X......x..x..... X..x......x.....', bass:'r......r..r..... r..r......f..s..'}),
      B:beat({hat:'x.x.x.x.x.x.x.x. x.x.x.x.x.x.x.3.', snare:'........X....... ........X.....o.', perc:'................ ...o............', kick:'X.........x..... X......x..x.....', bass:'r.........r..... r......r..r.....'})},
    melodic: {n:'เมโลดิกแทร็ป', d:'เปียโนติดหู ร้องกึ่งแรป', who:'YNW Melly, Lil Tjay, The Kid LAROI', bpm:142, maj:.15, kit:'trap', swing:0, ext:0,
      inst:{bass:'s808',chords:'piano',lead:'pluck',layer:'strings'}, pat:{chords:'arp',layer:'pad'}, lead:{t:'riff',lo:67,hi:86,d:.6},
      mood:'love', fx:{reverb:.36,delay:.28,dirt:.18}, duck:.4,
      A:beat({hat:'x.x.x.x2x.x.x... x.x.x.x.x2x.3...', ohat:'..............x.', snare:'........X.......', clap:'........x.......', perc:'....o.......o... ....o......o....', kick:'X..x......x..x.. x.....x...x.....', bass:'r..r......r..f.. r.....r...r...o.'}),
      B:beat({hat:'x.x.x.x.x.x.x.x. x.x.x.x.x.x.3.x.', snare:'........X.......', kick:'X.........x..... x.....x...x.....', bass:'r.........r..... r.....r...r.....'})},
    rage: {n:'เรจ', d:'ซินธ์แตก พลังล้น', who:'Trippie Redd, Lil Uzi Vert, Playboi Carti', bpm:156, maj:.05, kit:'rage', swing:0, ext:0,
      vol:{bass:.6,drums:.8,lead:.8,chords:.6}, inst:{bass:'d808',chords:'dark',lead:'rage',layer:'choir'}, pat:{chords:'long',layer:'off'}, lead:{t:'ost',lo:60,hi:79,d:.9},
      mood:'hype', fx:{reverb:.26,delay:.2,dirt:.55}, duck:.65,
      A:beat({hat:'x.x.x.x.x.x.x.x. x.x.x.x.x.x.4.4.', ohat:'....x.......x...', snare:'........X....... ........X.....x.', clap:'........x.......', perc:'................ ............x...', kick:'X..x..x...x..x.. X..x..x...x.x...', bass:'r..r..r...r..r.. r..r..r...f.o...'}),
      B:beat({hat:'x.x.x.x.x.x.x.x. x.x.x.x.x.x.x.3.', snare:'........X.......', clap:'........x.......', kick:'X..x......x..x.. X..x..x...x.....', bass:'r..r......r..r.. r..r..r...r.....'})},
    dark: {n:'แทร็ปมืด', d:'แพดหลอน กว้าง ลอย', who:'Travis Scott, Don Toliver, Future', bpm:145, maj:0, kit:'trap', swing:0, ext:1,
      vol:{chords:.56,lead:.82,layer:.54}, inst:{bass:'h808',chords:'dark',lead:'flute',layer:'bell'}, pat:{chords:'long',layer:'counter'}, lead:{t:'sparse',lo:64,hi:83,d:.35},
      mood:'dark', fx:{reverb:.52,delay:.38,dirt:.34}, duck:.5,
      A:beat({hat:'x...3...x.x.x... x.x.3...x...2.2.', ohat:'......x......... ..........x.....', snare:'........X.......', clap:'........x....... ........x......o', perc:'.....o.....o.... ...o.........o..', kick:'X.............x. x.....x...x.....', bass:'r.............r. r.....r...f.....'}),
      B:beat({hat:'x...x...x...x... x...x...x...3...', snare:'........X.......', kick:'X............... x.....x.........', bass:'r............... r.....r.........'})},
    plugg: {n:'พลักก์', d:'ระฆังนุ่ม คอร์ดหวาน', who:'แนวใต้ดินสายหวาน', bpm:150, maj:.5, kit:'plugg', swing:.06, ext:2,
      inst:{bass:'s808',chords:'ep',lead:'fmbell',layer:'pad'}, pat:{chords:'roll',layer:'pad'}, lead:{t:'riff',lo:69,hi:88,d:.55},
      mood:'dream', fx:{reverb:.38,delay:.3,dirt:.1}, duck:.35,
      A:beat({hat:'x.x.x...x.x.x.x. x.x.x.3.x.x.x...', ohat:'......x......... ..............x.', snare:'........x.......', clap:'........x....... ........x...o...', perc:'..o...o...o..... ..o...o.....o...', kick:'X.....x.....x... ..x...x...x.....', bass:'r.....r.....f... ..r...r...r.o...'}),
      B:beat({hat:'x.x.x.x.x.x.x.x.', snare:'........x.......', kick:'X.....x......... ..x...x.........', bass:'r.....r......... ..r...r...f.....'})},
    rnb: {n:'แทร็ป R&B', d:'ช้า นุ่ม เว้นที่ให้ร้อง', who:'PnB Rock, PARTYNEXTDOOR, Tory Lanez', bpm:138, maj:.25, kit:'plugg', swing:.1, ext:2,
      inst:{bass:'s808',chords:'ep',lead:'sine',layer:'strings'}, pat:{chords:'roll',layer:'pad'}, lead:{t:'sparse',lo:64,hi:83,d:.4},
      mood:'love', fx:{reverb:.44,delay:.34,dirt:.12}, duck:.35,
      A:beat({hat:'x.o.x.o.x.o.x... x.o.x.o.x.o.2.o.', ohat:'..............x. ................', snare:'........X.......', clap:'........x.......', perc:'....o.....o..... ....o.....o..o..', kick:'X.........x..x.. x.....x...x.....', bass:'r.........r..f.. r.....r...r..s..'}),
      B:beat({hat:'x.o.x.o.x.o.x.o.', snare:'........x.......', clap:'........o.......', kick:'X.........x.....', bass:'r.........r.....'})},
    hard: {n:'ฮาร์ดแทร็ป', d:'ดุ เบสแตก ตะโกนได้', who:'6ix9ine, Lil Pump', bpm:146, maj:0, kit:'rage', swing:0, ext:0,
      vol:{bass:.6,drums:.8,layer:.56}, inst:{bass:'d808',chords:'piano',lead:'fmbell',layer:'brass'}, pat:{chords:'stab',layer:'stab'}, lead:{t:'ost',lo:64,hi:81,d:.8},
      mood:'angry', fx:{reverb:.24,delay:.12,dirt:.6}, duck:.55,
      A:beat({hat:'x.x.x.x.x.x.x.x. x.x.x.x.x.3.4.4.', ohat:'..x.......x..... ..x.............', snare:'........X....... ........X...x.x.', clap:'........x.......', perc:'o.....o...o..... o.....o.........', kick:'X.x...x...x.x... X.x...x.....x.x.', bass:'r.r...r...r.r... r.r...r.....f.o.'}),
      B:beat({hat:'x.x.x.x.x.x.x.x. x.x.x.x.x.x.x.3.', snare:'........X.......', kick:'X.....x...x..... X.x...x.........', bass:'r.....r...r..... r.r...r.........'})},
    rock: {n:'ร็อกแทร็ป', d:'กีตาร์แตก กลองสด', who:'Linkin Park, Trippie Redd สายร็อก', bpm:150, maj:.4, kit:'rock', swing:0, ext:0,
      vol:{bass:.62,drums:.84}, inst:{bass:'ebass',chords:'dist',lead:'gtr',layer:'strings'}, pat:{chords:'pulse',layer:'pad'}, lead:{t:'riff',lo:64,hi:81,d:.6},
      mood:'hype', fx:{reverb:.24,delay:.18,dirt:.35}, duck:.2,
      A:beat({ohat:'x...x...x...x...', snare:'....X.......X... ....X.......X.xx', kick:'X.....x.X.....x. X.....x.X.x.....', perc:'................ .............x..', bass:'r.r.r.r.r.r.r.r.'}),
      B:beat({hat:'x.x.x.x.x.x.x.x.', snare:'........X.......', kick:'X......x..x.....', bass:'r.......r.......'})},
    dance: {n:'แดนซ์ฮอลล์ป๊อป', d:'โยกง่าย ฟีลหน้าร้อน', who:'Swae Lee, Rema, Akon', bpm:105, maj:.4, kit:'pop', swing:.08, ext:1,
      inst:{bass:'s808',chords:'nylon',lead:'kal',layer:'pad'}, pat:{chords:'bounce',layer:'pad'}, lead:{t:'riff',lo:67,hi:84,d:.55},
      mood:'love', fx:{reverb:.3,delay:.26,dirt:.12}, duck:.4,
      A:beat({hat:'o.x.o.x.o.x.o...', ohat:'..............x.', snare:'...x..x....x..x.', perc:'o.o.o.o.o.o.o.o.', kick:'X...x...X...x...', bass:'r.....r.r.....f.'}),
      B:beat({hat:'o.x.o.x.o.x.o.x.', snare:'...o..x....o..x.', kick:'X...x...X...x...', bass:'r.......r.......'})},
    lofi: {n:'โลไฟห้องนอน', d:'ช้า ฝนตก แผ่นเสียง', who:'Joji, SEB', bpm:84, maj:.45, kit:'lofi', swing:.3, ext:2,
      inst:{bass:'ebass',chords:'felt',lead:'nylon',layer:'pad'}, pat:{chords:'roll',layer:'pad'}, lead:{t:'sparse',lo:62,hi:79,d:.45},
      mood:'lonely', fx:{reverb:.34,delay:.2,dirt:.25,vinyl:.45}, duck:.3,
      A:beat({hat:'x.x.x.x.x.x.x.x. x.x.x.x.x.x.x...', ohat:'................ ..............x.', snare:'....X.......X... ....X..o....X...', perc:'................ ..........o.....', kick:'X......x..x..... X.x.......x.....', bass:'r......r..f..... r.....r...o.....'}),
      B:beat({hat:'x.x.x.x.x.x.x.x.', snare:'....x.......x...', kick:'X.........x.....', bass:'r.........r.....'})}
  };
  const ORDER = ['emo','melodic','rage','dark','plugg','rnb','hard','rock','dance','lofi'];
  const BEATS = [
    {n:'แทร็ปพื้นฐาน', ...beat({hat:'x.x.x.x.x.x.x.x.', snare:'........X.......', kick:'X......x..x.....', bass:'r......r..r.....'})},
    {n:'เด้งๆ',        ...beat({hat:'x.x.x.x2x.x.x.x. x.x.x.x.x2x.x.3.', snare:'........X.......', clap:'........x.......', kick:'X..x......x..x.. x.....x...x.....', bass:'r..r......r..f.. r.....r...r...o.'})},
    {n:'โล่งๆ เว้นที่ร้อง', ...beat({hat:'x...x...x...x... x...x...x...3...', snare:'........X.......', kick:'X............... X.....x.........', bass:'r............... r.....r.........'})},
    {n:'ดุ',           ...beat({hat:'x.x.x.x.x.x.4.4. x.x.x.3.x.x.4.4.', ohat:'..x.......x.....', snare:'........X....... ........X...x.x.', clap:'........x.......', kick:'X.x...x...x.x...', bass:'r.r...r...r.r... r.r...r...f.o.s.'})},
    {n:'บูมแบป',       ...beat({hat:'x.x.x.x.x.x.x.x.', snare:'....X.......X...', kick:'X......x..x.....', bass:'r......r..r.....'})},
    {n:'ร็อก',         ...beat({hat:'x.x.x.x.x.x.x.x.', snare:'....X.......X...', kick:'X.....x.X.x.....', bass:'r.r.r.r.r.r.r.r.'})},
    {n:'เฮาส์ 4 จังหวะ', ...beat({ohat:'..x...x...x...x.', hat:'x...x...x...x...', clap:'....X.......X...', kick:'X...X...X...X...', bass:'..r...r...r...r.'})},
    {n:'เร็กเกตอน',     ...beat({hat:'x.x.x.x.x.x.x.x.', snare:'...x..x....x..x.', kick:'X...x...X...x...', bass:'r.....r.r.....r.'})}
  ];
  const INST = {
    gtr:{n:'กีตาร์ไฟฟ้าใส',g:'กีตาร์',rel:.35}, nylon:{n:'กีตาร์โปร่ง',g:'กีตาร์',rel:.3}, dist:{n:'กีตาร์แตก',g:'กีตาร์',rel:.08},
    piano:{n:'แกรนด์เปียโน',g:'คีย์บอร์ด',rel:.4}, felt:{n:'เปียโนนุ่ม',g:'คีย์บอร์ด',rel:.4}, ep:{n:'เปียโนไฟฟ้า',g:'คีย์บอร์ด',rel:.35},
    bell:{n:'ระฆังเทรบ',g:'ระฆัง',rel:.7}, fmbell:{n:'ระฆังดิจิทัล',g:'ระฆัง',rel:.6}, chime:{n:'ระฆังใส',g:'ระฆัง',rel:.7}, mbox:{n:'กล่องดนตรี',g:'ระฆัง',rel:.6}, kal:{n:'คาลิมบา',g:'ระฆัง',rel:.4}, harp:{n:'ฮาร์ป',g:'ระฆัง',rel:.6},
    pluck:{n:'ซินธ์พลัค',g:'ซินธ์',rel:.18}, rage:{n:'ซินธ์เรจ',g:'ซินธ์',rel:.06}, sine:{n:'ลีดใสๆ',g:'ซินธ์',rel:.12}, pad:{n:'แพดอุ่น',g:'ซินธ์',rel:.7,atk:.02}, dark:{n:'แพดมืด',g:'ซินธ์',rel:.8,atk:.02},
    flute:{n:'ฟลุต',g:'วงออร์เคสตรา',rel:.14}, strings:{n:'เครื่องสาย',g:'วงออร์เคสตรา',rel:.35}, pizz:{n:'สายดีด',g:'วงออร์เคสตรา',rel:.2}, brass:{n:'เครื่องเป่าทองเหลือง',g:'วงออร์เคสตรา',rel:.12}, choir:{n:'เสียงประสาน',g:'วงออร์เคสตรา',rel:.4},
    s808:{n:'808 นุ่ม',g:'808',rel:.05,bass:1}, h808:{n:'808 หนัก',g:'808',rel:.05,bass:1}, d808:{n:'808 แตก',g:'808',rel:.05,bass:1}, reese:{n:'เบสซินธ์',g:'เบส',rel:.06,bass:1}, ebass:{n:'เบสกีตาร์',g:'เบส',rel:.08,bass:1}
  };
  const KITS = {trap:'แทร็ป', rage:'เรจ', plugg:'พลักก์', lofi:'โลไฟ', rock:'กลองสด', pop:'ป๊อป'};
  const CPAT = {pick:'เกาทีละสาย', arp:'ไล่ขึ้นลง', roll:'กดแล้วปล่อยลอย', long:'ลากยาว', strum:'สตรัม', pulse:'ตอก 8 จังหวะ', stab:'ตัดสั้น', bounce:'เด้งแบบเกาะ'};
  const LPAT = {off:'ปิด', pad:'ปูพื้นลอยๆ', drone:'เสียงค้างต่ำ', arp:'ระยิบระยับ', counter:'ตอบทำนอง', oct:'ซ้อนทำนองสูง', stab:'กระแทกพร้อมกลอง'};
  const TRACKS = {drums:'กลอง', perc:'กระทบ', bass:'เบส 808', chords:'คอร์ด', lead:'ทำนอง', layer:'ชั้นเสริม', sfx:'เสียงอื่น', vocal:'เสียงร้อง'};
  /* คลังเสียงทั่วโลก: รวมเข้ากับเครื่องดนตรีเดิม */
  const L_ = typeof LIB === 'undefined' ? null : LIB;
  if (L_) { const fam = Object.fromEntries(L_.FAM); for (const k in L_.INS) { const x = L_.INS[k]; INST[k] = {n: x.n, g: fam[x.f], rel: L_.REL[x.ty], atk: L_.ATK[x.ty], lib: 1, ty: x.ty, f: x.f, ro: x.ro, m: x.m, ...(x.ro === 'b' ? {bass: 1} : {})}; } for (const k in L_.OLD) Object.assign(INST[k], {ty: L_.OLD[k].ty, f: L_.OLD[k].f, ro: L_.OLD[k].ro, m: L_.OLD[k].m}); }
  const SEC = {intro:'อินโทร', hook:'ฮุก', verse:'แรป', bridge:'บริดจ์', outro:'จบ'};

  const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pick = (r, a) => a[Math.floor(r() * a.length)];
  const wpick = (r, a) => { let s = 0; for (const x of a) s += x[1]; let v = r() * s; for (const x of a) if ((v -= x[1]) <= 0) return x[0]; return a[0][0]; };
  const newSeed = () => (Math.random() * 2 ** 31) | 0;
  const uid = () => Math.random().toString(36).slice(2, 10);
  const clone = x => JSON.parse(JSON.stringify(x));

  /* ---------- คอร์ด ---------- */
  const chord = (S, id) => CHORDS[S.mode][id] || CHORDS[S.mode][S.mode === 'min' ? 'i' : 'I'];
  function pcs(S, id, ext = S.ext) {
    const c = chord(S, id), sc = new Set(SCALE[S.mode].map(x => (x + S.key) % 12)), r = (S.key + c.o) % 12, out = TRI[c.q].map(x => (x + r) % 12);
    if (ext > 0) { const m7 = (r + 10) % 12, M7 = (r + 11) % 12; if (c.q === 'min' || id === 'V' || (sc.has(m7) && !sc.has(M7))) out.push(m7); else out.push(M7); }
    if (ext > 1) { const n9 = (r + 2) % 12; if (sc.has(n9)) out.push(n9); }
    return out;
  }
  function chordName(S, id, ext = S.ext) {
    const c = chord(S, id), r = nn(S, S.key + c.o, id[0] === 'b' || (id === 'iv' && S.mode === 'maj')); let s = r + (c.q === 'min' ? 'm' : '');
    if (ext > 0) { const p = pcs(S, id, 1), maj7 = (p[3] - p[0] + 12) % 12 === 11; s += (ext > 1 && pcs(S, id, 2).length > 4) ? (maj7 ? 'maj9' : '9') : (maj7 ? 'maj7' : '7'); }
    return s;
  }
  const near = (n, ps) => { for (let d = 0; d < 7; d++) { if (ps.includes(((n + d) % 12 + 12) % 12)) return n + d; if (ps.includes(((n - d) % 12 + 12) % 12)) return n - d; } return n; };
  function voicing(S, id, prev, lo = 53, hi = 71, max = 4) {
    const p = pcs(S, id); let use = p.slice();
    if (use.length > max) use = [p[0], p[1], p[3], p[4]].filter(x => x != null).slice(0, max);
    let best = null, bs = 1e9;
    for (let b = lo; b < lo + 12; b++) {
      if (!use.includes(b % 12)) continue;
      const v = []; let n = b; const left = new Set(use); while (left.size && n <= hi + 6) { if (left.has(n % 12)) { v.push(n); left.delete(n % 12); } n++; }
      if (left.size) continue;
      const mid = v.reduce((a, x) => a + x, 0) / v.length;
      let s = Math.abs(mid - (lo + hi) / 2) * .6 + (v[v.length - 1] > hi ? 4 : 0);
      if (prev) s += v.reduce((a, x) => a + Math.min(...prev.map(q => Math.abs(q - x))), 0);
      for (let i = 1; i < v.length; i++) if (v[i] - v[i - 1] === 1) s += 1.5;
      if (s < bs) { bs = s; best = v; }
    }
    return best || p.map(x => x + 60);
  }
  const bassNote = (S, id, inst) => { const r = (S.key + chord(S, id).o) % 12; let n = 24 + r; const I = INST[inst] || {}, lo = inst === 'timp' ? 36 : inst === 'ebass' || I.lib ? 28 : 29; while (n < lo) n += 12; return n; };

  /* ---------- ทำนอง ---------- */
  const CELLS = {
    sparse:[[[0,4],[6,2],[8,6]],[[0,6],[8,4],[12,3]],[[0,3],[3,3],[6,8]],[[2,2],[4,4],[10,5]],[[0,2],[2,2],[4,8]],[[0,8],[10,2],[12,4]],[[4,2],[6,2],[8,6]]],
    riff:  [[[0,2],[2,2],[4,2],[8,2],[10,2],[12,3]],[[0,3],[3,3],[6,2],[8,3],[11,3]],[[0,2],[3,2],[6,2],[8,2],[11,2],[14,2]],[[0,2],[4,2],[6,2],[8,4],[12,2],[14,2]],[[0,3],[3,3],[6,4],[12,2],[14,2]]],
    ost:   [[[0,2],[3,2],[6,2],[9,2],[12,2],[14,2]],[[0,1],[2,1],[3,1],[6,1],[8,1],[10,1],[11,1],[14,1]],[[0,2],[2,2],[4,2],[6,2],[8,2],[10,2],[12,2],[14,2]],[[0,3],[4,2],[6,2],[8,3],[12,2],[14,1]]]
  };
  function scaleNotes(S, lo, hi) { const a = []; for (let n = lo; n <= hi; n++) if (SCALE[S.mode].includes(((n - S.key) % 12 + 12) % 12)) a.push(n); return a; }
  function leadOnce(S, chords, cfg, r) {
    const sc = scaleNotes(S, cfg.lo, cfg.hi), cells = CELLS[cfg.t], cp = chords.map(c => pcs(S, c, Math.min(S.ext, 1)));
    const idx = n => { let b = 0, d = 99; sc.forEach((x, i) => { const e = Math.abs(x - n); if (e < d) { d = e; b = i; } }); return b; };
    const isC = (i, b) => cp[b].includes(sc[i] % 12);
    const toC = (i, b, dir = 0) => { for (let d = 0; d < 5; d++) for (const s of dir > 0 ? [1, -1] : [-1, 1]) { const j = i + s * d; if (j >= 0 && j < sc.length && isC(j, b)) return j; } return i; };
    const thin = c => { const k = c.filter((x, i) => i === 0 || r() < .55 + cfg.d); return k.length > 1 ? k : c; };
    const c1 = thin(pick(r, cells)), c2 = thin(pick(r, cells)), rh = [c1, c2, c1, r() < .5 ? c2 : thin(pick(r, cells))];
    const mid = (sc.length - 1) * (.42 + r() * .2), notes = []; let shape = null, i = toC(Math.round(mid + (r() - .5) * 4), 0, r() < .5 ? 1 : -1);
    for (let b = 0; b < 4; b++) {
      const copy = b === 2 && shape; if (b > 0) i = toC(copy ? notes[0].i : i + (r() < .5 ? 1 : -1), b, r() - .5);
      const base = i, dl = []; let last = 0;
      rh[b].forEach(([s, l], k) => {
        if (k) {
          let st; if (copy && shape[k] != null) st = shape[k] - (i - base); else {
            st = wpick(r, [[1, .3], [-1, .34], [2, .13], [-2, .13], [0, cfg.t === 'ost' ? .3 : .1], [4, .05], [-3, .05]]);
            if (Math.abs(last) > 2) st = -Math.sign(last); if (i + st > sc.length - 2) st = -Math.abs(st) || -1; if (i + st < 1) st = Math.abs(st) || 1;
          }
          i = Math.max(0, Math.min(sc.length - 1, i + st)); last = st;
          if ((s % 8 === 0 || l >= 4) && !isC(i, b)) i = toC(i, b, st);
        }
        dl.push(i - base); notes.push({s: b * 16 + s, l, n: sc[i], i, v: s % 8 === 0 ? .95 : s % 4 === 0 ? .85 : .72});
      });
      if (b === 0) shape = dl;
    }
    const z = notes[notes.length - 1]; z.i = toC(z.i, 3); z.n = sc[z.i]; z.l = Math.min(64 - z.s, Math.max(z.l, 4)); 
    return notes;
  }
  function leadScore(S, n, chords) {
    const p = n.map(x => x.n), rg = Math.max(...p) - Math.min(...p), u = new Set(p).size; let s = 0;
    s -= Math.abs(rg - 10) * .5 + (rg < 5 ? 5 : 0); s += Math.min(u, 6); let same = 0;
    for (let i = 1; i < p.length; i++) { const d = Math.abs(p[i] - p[i - 1]); if (d > 9) s -= 3; else if (d > 5) s -= .8; if (d === 0) same++; else same = 0; if (same > 2) s -= 2; }
    const strong = n.filter(x => x.s % 8 === 0 || x.l >= 4), ok = strong.filter(x => pcs(S, chords[x.s >> 4], 1).includes(x.n % 12)).length;
    s += 6 * ok / Math.max(1, strong.length); const top = Math.max(...p); if (p.filter(x => x === top).length <= 2) s += 1.5;
    if ([S.key % 12, (S.key + 7) % 12].includes(p[p.length - 1] % 12)) s += 1.5; return s;
  }
  function genLead(S, chords, seed, o = {}) {
    const st = STYLES[S.style], m = MOODS[S.mood] || MOODS.sad, r = rng(seed), base = {...st.lead, ...o};
    const sh = (o.reg ?? m.reg) * 3; const cfg = {t: base.t, lo: base.lo + sh, hi: base.hi + sh, d: Math.max(.1, Math.min(1, base.d + (o.dens ?? m.dens)))};
    let best = null, bs = -1e9; for (let k = 0; k < 28; k++) { const n = leadOnce(S, chords, cfg, r), s = leadScore(S, n, chords) + r() * 1.5; if (s > bs) { bs = s; best = n; } }
    return best.map(({s, l, n, v}) => ({s, l, n, v}));
  }
  /* คอร์ดเปลี่ยน → ขยับโน้ตที่เคยอยู่ในคอร์ดให้ยังอยู่ในคอร์ด */
  function refit(S, notes, oldC, newC, S0 = S) {
    return notes.map(x => { const b = Math.min(3, x.s >> 4); if (oldC[b] === newC[b] && S0 === S) return x;
      const was = pcs(S0, oldC[b], 1).includes(x.n % 12), strong = x.s % 8 === 0 || x.l >= 4; const c = pcs(S, newC[b], 1);
      if ((was || strong) && !c.includes(x.n % 12)) return {...x, n: near(x.n, c)}; const sc = SCALE[S.mode].map(d => (d + S.key) % 12); return sc.includes(x.n % 12) ? x : {...x, n: near(x.n, sc)}; });
  }
  /* เส้นที่วาด (0..1 ต่อช่วงเวลา) → ทำนอง */
  function fromContour(S, chords, pts, from, to, lo, hi, seed) {
    const r = rng(seed || 1), sc = scaleNotes(S, lo, hi), st = STYLES[S.style], cells = CELLS[st.lead.t], c1 = pick(r, cells), c2 = pick(r, cells), out = [];
    const at = x => { if (x <= pts[0].x) return pts[0].y; for (let i = 1; i < pts.length; i++) if (x <= pts[i].x) { const a = pts[i - 1], b = pts[i], u = (x - a.x) / Math.max(1e-6, b.x - a.x); return a.y + (b.y - a.y) * u; } return pts[pts.length - 1].y; };
    const x0 = pts[0].x, x1 = pts[pts.length - 1].x;
    for (let b = from >> 4; b < to >> 4; b++) for (const [s, l] of (b % 2 ? c2 : c1)) {
      const t = b * 16 + s; if (t < x0 - 1 || t > x1 + 1) continue;
      let n = lo + at(t) * (hi - lo); n = near(Math.round(n), (s % 8 === 0 || l >= 4) ? pcs(S, chords[b], 1) : SCALE[S.mode].map(d => (d + S.key) % 12));
      out.push({s: t, l, n: Math.max(sc[0], Math.min(sc[sc.length - 1], n)), v: s % 8 === 0 ? .95 : .78});
    }
    return out;
  }

  /* ---------- ลายการเล่นคอร์ด → โน้ต ---------- */
  function chordEvents(S, chords, pat, inst) {
    const ev = []; let prev = null; const guitar = INST[inst] && (INST[inst].g === 'กีตาร์' || (INST[inst].lib && INST[inst].f === 'gtr'));
    chords.forEach((id, b) => {
      const v = voicing(S, id, prev, guitar ? 55 : 53, guitar ? 72 : 70), t = b * 16; prev = v; const root = (S.key + chord(S, id).o) % 12;
      let low = 36 + root; if (low < 40) low += 12; const p = (s, l, n, vel) => ev.push({t: t + s, d: l, n, v: vel}); const all = (s, l, vel, st = 0, dn = 1) => (dn ? v : v.slice().reverse()).forEach((n, i) => p(s + i * st, Math.max(.5, l - i * st), n, vel * (1 - i * .03)));
      const V = [...v, v[0] + 12];
      if (pat === 'long') { if (b && chords[b - 1] === id) { ev.filter(e => e._b === b - 1).forEach(e => { e.d += 16; e._b = b; }); } else { const k = ev.length; all(0, 16, .8); p(0, 16, low, .6); ev.slice(k).forEach(e => e._b = b); } }
      else if (pat === 'roll') { all(0, 9.5, .82, .22); p(0, 9.5, low, .6); all(10, 5.5, .6, .16); }
      else if (pat === 'arp') { [0, 1, 2, V.length - 1, 2, 1, 2, 1].forEach((k, i) => p(i * 2, i % 2 ? 2.4 : 3.6, V[Math.min(k, V.length - 1)], i % 4 === 0 ? .85 : .68)); p(0, 14, low, .55); }
      else if (pat === 'pick') { p(0, 8, low, .85); p(8, 8, low + (low + 7 < 58 ? 7 : -5), .7); [null, 1, 2, V.length - 1, 1, 2, V.length - 1, 2].forEach((k, i) => k != null && p(i * 2, 4.5, V[Math.min(k, V.length - 1)], i % 2 ? .62 : .74)); }
      else if (pat === 'strum') { [[0, 4, 1, .9], [4, 2, 1, .7], [6, 4, 0, .62], [10, 2, 0, .66], [12, 2, 1, .78], [14, 2, 0, .6]].forEach(([s, l, dn, vel]) => all(s, l + .6, vel, .11, dn)); p(0, 5, low, .8); }
      else if (pat === 'pulse') { const pw = [low, low + 7, low + 12]; for (let s = 0; s < 16; s += 2) pw.forEach(n => p(s, 1.8, n, s % 8 === 0 ? .92 : s % 4 === 0 ? .8 : .7)); }
      else if (pat === 'stab') { [[0, 2, .95], [3, 1.5, .7], [6, 1.5, .75], [8, 2, .9], [11, 1.5, .7], [14, 1.5, .72]].forEach(([s, l, vel]) => all(s, l, vel)); p(0, 2, low, .8); p(8, 2, low, .7); }
      else if (pat === 'bounce') { [[0, 2.5, .8], [3, 2.5, .72], [6, 1.6, .78], [8, 2.5, .74], [11, 2.5, .7], [14, 1.6, .72]].forEach(([s, l, vel], i) => { if (i % 3 === 0) p(s, l, low, .75); all(s, l, vel, .06); }); }
    });
    ev.forEach(e => delete e._b); return ev;
  }
  function layerEvents(S, L, kind) {
    const ev = [], C = L.chords; if (kind === 'off') return ev; let prev = null;
    if (kind === 'oct') return L.lead.map(x => ({t: x.s, d: x.l, n: x.n + 12, v: x.v * .7}));
    C.forEach((id, b) => {
      const t = b * 16, root = (S.key + chord(S, id).o) % 12, p = pcs(S, id);
      if (kind === 'pad') { const v = voicing(S, id, prev, 60, 78, 3); prev = v; if (b && C[b - 1] === id) ev.filter(e => e._b === b - 1).forEach(e => { e.d += 16; e._b = b; }); else v.forEach(n => ev.push({t, d: 16, n, v: .7, _b: b})); }
      else if (kind === 'drone') { let n = 48 + root; if (n > 55) n -= 12; ev.push({t, d: 16, n, v: .75}, {t, d: 16, n: n + 7, v: .6}); }
      else if (kind === 'arp') { const v = voicing(S, id, prev, 72, 88, 3); prev = v; const o = [...v, v[0] + 12]; for (let i = 0; i < 16; i++) if (i % 2 === 0 || i % 8 === 3) ev.push({t: t + i, d: 1, n: o[(i * 3) % o.length], v: i % 4 === 0 ? .6 : .42}); }
      else if (kind === 'counter') { const a = near(76, [p[1]]), c = near(79, [p[2] ?? p[0]]); ev.push({t: t + 4, d: 4, n: a, v: .6}, {t: t + 12, d: 6, n: c, v: .5}); }
      else if (kind === 'stab') { const v = voicing(S, id, prev, 53, 70, 3); prev = v; for (const [s, vel] of [[0, .95], [6, .7], [14, .75]]) v.forEach(n => ev.push({t: t + s, d: 2, n, v: vel})); }
    });
    ev.forEach(e => delete e._b); return ev;
  }

  /* ---------- รวมเป็นเหตุการณ์ให้เครื่องเล่น ---------- */
  const VEL = [0, .8, .45, 1, .72, .72, .72];
  /* ---------- ช่องเสียง: แต่ละท่อนแบ่งเป็นช่องละ 4 ห้อง ช่องหนึ่งใส่ลูป A/B ของเพลงนี้ หรือเสียงจากคลังก็ได้ ---------- */
  const ROWS = ['drums', 'perc', 'bass', 'chords', 'lead', 'layer'], base = v => v === 'A' || v === 'B', FX4 = ['crash', 'rev', 'riser', 'impact'];
  const lid = v => { const i = v.indexOf('~'); return i < 0 ? {id: v, n: 0} : {id: v.slice(0, i), n: +v.slice(i + 1) || 0}; };
  const rowOf = v => { const {id} = lid(v); if (/^(bt\d|st_)/.test(id)) return 'drums'; if (id.slice(0, 2) === 'p_') return 'perc'; if (id.slice(0, 2) === 'x_' || FX4.includes(id)) return 'sfx'; const I = INST[id]; return !I ? null : {b: 'bass', c: 'chords', l: 'lead', y: 'layer'}[I.ro] || 'lead'; };
  /* เสียงนี้วางแถวไหนได้บ้าง: เครื่องที่มีโน้ตเล่นเป็นทำนอง คอร์ด หรือปูพื้นก็ได้ */
  const fits = (v, tr) => { const a = rowOf(v), T3 = ['chords', 'lead', 'layer']; return !!a && (a === tr || (T3.includes(a) && T3.includes(tr))); };
  const known = (v, tr) => { const {id, n} = lid(v); if (n > 999 || !fits(v, tr)) return false; if (tr === 'drums') return id.slice(0, 2) === 'bt' ? !!BEATS[+id.slice(2)] : !!STYLES[id.slice(3)]; if (tr === 'perc') return !!(L_ && L_.PER[id]); if (tr === 'sfx') return !!(L_ && L_.SFX[id]); return !!INST[id]; };
  function cells(q, tr) { const c = q.cl && q.cl[tr]; return Array.from({length: q.bars / 4}, (_, i) => c ? c[i] || '' : tr !== 'perc' && q.on[tr] ? q.loop : ''); }
  /* ที่ได้ยินจริง: ท่อนที่ตั้งว่า 4 ห้องแรกไม่มีกลอง ช่องแรกจะว่าง */
  const heard = (q, tr) => { const a = cells(q, tr); if (q.fx.bare && ['drums', 'perc', 'bass'].includes(tr)) a[0] = ''; return a; };
  function setCells(q, tr, a) {
    const v = a[0] || ''; if (a.every(x => (x || '') === v) && (v === '' || (v === q.loop && tr !== 'perc'))) { if (q.cl) { delete q.cl[tr]; if (!Object.keys(q.cl).length) delete q.cl; } if (tr !== 'perc') q.on[tr] = v ? 1 : 0; }
    else { (q.cl = q.cl || {})[tr] = a.map(x => x || ''); if (tr !== 'perc') q.on[tr] = a.some(Boolean) ? 1 : 0; }
  }
  function unbare(q) { if (!q.fx.bare) return; const a = ['drums', 'perc', 'bass'].map(t => [t, heard(q, t)]); q.fx.bare = 0; for (const [t, c] of a) setCells(q, t, c); }
  function setLoop(q, v) { if (q.loop === v) return; const o = q.loop, a = q.cl ? Object.keys(q.cl).map(t => [t, cells(q, t).map(x => x === o ? v : x)]) : []; q.loop = v; for (const [t, c] of a) setCells(q, t, c); }
  function setBars(q, n) { const a = q.cl ? Object.keys(q.cl).map(t => [t, cells(q, t)]) : []; q.bars = n; for (const [t, c] of a) setCells(q, t, Array.from({length: n / 4}, (_, i) => c[Math.min(i, c.length - 1)])); if (q.sx) { q.sx = q.sx.filter(x => x.o < n * 16); if (!q.sx.length) delete q.sx; } }
  /* ช่วงเสียงที่เครื่องนั้นเล่นได้จริง */
  const span = id => { const s = typeof SAMPLES !== 'undefined' && SAMPLES[id]; if (!s) return [40, 90]; const m = s.n.map(x => x.m).filter(x => x); return [Math.min(...m) - 6, Math.max(...m) + 8]; };
  const octFit = (id, mean) => { const [a, b] = span(id), t = INST[id].m || Math.max(a + 8, Math.min(b - 8, mean)); return Math.abs(t - mean) > 7 ? Math.round((t - mean) / 12) * 12 : 0; };
  const inSpan = (id, ev, d) => { const [a, b] = span(id); return ev.map(e => ({...e, n: e.n + d})).filter(e => e.n >= a && e.n <= b); };
  const CPS = {k: ['roll', 'arp', 'stab', 'long'], o: ['long', 'bounce', 'stab'], g: ['pick', 'strum', 'arp'], s: ['long'], e: ['long', 'pulse'], m: ['arp', 'roll'], y: ['pulse', 'long', 'stab', 'arp'], p: ['long'], h: ['stab']};
  const LPS = {s: ['pad', 'counter', 'drone'], e: ['pad', 'drone'], p: ['pad', 'drone'], o: ['pad', 'drone'], k: ['arp', 'counter', 'pad'], g: ['arp', 'counter', 'pad'], m: ['arp', 'counter', 'pad'], y: ['arp', 'pad', 'counter'], h: ['stab']};
  const LCF = {s: ['sparse', .55], e: ['sparse', .4], o: ['riff', .45], k: ['riff', .55], g: ['riff', .6], m: ['riff', .5], y: ['ost', .55], p: ['sparse', .25], h: ['sparse', .25]};
  const hash = t => { let h = 7; for (let i = 0; i < t.length; i++) h = Math.imul(h, 31) + t.charCodeAt(i) | 0; return h >>> 0; };
  /* ทำนองของเครื่องจากคลัง: แต่งครั้งเดียวแล้วเก็บไว้ เปลี่ยนคีย์หรือคอร์ดทีหลังก็ขยับตาม */
  function newPat(S, v, chords) { const {id, n} = lid(v), I = INST[id], [t, d] = LCF[I.ty] || LCF.k, [a, b] = span(id), c = Math.round(I.m || Math.max(a + 12, Math.min(b - 12, 73))); return {k: S.key, m: S.mode, c: chords.slice(), n: genLead(S, chords, (S.seed + hash(id) + n * 7919) % 2147483647, {t: n % 3 === 2 && t !== 'sparse' ? 'sparse' : n % 3 === 1 && t === 'sparse' ? 'riff' : t, lo: c - 9, hi: c + 9, d, reg: 0})}; }
  const tmpP = new Map(), pcache = new WeakMap();
  function patOf(S, v) { const q = S.pats && S.pats[v]; if (q) return q; const c = S.loops.A.chords, k = [S.seed, S.style, S.mood, S.key, S.mode, S.ext, c, v].join('|'); let p = tmpP.get(k); if (!p) { if (tmpP.size > 80) tmpP.clear(); tmpP.set(k, p = newPat(S, v, c)); } return p; }
  function keepPats(S) { const o = {}; for (const q of S.sections) for (const v of (q.cl && q.cl.lead) || []) if (v && !base(v)) o[v] = patOf(S, v); if (Object.keys(o).length) S.pats = o; else delete S.pats; }
  function patNotes(S, v, chords) {
    const p = patOf(S, v), k = [S.key, S.mode, S.ext, ...chords].join(), h = pcache.get(p); if (h && h.k === k) return h.n; const d = ((S.key - p.k + 18) % 12) - 6;
    const n = refit(S, d ? p.n.map(x => ({...x, n: x.n + d})) : p.n, p.c, chords, p.m === S.mode ? S : {...S, mode: p.m}); pcache.set(p, {k, n}); return n;
  }
  const drumOf = (S, v) => { if (base(v)) return {d: S.loops[v].drums, b: S.loops[v].bass}; const {id} = lid(v); if (id.slice(0, 2) === 'bt') { const b = BEATS[+id.slice(2)]; return {d: b.drums, b: b.bass}; } const t = STYLES[id.slice(3)]; return {d: t.A.drums, b: t.A.bass, kit: t.kit}; };
  function percEvents(S, v, r) {
    const {id, n} = lid(v), P = L_ && L_.PER[id], ev = []; if (!P) return ev; const pt = P.pt[n % P.pt.length], sh = n >= P.pt.length ? [0, 4, 8, 12][Math.floor(n / P.pt.length) % 4] : 0;
    for (const l in pt) { const a = pt[l]; for (let s = 0; s < 64; s++) { const c = +a[(s + (s % 16 >= 8 ? sh : 0)) % a.length]; if (c) ev.push({s, l, v: c / 9 * (.93 + r() * .12)}); } } return ev;
  }

  /* hv = คอร์ดของลูปไหน   C = เสียงของแต่ละแถวในช่องนี้ */
  function cellEvents(S, hv, C, fill, seedShift = 0) {
    const H = S.loops[hv].chords, ev = [], r = rng(S.seed + seedShift * 977 + 5), sw = t => (Math.floor(t) % 2 ? S.swing * .5 : 0);
    const lazy = S.swing > .2 ? .06 : .015, D = C.drums ? drumOf(S, C.drums) : null;
    if (D) for (const lane of LANES) { const a = D.d[lane]; for (let s = 0; s < 64; s++) { const c = a[s % 32]; if (!c) continue;
      if (fill && s >= 56) { if (fill === 'drop') continue; if (fill === 'roll' && (lane === 'snare' || lane === 'clap')) continue; }
      const hum = lane === 'kick' ? 0 : (r() - .5) * lazy, v = VEL[c] * (.94 + r() * .12), t = Math.max(0, s + sw(s) + hum), k = D.kit ? {kit: D.kit} : null;
      if (c < 4) ev.push({t, k: 'd', l: lane, v, ...k}); else { const n = c - 2; for (let i = 0; i < n; i++) ev.push({t: s + i / n, k: 'd', l: lane, v: v * (.72 + .3 * i / n), ...k}); } } }
    if (D && fill === 'roll') for (let i = 0; i < 8; i++) if (i % 2 === 0 || i > 3) ev.push({t: 56 + i, k: 'd', l: 'snare', v: .42 + i * .075, ...(D.kit ? {kit: D.kit} : {})});
    if (C.bass) { const own = base(C.bass), B = own ? S.loops[C.bass].bass : D ? D.b : S.loops[hv].bass, inst = own ? S.inst.bass : lid(C.bass).id, hits = []; for (let s = 0; s < 64; s++) if (B[s % 32]) hits.push([s, B[s % 32]]);
      const cut = fill === 'drop' ? 56 : 64;
      hits.forEach(([s, c], i) => { if (c === 5 || s >= cut) return; const nx = Math.min(cut, i + 1 < hits.length ? hits[i + 1][0] : 64), n0 = bassNote(S, H[s >> 4], inst), n = c === 2 ? n0 + (n0 + 7 > 43 ? -5 : 7) : c === 3 ? n0 + 12 : n0;
        ev.push({t: s + sw(s), k: 'n', tr: 'bass', n, d: nx - s, v: s % 8 === 0 ? .95 : .85, ...(c === 4 ? {sl: n0 + 12} : {}), ...(own ? {} : {i: inst})}); }); }
    const lim = fill === 'drop' ? 60 : 64, put = (tr, a, i) => { for (const e of a) if (e.t < lim) ev.push({...e, t: e.t + sw(e.t), k: 'n', tr, v: tr === 'chords' ? e.v * (.95 + r() * .08) : e.v, ...(i ? {i} : {})}); };
    if (C.chords) { if (base(C.chords)) put('chords', chordEvents(S, H, S.pat.chords, S.inst.chords)); else { const {id, n} = lid(C.chords), p = CPS[INST[id].ty] || CPS.k; put('chords', inSpan(id, chordEvents(S, H, p[n % p.length], id), octFit(id, 62)), id); } }
    if (C.lead) { const own = base(C.lead), L = own && S.loops[C.lead], N = !own ? patNotes(S, C.lead, H) : C.lead === hv || L.chords.every((c, i) => c === H[i]) ? L.lead : refit(S, L.lead, L.chords, H); put('lead', N.map(x => ({t: x.s, d: x.l, n: x.n, v: x.v})), own ? null : lid(C.lead).id); }
    if (C.layer) { const own = base(C.layer), L = {chords: H, lead: S.loops[own ? C.layer : hv].lead}; if (own) put('layer', layerEvents(S, L, S.pat.layer)); else { const {id, n} = lid(C.layer), I = INST[id], p = I.ty === 's' && I.m < 52 ? ['drone', 'pad'] : LPS[I.ty] || LPS.k, k = p[n % p.length]; put('layer', inSpan(id, layerEvents(S, L, k), octFit(id, {pad: 69, drone: 53, arp: 80, counter: 77, stab: 61}[k])), id); } }
    if (C.perc) for (const e of percEvents(S, C.perc, r)) if (!(fill === 'drop' && e.s >= 56)) ev.push({t: Math.max(0, e.s + sw(e.s) + (r() - .5) * lazy), k: 'p', f: lid(C.perc).id, l: e.l, v: e.v});
    ev.sort((a, b) => a.t - b.t); return ev;
  }
  const loopEvents = (S, id, on, fill, seedShift) => cellEvents(S, id, Object.fromEntries(ROWS.map(t => [t, t !== 'perc' && on[t] ? id : ''])), fill, seedShift);
  /* ลองฟังเสียงเดียวในแบบที่จะได้ยินเมื่อวางลงแถวนั้น */
  const phrase = (S, v, tr, hv = 'A') => cellEvents(S, hv, {[tr]: v}, null, 1);
  /* เสียงจากคลังที่เพลงนี้ใช้อยู่ */
  function used(S) { const o = new Set(); for (const q of S.sections) { if (q.cl) for (const t in q.cl) for (const v of q.cl[t]) if (v && !base(v) && t !== 'drums') o.add(lid(v).id); if (q.sx) for (const x of q.sx) if (!FX4.includes(x.i)) o.add(x.i); } return o; }
  const has = (S, tr) => tr === 'sfx' ? S.sections.some(q => q.sx && q.sx.length) : tr === 'perc' ? S.sections.some(q => cells(q, 'perc').some(Boolean)) : true;
  const ALL = {drums:1, bass:1, chords:1, lead:1, layer:1, vocal:1};
  /* ov = {tr, v}: ลองแทนทั้งแถวด้วยเสียงหนึ่งชั่วคราว */
  function songEvents(S, ov) {
    const ev = []; let bar = 0; const secs = [];
    S.sections.forEach((q, si) => {
      const t0 = bar * 16, n = q.bars / 4; secs.push({...q, start: t0, len: q.bars * 16});
      const R = ROWS.map(t => [t, ov && ov.tr === t ? Array(n).fill(ov.v) : heard(q, t)]);
      for (let k = 0; k < n; k++) {
        const last = k === n - 1, C = {}; for (const [t, a] of R) C[t] = a[k];
        for (const e of cellEvents(S, base(C.chords) ? C.chords : q.loop, C, last && q.fx.fill && q.fx.fill !== 'none' ? q.fx.fill : null, si * 7 + k)) ev.push({...e, t: e.t + t0 + k * 64});
      }
      if (q.sx) for (const x of q.sx) if (x.o < q.bars * 16) ev.push({t: t0 + x.o, k: 'x', i: x.i, g: x.g ?? 1, ...(L_ && L_.SFX[x.i] && L_.SFX[x.i].a ? {d: Math.min(x.n || 1e9, q.bars * 16 - x.o)} : {})});
      if (q.fx.crash) ev.push({t: t0, k: 'fx', l: 'crash', v: .55}); if (q.fx.boom) ev.push({t: t0, k: 'fx', l: 'impact', v: .6});
      if (q.fx.riser) ev.push({t: t0 + q.bars * 16, k: 'fx', l: 'riser', v: .4, end: 1}, {t: t0 + q.bars * 16, k: 'fx', l: 'rev', v: .5, end: 1});
      if (q.fx.filter === 'in') ev.push({t: t0, k: 'filt', a: 420, b: 16000, d: q.bars * 16}); if (q.fx.filter === 'out') ev.push({t: t0, k: 'filt', a: 16000, b: 500, d: q.bars * 16}); if (q.fx.filter === 'low') ev.push({t: t0, k: 'filt', a: 1100, b: 1100, d: q.bars * 16});
      bar += q.bars;
    });
    ev.sort((a, b) => a.t - b.t); return {ev, secs, len: bar * 16};
  }

  /* ---------- สร้างเพลง ---------- */
  const on = (d, b, c, l, y) => ({drums:d, bass:b, chords:c, lead:l, layer:y, vocal:1});
  const fx = o => ({filter:'none', fill:'none', crash:0, boom:0, riser:0, bare:0, ...o});
  function defaultSections(S) {
    const f = S.bpm >= 115 ? 2 : 1, q = (t, loop, bars, o, x, lyr) => ({id: uid(), t, loop, bars, on: o, fx: fx(x), lyr});
    return [
      q('intro','A',4 * f, on(0,0,1,1,1), {filter:'in', riser:1}),
      q('hook','A',8 * f, on(1,1,1,1,1), {crash:1, boom:1, fill:'roll'}, 'hook'),
      q('verse','B',8 * (f === 1 ? 2 : 2), on(1,1,1,0,0), {fill:'drop', riser:1}, 'v1'),
      q('hook','A',8 * f, on(1,1,1,1,1), {crash:1, fill:'roll'}, 'hook'),
      q('verse','B',8 * 2, on(1,1,1,0,1), {bare:1, fill:'drop', riser:1}, 'v2'),
      q('hook','A',8 * f, on(1,1,1,1,1), {crash:1, boom:1, fill:'none'}, 'hook'),
      q('outro','A',4 * f, on(0,0,1,1,1), {filter:'out'})
    ];
  }
  function make(o = {}) {
    const style = STYLES[o.style] ? o.style : 'emo', st = STYLES[style], mood = MOODS[o.mood] ? o.mood : st.mood, m = MOODS[mood], seed = o.seed ?? newSeed(), r = rng(seed);
    const maj = r() < Math.min(.9, st.maj * .5 + m.maj * (st.maj > 0 ? .8 : .1)); const mode = o.mode || (maj ? 'maj' : 'min');
    const S = {v:1, id: uid(), title: o.title || '', idea: o.idea || '', style, mood, seed, bpm: Math.round(o.bpm || st.bpm + m.bpm + (r() - .5) * 6), swing: st.swing,
      key: o.key ?? pick(r, [5,6,7,9,9,0,2,4,1,10]), mode, ext: st.ext, kit: st.kit, inst: {...st.inst}, pat: {...st.pat}, loops: {}, sections: [], lyrics: {}, vocals: [], done: {},
      mix: {drums:{v:.84,p:0,r:.05},bass:{v:.68,p:0,r:0},chords:{v:.62,p:0,r:.32},lead:{v:.7,p:0,r:.38},layer:{v:.44,p:0,r:.45},vocal:{v:.9,p:0,r:.25},perc:{v:.62,p:0,r:.12},sfx:{v:.72,p:0,r:.1}},
      fx: {reverb:.35, delay:.25, dirt:.2, tone:.5, vinyl:0, rain:0, loud:'stream', ...st.fx}, duck: st.duck, created: Date.now(), updated: Date.now()};
    for (const k in st.vol || {}) S.mix[k].v = st.vol[k]; S.fx.reverb = Math.max(.05, Math.min(.8, S.fx.reverb + m.rev)); S.fx.dirt = Math.max(0, Math.min(1, S.fx.dirt + m.dirt));
    const list = PROGS[mode], good = list.filter(p => p.m.includes(mood)), prog = o.chords && o.chords.length === 4 && o.chords.every(c => CHORDS[mode][c]) ? o.chords : pick(r, good.length ? good : list).c;
    const c = prog.slice();
    S.loops.A = {chords: c, drums: clone(st.A.drums), bass: st.A.bass.slice(), lead: genLead(S, c, seed + 1)};
    S.loops.B = {chords: c.slice(), drums: clone(st.B.drums), bass: st.B.bass.slice(), lead: genLead(S, c, seed + 2, {t: 'sparse', d: .2, dens: -.05})};
    S.sections = defaultSections(S); return S;
  }
  /* ตรวจเพลงที่มาจากไฟล์หรือคลังเก่า: ค่าที่ขาดหรือผิดจะใช้ค่าตั้งต้นแทน */
  function clean(o) {
    o = o && typeof o === 'object' ? o : {}; const hasK = (t, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(t, k), b = make({style: hasK(STYLES, o.style) ? o.style : 'emo', seed: 1}), num = (v, lo, hi, d) => typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d, int = (v, lo, hi, d) => Math.round(num(v, lo, hi, d)), str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', ID = v => typeof v === 'string' && /^[\w-]{1,48}$/.test(v) ? v : uid(), one = v => v ? 1 : 0, cells = (a, hi) => Array.from({length: 32}, (_, i) => int(a && a[i], 0, hi, 0));
    const S = {...b, id: ID(o.id), title: str(o.title, 60), idea: str(o.idea, 1000), mood: hasK(MOODS, o.mood) ? o.mood : b.mood, seed: num(o.seed, 0, 1e15, 1), bpm: int(o.bpm, 60, 190, b.bpm), swing: num(o.swing, 0, .5, b.swing), key: int(o.key, 0, 11, 0), mode: o.mode === 'maj' ? 'maj' : 'min', ext: int(o.ext, 0, 2, b.ext), kit: hasK(KITS, o.kit) ? o.kit : b.kit, duck: num(o.duck, 0, 1, b.duck), created: num(o.created, 0, 1e14, Date.now()), updated: num(o.updated, 0, 1e14, Date.now()), lyrics: {}, vocals: [], done: {}};
    const I = o.inst || {}, P = o.pat || {}, C = CHORDS[S.mode]; for (const k in S.inst) if (hasK(INST, I[k]) && !!INST[I[k]].bass === (k === 'bass')) S.inst[k] = I[k]; if (hasK(CPAT, P.chords)) S.pat.chords = P.chords; if (hasK(LPAT, P.layer)) S.pat.layer = P.layer;
    for (const k of ['A', 'B']) { const x = (o.loops || {})[k] || {}, ok = Array.isArray(x.chords) && x.chords.length === 4 && x.chords.every(c => hasK(C, c)); S.loops[k] = {chords: ok ? x.chords.slice() : PROGS[S.mode][0].c.slice(), drums: Object.fromEntries(LANES.map(l => [l, cells(x.drums && x.drums[l], 6)])), bass: cells(x.bass, 5), lead: (Array.isArray(x.lead) ? x.lead : []).slice(0, 200).filter(n => n && isFinite(n.s) && isFinite(n.n)).map(n => ({...(n.v != null ? {v: num(n.v, .05, 1, .85)} : {}), s: int(n.s, 0, 63, 0), l: int(n.l, 1, 64, 2), n: int(n.n, 24, 108, 72)}))}; }
    const F = {filter: ['none', 'in', 'out', 'low'], fill: ['none', 'roll', 'drop']}; S.sections = (Array.isArray(o.sections) ? o.sections : []).slice(0, 60).filter(x => x && hasK(SEC, x.t)).map(x => { const n = x.on || {}, f = x.fx || {}, r = {id: ID(x.id), t: x.t, loop: x.loop === 'B' ? 'B' : 'A', bars: int(int(x.bars, 4, 32, 8) / 4, 1, 8, 2) * 4, on: {drums: one(n.drums), bass: one(n.bass), chords: one(n.chords), lead: one(n.lead), layer: one(n.layer), vocal: n.vocal === 0 ? 0 : 1}, fx: fx({filter: F.filter.includes(f.filter) ? f.filter : 'none', fill: F.fill.includes(f.fill) ? f.fill : 'none', crash: one(f.crash), boom: one(f.boom), riser: one(f.riser), bare: one(f.bare)})}; if (typeof x.lyr === 'string' && /^(hook|[vb]\d{1,3})$/.test(x.lyr)) r.lyr = x.lyr;
      if (x.cl && typeof x.cl === 'object') for (const t of ROWS) if (Array.isArray(x.cl[t])) setCells(r, t, Array.from({length: r.bars / 4}, (_, i) => { const v = x.cl[t][i]; return typeof v === 'string' && v.length < 32 && ((base(v) && t !== 'perc') || known(v, t)) ? v : ''; }));
      if (Array.isArray(x.sx)) { const a = x.sx.slice(0, 60).filter(z => z && typeof z.i === 'string' && known(z.i, 'sfx')).map(z => ({i: z.i, o: int(z.o, 0, r.bars * 16 - 1, 0), g: num(z.g, 0, 2, 1), ...(z.n ? {n: int(z.n, 1, 512, 64)} : {})})); if (a.length) r.sx = a; } return r; }); if (!S.sections.length) S.sections = defaultSections(S);
    for (const [k, v] of Object.entries(o.lyrics || {})) if (/^(hook|[vb]\d{1,3})$/.test(k)) S.lyrics[k] = str(v, 6000); for (const [k, v] of Object.entries(o.done || {})) if (v && /^[a-z]+\.[a-z]+$/i.test(k)) S.done[k] = 1;
    S.vocals = (Array.isArray(o.vocals) ? o.vocals : []).slice(0, 40).filter(v => v && typeof v === 'object').map(v => { const t = v.tune || {}; return {id: ID(v.id), name: str(v.name, 40) || 'เสียงร้อง', start: int(v.start, 0, 1e5, 0), nudge: num(v.nudge, -1000, 1000, 0), gain: num(v.gain, 0, 2, 1), mute: !!v.mute, dbl: !!v.dbl, tune: {on: !!t.on, r: num(t.r, 0, 1, .8), ...(t.amt != null ? {amt: num(t.amt, 0, 1, .9)} : {}), ...(t.speed != null ? {speed: num(t.speed, 0, 1, .03)} : {})}}; });
    if (o.pats && typeof o.pats === 'object') { S.pats = {}; for (const [k, p] of Object.entries(o.pats).slice(0, 200)) { if (!p || k.length > 31 || !['lead', 'chords', 'layer'].includes(rowOf(k)) || !known(k, 'lead')) continue; const m = p.m === 'maj' ? 'maj' : 'min'; if (!Array.isArray(p.c) || p.c.length !== 4 || !p.c.every(c => hasK(CHORDS[m], c)) || !Array.isArray(p.n)) continue; S.pats[k] = {k: int(p.k, 0, 11, S.key), m, c: p.c.slice(), n: p.n.slice(0, 120).filter(n => n && isFinite(n.s) && isFinite(n.n)).map(n => ({s: int(n.s, 0, 63, 0), l: int(n.l, 1, 64, 2), n: int(n.n, 20, 116, 72), v: num(n.v, .05, 1, .85)}))}; } }
    for (const k in S.mix) { const m = (o.mix || {})[k] || {}, d = S.mix[k]; S.mix[k] = {v: num(m.v, 0, 1, d.v), p: num(m.p, -1, 1, d.p), r: num(m.r, 0, 1, d.r), ...(m.m ? {m: 1} : {}), ...(m.s ? {s: 1} : {})}; } for (const k in S.fx) S.fx[k] = k === 'loud' ? ((o.fx || {}).loud === 'loud' ? 'loud' : 'stream') : num((o.fx || {})[k], 0, 1, S.fx[k]); return S;
  }
  /* อ่านไอเดียแบบไม่ใช้เน็ต: คำในไอเดีย → อารมณ์ + แนว */
  const WORDS = [
    [/อกหัก|เลิกกัน|เลิกรา|เสียใจ|ร้องไห้|น้ำตา|เศร้า|จบกัน|ลืมเธอ|ลืมไม่|เจ็บ|บอกลา|heartbreak|broken|sad|cry|tears|goodbye/gi, 2.4, {mood:'sad', style:'emo'}],
    [/เหงา|คนเดียว|โดดเดี่ยว|คิดถึง|บล็อก|ตีสาม|ตี\s?[1-5]|นอนไม่หลับ|กลางคืน|ไม่มีใคร|alone|lonely|miss you|3\s?am|insomnia|midnight/gi, 2, {mood:'lonely', style:'dark'}],
    [/โกรธ|เกลียด|แค้น|ด่า|ทรยศ|หักหลัง|หลอกลวง|ตะโกน|โมโห|angry|hate|betray|rage|fake friends?/gi, 3, {mood:'angry', style:'hard'}],
    [/เงิน|รวย|ชนะ|เก่ง|เหนือกว่า|แฟชั่น|ประสบความสำเร็จ|ดัง|flex|money|rich|win|boss|drip/gi, 1.7, {mood:'flex', style:'melodic'}],
    [/ผี|หลอน|มืด|ฝันร้าย|ปีศาจ|นรก|dark|demon|ghost|nightmare|hell/gi, 2.4, {mood:'dark', style:'dark'}],
    [/รัก|แฟน|จูบ|กอด|หัวใจ|แอบชอบ|ตกหลุม|love|baby|kiss|heart|crush/gi, 1, {mood:'love', style:'rnb'}],
    [/ฝัน|ลอย|อวกาศ|ดาว|เมฆ|ทะเล|พระจันทร์|dream|space|stars?|float|moon|clouds?/gi, 1.5, {mood:'dream', style:'plugg'}],
    [/ปาร์ตี้|กระโดด|มันส์|ซิ่ง|ขับรถเร็ว|เต้น|คอนเสิร์ต|ม็อช|party|jump|race|dance|mosh|lit/gi, 1.9, {mood:'hype', style:'rage'}],
    [/ฝน|ห้องนอน|กาแฟ|เช้า|อ่านหนังสือ|ชิล|rain|coffee|chill|bedroom/gi, 1.6, {mood:'lonely', style:'lofi'}]
  ];
  function readIdea(t) { let best = 0, out = {}; for (const [re, w, v] of WORDS) { const m = new Set((t.match(re) || []).map(x => x.toLowerCase())).size; if (m * w > best) { best = m * w; out = {...v}; } } return out; }

  return {NOTE, nn, SCALE, CHORDS, PROGS, MOODS, STYLES, ORDER, BEATS, INST, KITS, CPAT, LPAT, TRACKS, SEC, LANES, ALL, rng, newSeed, uid, clone, chord, pcs, chordName, voicing, near, bassNote, scaleNotes, genLead, refit, fromContour, loopEvents, songEvents, defaultSections, make, clean, readIdea, fx, on, ROWS, FX4, base, lid, rowOf, fits, known, cells, heard, setCells, unbare, setLoop, setBars, keepPats, patNotes, phrase, used, has};
})();
if (typeof module !== 'undefined') module.exports = T;
