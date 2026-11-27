// The tests' copy of radioko.com's station lists (alexa/test/fixtures/), cut to what they need: each locale's home
// edition's first stations and the stations the tests name, a few neighbour editions, one search index and one station
// page for the path that completes a find from the search rows. `node alexa/tools/fixtures.mjs` rewrites it from the
// live site (only radioko.com is asked).
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(here, '..', 'test', 'fixtures');
const require = createRequire(import.meta.url);
const {LOCALES} = require('../lambda/locales.js');
const UA = 'radioko-alexa/1.0.0 (+https://radioko.com)';
const FIRST = 40;
// stations the tests ask for by a name these match (besides the locales' examples)
const KEEP = [/^WNYC/, /^WBGO/, /^BBC Radio 1$/, /^Radio X$/, /^1LIVE$/, /^SWR3$/, /^Bayern 3$/, /^Sunshine Live$/, /^RTL 102\.5$/, /^Rotana FM$/, /^Vivid/, /^Radio Mirchi/,
  /^BIG 92/, /JazzRadio/, /^Flamenco Radio$/, /^88\.9 Noticias/, /^89 A Radio Rock/, /^Hi On Line Radio - Jazz/, /^Shonan Beach FM/, /^Radio Eins$/, /^Exa FM/, /^Jazz$/];
const NEAR = ['ie', 'at', 'be'];

const get = async (url) => {
  const res = await fetch(url, {headers: {'User-Agent': UA}});
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res;
};
const fold = (s) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();

const main = async () => {
  fs.rmSync(OUT, {recursive: true, force: true});
  fs.mkdirSync(path.join(OUT, 'ext'), {recursive: true});
  fs.mkdirSync(path.join(OUT, 'search'), {recursive: true});
  fs.mkdirSync(path.join(OUT, 'pages'), {recursive: true});
  const examples = new Map();
  for (const L of Object.values(LOCALES)) {
    if (!examples.has(L.home)) examples.set(L.home, []);
    examples.get(L.home).push(...L.ex);
  }
  const homes = [...examples.keys()];
  for (const p of [...homes, ...NEAR]) {
    const j = await (await get(`https://radioko.com/ext/${p}.json`)).json();
    const ex = (examples.get(p) || []).map((e) => fold(e).replace(/[^\p{L}\p{N}]+/gu, ''));
    const want = (s, i) => i < (homes.includes(p) ? FIRST : 15) || KEEP.some((r) => r.test(s.name)) ||
      ex.some((e) => fold(s.name).replace(/[^\p{L}\p{N}]+/gu, '').includes(e));
    const stations = j.stations.filter(want);
    fs.writeFileSync(path.join(OUT, 'ext', `${p}.json`), `${JSON.stringify({v: j.v, built: j.built, ed: j.ed, stations})}\n`);
  }
  // one search index (Japan's is small) and the page of a station that is only in it
  const top = new Set((await (await get('https://radioko.com/ext/jp.json')).json()).stations.map((s) => s.slug));
  const rows = await (await get('https://radioko.com/jp/search.json')).json();
  fs.writeFileSync(path.join(OUT, 'search', 'jp.json'), `${JSON.stringify(rows)}\n`);
  for (const r of rows) {
    const slug = `jp/${r[0]}`;
    if (top.has(slug)) continue;
    const html = await (await get(`https://radioko.com/${encodeURI(slug)}/`)).text();
    const m = /data-station="[^"]*"/.exec(html);
    if (!m) continue;
    fs.writeFileSync(path.join(OUT, 'pages', `${encodeURIComponent(slug)}.html`), `<!doctype html><div ${m[0]}></div>\n`);
    fs.writeFileSync(path.join(OUT, 'pages', 'stub.json'), `${JSON.stringify({slug, name: r[1]})}\n`);
    break;
  }
  console.log(`fixtures: ${homes.length + NEAR.length} editions`);
};
main().catch((e) => { console.error(e); process.exit(1); });
