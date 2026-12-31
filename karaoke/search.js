(function (root) {
  const ONES = ["", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า"];
  function numWord(s) {
    const n = +s;
    if (!n || n > 99) return s;
    const t = Math.floor(n / 10), o = n % 10;
    if (!t) return ONES[o];
    return (t === 1 ? "" : t === 2 ? "ยี่" : ONES[t]) + "สิบ" + (o === 1 ? "เอ็ด" : ONES[o]);
  }
  const MAP = { "ใ": "ไ", "ณ": "น", "ศ": "ส", "ษ": "ส", "ซ": "ส", "ญ": "ย", "ฎ": "ด", "ฏ": "ต", "ภ": "พ", "ผ": "พ", "ฐ": "ท", "ฑ": "ท", "ฒ": "ท", "ธ": "ท", "ถ": "ท", "ฆ": "ค", "ข": "ค", "ฬ": "ล", "ร": "ล", "ี": "ิ", "ึ": "ิ", "ื": "ิ", "ู": "ุ", "ฉ": "ช", "ฌ": "ช", "ฟ": "พ", "ฝ": "พ" };
  function norm(s) {
    return String(s).toLowerCase()
      .replace(/[๐-๙]/g, d => d.charCodeAt(0) - 0x0e50)
      .replace(/\d+/g, numWord)
      .replace(/ํา/g, "ำ")
      .replace(/เเ/g, "แ")
      .replace(/(?<!เ)[ศส]รี/g, "สี")
      .replace(/ก๊อ[ตด]/g, "ก๊อท")
      .replace(/[ก-ฮ][ิุ]?์/g, "")
      .replace(/[่-๎ๆ็ฯ]/g, "")
      .replace(/[^ก-๛a-z0-9]/g, "")
      .replace(/[ก-ฮใีึืู]/g, c => MAP[c] || c)
      .replace(/(.)\1+/g, "$1");
  }
  function clean(q) {
    return q.trim()
      .replace(/^(ช่วย|อยาก|ขอ)?(ค้นหา|หา|เปิด|ร้อง|ฟัง|เล่น)?เพลง\s*/, "")
      .replace(/^(ช่วย|อยาก)?(ค้นหา|เปิด|ร้อง|ฟัง|เล่น)\s+/, "")
      .replace(/\s*(คาราโอเกะ|karaoke|ครับ|ค่ะ|หน่อย(?=\s*$)(?<!หอมหน่อย))\s*/gi, " ")
      .trim() || q.trim();
  }
  function near(q, h) {
    let prev = new Array(h.length + 1).fill(0);
    for (let i = 1; i <= q.length; i++) {
      const cur = [i];
      for (let j = 1; j <= h.length; j++)
        cur[j] = Math.min(prev[j - 1] + (q[i - 1] === h[j - 1] ? 0 : 1), prev[j] + 1, cur[j - 1] + 1);
      prev = cur;
    }
    return 1 - Math.min(...prev) / q.length;
  }
  function index(songs) {
    songs.forEach(s => {
      s.nt = norm(s.t);
      s.ns = norm(s.s);
      s.nf = norm(s.s.split(" ")[0]);
      s.hay = [s.nt + s.ns, s.ns + s.nt, s.nf + s.nt, norm(s.t + "ของ" + s.s)];
      s.say = /^[ศส]ร(?=เพ|เท|ชั)/.test(s.s) ? norm(s.s.replace(/^[ศส]ร/, "สอน")) : s.ns;
    });
    return songs;
  }
  function find(songs, raw) {
    const text = clean(raw), q = norm(text);
    if (!q) return [];
    const words = text.split(/\s+/).map(norm).filter(Boolean);
    const bare = norm(text.replace(/^(ของ|นักร้อง)\s*/, ""));
    let out = [];
    const scan = fuzzy => songs.forEach((s, i) => {
      let p = 0;
      if (s.nt === q) p = 100;
      else if (s.nf === q) p = 95;
      else if (s.nt.startsWith(q)) p = 90;
      else if (s.ns.startsWith(q) || s.ns.startsWith(bare) || s.say.startsWith(q)) p = 85;
      else if (s.nt.includes(q)) p = 80;
      else if (s.hay.some(h => h.includes(q))) p = 75;
      else if (words.length > 1 && words.every(w => s.hay[0].includes(w))) p = 70;
      else if (fuzzy && q.length >= 3) {
        const n = Math.max(near(q, s.nt), near(q, s.ns), near(q, s.say), near(q, s.hay[0]), near(q, s.hay[3]));
        if (n >= 0.7) p = n * 60;
        else if (s.nt.length >= 5 && q.includes(s.nt)) p = 50;
      }
      if (p) out.push([p, i, s]);
    });
    scan(false);
    if (!out.some(o => o[0] >= 80)) { out = []; scan(true); }
    out.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    const best = out.length ? out[0][0] : 0;
    return out.filter(o => best < 70 || o[0] >= (best >= 80 ? 70 : 42)).map(o => o[2]);
  }
  root.KSearch = { norm, clean, find, index };
})(typeof window === "undefined" ? globalThis : window);
