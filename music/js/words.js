'use strict';
/* นับพยางค์ไทย + อังกฤษ แบบประมาณ เพื่อบอกว่าเนื้อแต่ละบรรทัดแน่นหรือโล่งเกินไป */
const W = (() => {
  const C = '[ก-ฮ]', t = '[่-๋]?', I = '(?:[กขคปผพ][รลว]|ต[ร]|ห[งญนมยรลว]|อย|ทร|สร|ศร|[ก-ฮ])', F = '(?:[ก-ฮ](?![ะาิีึืุูัำ็่-๋]))?', V = '(?![ะาิีึืุูัำ็่-๋])';
  const P = [`[ก-ฮ][รล]็อ${F}`, `เ${I}ี${t}ยะ?${F}`, `เ${I}ื${t}อะ?${F}`, `เ${I}${t}าะ?`, `เ${I}ิ${t}${F}`, `เ${I}${t}อะ?${F}`, `เ${I}${t}ย${V}`, `เ${I}็?${t}ะ?${F}`, `แ${I}็?${t}ะ?${F}`, `โ${I}${t}ะ?${F}`, `[ใไ]${I}${t}ย?`, `${I}ั${t}วะ?`, `${I}ั${t}${F}`, `${I}${t}ำ`, `${I}${t}ะ`, `${I}${t}า${F}`, `${I}[ิีึืุู]${t}อ?${F}`, `${I}็อ${F}`, `${I}${t}อ${F}`, `${I}รร${F}`, `${I}${t}ว${C}${V}`, `${I}${t}${C}${V}`, `${C}`].map(x => new RegExp('^' + x));
  function thai(w) { w = w.replace(/โทรศัพท์/g, 'โทะระสับ').replace(/(?:ทร|ดร|ตร|กษณ|ษณ|[ก-ฮ])[ิุ]?์/g, '').replace(/ๆ/g, ''); let n = 0, g = 0; while (w && g++ < 200) { const m = P.map(r => r.exec(w)).find(Boolean); if (m) { n++; w = w.slice(m[0].length); } else w = w.slice(1); } return n; }
  function eng(w) { w = w.toLowerCase().replace(/[^a-z]/g, ''); if (!w) return 0; if (w.length < 4) return 1; w = w.replace(/(?:[^laeiouy]es|[^laeiouydt]ed|[^laeiouy]e)$/, '').replace(/^y/, ''); const m = w.match(/[aeiouy]{1,2}/g); return m ? m.length : 1; }
  let seg = null; try { seg = new Intl.Segmenter('th', {granularity: 'word'}); } catch (e) {}
  const words = s => seg ? [...seg.segment(s)].filter(x => x.isWordLike !== false && /[ก-ฮa-z0-9]/i.test(x.segment)).map(x => x.segment) : s.split(/\s+/);
  function count(line) { line = line.replace(/\([^)]*\)|\[[^\]]*\]/g, ''); let n = 0; for (const w of words(line)) n += /[ก-ฮ]/.test(w) ? thai(w) * (/ๆ/.test(w) ? 2 : 1) : /\d/.test(w) ? w.length : eng(w); return n; }
  return {count, thai, eng};
})();
if (typeof module !== 'undefined') module.exports = W;
