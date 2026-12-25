# ห้องอัดตีสาม

เว็บทำเพลงแทร็ป อีโมแรป เรจ พลักก์ และ R&B เปิดที่ `/hello-git/music/` แยกจาก ARB ทั้งหมด

- `index.html` โครงหน้า, `app.css` หน้าตา, `js/ui.js` ปุ่มและหน้าต่าง, `js/tabs.js` เนื้อหาแต่ละหน้า
- `js/board.js` หน้า "ต่อเพลง": เส้นเวลา ลากวาง และคลังเสียง, `js/library.js` รายชื่อเสียง หมวด จังหวะเครื่องกระทบ และที่มา
- `js/theory.js` คอร์ด แนวเพลง และตัวแต่งบีต, `js/engine.js` เครื่องเสียง, `js/roll.js` ตารางทำนอง
- `js/room.js` ธีมห้องตามอารมณ์ผู้ใช้ (สีไฟและบรรยากาศบนผนัง ไม่เกี่ยวกับเพลง), `js/guide.js` วิธีใช้แบบพาทำทีละขั้น
- `js/vocal.js` อัดเสียงและออโต้จูน, `js/export.js` ทำไฟล์ MP3 WAV MIDI, `js/store.js` เก็บเพลงในเครื่อง
- `samples/` และ `lib/` ไฟล์เสียง ห้ามเข้ารหัสใหม่ เพราะ `js/samples.js` และ `js/library.js` จำตำแหน่งเวลาของแต่ละโน้ตไว้ ไฟล์ใน `lib/` โหลดเฉพาะเสียงที่แตะหรือใช้ในเพลง

`index.html` ใส่ `?v=` ท้ายชื่อไฟล์ js และ css และ `LIB.V` ใน `js/library.js` ใช้กับ `lib/` แก้ไฟล์ไหนให้เปลี่ยนเลขของไฟล์นั้นด้วย ไม่งั้นมือถืออาจหยิบไฟล์เก่ามาใช้

## เพลงที่เก็บไว้

เพลงของผู้ใช้อยู่ใน localStorage (`hongat.*`) และ IndexedDB (`hongat-tisam`) ของเครื่องนั้น ไม่มีอะไรส่งออกไปที่อื่น

แต่ละท่อนแบ่งเป็นช่องละ 4 ห้อง `sections[].cl` เก็บว่าแต่ละแถวเล่นเสียงอะไรในช่องไหน ไม่มี `cl` แปลว่าเล่นลูปของเพลงตาม `on` และ `loop` แบบเดิม ส่วน `sections[].sx` คือเสียงอื่นที่วางตรงจุดไหนก็ได้ เพลงเก่าที่ไม่มีสองอย่างนี้ต้องเปิดได้และเสียงเหมือนเดิม

## ที่มาของเสียง

ต้องให้เครดิตเมื่อปล่อยเพลง (เว็บรวมข้อความให้ในหน้าส่งออก เฉพาะเสียงที่เพลงนั้นใช้):

- jRhodes3c by Jeff Learman, CC BY 4.0
- Wurlitzer EP200 by Greg Sullivan, CC BY 3.0
- Soprano saxophone by MTG, Universitat Pompeu Fabra, CC BY 4.0
- VocalSet by Wilkins, Seetharaman, Wahl, Pardo และ epic-choir by thepok, CC BY 4.0
- Virtual Thai Musical Instruments by warut92, CC BY 4.0
- Oculus Audio Pack 01 by Oculus VR, LLC, CC BY 4.0
- Glass harp by Erbsland-Music, Singing bowls by juskiddink และ sonocrea, Shakuhachi by tarane468, Suling by RTB45, Oud and ney by xserra (Freesound), CC BY 4.0
- Rebana by RoNz (Freesound), CC BY 3.0

ใช้ได้เลย: FluidR3 GM โดย Frank Wen (MIT และ CC BY 3.0 สำหรับชุดใน `samples/`), MuseScore General (MIT), Versilian Community Sample Library, VSCO 2 CE, FreePats, sfzinstruments, Karoryfer, Simone Piervergili, XSXB-Band-Samples, Sonic Pi samples และคลิป CC0 จาก Freesound (CC0), University of Iowa Musical Instrument Samples, jSteelDrum (Unlicense), Daegeum Sanjo Sampler (MIT), CDM Gamelan Sample Library (Artistic License 2.0) ที่เหลือสร้างขึ้นใหม่

ทำ MP3 ด้วย lamejs 1.2.1 (LGPL 3.0)
