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
| ตัวเปิดแอป | `app.html` → ดึง commit SHA ล่าสุดจาก GitHub API แล้ว redirect ไป `rawcdn.githack.com/.../<sha>/index.html` (กัน cache) |
| ลิงก์ถาวร (อยู่บนหน้าโฮมแล้ว) | https://raw.githack.com/thanapatjankao24/hello-git/arb/app.html |
| Backend | Supabase project `etgyoyiwfokjnglsuxqe` · edge function `arb` (verify_jwt=false) · โค้ดอยู่ที่ `supabase/functions/arb/index.ts` |
| ฐานข้อมูล | ตาราง `public.arb_docs(name pk, data jsonb, updated_at)` RLS เปิด เข้าถึงผ่าน edge function เท่านั้น |
| AI | Google Gemini (ฟรี) — **ห้ามเปลี่ยนไปใช้บริการเสียเงิน เจ้าของจ่ายไม่ได้** |

### Edge function `arb` — ops
- ทุก request ต้องมี header `x-arb-pass` (passcode เก็บเป็น SHA-256 ใน doc `__pass`, ฝั่งแอปเก็บใน localStorage `arb:pass`) — **อย่าใส่ passcode จริงลงใน repo นี้ (repo เป็น public)**
- `ping` · `get` / `set` (ชื่อ doc ขึ้นต้น `__` สงวนไว้) · `gemini` (gemini-flash-lite-latest timeout 9s → fallback flash models 14s; log ล่าสุดที่ `__lastgem`) · `fg` (CNN Fear & Greed, cache 30 นาทีใน `__fg3`) · `news` (CNBC RSS)
- Secret: `Gemini API Key` หรือ `GEMINI_API_KEY` (อยู่ใน Supabase secrets เท่านั้น **ห้ามขอให้เจ้าของวาง key ในแชท**)

### `window.claude` shim ใน index.html
แอปเดิมเขียนสำหรับ Claude artifact เลยมี shim จำลอง API:
- `db` → op get/set · `sample` → Gemini function-calling · `sample.json` → Gemini JSON mode · `mcp.callTool` (ข่าว) → op `news` · `window.ARB_CALL(op, body)` เรียก edge function ตรงๆ

## 3. ฟีเจอร์ที่มีแล้ว
- แชทกับ ARB ทุกหน้า, ตารางชีวิต, หน้าโฮม
- 📰 ข่าวเทค/หุ้น US + การ์ด **Fear & Greed** (เกจ + timeline 30/90/180/365 วัน + 7 ตัวชี้วัด)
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
5. ทางเลือก (ยังไม่ได้ยืนยัน): เชื่อม Todoist + Google Calendar · Spotify (ต้องให้เจ้าของกด authorize ใน Make) · Siri shortcut / นำเข้าข้อมูลการนอน · สภาพอากาศ + สรุป Gmail · การ์ดประวัติ "Extreme Fear" · รูปตัวละคร ARB / flashcard รูป

## 5. ระบบอื่นที่เกี่ยวข้อง
- **Make** (team 857964, eu1): scenario 8603645 "NOVA · ข่าวเทค + หุ้น US" ทุกวัน 06:20 → data store 260649 · แพ็กฟรีมีได้แค่ 2 scenario ที่ active — **อีกตัวเป็น LINE chatbot ใบงาน 8 ห้ามแตะ**
- งานแจ้ง Fear & Greed รายวัน (จ.–ศ. 06:35) รันอยู่ใน Claude scheduled task — ถ้าย้ายออกจาก Claude ต้องทำใหม่

## 6. วิธีทำงานกับโค้ด
- แก้ `index.html` แล้ว commit + push ไป branch `arb` → เจ้าของเปิด app.html ใหม่ก็เห็นทันที
- ทดสอบด้วย Playwright screenshot ก่อน push
- ห้าม: แนะนำบริการเสียเงิน · ให้คำแนะนำซื้อขายหุ้น · แตะ scenario LINE chatbot
