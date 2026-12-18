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
const FLOW_SYMS = ["XLK", "XLC", "XLY", "XLF", "XLI", "XLB", "XLE", "XLV", "XLP", "XLU", "XLRE"];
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
async function cnbcQuotes() {
  const u = "https://quote.cnbc.com/quote-html-webservice/restQuote/symbolType/symbol?symbols=" + encodeURIComponent(FLOW_SYMS.join("|")) + "&requestMethod=itv&noform=1&partnerId=2&fund=1&exthrs=1&output=json&events=1";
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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  let b: any;
  try { b = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
  if (b && b.op === "flow") {
    try { return json(await flow()); } catch (e) { return json({ error: String((e as Error).message || e) }, 502); }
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
        let r = await hit(model, 9000);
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
            const r2 = await hit(n);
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
