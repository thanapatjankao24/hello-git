import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-arb-pass",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

function strip(s: string) {
  return s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();
}
async function rss(url: string) {
  const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 ARB" } });
  const x = await r.text();
  const items = [...x.matchAll(/<item[\s\S]*?<\/item>/g)].slice(0, 12).map((m) => {
    const t = (m[0].match(/<title>([\s\S]*?)<\/title>/) || [])[1] || "";
    const d = (m[0].match(/<description>([\s\S]*?)<\/description>/) || [])[1] || "";
    return "- " + strip(t) + " — " + strip(d).slice(0, 180);
  });
  return items.join("\n");
}

/* ---------- money-flow radar (public market data, cached) ---------- */
const SPDR = ["XLK", "XLC", "XLY", "XLF", "XLI", "XLB", "XLE", "XLV", "XLP", "XLU", "XLRE"];
/* theme groups the 11 sectors don't cover, each tracked through one ETF: chips, space, quantum */
const THEMES = ["SMH", "NASA", "QTUM"];
const FLOW_SYMS = [...SPDR, ...THEMES];
/* The owner's Dime! watchlist (screenshots of 19 Dec 2026), filed by group and sorted by market cap.
   [ticker, short name, 1 = Dime! shows the 24H badge (tradable overnight)].
   Left out at the owner's request: micro caps and speculative names, i.e. market cap under $1B or price under $5
   (FCDH PAVS MTEN CHAI MNTS PPCB EDHL QH FDVS FXHO GLXG DSY GPUS SUGP INHD SLBT HIVE RXT EOSE ALOY METC VPG ACHR ONDS).
   A doc named __watch with data.W in the same shape overrides this list without a redeploy. */
const WATCH: Record<string, [string, string, number][]> = {
  SMH: [["NVDA", "Nvidia", 1], ["AVGO", "Broadcom", 1], ["TSM", "TSMC", 1], ["MU", "Micron", 1], ["SKHY", "SK hynix", 1], ["AMD", "AMD", 1], ["ASML", "ASML", 1], ["INTC", "Intel", 1], ["ARM", "Arm", 1], ["MRVL", "Marvell", 1], ["SNDK", "Sandisk", 1], ["CBRS", "Cerebras", 0], ["AXTI", "AXT", 0], ["NVTS", "Navitas", 1], ["AMBA", "Ambarella", 1]],
  XLK: [["AAPL", "Apple", 1], ["MSFT", "Microsoft", 1], ["ANT", "Anthropic", 1], ["PLTR", "Palantir", 1], ["PANW", "Palo Alto Networks", 1], ["CRWD", "CrowdStrike", 1], ["IBM", "IBM", 1], ["DELL", "Dell", 1], ["WDC", "Western Digital", 1], ["NOW", "ServiceNow", 1], ["HPE", "HP Enterprise", 1], ["NOK", "Nokia", 0], ["ZS", "Zscaler", 1], ["CRWV", "CoreWeave", 1], ["NBIS", "Nebius", 1], ["RBRK", "Rubrik", 1], ["ZETA", "Zeta Global", 1], ["IREN", "IREN", 1], ["AAOI", "Applied Optoelectronics", 1], ["PENG", "Penguin Solutions", 1], ["OUST", "Ouster", 1]],
  XLC: [["GOOGL", "Alphabet", 1]],
  XLY: [["AMZN", "Amazon", 1]],
  XLF: [["V", "Visa", 1], ["MA", "Mastercard", 1], ["SOFI", "SoFi", 1], ["CRCL", "Circle", 1]],
  XLI: [["VRT", "Vertiv", 1], ["BE", "Bloom Energy", 1]],
  XLB: [["MP", "MP Materials", 1], ["USAR", "USA Rare Earth", 1]],
  XLE: [["XOM", "Exxon Mobil", 1], ["CVX", "Chevron", 1], ["FSLR", "First Solar", 1], ["UUUU", "Energy Fuels", 1]],
  XLU: [["CEG", "Constellation Energy", 1], ["VST", "Vistra", 1], ["OKLO", "Oklo", 1]],
  XLP: [["COKE", "Coca-Cola Consolidated", 1]],
  XLV: [["LLY", "Eli Lilly", 1], ["MRNA", "Moderna", 1], ["HIMS", "Hims & Hers", 1]],
  NASA: [["SPCX", "SpaceX", 1], ["RKLB", "Rocket Lab", 1], ["ASTS", "AST SpaceMobile", 1], ["FLY", "Firefly Aerospace", 0], ["LUNR", "Intuitive Machines", 0], ["RDW", "Redwire", 1]],
  QTUM: [["QNT", "Quantinuum", 0], ["IONQ", "IonQ", 1]],
};
async function watchOf(sym: string): Promise<[string, string, number][]> {
  const { data } = await sb.from("arb_docs").select("data").eq("name", "__watch").maybeSingle();
  const W = data && data.data && data.data.W;
  const L = W && Array.isArray(W[sym]) ? W[sym] : WATCH[sym] || [];
  return L.filter((x: any) => Array.isArray(x) && /^[A-Z][A-Z.\-]{0,6}$/.test(String(x[0]))).slice(0, 40);
}
const UA_H = { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36", "Accept": "application/json,text/plain,*/*" };
const fnum = (v: unknown) => { const n = parseFloat(String(v ?? "").replace(/[,%+\s]/g, "")); return Number.isFinite(n) ? n : NaN; };
const vnum = (v: unknown) => { const m = String(v ?? "").replace(/,/g, "").trim().match(/^([\d.]+)\s*([KMB])?$/i); if (!m) return NaN; return parseFloat(m[1]) * (m[2] ? ({ K: 1e3, M: 1e6, B: 1e9 } as Record<string, number>)[m[2].toUpperCase()] : 1); };
const r3 = (v: number) => Math.round(v * 1000) / 1000;
function et(ms: number) {
  const p: Record<string, string> = {};
  for (const x of new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false, weekday: "short" }).formatToParts(new Date(ms))) p[x.type] = x.value;
  return { y: +p.year, mo: +p.month, d: +p.day, h: (+p.hour) % 24, mi: +p.minute, dow: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday) };
}
function tradeDay(ms: number) {
  const e = et(ms);
  let t = Date.UTC(e.y, e.mo - 1, e.d), dow = e.dow;
  if (e.h >= 20) { t += 864e5; dow = (dow + 1) % 7; }
  if (dow === 6) t += 2 * 864e5; else if (dow === 0) t += 864e5;
  return new Date(t).toISOString().slice(0, 10);
}
function sessionOf(ms: number, cn: string) {
  const e = et(ms), m = e.h * 60 + e.mi;
  if (e.dow === 6 || (e.dow === 0 && m < 1260) || (e.dow === 5 && m >= 1200)) return "CLOSED";
  if (m >= 1200 && m < 1260) return "PAUSE";
  if (m >= 570 && m < 960) return cn === "REG_MKT" ? "REG" : "CLOSED";
  if (m >= 960 && m < 1200) return "POST";
  if (m >= 240 && m < 570) return "PRE";
  return "OVN";
}
async function cnbcQuotes(syms: string[] = FLOW_SYMS) {
  const u = "https://quote.cnbc.com/quote-html-webservice/restQuote/symbolType/symbol?symbols=" + encodeURIComponent(syms.join("|")) + "&requestMethod=itv&noform=1&partnerId=2&fund=1&exthrs=1&output=json&events=1";
  const r = await fetch(u, { headers: UA_H, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error("quote HTTP " + r.status);
  const j = await r.json();
  const a = (j.FormattedQuoteResult && j.FormattedQuoteResult.FormattedQuote) || [];
  const o: Record<string, any> = {};
  for (const q of a) if (q && q.symbol) o[q.symbol] = q;
  return o;
}
async function dailyBars(sym: string, td: string) {
  const ymd = (ms: number) => new Date(ms).toISOString().slice(0, 10).replace(/-/g, "");
  const t = Date.parse(td);
  const r = await fetch(`https://ts-api.cnbc.com/harmony/app/bars/${sym}/1D/${ymd(t - 24 * 864e5)}000000/${ymd(t - 864e5)}235959/adjusted/EST5EDT.json`, { headers: UA_H, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error("bars HTTP " + r.status);
  const j = await r.json();
  return ((j.barData && j.barData.priceBars) || [])
    .map((p: any) => { const s = String(p.tradeTime); return [s.slice(0, 4) + "-" + s.slice(4, 6) + "-" + s.slice(6, 8), +p.close, +p.volume || 0]; })
    .filter((p: any[]) => p[0] < td && p[1] > 0)
    .sort((a: any[], b: any[]) => (a[0] < b[0] ? -1 : 1));
}
async function flow() {
  const now = Date.now();
  const { data: c } = await sb.from("arb_docs").select("data,updated_at").eq("name", "__flow").maybeSingle();
  if (c && now - new Date(c.updated_at).getTime() < 12000) return c.data;
  const td = tradeDay(now);
  const Q = await cnbcQuotes();
  const cn = String((Q.XLK || {}).curmktstatus || "");
  const sess = sessionOf(now, cn);
  const { data: dd } = await sb.from("arb_docs").select("data").eq("name", "__flowd").maybeSingle();
  let D: any = dd && dd.data && dd.data.td === td ? dd.data : null;
  const missing = (x: any) => !x || FLOW_SYMS.some((s) => !(x.S && x.S[s] && x.S[s].length >= 6));
  if (!D || (missing(D) && now - (D.at || 0) > 600000)) {
    const res = await Promise.all(FLOW_SYMS.map((s) => dailyBars(s, td).catch(() => null)));
    const old = (dd && dd.data && dd.data.S) || {};
    D = { td, at: now, S: {} as Record<string, unknown> };
    FLOW_SYMS.forEach((s, i) => { D.S[s] = res[i] && (res[i] as any[]).length ? res[i] : (old[s] || []); });
    await sb.from("arb_docs").upsert({ name: "__flowd", data: D, updated_at: new Date().toISOString() });
  }
  const e = et(now), mins = e.h * 60 + e.mi;
  const offH = Math.round((Date.UTC(e.y, e.mo - 1, e.d, e.h, e.mi) - now) / 3600e3);
  const wstart = Date.parse(td) - 4 * 3600e3 - offH * 3600e3;
  const { data: hh } = await sb.from("arb_docs").select("data").eq("name", "__flowh").maybeSingle();
  const H: any = (hh && hh.data) || {};
  if (H.td !== td) { H.td = td; H.pts = {}; H.q = {}; }
  H.pts = H.pts || {}; H.q = H.q || {};
  H.ev = (H.ev || []).filter((x: any) => now - x.t < 12 * 3600e3);
  let ld = "";
  const rows = FLOW_SYMS.map((s) => {
    const q = Q[s];
    if (!q) return null;
    const S: any[] = D.S[s] || [], n = S.length, cl = (k: number) => (n >= k ? S[n - k][1] : NaN);
    const last = fnum(q.last), chg = fnum(q.change), prev = last - chg;
    const x = q.ExtendedMktQuote || null, st = String(q.curmktstatus || cn);
    const xms = x && x.last_time ? Date.parse(String(x.last_time)) : NaN;
    const xok = !!x && Number.isFinite(xms) && xms >= wstart && fnum(x.last) > 0;
    const early = sess === "OVN" || sess === "PRE" || (sess === "REG" && st !== "REG_MKT");
    let live = last, ref = prev, lt: string | null = null, vol: number;
    if (early) { ref = last; if (xok && x.type === "PRE_MKT") { live = fnum(x.last); lt = String(x.last_time); } vol = xok && x.type === "PRE_MKT" ? vnum(x.volume) : 0; }
    else if (sess === "REG") { vol = vnum(q.volume); }
    else { if (xok && x.type === "POST_MKT") { live = fnum(x.last); lt = String(x.last_time); } vol = vnum(q.volume); }
    const X = sess === "CLOSED" || sess === "PAUSE" ? cl(6) : cl(5);
    const d = (live / ref - 1) * 100;
    const w = Number.isFinite(X) ? (live / X - 1) * 100 : d;
    const avg = vnum(q.tendayavgvol);
    let d0: number, w0: number, rv0: number;
    if (sess === "REG" && st === "REG_MKT") { d0 = (cl(1) / cl(2) - 1) * 100; w0 = (cl(1) / cl(6) - 1) * 100; rv0 = n ? S[n - 1][2] / avg : NaN; if (!ld && n) ld = S[n - 1][0]; }
    else { d0 = (last / prev - 1) * 100; const X0 = sess === "POST" ? cl(5) : cl(6); w0 = Number.isFinite(X0) ? (last / X0 - 1) * 100 : d0; rv0 = vnum(q.volume) / avg; if (!ld) ld = sess === "POST" ? td : (n ? S[n - 1][0] : ""); }
    const frac = sess === "REG" ? Math.min(1, Math.max(0.04, (mins - 570) / 390)) : 1;
    const rv = avg > 0 && Number.isFinite(vol) ? vol / (avg * frac) : NaN;
    const thin = sess === "PRE" || sess === "OVN" ? !(rv >= 0.05) : false;
    if (!Number.isFinite(d) || !Number.isFinite(w)) return null;
    const cand = d > 0 ? (w > 0 ? 0 : 1) : (w > 0 ? 2 : 3);
    let qd = H.q[s];
    if (qd === undefined || (Math.abs(d) >= 0.03 && Math.abs(w) >= 0.05)) {
      if (qd !== undefined && cand !== qd && !thin) H.ev.unshift({ t: now, s, f: qd, to: cand });
      qd = cand;
    }
    H.q[s] = qd;
    const P: any[] = H.pts[s] || [];
    if (!P.length || now - P[P.length - 1][0] >= 5 * 60e3) P.push([now, r3(w), r3(d)]);
    H.pts[s] = P.filter((p) => now - p[0] <= 35 * 60e3).slice(-8);
    const tr = H.pts[s].filter((p: any[]) => now - p[0] > 30e3).map((p: any[]) => [p[1], p[2]]);
    return { s, d: r3(d), w: r3(w), d0: r3(d0), w0: r3(w0), rv: Number.isFinite(rv) ? r3(rv) : null, rv0: Number.isFinite(rv0) ? r3(rv0) : null, thin, lt, q: qd, tr };
  }).filter(Boolean);
  H.ev = H.ev.slice(0, 20);
  const out = { t: new Date(now).toISOString(), td, ld, sess, cn, rows, ev: H.ev.slice(0, 6), src: "CNBC" };
  await Promise.all([
    sb.from("arb_docs").upsert({ name: "__flow", data: out, updated_at: new Date().toISOString() }),
    sb.from("arb_docs").upsert({ name: "__flowh", data: H, updated_at: new Date().toISOString() }),
  ]);
  return out;
}

/* ---------- sector holdings (State Street daily file) + live quotes ---------- */
function liveOf(q: any, sess: string, wstart: number, cn: string) {
  const last = fnum(q.last), chg = fnum(q.change), prev = last - chg;
  const x = q.ExtendedMktQuote || null, st = String(q.curmktstatus || cn);
  const xms = x && x.last_time ? Date.parse(String(x.last_time)) : NaN;
  const xok = !!x && Number.isFinite(xms) && xms >= wstart && fnum(x.last) > 0;
  const early = sess === "OVN" || sess === "PRE" || (sess === "REG" && st !== "REG_MKT");
  let live = last, ref = prev, lt: string | null = null, vol: number;
  if (early) { ref = last; if (xok && x.type === "PRE_MKT") { live = fnum(x.last); lt = String(x.last_time); } vol = xok && x.type === "PRE_MKT" ? vnum(x.volume) : 0; }
  else if (sess === "REG") { vol = vnum(q.volume); }
  else { if (xok && x.type === "POST_MKT") { live = fnum(x.last); lt = String(x.last_time); } vol = vnum(q.volume); }
  return { last, prev, live, ref, lt, vol, st, avg: vnum(q.tendayavgvol) };
}
async function inflateRaw(u8: Uint8Array) {
  const out = new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream("deflate-raw")));
  return new Uint8Array(await out.arrayBuffer());
}
async function unzip(buf: Uint8Array, want: (n: string) => boolean) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength), dec = new TextDecoder();
  let eo = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eo = i; break; }
  if (eo < 0) throw new Error("zip: no end record");
  const cnt = dv.getUint16(eo + 10, true);
  let p = dv.getUint32(eo + 16, true);
  const out: Record<string, string> = {};
  for (let k = 0; k < cnt; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const meth = dv.getUint16(p + 10, true), csz = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
    const name = dec.decode(buf.subarray(p + 46, p + 46 + nl));
    if (want(name)) {
      const ds = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true), raw = buf.subarray(ds, ds + csz);
      out[name] = dec.decode(meth === 8 ? await inflateRaw(raw) : raw);
    }
    p += 46 + nl + xl + cl;
  }
  return out;
}
const xdec = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_m, d) => String.fromCharCode(+d)).replace(/&amp;/g, "&");
function xlsxRows(files: Record<string, string>) {
  const ss = [...(files["xl/sharedStrings.xml"] || "").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => xdec([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join("")));
  const sheet = Object.keys(files).filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort()[0];
  const xml = sheet ? files[sheet] : "";
  const col = (r: string) => { let n = 0; for (const ch of r.replace(/\d+/g, "")) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };
  return [...xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)].map((rm) => {
    const row: (string | number)[] = [];
    for (const cm of rm[1].matchAll(/<c r="([A-Z]+\d+)"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const t = (cm[2].match(/t="(\w+)"/) || [])[1] || "", inner = cm[3] || "", v = (inner.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
      let val: string | number = "";
      if (t === "s") val = ss[Number(v)] ?? "";
      else if (t === "inlineStr") val = xdec([...inner.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((x) => x[1]).join(""));
      else if (t === "str") val = xdec(v || "");
      else if (v !== undefined) val = Number(v);
      row[col(cm[1])] = val;
    }
    return row;
  });
}
const NAME_FIX: Record<string, string> = { JPM: "JPMorgan Chase", T: "AT&T", "BRK.B": "Berkshire Hathaway", GOOGL: "Alphabet (A)", GOOG: "Alphabet (C)", KO: "Coca-Cola", PG: "Procter & Gamble", XOM: "Exxon Mobil", LLY: "Eli Lilly", UNH: "UnitedHealth", MA: "Mastercard", V: "Visa", NFLX: "Netflix" };
const ACR = new Set(["IBM", "KLA", "CVS", "HCA", "AES", "CME", "EOG", "DTE", "AEP", "MSCI", "ADM", "NXP", "TJX", "AIG", "PNC", "ICE"]);
function cleanName(n: string, t = "") {
  if (NAME_FIX[t]) return NAME_FIX[t];
  const s = String(n || "").replace(/^THE\s+/i, "").replace(/\s*\+\s*/g, " & ").replace(/\s+CL(ASS)?\s+([A-C])\b/i, " ($2)")
    .replace(/[\s,]+(INC|CORP|CORPORATION|CO|COS|LTD|PLC|N\.?V|S\.?A|AG|HOLDINGS?|GROUP|COMPANY|THE|LP|LLC|TRUST|REIT)\b\.?/gi, " ")
    .replace(/\s*&\s*$/, "").replace(/\s+/g, " ").trim();
  return s.split(" ").map((w) => (w.length <= 2 || ACR.has(w.toUpperCase()) || (w.length <= 4 && !/[AEIOU]/i.test(w)) || /^\(.\)$/.test(w) ? w : w.charAt(0) + w.slice(1).toLowerCase())).join(" ");
}
async function holdingsOf(sym: string, td: string) {
  const key = "__hold_" + sym, now = Date.now();
  const { data: c } = await sb.from("arb_docs").select("data").eq("name", key).maybeSingle();
  const old: any = c && c.data;
  const okOld = old && Array.isArray(old.rows) && old.rows.length >= 5;
  if (okOld && (old.td === td || (old.tryAt && now - old.tryAt < 30 * 60e3))) return old;
  try {
    const r = await fetch(`https://www.ssga.com/us/en/intermediary/library-content/products/fund-data/etfs/us/holdings-daily-us-en-${sym.toLowerCase()}.xlsx`, { headers: UA_H, signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw new Error("holdings HTTP " + r.status);
    const rows = xlsxRows(await unzip(new Uint8Array(await r.arrayBuffer()), (n) => n === "xl/sharedStrings.xml" || /^xl\/worksheets\/sheet\d+\.xml$/.test(n)));
    const hi = rows.findIndex((rw) => rw.some((v) => String(v ?? "").trim().toLowerCase() === "ticker") && rw.some((v) => /weight/i.test(String(v ?? ""))));
    if (hi < 0) throw new Error("holdings: no header");
    const H = rows[hi].map((v) => String(v ?? "").trim().toLowerCase());
    const it = H.indexOf("ticker"), iw = H.findIndex((v) => v.startsWith("weight")), inm = H.indexOf("name");
    const asof = String(rows.slice(0, hi).flat().find((v) => /as of/i.test(String(v ?? ""))) ?? "").replace(/^.*as of:?\s*/i, "").trim();
    const list = rows.slice(hi + 1)
      .map((rw) => [String(rw[it] ?? "").trim().toUpperCase(), String(rw[inm] ?? "").trim(), Number(rw[iw])] as [string, string, number])
      .filter((x) => /^[A-Z][A-Z.\-]{0,6}$/.test(x[0]) && Number.isFinite(x[2]) && x[2] > 0)
      .sort((a, b) => b[2] - a[2]).slice(0, 25)
      .map((x) => [x[0], cleanName(x[1], x[0]), Math.round(x[2] * 100) / 100]);
    if (list.length < 5) throw new Error("holdings: too few rows");
    const out = { td, at: now, asof, rows: list };
    await sb.from("arb_docs").upsert({ name: key, data: out, updated_at: new Date().toISOString() });
    return out;
  } catch (e) {
    if (okOld) { const o = { ...old, tryAt: now, err: String((e as Error).message || e) }; await sb.from("arb_docs").upsert({ name: key, data: o, updated_at: new Date().toISOString() }); return o; }
    throw e;
  }
}
async function sector(sym: string) {
  const now = Date.now(), ck = "__sec_" + sym;
  const { data: c } = await sb.from("arb_docs").select("data,updated_at").eq("name", ck).maybeSingle();
  if (c && now - new Date(c.updated_at).getTime() < 12000) return c.data;
  const td = tradeDay(now);
  const spdr = SPDR.includes(sym);
  let Hd: any = { rows: [], asof: "" }, herr = "";
  if (spdr) { try { Hd = await holdingsOf(sym, td); } catch (e) { herr = String((e as Error).message || e); } }
  const top: any[] = Hd.rows.slice(0, 10);
  const W = await watchOf(sym);
  const tick = [...new Set([...top.map((r) => String(r[0])), ...W.map((w) => String(w[0]))])];
  const Q = await cnbcQuotes([sym, ...tick]);
  const cn = String((Q[sym] || {}).curmktstatus || "");
  const sess = sessionOf(now, cn);
  const e = et(now), mins = e.h * 60 + e.mi;
  const offH = Math.round((Date.UTC(e.y, e.mo - 1, e.d, e.h, e.mi) - now) / 3600e3);
  const wstart = Date.parse(td) - 4 * 3600e3 - offH * 3600e3;
  const frac = sess === "REG" ? Math.min(1, Math.max(0.04, (mins - 570) / 390)) : 1;
  let B: any = null;
  if (sess === "REG") {
    const bk = "__holdd_" + sym;
    const { data: bd } = await sb.from("arb_docs").select("data").eq("name", bk).maybeSingle();
    B = bd && bd.data && bd.data.td === td ? bd.data : { td, S: {} as Record<string, unknown> };
    const miss = tick.filter((t) => !(t in B.S));
    if (miss.length) {
      const res = await Promise.all(miss.map((t) => dailyBars(t, td).catch(() => [])));
      miss.forEach((t, i) => { B.S[t] = res[i]; });
      await sb.from("arb_docs").upsert({ name: bk, data: B, updated_at: new Date().toISOString() });
    }
  }
  const calc = (t: string) => {
    const q = Q[t];
    if (!q) return null;
    const L = liveOf(q, sess, wstart, cn);
    const d = (L.live / L.ref - 1) * 100;
    let d0 = (L.last / L.prev - 1) * 100;
    if (sess === "REG" && L.st === "REG_MKT") { const S: any[] = (B && B.S[t]) || [], n = S.length; d0 = n >= 2 ? (S[n - 1][1] / S[n - 2][1] - 1) * 100 : NaN; }
    const rv = L.avg > 0 && Number.isFinite(L.vol) ? L.vol / (L.avg * frac) : NaN;
    return { d, d0, px: L.live, lt: L.lt, thin: sess === "PRE" || sess === "OVN" ? !(rv >= 0.05) : false };
  };
  const ok = (v: number) => (Number.isFinite(v) ? r3(v) : null);
  const etf = calc(sym);
  const rows = top.map((r) => {
    const v = calc(r[0]);
    if (!v) return { t: r[0], n: r[1], wt: r[2], d: null, d0: null, c: null, c0: null, px: null, lt: null, thin: true };
    return { t: r[0], n: r[1], wt: r[2], d: ok(v.d), d0: ok(v.d0), c: ok((r[2] * v.d) / 100), c0: ok((r[2] * v.d0) / 100), px: Number.isFinite(v.px) ? Math.round(v.px * 100) / 100 : null, lt: v.lt, thin: v.thin };
  });
  const mine = W.map((w) => {
    const t = String(w[0]), v = calc(t), q = Q[t] || {};
    const base = { t, n: String(w[1] || t), h: !!w[2], mc: q.mktcapView ? String(q.mktcapView) : null };
    if (!v) return { ...base, d: null, d0: null, px: null, lt: null, thin: true };
    return { ...base, d: ok(v.d), d0: ok(v.d0), px: Number.isFinite(v.px) ? Math.round(v.px * 100) / 100 : null, lt: v.lt, thin: v.thin };
  });
  const out = { sym, kind: spdr ? "spdr" : "theme", t: new Date(now).toISOString(), td, sess, asof: Hd.asof || "", stale: !!Hd.err, herr, cover: r3(top.reduce((s, r) => s + r[2], 0)), etf: etf ? { d: ok(etf.d), d0: ok(etf.d0) } : null, rows, mine, src: spdr ? "State Street + CNBC" : "CNBC" };
  await sb.from("arb_docs").upsert({ name: ck, data: out, updated_at: new Date().toISOString() });
  return out;
}

/* ---------- news on the watchlist: Yahoo Finance RSS per ticker -> Gemini keeps price-moving items, writes Thai ---------- */
const NEWS_HOT = /(earn|revenue|guidance|forecast|outlook|quarter|results|beat|miss|upgrade|downgrade|price target|initiat|rating|acqui|merger|buyout|deal|contract|award|order|partner|agreement|fda|approv|clinical|trial|lawsuit|sues?\b|probe|investigat|\bsec\b|doj|antitrust|offering|dilut|buyback|repurchase|split|dividend|layoff|job cuts|\bceo\b|\bcfo\b|resign|appoint|launch|unveil|recall|tariff|export|ban\b|sanction|stake|insider|short seller|halt|delist|bankrupt|debt|surge|soar|plunge|tumble|jump|sink|slide|rall|record|\bipo\b|lockup|inclusion)/i;
const NEWS_FLUFF = /(should you|is it time to|is .{1,40} a buy|buy now\?|prediction:|\$[\d,]+ invested|could make you|millionaire|forever|best .{1,30} stocks? to|top \d+ .{0,20}stocks|which .{1,40} better|vs\.)/i;
async function watchAll(): Promise<[string, string][]> {
  const { data } = await sb.from("arb_docs").select("data").eq("name", "__watch").maybeSingle();
  const W: any = (data && data.data && data.data.W) || WATCH;
  const out: Record<string, [string, string]> = {};
  for (const g of Object.keys(W)) for (const x of W[g] || []) if (Array.isArray(x) && /^[A-Z][A-Z.\-]{0,6}$/.test(String(x[0])) && !out[x[0]]) out[x[0]] = [String(x[0]), String(x[1] || x[0])];
  return Object.values(out);
}
async function rssItems(t: string) {
  const r = await fetch(`https://feeds.finance.yahoo.com/rss/2.0/headline?s=${encodeURIComponent(t)}&region=US&lang=en-US`, { headers: UA_H, signal: AbortSignal.timeout(8000) });
  if (!r.ok) return [];
  const x = await r.text();
  return [...x.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => {
    const g = (k: string) => strip((m[1].match(new RegExp(`<${k}>([\\s\\S]*?)</${k}>`)) || [])[1] || "");
    return { t, h: g("title"), d: g("description").slice(0, 240), u: g("link"), ts: Date.parse(g("pubDate")) };
  }).filter((it) => it.h && it.u && Number.isFinite(it.ts));
}
async function gemJson(prompt: string, models?: string[]) {
  const key = (Deno.env.get("GEMINI_API_KEY") || Deno.env.get("Gemini API Key") || Deno.env.get("GEMINI API KEY") || "").trim();
  if (!key) throw new Error("no gemini key");
  const errs: string[] = [], list = models || [Deno.env.get("GEMINI_MODEL") || "gemini-flash-lite-latest", "gemini-flash-latest"];
  for (let k = 0; k < list.length; k++) {
    const m = list[k], tries = k === 0 ? 3 : 1;
    for (let a = 0; a < tries; a++) {
      try {
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json", temperature: 0 } }),
          signal: AbortSignal.timeout(k === 0 ? 40000 : 25000),
        });
        if (!r.ok) {
          errs.push(m + ":" + r.status);
          if ((r.status === 429 || r.status >= 500) && a < tries - 1) { await new Promise((z) => setTimeout(z, a ? 5000 : 2000)); continue; }
          break;
        }
        const j = await r.json();
        const t = ((j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || []).map((p: any) => p.text || "").join("");
        return JSON.parse(t);
      } catch (e) { errs.push(m + ":" + String((e as Error).message || e)); }
    }
  }
  throw new Error("gemini " + errs.join(" | "));
}
// --- name-fix: the Thai summary sometimes misspells a company name (e.g. "Sanisk").
// Snap a near-miss Latin word back to the spelling used in the source headline or the watchlist.
const LAT = /[A-Za-z][A-Za-z0-9]*/g;
function latWords(s: string): string[] { return String(s || "").replace(/['\u2019]s\b/g, "").match(LAT) || []; }
function osa(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let p2: number[] = [], p1: number[] = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const c: number[] = [i]; let lo = i;
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(p1[j] + 1, c[j - 1] + 1, p1[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
      c[j] = v; if (v < lo) lo = v;
    }
    if (lo > max) return max + 1;
    p2 = p1; p1 = c;
  }
  return p1[b.length];
}
function snapNames(s: string | null, cands: string[], known: Set<string>): string | null {
  if (!s) return s;
  const C = new Map<string, string>();
  for (const w of cands) {
    if (w.length < 4 || (w === w.toUpperCase() && w.length < 6)) continue;
    const k = w.toLowerCase(); if (!C.has(k)) C.set(k, w);
  }
  return s.replace(LAT, (w) => {
    const k = w.toLowerCase();
    if (w.length < 4 || w === w.toUpperCase() || known.has(k)) return w;
    const max = w.length >= 8 ? 2 : 1;
    let best = "", bd = max + 1, tie = false;
    for (const [ck, cw] of C) {
      if (ck[0] !== k[0]) continue;
      const d = osa(k, ck, max);
      if (d < bd) { bd = d; best = cw; tie = false; } else if (d === bd && d <= max) tie = true;
    }
    return best && bd <= max && !tie ? best : w;
  });
}
// "Sandisk (SNDK)" -> "Sandisk": the ticker chips already show it.
function dropTk(s: string | null): string | null {
  if (s) s = s.replace(/[\u0400-\u04FF\u0590-\u08FF\u0900-\u0DFF\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF]+/g, "");
  return s ? s.replace(/([A-Za-z0-9&.\-]+)\s*\(([A-Z]{1,5}(?:\.[A-Z])?)\)/g, "$1").replace(/\s{2,}/g, " ").trim() : s;
}
function nameFixer(L: [string, string][]) {
  const nameOf: Record<string, string> = {}, known = new Set<string>();
  for (const [t, n] of L) { nameOf[t] = n; known.add(t.toLowerCase()); for (const w of latWords(n)) known.add(w.toLowerCase()); }
  return (x: any, extra = "") => {
    const src = latWords(x.h + " " + extra), K = new Set(known);
    for (const w of src) K.add(w.toLowerCase());
    const cands = [...src, ...(x.tk || []).flatMap((t: string) => latWords(nameOf[t] || ""))];
    return { ...x, th: dropTk(snapNames(x.th, cands, K)), why: dropTk(snapNames(x.why, cands, K)) };
  };
}
// --- end name-fix

// Names a headline uses for each watchlist company (case-sensitive). Risky everyday words get only their long form
// ("Visa Inc", "Arm Holdings", "Circle Internet", "Firefly Aerospace"); "(TICKER)", "NASDAQ: TICKER" and "$TICKER" also count.
const ALIAS: Record<string, string[]> = {
  NVDA: ["Nvidia", "NVIDIA"], AVGO: ["Broadcom"], TSM: ["TSMC", "Taiwan Semiconductor"], MU: ["Micron"], SKHY: ["SK hynix", "SK Hynix", "Hynix"],
  AMD: ["AMD", "Advanced Micro Devices"], ASML: ["ASML"], INTC: ["Intel"], ARM: ["Arm Holdings"], MRVL: ["Marvell"], SNDK: ["Sandisk", "SanDisk"],
  CBRS: ["Cerebras"], AXTI: ["AXT Inc"], NVTS: ["Navitas"], AMBA: ["Ambarella"],
  AAPL: ["Apple"], MSFT: ["Microsoft"], ANT: ["Anthropic"], PLTR: ["Palantir"], PANW: ["Palo Alto Networks"], CRWD: ["CrowdStrike"], IBM: ["IBM"],
  DELL: ["Dell"], WDC: ["Western Digital"], NOW: ["ServiceNow"], HPE: ["Hewlett Packard Enterprise", "HPE"], NOK: ["Nokia"], ZS: ["Zscaler"],
  CRWV: ["CoreWeave"], NBIS: ["Nebius"], RBRK: ["Rubrik"], ZETA: ["Zeta Global"], IREN: ["IREN"], AAOI: ["Applied Optoelectronics"],
  PENG: ["Penguin Solutions"], OUST: ["Ouster"],
  GOOGL: ["Alphabet", "Google"], AMZN: ["Amazon"],
  V: ["Visa Inc"], MA: ["Mastercard"], SOFI: ["SoFi"], CRCL: ["Circle Internet"],
  VRT: ["Vertiv"], BE: ["Bloom Energy"], MP: ["MP Materials"], USAR: ["USA Rare Earth"],
  XOM: ["Exxon", "ExxonMobil"], CVX: ["Chevron"], FSLR: ["First Solar"], UUUU: ["Energy Fuels"],
  CEG: ["Constellation Energy"], VST: ["Vistra"], OKLO: ["Oklo"], COKE: ["Coca-Cola Consolidated"],
  LLY: ["Eli Lilly", "Lilly"], MRNA: ["Moderna"], HIMS: ["Hims & Hers", "Hims"],
  SPCX: ["SpaceX"], RKLB: ["Rocket Lab"], ASTS: ["AST SpaceMobile"], FLY: ["Firefly Aerospace"], LUNR: ["Intuitive Machines"], RDW: ["Redwire"],
  QNT: ["Quantinuum"], IONQ: ["IonQ"],
};
// Everyday words count only next to a market word: "Visa Powers Higher" yes, "H-1B Visa Fee" no.
const MKT = "(?=\\s+(?:Inc|Stock|Stocks|Shares|Earnings|Q[1-4]|Beats|Tops|Misses|Powers|Rises|Falls|Jumps|Slides|Slips|Gains|Drops|Sinks|Soars|Surges|Plunges|Tumbles|Climbs|Reports|Raises|Cuts|CEO|IPO))";
const ALIAS_CTX: Record<string, string> = {
  V: "Visa" + MKT + "|Visa and Mastercard|Mastercard and Visa", ARM: "Arm" + MKT, CRCL: "Circle" + MKT, FLY: "Firefly" + MKT,
};
const reEsc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const aliasRe = (t: string, n: string) => "(?<![A-Za-z0-9])(?:" + (ALIAS[t] || [n]).map(reEsc).join("|") + (ALIAS_CTX[t] ? "|" + ALIAS_CTX[t] : "") + ")(?![A-Za-z0-9])";
// Watchlist companies a text names, in the order the text names them (the subject of a headline usually comes first).
function mentionFinder(L: [string, string][]) {
  const R = L.map(([t, n]) => [t, new RegExp(aliasRe(t, n) + "|\\((?:(?:NASDAQ|NYSE|NYSEARCA)\\s*:\\s*)?" + reEsc(t) +
    "\\)|(?:NASDAQ|NYSE)\\s*:\\s*" + reEsc(t) + "(?![A-Za-z])|\\$" + reEsc(t) + "(?![A-Za-z])")] as [string, RegExp]);
  return (s: string) => R.map(([t, re]) => [t, (re.exec(s || "") || { index: -1 }).index] as [string, number]).filter(([, i]) => i >= 0).sort((a, b) => a[1] - b[1]);
}
// The headline's subject: companies named before "as / after / on / amid ..." or the first stop. "Marvell Falls 4% as
// Micron's Forecast Underwhelms" is Marvell's story; Micron is the cause. A headline whose subject is none of ours keeps them all.
const SUBJ_CUT = /\s(?:as|after|on|amid|following|despite|while|ahead of|from|because)\s|[:.;?](?:\s|$)|\s[\u2013\u2014-]\s/i;
function subjectOf(h: string, at: [string, number][]): string[] {
  const m = SUBJ_CUT.exec(h || ""), cut = m ? m.index : Infinity, s = at.filter(([, i]) => i < cut).map(([t]) => t);
  return s.length ? s : at.map(([t]) => t);
}
// "Quantinuum and Rigetti Up 14%": the headline states this stock's own move (not a 6-month or yearly recap).
function moveFinder(L: [string, string][]) {
  const R = new Map(L.map(([t, n]) => [t, new RegExp(aliasRe(t, n) + "[^.;:!?]{0,25}?\\b(?:up|down|soar\\w*|surg\\w*|jump\\w*|ris\\w*|rose|climb\\w*|gain\\w*|rall\\w*|rebound\\w*|plung\\w*|tumbl\\w*|sink\\w*|sank|slid\\w*|slip\\w*|fall\\w*|fell|drop\\w*|crash\\w*|crater\\w*)\\s+(?:by\\s+|another\\s+)?\\d+(?:\\.\\d+)?%(?!\\s+(?:over|in|since|this|ytd|year))", "i")]));
  return (t: string, h: string) => { const re = R.get(t); return !!re && re.test(h || ""); };
}
// Gemini answers tk with tickers or, now and then, company names: map both back to this story's candidates.
function mapTk(arr: any, cand: string[], nm: Record<string, string>): string[] | null {
  if (!Array.isArray(arr)) return null;
  const out: string[] = [];
  for (const v of arr) {
    const s = String(v || "").trim(), up = s.toUpperCase(), lo = s.toLowerCase();
    if (!s) continue;
    let t = cand.find((c) => c === up);
    if (!t && lo.length >= 3) t = cand.find((c) => [nm[c] || "", ...(ALIAS[c] || [])].some((n) => { const nl = n.toLowerCase(); return nl.length >= 2 && (nl === lo || lo.startsWith(nl + " ") || nl.startsWith(lo)); }));
    if (t && !out.includes(t)) out.push(t);
  }
  return out;
}
// Wraps, market-research releases, listicles and opinion pieces: never news about one of our stocks moving.
const NEWS_JUNK = /(stock market today|dow jones futures|stocks? to (?:buy|watch|own)|market (?:size|share|forecast|report|outlook)\b|forecast to grow|to grow from \$|\bcagr\b|where will .{1,40} be in|santa claus rally|^opinion:|options data|dividend stocks?|yields just|wall street stocks|\bdow (?:jumps|falls|rises|slips|surges)|nasdaq extends|futures (?:rise|fall|climb|slip)|week ahead|morning brief|time to buy|who bought|(?:has|just) watched|fair value|undervalued|overvalued|trade at a (?:premium|discount)|(?:bulls|bears) got right|strategic business report|market research|industry report|buy point|buy zone|stock of the week)/i;
// A headline that names one of our stocks with a move, results or a deal: worth showing even if Gemini passed on it.
const NEWS_STRONG = /(\d+(?:\.\d+)?%|soar|surge|plunge|tumble|jump|sink|slide|slip|fall|drop|rall|record|earnings|beat|miss|guidance|upgrade|downgrade|price target|acqui|merger|deal|contract|approv|lawsuit|probe|investigat|offering|buyback|split|layoff|recall)/i;
const NEWS_MOVE = /(\d+(?:\.\d+)?%|soar|surge|plunge|tumble|jump|sink|slide|slip|fall|rall|record high)/i;

async function buildSnews() {
  const now = Date.now(), L = await watchAll(), res: any[][] = [];
  for (let i = 0; i < L.length; i += 12) res.push(...(await Promise.all(L.slice(i, i + 12).map((w) => rssItems(w[0]).catch(() => [])))));
  const tm: Record<string, number> = { rss: Date.now() - now };
  const since = now - 72 * 3600e3, M = new Map<string, any>();
  for (const arr of res) for (const it of arr) {
    if (it.ts < since || it.ts > now + 3600e3) continue;
    const k = it.h.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().slice(0, 90);
    const o = M.get(k);
    if (o) { if (!o.tk.includes(it.t)) o.tk.push(it.t); } else M.set(k, { tk: [it.t], h: it.h, d: it.d, u: it.u, ts: it.ts });
  }
  const nm: Record<string, string> = Object.fromEntries(L), mentionsAt = mentionFinder(L), mentions = (s: string) => mentionsAt(s).map(([t]) => t);
  // Yahoo tags a story with every ticker it mentions and sometimes misses the one it is about:
  // candidates = companies named in the headline, then Yahoo's tags, then companies named in the summary.
  const C = [...M.values()].filter((x) => !NEWS_FLUFF.test(x.h) && !NEWS_JUNK.test(x.h));
  for (const x of C) {
    const at = mentionsAt(x.h);
    x.tk0 = x.tk; x.hit = at.map(([t]) => t); x.subj = subjectOf(x.h, at);
    x.tk = [...new Set<string>([...x.hit, ...x.tk0, ...mentions(x.d)])];
    x.base = (NEWS_HOT.test(x.h) ? 2 : 0) + (NEWS_HOT.test(x.d) ? 1 : 0) + (NEWS_MOVE.test(x.h) ? 1 : 0) + Math.max(0, 1 - (now - x.ts) / (72 * 3600e3));
    x.sc = x.base + (x.hit.length ? 3 : 0);
  }
  C.sort((a, b) => b.sc - a.sc);
  // Fair picks: first each stock's best story (so no category is starved), then the best of the rest, 3 per lead stock, 90 in all.
  const Q: Record<string, any[]> = {}, seen = new Set<any>(), pick: any[] = [], per: Record<string, number> = {};
  for (const x of C) for (const t of x.tk) (Q[t] = Q[t] || []).push(x);
  // a stock's own stories first: named in the headline, then Yahoo filed it under that stock first
  const own = (t: string, x: any) => (x.hit.includes(t) ? 4 : 0) + (x.tk0[0] === t ? 1 : 0) + x.base;
  for (const t of Object.keys(Q)) Q[t].sort((a, b) => own(t, b) - own(t, a));
  const take = (x: any) => { seen.add(x); pick.push(x); per[x.tk[0]] = (per[x.tk[0]] || 0) + 1; };
  for (const [t] of L) { const x = (Q[t] || []).find((y) => !seen.has(y)); if (x) take(x); }
  for (const x of C) { if (pick.length >= 90) break; if (!seen.has(x) && (per[x.tk[0]] || 0) < 3) take(x); }
  let gerr = "";
  const byId: Record<number, any> = {};
  if (pick.length) {
    const ids = pick.map((_, i) => i).sort((a, b) => (pick[a].tk[0] < pick[b].tk[0] ? -1 : pick[a].tk[0] > pick[b].tk[0] ? 1 : 0)), parts: number[][] = [];
    for (let i = 0; i < ids.length; i += 30) parts.push(ids.slice(i, i + 30));
    const ask = (part: number[]) => gemJson(
      "คุณคือผู้ช่วยคัดข่าวหุ้นสหรัฐฯ ให้นักลงทุนรายย่อยชาวไทย ข้างล่างคือข่าว (JSON บรรทัดละข่าว) ของหุ้นที่เขาติดตาม\n" +
      "ตอบเป็น JSON array เท่านั้น ข่าวละ 1 ออบเจกต์ ข่าวที่ keep=false ตอบแค่ {\"id\":เลขเดิม,\"keep\":false} ข่าวที่ keep=true ตอบ {\"id\":เลขเดิม,\"keep\":true,\"tk\":[\"ตัวย่อหุ้น\"],\"th\":\"หัวข้อข่าวภาษาไทย กระชับ ไม่เกิน 70 ตัวอักษร คงชื่อบริษัทและตัวเลขสำคัญ\",\"tag\":\"บวก\" หรือ \"ลบ\" หรือ \"จับตา\",\"why\":\"ข่าวนี้กระทบราคาหุ้นอย่างไร ภาษาไทยง่าย ๆ ไม่เกิน 80 ตัวอักษร\"}\n" +
      "keep=true เฉพาะข่าวที่มีข้อเท็จจริงใหม่ซึ่งส่งผลต่อราคาหุ้นได้ เช่น ผลประกอบการหรือคาดการณ์ ดีลซื้อกิจการ สัญญาหรือคำสั่งซื้อใหม่ นักวิเคราะห์ปรับเรตติ้งหรือราคาเป้าหมาย กฎหมาย คดี หน่วยงานรัฐ การเพิ่มทุนหรือซื้อหุ้นคืน ผู้บริหารเปลี่ยน สินค้าใหม่ หรือหุ้นขึ้นลงแรงพร้อมเหตุผล · หัวข่าวที่บอกว่าหุ้นใน tk ขึ้นหรือลงแรง หรือทำสถิติใหม่ ให้ keep=true\n" +
      "ข่าวนักวิเคราะห์ปรับราคาเป้าหมายหรือเรตติ้งให้ keep=true แม้หัวข่าวจะมีความเห็นปน\n" +
      "keep=false สำหรับบทความความเห็น ชวนซื้อ จัดอันดับ เปรียบเทียบทั่วไป สรุปตลาดรวม เรื่องในอดีต ข่าวที่ไม่ได้เกี่ยวกับหุ้นใน tk และข่าวซ้ำเรื่องเดียวกับข่าวอื่นในชุด (เก็บแค่ข่าวที่ดีที่สุดของเรื่องนั้น แต่ถ้าข่าวที่ซ้ำพูดถึงหุ้นใน tk ที่ข่าวที่เก็บไว้ไม่มี ให้เก็บไว้ด้วย)\n" +
      "tag: บวก = น่าจะดันราคาขึ้น, ลบ = น่าจะกดราคาลง, จับตา = ยังไม่ชัด · ห้ามแนะนำให้ซื้อหรือขาย\n" +
      "tk: ตอบเป็นตัวย่อหุ้นจาก tk ของข่าวนั้นเท่านั้น (เช่น MU ห้ามใส่ชื่อบริษัท) เฉพาะหุ้นที่ข่าวพูดถึงจริงและกระทบราคาได้ เรียงตัวที่เกี่ยวที่สุดก่อน หุ้นที่แค่ถูกเอ่ยถึงผ่าน ๆ ไม่ต้องใส่\n" +
      "ใน th และ why เรียกบริษัทด้วยชื่อบริษัทภาษาอังกฤษ เช่น Sandisk, Eli Lilly ไม่ใช้ตัวย่อหุ้น และไม่ต้องใส่ตัวย่อในวงเล็บ (co บอกชื่อบริษัทของตัวย่อหุ้นแต่ละตัว)\n" +
      "ชื่อบริษัท ชื่อคน ชื่อสินค้า ให้คัดลอกตัวสะกดจาก title, desc หรือ co ให้ตรงทุกตัวอักษร ห้ามสะกดเอง และห้ามแปลงเป็นอักษรไทย\n\n" +
      part.map((i) => JSON.stringify({ id: i, tk: pick[i].tk.join(","), co: Object.fromEntries(pick[i].tk.map((t: string) => [t, nm[t] || t])), title: pick[i].h, desc: pick[i].d.slice(0, 200) })).join("\n"));
    const outs: any[] = await Promise.all(parts.map((part) => ask(part).catch(() => null)));
    for (let k = 0; k < parts.length; k++) if (!outs[k]) {   // the free tier answers 503 "overloaded" now and then: one more try
      await new Promise((z) => setTimeout(z, 3000));
      outs[k] = await ask(parts[k]).catch((e) => { gerr += (gerr ? " || " : "") + String((e as Error).message || e); return null; });
    }
    for (const v of outs) for (const g of (Array.isArray(v) ? v : (v && Array.isArray(v.items) ? v.items : []))) if (g && Number.isFinite(+g.id)) byId[+g.id] = g;
  }
  tm.gem1 = Date.now() - now;
  const gem = Object.keys(byId).length > 0, TAGS = ["บวก", "ลบ", "จับตา"], fix = nameFixer(L);
  const prev: Record<string, any> = {};
  try {
    const { data: pd } = await sb.from("arb_docs").select("data").eq("name", "__snews").maybeSingle();
    for (const it of ((pd && pd.data && pd.data.items) || [])) if (it && it.u && it.th) prev[it.u] = it;
  } catch (_) { /* first build */ }
  const dec = pick.map((x, i) => {
    const g = byId[i], strong = x.hit.length > 0 && NEWS_STRONG.test(x.h);
    let keep: boolean, why: string, tk: string[];
    if (g) {
      keep = g.keep !== false; why = keep ? "gemini" : "";
      // A story belongs to the companies its headline names; only a headline that names none of ours falls back
      // to Gemini's pick from Yahoo's tags. If Gemini named only companies we don't follow, the story goes.
      const m = mapTk(g.tk, x.tk, nm);
      tk = x.hit.length ? x.subj.slice() : m && m.length ? m : (m ? [] : x.tk0.slice());
      if (keep && !tk.length) { keep = false; why = "not-ours"; }
    } else if (prev[x.u]) {
      // this story's Gemini batch failed, but the last build kept it: reuse its Thai headline, tag and reason
      const p = prev[x.u];
      keep = true; why = "previous"; tk = x.hit.length ? x.subj.slice() : (p.tk || x.tk0).slice();
      return { keep, why, tk, g: { th: p.th, tag: p.tag, why: p.why } };
    } else {
      // this story's Gemini batch failed: keep it only if the headline names our stock with a move, results or a deal
      keep = strong; why = keep ? "headline" : ""; tk = x.subj.slice();
    }
    return { keep, why, tk, g };
  });
  // Coverage pass: a stock left with no story at all gets a second, focused look at the dropped headlines that name it
  // (dedupe in the first pass can drop the only story about a stock, e.g. "IonQ Soars 9%, Quantinuum Up 14%").
  const have = new Set<string>(dec.flatMap((d) => (d.keep ? d.tk : [])));
  const miss: Record<string, number[]> = {};
  pick.forEach((x, i) => { if (!dec[i].keep && dec[i].g) for (const t of x.hit) if (!have.has(t)) { const a = (miss[t] = miss[t] || []); if (a.length < 3) a.push(i); } });
  const mt = Object.keys(miss).slice(0, 20), moved = moveFinder(L), must: Record<string, number> = {};
  for (const t of mt) { const i = miss[t].find((j) => moved(t, pick[j].h)); if (i !== undefined) must[t] = i; }
  if (gem && mt.length) {
    try {
      const v = await gemJson(
        "คุณคือผู้ช่วยคัดข่าวหุ้นสหรัฐฯ ให้นักลงทุนรายย่อยชาวไทย หุ้นแต่ละตัวข้างล่างยังไม่มีข่าวเลย ให้ดูข่าวที่เสนอมา แล้วเลือกข่าวที่กระทบราคาหุ้นตัวนั้นโดยตรงได้ไม่เกิน 1 ข่าวต่อหุ้น หรือไม่เลือกเลยถ้าไม่มีข่าวไหนเข้าเกณฑ์\n" +
        "เข้าเกณฑ์: หุ้นตัวนั้นขึ้นหรือลงแรง ผลประกอบการ นักวิเคราะห์ปรับราคาเป้าหมายหรือเรตติ้ง ดีล สัญญา หน่วยงานรัฐ คดี · ไม่เข้าเกณฑ์: บทความความเห็นหรือชวนซื้อ เรื่องในอดีต สัดส่วนในกองทุน ข่าวประชาสัมพันธ์ทั่วไป (เช่น ลูกค้ารายเล็กเลือกใช้ผลิตภัณฑ์) หรือข่าวที่หุ้นตัวนั้นถูกเอ่ยถึงผ่าน ๆ\n" +
        "ถ้าหุ้นตัวไหนมี must แปลว่าหัวข่าวนั้นบอกการขึ้นลงของหุ้นตัวนั้นเองแล้ว ให้เลือกข่าว must เสมอ\n" +
        "ตอบเป็น JSON array หุ้นละ 1 ออบเจกต์: {\"t\":\"ตัวย่อหุ้น\",\"id\":เลขข่าวที่เลือก หรือ null,\"th\":\"หัวข้อข่าวภาษาไทย กระชับ ไม่เกิน 70 ตัวอักษร\",\"tag\":\"บวก\" หรือ \"ลบ\" หรือ \"จับตา\",\"why\":\"ข่าวนี้กระทบราคาหุ้นอย่างไร ภาษาไทยง่าย ๆ ไม่เกิน 80 ตัวอักษร\"}\n" +
        "ใน th และ why เรียกบริษัทด้วยชื่อบริษัทภาษาอังกฤษ คัดลอกตัวสะกดจากหัวข่าวหรือชื่อที่ให้ไว้ ไม่ใช้ตัวย่อหุ้น ห้ามแปลงเป็นอักษรไทย · ห้ามแนะนำให้ซื้อหรือขาย\n\n" +
        mt.map((t) => JSON.stringify({ t, name: nm[t] || t, ...(must[t] !== undefined ? { must: must[t] } : {}), news: miss[t].map((i) => ({ id: i, title: pick[i].h, desc: pick[i].d.slice(0, 200) })) })).join("\n"));
      for (const r of (Array.isArray(v) ? v : [])) {
        const t = String((r && r.t) || "").toUpperCase(), i = Number(r && r.id);
        if (!miss[t] || !miss[t].includes(i)) continue;
        const d = dec[i];
        if (!d.keep) { d.keep = true; d.why = "coverage"; d.tk = [t, ...pick[i].subj.filter((u: string) => u !== t)]; d.g = { ...(d.g || {}), th: r.th, tag: r.tag, why: r.why }; }
        else if (!d.tk.includes(t)) d.tk.unshift(t);
      }
    } catch (e) { gerr += (gerr ? " || " : "") + "coverage: " + String((e as Error).message || e); }
    // a headline that states the stock's own move stays even if the focused look still passed on it (shown in English)
    for (const [t, i] of Object.entries(must)) {
      const d = dec[i];
      if (!d.keep) { d.keep = true; d.why = "move"; d.tk = [t, ...pick[i].subj.filter((u: string) => u !== t)]; }
      else if (!d.tk.includes(t)) d.tk.unshift(t);
    }
  }
  tm.cov = Date.now() - now;
  const audit: any[] = [];
  const items = pick.map((x, i) => {
    const { keep, why, tk, g } = dec[i];
    audit.push({ tk0: x.tk0, cand: x.tk, hit: x.hit, subj: x.subj, h: x.h.slice(0, 110), sc: Math.round(x.sc * 100) / 100, g: g ? { keep: g.keep, tk: g.tk } : null, out: keep ? tk.slice(0, 4) : null, why });
    if (!keep) return null;
    let src = ""; try { src = new URL(x.u).hostname.replace(/^www\./, ""); } catch (_) { /* */ }
    return fix({ tk: tk.slice(0, 4), h: x.h, th: g && g.th ? String(g.th).slice(0, 120) : null, tag: g && TAGS.includes(g.tag) ? g.tag : "จับตา", why: g && g.why ? String(g.why).slice(0, 140) : null, u: x.u, ts: x.ts, src }, x.d);
  }).filter(Boolean).sort((a: any, b: any) => b.ts - a.ts).slice(0, 70);
  // audit trail (kept in the doc, not sent to the app): in-window stories per ticker and every pick with its outcome
  const raw: Record<string, number> = {};
  for (const x of M.values()) for (const t of x.tk) raw[t] = (raw[t] || 0) + 1;
  const D = { t: new Date(now).toISOString(), n: L.length, items, gem, gerr, dbg: { tm, raw, nC: C.length, picks: audit } };
  await sb.from("arb_docs").upsert({ name: "__snews", data: D, updated_at: new Date().toISOString() });
  return D;
}
async function snews(force: boolean) {
  const now = Date.now(), g: any = globalThis;
  const { data: c } = await sb.from("arb_docs").select("data,updated_at").eq("name", "__snews").maybeSingle();
  const age = c ? now - new Date(c.updated_at).getTime() : Infinity;
  let D: any = c && c.data;
  if (!D || !Array.isArray(D.items) || (force && age > 180e3)) D = await buildSnews();
  else if (age > 20 * 60e3 && !g.__snBusy) {
    g.__snBusy = true;
    const p = buildSnews().catch(() => null).finally(() => { g.__snBusy = false; });
    try { EdgeRuntime.waitUntil(p); } catch (_) { /* not on the edge runtime */ }
  }
  try { const fix = nameFixer(await watchAll()); D = { ...D, items: (D.items || []).map((x: any) => fix(x)) }; } catch (_) { /* keep as stored */ }
  const px: Record<string, number> = {};
  try {
    const tks = [...new Set((D.items || []).flatMap((x: any) => x.tk.slice(0, 3)))].slice(0, 60) as string[];
    if (tks.length) {
      const Q = await cnbcQuotes(tks), td = tradeDay(now), e = et(now);
      const offH = Math.round((Date.UTC(e.y, e.mo - 1, e.d, e.h, e.mi) - now) / 3600e3);
      const wstart = Date.parse(td) - 4 * 3600e3 - offH * 3600e3;
      const cn = String(((Object.values(Q)[0] || {}) as any).curmktstatus || ""), sess = sessionOf(now, cn);
      for (const t of tks) { const q = Q[t]; if (!q) continue; const Lq = liveOf(q, sess, wstart, cn); const d = (Lq.live / Lq.ref - 1) * 100; if (Number.isFinite(d)) px[t] = r3(d); }
    }
  } catch (_) { /* prices are optional */ }
  const { dbg: _dbg, ...out } = D;
  return { ...out, px };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  let b: any;
  try { b = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
  if (b && b.op === "flow") {
    try { return json(await flow()); } catch (e) { return json({ error: String((e as Error).message || e) }, 502); }
  }
  if (b && b.op === "sector") {
    const sym = String(b.sym || "").toUpperCase();
    if (!FLOW_SYMS.includes(sym)) return json({ error: "bad_sym" }, 400);
    try { return json(await sector(sym)); } catch (e) { return json({ error: String((e as Error).message || e) }, 502); }
  }
  if (b && b.op === "snews" && !b.force) {
    try { return json(await snews(false)); } catch (e) { return json({ error: String((e as Error).message || e) }, 502); }
  }
  const got = (req.headers.get("x-arb-pass") || "").trim().toLowerCase();
  const envPass = (Deno.env.get("ARB_PASS") || "").trim().toLowerCase();
  let ok = !!envPass && got === envPass;
  if (!ok && got) {
    const h = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(got)))).map((x) => x.toString(16).padStart(2, "0")).join("");
    const { data } = await sb.from("arb_docs").select("data").eq("name", "__pass").maybeSingle();
    ok = !!(data && data.data && data.data.h === h);
  }
  if (!ok) return json({ error: "bad_pass", len: got.length, want: 0 }, 401);
  try {
    if ((b.op === "get" || b.op === "set") && String(b.name).startsWith("__")) return json({ error: "reserved" }, 400);
    switch (b.op) {
      case "ping":
        return json({ ok: true, gemini: !!(Deno.env.get("GEMINI_API_KEY") || Deno.env.get("Gemini API Key")), envs: Object.keys(Deno.env.toObject()).filter((k) => /gemini/i.test(k)) });
      case "get": {
        const { data, error } = await sb.from("arb_docs").select("data").eq("name", String(b.name)).maybeSingle();
        if (error) throw error;
        return json({ data: data ? data.data : null });
      }
      case "set": {
        const { error } = await sb.from("arb_docs").upsert({ name: String(b.name), data: b.data, updated_at: new Date().toISOString() });
        if (error) throw error;
        return json({ ok: true });
      }
      case "gemini": {
        const key = (Deno.env.get("GEMINI_API_KEY") || Deno.env.get("Gemini API Key") || Deno.env.get("GEMINI API KEY") || "").trim();
        if (!key) return json({ error: { code: 500, message: "no Gemini key in Supabase" } }, 500);
        const first = Deno.env.get("GEMINI_MODEL") || "gemini-flash-lite-latest";
        const tried: string[] = [];
        let allNames: string[] = [];
        const hit = async (m: string, ms = 14000) => {
          const t0 = Date.now();
          try {
            const rr = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
              method: "POST",
              headers: { "Content-Type": "application/json", "x-goog-api-key": key },
              body: JSON.stringify(b.body),
              signal: AbortSignal.timeout(ms),
            });
            tried.push(m + ":" + rr.status + ":" + (Date.now() - t0));
            return rr;
          } catch (_) {
            tried.push(m + ":timeout:" + (Date.now() - t0));
            return new Response(JSON.stringify({ error: { code: 503, message: "Gemini ตอบช้าเกินไป ลองใหม่อีกครั้ง" } }), { status: 503 });
          }
        };
        let model = first;
        // big JSON answers (the coach's weekly plan) can take longer than a chat reply: the app may ask for up to 25 s
        const ms0 = Math.max(9000, Math.min(25000, Number(b.ms) || 9000));
        let r = await hit(model, ms0);
        if (r.status === 503 || r.status === 429 || r.status === 404) {
          // busy: try other flash models this key can use
          let names: string[] = [];
          let all: string[] = [];
          try {
            const lr = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", { headers: { "x-goog-api-key": key }, signal: AbortSignal.timeout(6000) });
            const lj = await lr.json();
            all = (lj.models || []).filter((m: any) => (m.supportedGenerationMethods || []).includes("generateContent")).map((m: any) => String(m.name).replace("models/", ""));
            const stable = all.filter((n: string) => /^gemini-\d+(\.\d+)?-flash(-lite)?$/.test(n));
            const ver = (n: string) => parseFloat((n.match(/gemini-(\d+(\.\d+)?)/) || [])[1] || "0");
            stable.sort((x: string, y: string) => ver(y) - ver(x) || (/lite/.test(x) ? 1 : 0) - (/lite/.test(y) ? 1 : 0));
            names = ["gemini-flash-latest", "gemini-flash-lite-latest", ...stable].filter((n, i, a) => n !== first && a.indexOf(n) === i);
          } catch (_) { /* */ }
          allNames = all;
          for (const n of names.slice(0, 5)) {
            const r2 = await hit(n, Math.max(14000, ms0));
            if (r2.ok) { r = r2; model = n; break; }
          }
        }
        const t = await r.text();
        try { await sb.from("arb_docs").upsert({ name: "__lastgem", data: { status: r.status, model, tried, allNames, at: new Date().toISOString(), body: t.slice(0, 1500) } }); } catch (_) { /* debug only */ }
        return new Response(t, { status: r.status, headers: { ...CORS, "Content-Type": "application/json" } });
      }
      case "fg": {
        const { data: c } = await sb.from("arb_docs").select("data,updated_at").eq("name", "__fg3").maybeSingle();
        if (c && !b.force && Date.now() - new Date(c.updated_at).getTime() < 30 * 60e3) return json(c.data);
        const day = new Date(Date.now() - 372 * 86400e3).toISOString().slice(0, 10);
        let raw: any = null, err = "";
        for (const u of ["https://production.dataviz.cnn.io/index/fearandgreed/graphdata/" + day, "https://production.dataviz.cnn.io/index/fearandgreed/graphdata"]) {
          try {
            const r = await fetch(u, { headers: { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36", "Accept": "application/json, text/plain, */*", "Referer": "https://www.cnn.com/", "Origin": "https://www.cnn.com" }, signal: AbortSignal.timeout(10000) });
            if (r.ok) { raw = await r.json(); break; } else err = "HTTP " + r.status;
          } catch (e) { err = String((e as Error).message || e); }
        }
        if (!raw || !raw.fear_and_greed) { if (c) return json({ ...c.data, stale: true }); return json({ error: "fg_unavailable", detail: err }, 502); }
        const f = raw.fear_and_greed;
        const keys = [["market_momentum_sp500", "โมเมนตัม S&P 500"], ["stock_price_strength", "ความแข็งแรงของราคาหุ้น"], ["stock_price_breadth", "ความกว้างของตลาด"], ["put_call_options", "สัดส่วน Put/Call"], ["market_volatility_vix", "ความผันผวน (VIX)"], ["junk_bond_demand", "ความต้องการพันธบัตรเสี่ยง"], ["safe_haven_demand", "ความต้องการสินทรัพย์ปลอดภัย"]];
        const ind = keys.filter(([k]) => raw[k]).map(([k, th]) => ({ k, th, score: Math.round(raw[k].score ?? 0), rating: raw[k].rating || "" }));
        const hist = ((raw.fear_and_greed_historical && raw.fear_and_greed_historical.data) || []).map((p: any) => [Math.round(Number(p.x) / 1000), Math.round(Number(p.y))]).filter((p: number[]) => p[0] > 0);
        const out = { score: Math.round(f.score), rating: f.rating, ts: f.timestamp, prev: Math.round(f.previous_close), w1: Math.round(f.previous_1_week), m1: Math.round(f.previous_1_month), y1: Math.round(f.previous_1_year), ind, hist };
        await sb.from("arb_docs").upsert({ name: "__fg3", data: out, updated_at: new Date().toISOString() });
        return json(out);
      }
      case "snews":
        return json(await snews(!!b.force));
      case "news": {
        const [tech, markets] = await Promise.all([
          rss("https://www.cnbc.com/id/19854910/device/rss/rss.html"),
          rss("https://www.cnbc.com/id/20910258/device/rss/rss.html"),
        ]);
        const updated = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 16).replace("T", " ");
        return json({ updated, tech, markets });
      }
      default:
        return json({ error: "bad_op" }, 400);
    }
  } catch (e) {
    return json({ error: String((e as Error).message || e) }, 500);
  }
});
