# ห้องอัดตีสาม

เว็บทำเพลงแทร็ป อีโมแรป เรจ พลักก์ และ R&B เปิดที่ `/hello-git/music/` แยกจาก ARB ทั้งหมด

- `index.html` โครงหน้า, `app.css` หน้าตา, `js/ui.js` ปุ่มและหน้าต่าง, `js/tabs.js` เนื้อหาแต่ละแท็บ
- `js/theory.js` คอร์ด แนวเพลง และตัวแต่งบีต, `js/engine.js` เครื่องเสียง, `js/roll.js` ตารางทำนอง
- `js/room.js` ธีมห้องตามอารมณ์ผู้ใช้ (สีไฟและบรรยากาศบนผนัง ไม่เกี่ยวกับเพลง), `js/guide.js` วิธีใช้แบบพาทำทีละขั้น
- `js/vocal.js` อัดเสียงและออโต้จูน, `js/export.js` ทำไฟล์ MP3 WAV MIDI, `js/store.js` เก็บเพลงในเครื่อง
- `samples/` เสียงเครื่องดนตรี ห้ามเข้ารหัสใหม่ เพราะ `js/samples.js` จำตำแหน่งเวลาของแต่ละโน้ตไว้

เพลงของผู้ใช้อยู่ใน localStorage (`hongat.*`) และ IndexedDB (`hongat-tisam`) ของเครื่องนั้น ไม่มีอะไรส่งออกไปที่อื่น

ที่มาของเสียง: FluidR3 GM โดย Frank Wen (CC BY 3.0), Versilian Community Sample Library และ VSCO 2 CE (CC0), ที่เหลือสร้างขึ้นใหม่ ทำ MP3 ด้วย lamejs 1.2.1 (LGPL 3.0)
