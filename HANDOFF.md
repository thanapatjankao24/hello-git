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
| ไอคอนหน้าโฮม (iPhone) | `manifest.json` ขยาย scope เป็น `/thanapatjankao24/hello-git/` ทุกคอมมิต เพื่อให้การกระโดดไปคอมมิตใหม่ยังอยู่ในแอปที่ติดตั้ง (ไม่หลุดไป Safari) · `start_url` = launcher ที่ปักไว้ที่คอมมิต 2e13c34 บน rawcdn (ต้นทางเดียวกับแอป) · ถ้าแก้ `app.html` ต้องเปลี่ยน SHA ใน `start_url` ด้วย · ผู้ใช้ต้องเพิ่มไอคอนใหม่ครั้งเดียวหลังคอมมิตนี้ |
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
- กลุ่มธีม 3 กลุ่ม (เพิ่ม 19 ธ.ค. 2026): `THEMES = SMH (🔌 ชิป), NASA (🚀 อวกาศ), QTUM (⚛️ ควอนตัม)` รวมใน `FLOW_SYMS` แล้ว (เรดาร์มี 14 จุด) · ธีมไม่มีไฟล์ State Street → `sector` คืน `kind:"theme"`, `rows: []`
- `WATCH` ใน index.ts = รายการโปรด Dime! ของเจ้าของ (65 ตัว) แยกตามกลุ่ม เรียงตามมูลค่า `[ticker, ชื่อสั้น, 1=มีป้าย 24H ใน Dime!]` · `sector` คืน `mine: [{t,n,h,mc,d,d0,px,lt,thin}]` · ไม่ใส่หุ้นจิ๋ว (มูลค่า < $1B หรือราคา < $5) ตามที่เจ้าของสั่ง รายชื่อที่ตัดออกอยู่ในคอมเมนต์ · แก้รายการได้โดยไม่ต้อง deploy: ใส่ doc `__watch` = `{W:{XLK:[...],...}}`
- Secret: `Gemini API Key` หรือ `GEMINI_API_KEY` (อยู่ใน Supabase secrets เท่านั้น **ห้ามขอให้เจ้าของวาง key ในแชท**)

### `window.claude` shim ใน index.html
แอปเดิมเขียนสำหรับ Claude artifact เลยมี shim จำลอง API:
- `db` → op get/set · `sample` → Gemini function-calling · `sample.json` → Gemini JSON mode · `mcp.callTool` (ข่าว) → op `news` · `window.ARB_CALL(op, body)` เรียก edge function ตรงๆ

## 3. ฟีเจอร์ที่มีแล้ว
- แชทกับ ARB ทุกหน้า, ตารางชีวิต, หน้าโฮม
- 📰 ข่าวเทค/หุ้น US + การ์ด **Fear & Greed** (เกจ + timeline 30/90/180/365 วัน + 7 ตัวชี้วัด)
- ⭐ หน้า ข่าว → แท็บ **หุ้นฉัน** (`snShow`/`snDraw`): ข่าว 3 วันล่าสุดของหุ้นใน `WATCH` จาก op `snews` (doc `__snews`, แคช 20 นาที, หมดอายุแล้วสร้างใหม่เบื้องหลังด้วย `EdgeRuntime.waitUntil` แบบเรียกตรง ~20 วิ · `snews` อ่านได้ไม่ต้องใช้ passcode ยกเว้น `force:true` ปุ่ม ↻)
  - ขั้นตอน `buildSnews`: Yahoo Finance RSS ทีละหุ้น → ตัดข่าวขยะ (`NEWS_FLUFF`/`NEWS_JUNK`: สรุปตลาด, รายงานวิจัยตลาด, ชวนซื้อ, มูลค่าเหมาะสม, clickbait) → หาบริษัทที่หัวข่าวเอ่ยชื่อด้วย `ALIAS` (+`ALIAS_CTX` สำหรับคำทั่วไป เช่น Visa/Arm/Circle/Firefly ต้องอยู่ติดคำตลาด) → เลือก 90 ข่าวแบบยุติธรรม (หุ้นละข่าวที่ดีที่สุดก่อน แล้วค่อยเติมตามคะแนน) → Gemini flash-lite เป็นชุดละ 30 ขนานกัน (ชุดที่พังลองใหม่อีกรอบ, 429/503 ถอยแล้วลองใหม่) → keep/tag/หัวข้อไทย
  - หมวดของข่าว = บริษัทที่เป็นประธานของหัวข่าว (`subjectOf`: ชื่อที่อยู่ก่อน as/after/on/amid/: ฯลฯ) ถ้าหัวข่าวไม่เอ่ยชื่อหุ้นเราเลยจึงใช้ `tk` ที่ Gemini เลือกจากแท็กของ Yahoo · หุ้นที่ยังไม่มีข่าวเลยได้รอบตรวจซ้ำ (coverage) + กฎ `moveFinder` (หัวข่าวบอก % ขึ้นลงของหุ้นนั้นเอง ต้องเก็บ) · ชุด Gemini ที่ล้มเหลวใช้คำแปลไทยเดิมจากรอบก่อน (ลิงก์เดียวกัน) · แสดงสูงสุด 70 ข่าว
  - `nameFixer`: แก้ชื่อบริษัทที่สะกดเพี้ยนให้ตรงหัวข่าว, ตัด "(TICKER)" และอักษรต่างประเทศที่หลุดมา · `dbg` ใน doc (ไม่ส่งให้แอป) เก็บจำนวนข่าวต่อหุ้น เวลาแต่ละขั้น และผลของทุกข่าวที่เลือก ไว้ตรวจสอบ
  - แอป: แถบหมวด (`SN_G` ต้องตรงกับ `WATCH`), เลือกหมวดแล้วหุ้นของหมวดนั้นขึ้นก่อน (`snOrd`), ถ้าข้อมูลเก่ากว่า 20 นาทีจะถามซ้ำหลัง 20 วิ
- 💸 หน้า ข่าว → แท็บ **เงินไหล**: เรดาร์ 4 ช่อง (แกนตั้ง = วันนี้, แกนนอน = สัปดาห์นี้) ของ 11 กลุ่มหุ้น S&P 500 · ดึงข้อมูลทุก 15 วิตอนเปิดหน้านี้อยู่ (`mfShow`/`mfLoad`) · จุดเลื่อนนุ่ม 1.1 วิ · มุมมอง "สด" / "ปิดล่าสุด" · กลุ่มที่ยังไม่มีซื้อขายในรอบนี้ = จุดเทาบนแกน · สรุป 1 บรรทัดแบบกฎ (ไม่ใช้ AI) · cache ฝั่งแอปใน localStorage `flow2`
  - 19 ธ.ค. 2026: เอาป้ายแกนทั้ง 4 (วันนี้เงินเข้า/ออก, สัปดาห์นี้ขึ้น/ลง) ออกเพราะเจ้าของบอกว่าอ่านยาก · ชื่อ 4 ช่องเปลี่ยนเป็นคำง่าย: 🚀 เงินเข้าต่อเนื่อง · 🌱 เงินเริ่มกลับมา · ⚠️ เงินเริ่มออก · 🧊 เงินออกต่อเนื่อง (`MF_Q`) · ปุ่ม ? ข้างชื่อเรดาร์เปิดคำอธิบาย (`mfHelp`) และโชว์เองครั้งแรกครั้งเดียว (localStorage `rdHelp1`)
  - แตะจุด (หรือแถบรายละเอียดใต้เรดาร์) → หน้าแยก `#secO` (`secOpen`/`secDraw`): บรรทัด 🛒 Dime! บอกช่วงเทรดของแอป Dime! ตอนนี้ (`dimeLine`: แปลงจาก session ของ backend, Overnight = Limit + เฉพาะหุ้นที่ Dime! กำหนด; Dime! ไม่เปิดรายชื่อหุ้น Overnight ให้ดึง) + หุ้นใหญ่ 10 ตัว + น้ำหนัก (แถบทอง) + ราคา USD และเปลี่ยนแปลงเป็น $ (`secPx`: สด = ราคาล่าสุดรวมนอกเวลา, ปิดล่าสุด = ราคาปิดตลาดหลัก คำนวณจาก px/d/d0) + % วันนี้ + ดัน/ฉุดกลุ่ม · เรียงตามน้ำหนัก/ขยับแรง · สด/ปิดล่าสุด · อัปเดตทุก 15 วิ · ปุ่ม ‹ หรือ Esc ปิด
  - หน้าแยกมี 2 แท็บ: ⭐ ของฉัน (หุ้นจาก `mine` + ป้าย 24H + มูลค่าบริษัท, เรียง ใหญ่สุด/ขยับแรง) และ 📊 กองทุน (10 ตัวใหญ่ของ ETF) · กลุ่มธีมมีแท็บเดียว · รายการเลื่อนในกรอบ หัวหน้าอยู่กับที่ และจำตำแหน่งเลื่อนตอนรีเฟรชทุก 15 วิ
  - โลโก้บริษัท (`lgHtml`/`lgLoad`): Financial Modeling Prep `image-stock/{T}.png` (เปิด CORS → อ่านสีโลโก้ด้วย canvas แล้วเลือกพื้นขาว/มืด) → สำรอง Parqet → ไม่มีก็ใช้ตัวอักษรแรก · `LOGO_ALT`: OKLO/IREN ใช้ Parqet, FLY/PENG ใช้ตัวอักษร (โลโก้ FMP ผิดบริษัท/เก่า) · แคชใน localStorage `lgT2`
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

- 🏋️ เทรนเนอร์ (โค้ชไค): ทุก prompt ได้ `fitNowCtx()` = วันเวลาจริง รหัสวัน 0-6 ตารางที่ใช้อยู่ สถานะวันนี้ และสภาพร่างกายวันนี้ (โมเดลไม่มีนาฬิกา เดิมจึงเอาเรื่อง "วันนี้" ไปใส่วันจันทร์)
  - แชท: โค้ชไม่เขียนตารางในแชท แต่ใส่ `[[PLAN]]` (จัดตารางรายสัปดาห์ → `fitBuildRun`) หรือ `[[TODAY]]` (เซสชันวันนี้ → `fitTodayRun`) ถ้าลืมใส่ `fitIntent` จับจากข้อความผู้ใช้ · ชิปคำตอบตัด - / เลขนำหน้า · ชิป "จัดตารางจากที่คุยกัน" จัดตารางเลย
  - เซสชันวันนี้ = `FIT.extra` {date, day} ใน doc `fitextra` ใช้แทนวันในตารางเฉพาะวันที่นั้น (`planDay(wd,key)`), เพิ่มงาน "ออกกำลังกาย" ในตารางวันนี้ และโชว์การ์ด ✨ บนแท็บตารางของฉัน · ยกเลิกได้ในแท็บเล่นวันนี้
  - ตารางรายสัปดาห์/เซสชันต้องมี 4-6 ท่าต่อวัน (ได้น้อยกว่า 4 จะขอใหม่อีกรอบ) · `sample.json(prompt,{ms:25000})` → op `gemini` รับ `ms` รอได้ถึง 25 วิ
  - เช็กร่างกายรายวัน (`#fitBody`): ฟิต/ปกติ/เมื่อย(ตรงไหน)/เพลีย + ออกกำลังกายติดกันกี่วัน (แอปนับจากวันที่ติ๊กออกกำลังกาย แก้ได้) เก็บใน `S.day.body` · `fitLoad` → rest/light/push/normal · `fitView` ลดท่าละ 1 เซ็ต พักเพิ่ม 30 วิ เมื่อ light/rest เว้นแต่โค้ชจัดเซสชันให้ตามสภาพวันนี้แล้ว (`forBody`) · ปุ่ม "ให้โค้ชปรับเซสชันวันนี้"
  - จับเวลาพัก: แถบลอย `#restBar` เหนือเมนูล่าง ใช้ได้ทุกหน้า (`startRest(sec,label)`) นับถึงเวลาสิ้นสุดจริง (ไม่เพี้ยนตอนจอดับ) ปุ่ม −15/+15/ข้าม · หมดเวลา: เสียงบี๊บ (Web Audio, ปลดล็อกตอนแตะเริ่ม) + สั่น + พูด แล้วปิดเองใน 6 วิ · ขอจอไม่ดับ (Wake Lock) ระหว่างพัก · เริ่มเองเมื่อติ๊กเซ็ต, ปุ่ม ⏱ ทุกท่า, ปุ่มด่วน 30/60/90/120 วิ ในการ์ดหัวเซสชันและการ์ดวันพัก
  - แชทโค้ชเก็บถาวรใน doc `fitchat` (สูงสุด 150 ข้อความ มีเวลา `t`) แสดงแยกตามวัน แชทวันก่อน ๆ พับไว้ ("ดูแชทก่อนหน้า") · ข้อความต้อนรับไม่ถูกเก็บ สร้างตอนแสดงผล · "เริ่มเรื่องใหม่" ใส่เส้นคั่น (`kind:'brk'`) ไม่ลบแชท โมเดลเห็นเฉพาะข้อความหลังเส้นคั่น 16 ข้อความล่าสุด ข้อความวันก่อนมีวันที่นำหน้า · ผลจากแอป (จัดตาราง/เซสชัน) เป็นป้ายเล็ก `kind:'note'` กดไปแท็บนั้นได้
  - UI เทรนเนอร์ v2 (คลาส `ft-*`): แท็บแบบแถบเดียว โค้ช/ตาราง/วันนี้/อาหาร · สถานะร่างกายเป็นบรรทัดเดียว (การ์ดถามเต็มเฉพาะแท็บวันนี้) · ตาราง = รายการเดียวมีเส้นคั่น แตะวันเพื่อดูท่า คำแนะนำโค้ชพับไว้ · วันนี้ = การ์ดหัวเซสชัน + รายการท่า (วงกลมเซ็ต, "วิธีทำ" กดเปิด, ⏱ ต่อท่า) · สีทองใช้เฉพาะปุ่มหลัก ความคืบหน้า และวันนี้
  - เช็กร่างกายรายวัน v2: เลิกถาม "ติดกันกี่วัน" (ผู้ใช้เล่นสลับวันพัก) เปลี่ยนเป็นแถบ 7 วันที่ผ่านมา (เก่า→เมื่อวาน) ให้ติ๊กวันที่เล่นจริง · ค่าเริ่มต้นมาจาก `statFor(k).g` (จบเซสชัน/ติ๊ก gym ในตาราง) · ติ๊กแล้วเขียนกลับ `S.prof.stats[k].g` ผ่าน `fitMarkDays` สรุปรายสัปดาห์จึงตรงกัน · `S.day.body = {feel, sore, wk:{m:'0101101', n, run, last, weeks}, at}` · บันทึกแบบเก่า (มี streak ไม่มี wk) จะถามใหม่ โดยจำความรู้สึกเดิมไว้
  - `fitLoad`: พัก = เมื่อยทั้งตัว, ติดกัน 5+ วัน, ติดกัน 4 วันและเมื่อย/เพลีย, เพลียและ (ติดกัน 2+ หรือ 5+ ใน 7 วัน) · นอกนั้น ฟิต=เต็มที่ ปกติ=ตามแผน เมื่อย/เพลีย=เบาลง · ติดกัน 4 วัน → เบาลง, ติดกัน 3 วัน → ลด 1 ขั้นสำหรับฟิต/ปกติ, 6+ ใน 7 วัน → ลด 1 ขั้น, ไม่ได้เล่นเลย 7 วัน → ไม่เกินตามแผน · วันพักแทรกไม่ลดอะไร · โค้ชได้รายชื่อวันที่เล่น (+ชื่อเซสชันจาก fitlog) ล่าสุด ติดกัน และจำนวนสัปดาห์ที่เล่นสม่ำเสมอ (สัปดาห์ละ 2+ วัน) · ทดสอบ: /home/claude/nf/fitload_test.js, /home/claude/shotwk.py

## Hosting (from 2026-12-21): GitHub Pages
- URL: https://thanapatjankao24.github.io/hello-git/ (branch `gh-pages`, root, `.nojekyll`). githack showed an interstitial, so it is no longer used: githack copies and app.html redirect to Pages.
- Push every change to BOTH branches: `git push origin HEAD:arb HEAD:gh-pages`. Pages was enabled by pushing gh-pages (the Pages API is blocked by the proxy).
- Auto-update: `var ARB_BUILD` in the head is bumped by `.git/hooks/pre-commit` (not versioned; recreate it in a new clone: sed the value to `date -u +%Y%m%d%H%M%S` and `git add index.html`). The app fetches `index.html?t=` fresh and compares; on open it jumps to `?v=<ts>`, in the foreground it shows the pill.
- manifest.json: start_url/scope/id `./`. Test: /home/claude/shotpages.py.

## UI v3 (2026-12-22)
- Rule: gold (`--acc`) marks one thing per screen, the main action or "now"/today, plus progress. Selection is neutral (`--sel`), everything else grey and white. No emoji in the UI; icons come from the inline Lucide sprite (`<svg id="icons">`, ISC) through `ic(name,size,class)` or `<use href="#i-name">`.
- Shared classes: `.tabs` (`.sm` `.in` `.fit`), `.chips`, `.rows/.row` (`.st` `.more`), `.card`, `.now` + `.go` (main action row), `.tl` (timeline), `.bt` (thin bar), `.rf` (round icon button), `.fold`, `.tag`. Any class that sets `display` needs its own `[hidden]{display:none}` rule.
- `--fn` = Oswald, then IBM Plex Sans Thai (Oswald has no Thai glyphs). Use `.num` for figures.
- Header: date + page name, gear; the sleep button shows 20:00-04:00 only. Sub-pages (`SUBV`) get a back button.
- Home: `#nextCard` (now), `#upNext` (next 3, or the whole day after `#showAll`), `#rings` (progress strip), rows to trainer / food / week / sleep. Connection status moved to Settings > เพิ่มเติม (`extMsg`).
- News: `S.news` = tech | stock | fg | web. Language path: one unit per screen (`renderPath`, `S.dzU`). Week: habit grid `#wkGrid`. Settings: tabs `S.at` = arb | noti | cmd | more. Food: `[data-fd]` = overview / log / goal / body.
- Overlays (`#lqO`, `#lqV`, `#duoL`, `#secO`) must stay outside `#app`, which is its own stacking context.
- Floating bars (`#restBar`, `#toast`, `#reply`) are placed only by `floatPos()`: above the page's composer or the command box, stacked. ARB's message closes when something else is tapped.
- Send buttons stay grey until there is text (`form:has(:placeholder-shown)`).

## Trainer: chat, today and weekly plan stay in step (2026-12-22)
- Three places hold a "today": the check-in (`S.day.body`), today's one-off session (`FIT.extra`, doc `fitextra`) and the weekly plan (`FIT.plan`). Before this, the chat's build button only rewrote the weekly plan, so a session made earlier the same day stayed on screen.
- `fitHear(text)` reads soreness, pain, tiredness or "fine again" from his messages (between `/*<hear>*/` marks, unit-tested outside the app). `fitCatchUp()` puts it into today's check-in (`src:'chat'`, `t`, `pain`, `tired`); a manual check-in wins over older messages. It runs before every coach message, before building a plan and on opening (`fitBootSync`).
- Rest day: `FIT.extra={date,rest:true,why,at,prev}`; `planDay()` returns null, the gym item and the 17:30 reminder go away. `fitRestUndo()` brings `prev` back with `keep:true`. The coach asks for it with `[[REST]]`.
- `fitClash()` = today's session uses a sore place. After a coach reply without a marker: rest if the reply says so (`FIT_REST_SAY`), otherwise a new session for today.
- `fitBuildRun` also settles today (new plan's day, or rest), re-asks once if a day is thin or uses a sore place today or in the next 2 days (`fitPlanBad`), then drops such moves. Plan doc has `at` and `base` (the plan as the day started); `fitDiff` shows "เดิม …", "ปรับท่า", "วันใหม่", "ตัดออก" on the day of the change.
- Model text is cut with `thCut` (phrase or word), never `slice`.
- Tested against the real Gemini model (22 Dec, temporary edge function `arb-selftest`, now a 410 stub that can be deleted; test rows removed). What it showed and what changed:
  - At the top of a long talk the model lost "today is a rest day" and named Wednesday's session. `fitNowCtx()` now sits next to the newest message, `fitWrongDay()` catches the claim, asks once more, then answers with `fitDayFact()`.
  - The free models return 503/429 in waves (all six at once). Without an answer the app still notes the pain, rests today, answers "วันนี้ทำอะไร" itself, and retries big JSON answers once (`fitAsk`).
  - When the coach asks back while today's session uses a sore place, today is put on rest at once. "แขนหายปวดแล้ว" clears the arm only (`gone`).
  - Moves on a sore place that survive the second ask are replaced from `FIT_STRETCH` (`fitDrop`).
