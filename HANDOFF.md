# ARB — Handoff (ส่งต่องาน)

> ไฟล์นี้สำหรับ AI/บอทตัวใหม่ที่จะมาทำ ARB ต่อ อ่านไฟล์นี้ก่อนแก้โค้ดทุกครั้ง
> Owner: Arm (ธนภัทร) · ใช้ iPhone · **ตอบเป็นภาษาไทยเสมอ สั้น เป็นข้อๆ อ่านง่ายบนมือถือ**
> ถ้าต้องโชว์หน้าจอ ให้ส่งภาพ/mockup จริง ไม่ใช่ ASCII

---

## 1. ARB คืออะไร
- แอปผู้ช่วยส่วนตัว (เดิมชื่อ NOVA) ชื่อเรียก **"อาเบลด"** (ระบบเสียงต้องรับคำว่า "อาเบส" ด้วย เพราะ iPhone ฟังเป็นแบบนั้น)
- ธีม noir "เมืองกลางคืน" สีทอง `#D9A23A` บนพื้นมืด
- เป็นหน้าเว็บไฟล์เดียว (HTML/CSS/JS ล้วน ไม่มี build step) เพิ่มลงหน้าโฮม iPhone ผ่าน Safari

## 2. โครงสร้าง
| ส่วน | ที่อยู่ |
|---|---|
| แอปหลัก | `index.html` (branch `arb`) |
| ตัวเปิดแอป | `app.html` → ดึง commit SHA ล่าสุดจาก GitHub API แล้ว redirect ไป `rawcdn.githack.com/.../<sha>/index.html` (กัน cache) · `index.html` มีสคริปต์อัปเดตตัวเองใน `<head>`: รีโหลดหรือเปิดลิงก์ commit เก่า → กระโดดไป commit ล่าสุดของ `arb`; กลับเข้าแอป → ป้าย "✨ มี ARB เวอร์ชันใหม่" (เช็ก GitHub API ไม่ถี่กว่า 5 นาที, ถ้าโดน rate limit 403/429 พัก 15 นาที) |
| ลิงก์ถาวร (อยู่บนหน้าโฮมแล้ว) | https://raw.githack.com/thanapatjankao24/hello-git/arb/app.html |
| Backend | Supabase project `etgyoyiwfokjnglsuxqe` · edge function `arb` (verify_jwt=false) · โค้ดอยู่ที่ `supabase/functions/arb/index.ts` |
| ฐานข้อมูล | ตาราง `public.arb_docs(name pk, data jsonb, updated_at)` RLS เปิด เข้าถึงผ่าน edge function เท่านั้น |
| AI | Google Gemini (ฟรี) — **ห้ามเปลี่ยนไปใช้บริการเสียเงิน เจ้าของจ่ายไม่ได้** |

### Edge function `arb` — ops
- ทุก request (ยกเว้น `flow` และ `sector`) ต้องมี header `x-arb-pass` (passcode เก็บเป็น SHA-256 ใน doc `__pass`, ฝั่งแอปเก็บใน localStorage `arb:pass`) — **อย่าใส่ passcode จริงลงใน repo นี้ (repo เป็น public)**
- `ping` · `get` / `set` (ชื่อ doc ขึ้นต้น `__` สงวนไว้) · `gemini` (gemini-flash-lite-latest timeout 9s → fallback flash models 14s; log ล่าสุดที่ `__lastgem`) · `fg` (CNN Fear & Greed, cache 30 นาทีใน `__fg3`) · `news` (CNBC RSS)
- `flow` (**ไม่ต้องใช้ passcode** เพราะเป็นข้อมูลตลาดสาธารณะ): ดึงราคา ETF 11 กลุ่ม (XLK…XLRE) จาก CNBC quote API ทีเดียวทั้ง 11 ตัว + แท่งรายวันจาก `ts-api.cnbc.com` (ใช้คำนวณ "สัปดาห์นี้") · แคช 12 วิใน `__flow` · ราคาปิดรายวันใน `__flowd` (โหลดใหม่วันละครั้ง) · เส้นทาง 30 นาที + เหตุการณ์ย้ายช่องใน `__flowh`
  - รองรับตลาด US 23/5 (เริ่ม 6 ธ.ค. 2026): `sess` = REG/PRE/OVN/POST/PAUSE/CLOSED ตามเวลานิวยอร์ก · "วันนี้" นับตาม trade date (เริ่ม 20:00 ET ของคืนก่อน) · `thin` = ซื้อขายน้อยกว่า 5% ของวันปกติ
  - คืนค่าแต่ละกลุ่ม: `d` (วันนี้ %), `w` (สัปดาห์นี้ %), `d0`/`w0` (ผลตลาดหลักรอบล่าสุด), `rv`/`rv0` (ปริมาณซื้อขายเทียบปกติ), `thin`, `lt` (เวลาซื้อขายล่าสุด), `q` (ช่อง 0–3), `tr` (เส้นทาง)
  - Yahoo Finance ใช้ไม่ได้ (โดน 429 จากเซิร์ฟเวอร์ Supabase)
- `sector` (**ไม่ต้องใช้ passcode**, body `{op:"sector", sym:"XLK"}` เฉพาะ 11 ตัวใน `FLOW_SYMS`): หุ้นใหญ่ 10 ตัวของกองทุนนั้น + ราคาสด
  - รายชื่อ/น้ำหนักจากไฟล์ holdings รายวันของ State Street (`ssga.com/.../holdings-daily-us-en-<sym>.xlsx`) แกะ xlsx เองด้วย `unzip` + `xlsxRows` (ไม่ใช้ npm) · แคชรายวันใน `__hold_<SYM>` (ถ้าโหลดไม่ได้ใช้ของเก่าและลองใหม่ทุก 30 นาที)
  - ราคาจาก CNBC quote (ใช้ `liveOf` ตรรกะเดียวกับ flow) · ช่วงตลาดหลักใช้แท่งรายวันใน `__holdd_<SYM>` คำนวณ "ปิดล่าสุด" · แคช 12 วิใน `__sec_<SYM>`
  - คืนค่า: `rows[{t, n, wt (น้ำหนัก %), d, d0, c/c0 (จุด % ที่ดัน/ฉุดกองทุน = wt×d/100), px, lt, thin}]`, `cover` (น้ำหนักรวม 10 ตัว), `asof`, `etf`
- Secret: `Gemini API Key` หรือ `GEMINI_API_KEY` (อยู่ใน Supabase secrets เท่านั้น **ห้ามขอให้เจ้าของวาง key ในแชท**)

### `window.claude` shim ใน index.html
แอปเดิมเขียนสำหรับ Claude artifact เลยมี shim จำลอง API:
- `db` → op get/set · `sample` → Gemini function-calling · `sample.json` → Gemini JSON mode · `mcp.callTool` (ข่าว) → op `news` · `window.ARB_CALL(op, body)` เรียก edge function ตรงๆ

## 3. ฟีเจอร์ที่มีแล้ว
- แชทกับ ARB ทุกหน้า, ตารางชีวิต, หน้าโฮม
- 📰 ข่าวเทค/หุ้น US + การ์ด **Fear & Greed** (เกจ + timeline 30/90/180/365 วัน + 7 ตัวชี้วัด)
- 💸 หน้า ข่าว → แท็บ **เงินไหล**: เรดาร์ 4 ช่อง (แกนตั้ง = วันนี้, แกนนอน = สัปดาห์นี้) ของ 11 กลุ่มหุ้น S&P 500 · ดึงข้อมูลทุก 15 วิตอนเปิดหน้านี้อยู่ (`mfShow`/`mfLoad`) · จุดเลื่อนนุ่ม 1.1 วิ · มุมมอง "สด" / "ปิดล่าสุด" · กลุ่มที่ยังไม่มีซื้อขายในรอบนี้ = จุดเทาบนแกน · สรุป 1 บรรทัดแบบกฎ (ไม่ใช้ AI) · cache ฝั่งแอปใน localStorage `flow2`
  - แตะจุด (หรือแถบรายละเอียดใต้เรดาร์) → หน้าแยก `#secO` (`secOpen`/`secDraw`): บรรทัด 🛒 Dime! บอกช่วงเทรดของแอป Dime! ตอนนี้ (`dimeLine`: แปลงจาก session ของ backend, Overnight = Limit + เฉพาะหุ้นที่ Dime! กำหนด; Dime! ไม่เปิดรายชื่อหุ้น Overnight ให้ดึง) + หุ้นใหญ่ 10 ตัว + น้ำหนัก (แถบทอง) + ราคา USD และเปลี่ยนแปลงเป็น $ (`secPx`: สด = ราคาล่าสุดรวมนอกเวลา, ปิดล่าสุด = ราคาปิดตลาดหลัก คำนวณจาก px/d/d0) + % วันนี้ + ดัน/ฉุดกลุ่ม · เรียงตามน้ำหนัก/ขยับแรง · สด/ปิดล่าสุด · อัปเดตทุก 15 วิ · ปุ่ม ‹ หรือ Esc ปิด
- 🗺️ ภาษาอังกฤษแบบ Duolingo: `DUO_UNITS` (A1–A2 5 ยูนิต + B1 10 ยูนิต งาน/ชีวิตประจำวันสลับกัน) + สเปน 2 ยูนิต · แบบฝึก mc/build/listen/match/speak/word/gap/fix · progress ใน doc `duo`
- 🍽️ แคลอรี่: แท็บ วันนี้ / บันทึกทั้งวัน / เป้าหมาย
  - `kcTarget()` Mifflin-St Jeor · เป้า ลด/คง/เพิ่ม · ความเร็ว ช้า/ปกติ/เร็ว (250/500/750 kcal)
  - `kcEstimate()` ให้ Gemini ประเมิน kcal (รับได้ทั้ง object และ array, ลองได้ 2 ครั้ง แล้วขึ้นปุ่ม "ประเมินใหม่")
  - โค้ช "กินตอนนี้" ดูเวลาจริง + มื้อที่กินไปแล้ว → เลือกมื้อหลัก/ของว่าง, ช่วงงาน 8–17 แนะนำร้านใกล้ที่ทำงาน/7-Eleven, มีปุ่มยกเลิก + undo 6 วิ
  - ข้อมูลร่างกายเก็บใน doc `profile` (`S.prof.body`)

## 4. งานที่ค้าง (เรียงตามความสำคัญ)
1. **รอเจ้าของทดสอบ**: ประเมินแคลอรี่ไม่ค้างแล้วไหม · ข้อมูลร่างกายอยู่หลังรีโหลดไหม · เมนู "กินตอนนี้" ดีไหม (ถ้าพัง: ดู doc `__lastgem` และ `profile`)
2. **อัปเดตน้ำหนัก**: ตอนนี้ 45 กก. (ชั่งตอนตื่น) เพิ่มจาก 43–44 ในเดือนก่อน · อยากเพิ่มเร็วขึ้น → ตั้งความเร็ว "เร็ว" · อาจเพิ่มกราฟน้ำหนักรายสัปดาห์ + รอบเอว
3. **ระบบเสียง** (ทำตอนเจ้าของอยู่บ้านเท่านั้น): เสียงพูด (TTS) ยังเพี้ยน → ทำตัวเลือกเสียง (ชายทุ้ม / ชายวัยรุ่น / หญิง — ยังไม่ได้เลือก) · ทดสอบแบบฝึก listen/speak
4. **n8n Cloud trial หมดราว 7–9 ธ.ค. 2026** → backup workflow "ARB สรุปข่าวเช้า" (เคย fail 1 ครั้ง) แล้วย้ายงานส่งอีเมลข่าวไป Supabase
5. เรดาร์เงินไหล: ถ้าอยากให้ขยับทุกวินาที → อัปเป็น Finnhub WebSocket (ฟรี ต้องสมัคร key แล้วใส่ secret `FINNHUB_API_KEY` เอง) · ถ้า CNBC เปลี่ยน API ให้ดู error ใน op `flow`
6. ทางเลือก (ยังไม่ได้ยืนยัน): เชื่อม Todoist + Google Calendar · Spotify (ต้องให้เจ้าของกด authorize ใน Make) · Siri shortcut / นำเข้าข้อมูลการนอน · สภาพอากาศ + สรุป Gmail · การ์ดประวัติ "Extreme Fear" · รูปตัวละคร ARB / flashcard รูป

## 5. ระบบอื่นที่เกี่ยวข้อง
- **Make** (team 857964, eu1): scenario 8603645 "NOVA · ข่าวเทค + หุ้น US" ทุกวัน 06:20 → data store 260649 · แพ็กฟรีมีได้แค่ 2 scenario ที่ active — **อีกตัวเป็น LINE chatbot ใบงาน 8 ห้ามแตะ**
- งานแจ้ง Fear & Greed รายวัน (จ.–ศ. 06:35) รันอยู่ใน Claude scheduled task — ถ้าย้ายออกจาก Claude ต้องทำใหม่

## 6. วิธีทำงานกับโค้ด
- แก้ `index.html` แล้ว commit + push ไป branch `arb` → เจ้าของเปิด app.html ใหม่ รีเฟรช หรือแตะป้ายอัปเดตในแอป ก็เห็นทันที
- ทดสอบด้วย Playwright screenshot ก่อน push
- ห้าม: แนะนำบริการเสียเงิน · ให้คำแนะนำซื้อขายหุ้น · แตะ scenario LINE chatbot
