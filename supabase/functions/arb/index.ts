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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const got = (req.headers.get("x-arb-pass") || "").trim().toLowerCase();
  const envPass = (Deno.env.get("ARB_PASS") || "").trim().toLowerCase();
  let ok = !!envPass && got === envPass;
  if (!ok && got) {
    const h = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(got)))).map((x) => x.toString(16).padStart(2, "0")).join("");
    const { data } = await sb.from("arb_docs").select("data").eq("name", "__pass").maybeSingle();
    ok = !!(data && data.data && data.data.h === h);
  }
  if (!ok) return json({ error: "bad_pass", len: got.length, want: 0 }, 401);
  let b: any;
  try { b = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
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
