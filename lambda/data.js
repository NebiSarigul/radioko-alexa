'use strict';
// radioko's public station lists, as the site's extension reads them (tools/ext.mjs):
//   /ext/all/<edition>.json  every playable station of the edition, in the site's order (when the build writes it)
//   /ext/<edition>.json      the edition's top 300, same rows (always there)
//   /<edition>/search.json   every station's search row, without streams (used only when /ext/all/ is missing: a find
//                            there is completed from its station page's player data)
// Kept in this Lambda's memory for a few hours (the lists change once a night); nothing about the listener is kept, the
// cache holds public station data only. Only radioko.com is asked here.
const https = require('https');
const zlib = require('zlib');

const ORIGIN = 'https://radioko.com';
const UA = 'radioko-alexa/1.0.0 (+https://radioko.com)';
const TTL = 3 * 3600 * 1000;
const MISSING_TTL = 30 * 60 * 1000;

// GET a URL → {status, body}. timeoutMs: the whole request.
const httpGet = (url, timeoutMs = 3000) => new Promise((resolve, reject) => {
  const req = https.get(url, {headers: {'User-Agent': UA, Accept: 'application/json, text/html;q=0.5', 'Accept-Encoding': 'br, gzip'}}, (res) => {
    const chunks = [];
    res.on('data', (c) => chunks.push(c));
    res.on('end', () => {
      const raw = Buffer.concat(chunks);
      const enc = String(res.headers['content-encoding'] || '').toLowerCase();
      const done = (err, buf) => (err ? reject(err) : resolve({status: res.statusCode, body: buf.toString('utf8')}));
      if (enc === 'br') zlib.brotliDecompress(raw, done);
      else if (enc === 'gzip') zlib.gunzip(raw, done);
      else done(null, raw);
    });
    res.on('error', reject);
  });
  req.setTimeout(timeoutMs, () => req.destroy(new Error(`timeout ${url}`)));
  req.on('error', reject);
});

// The store: fetch → JSON with a cache. `get` may be replaced (tests: a stand-in for radioko.com).
const createStore = ({get = httpGet, now = () => Date.now()} = {}) => {
  const cache = new Map(); // url → {at, data, missing}
  const inflight = new Map();
  const json = async (url, {ttl = TTL} = {}) => {
    const hit = cache.get(url);
    if (hit && now() - hit.at < (hit.missing ? MISSING_TTL : ttl)) return hit.missing ? null : hit.data;
    if (inflight.has(url)) return inflight.get(url);
    const p = (async () => {
      try {
        const res = await get(url);
        if (res.status === 404 || res.status === 410) { cache.set(url, {at: now(), missing: true}); return null; }
        if (res.status !== 200) throw new Error(`${res.status} ${url}`);
        const data = JSON.parse(res.body);
        cache.set(url, {at: now(), data});
        return data;
      } catch (e) {
        // a failed refresh keeps serving the last good copy
        if (hit && !hit.missing) return hit.data;
        throw e;
      } finally { inflight.delete(url); }
    })();
    inflight.set(url, p);
    return p;
  };
  const text = async (url) => {
    const res = await get(url);
    return res.status === 200 ? res.body : null;
  };
  return {json, text, cache};
};

const validEd = (p) => typeof p === 'string' && /^[a-z]{2}$/.test(p) && p !== 'tr';
const SLUG = /^[a-z]{2}\/[\p{L}\p{M}\p{N}-]{1,120}$/u;
const stationsOf = (data, p) => (data && Array.isArray(data.stations) ? data.stations : [])
  .filter((s) => s && typeof s.slug === 'string' && SLUG.test(s.slug) && s.slug.startsWith(`${p}/`) && typeof s.name === 'string' && s.name.trim());

// An edition: {p, list, full}. full: every playable station (/ext/all/), else the top 300 (and, for the home edition,
// the rest of its search rows as stubs to complete on a find).
// `src`: the source objects, by which callers may cache what they build from an edition.
const edition = async (store, p, {full = false, stubs = false} = {}) => {
  if (!validEd(p)) return null;
  if (full) {
    const all = await store.json(`${ORIGIN}/ext/all/${p}.json`).catch(() => null);
    if (all && stationsOf(all, p).length) return {p, list: stationsOf(all, p), full: true, stubs: [], src: [all]};
  }
  const top = await store.json(`${ORIGIN}/ext/${p}.json`).catch(() => null);
  if (!top) return null;
  const list = stationsOf(top, p);
  const ed = {p, list, full: false, stubs: [], src: [top]};
  if (stubs) {
    const rows = await store.json(`${ORIGIN}/${p}/search.json`).catch(() => null);
    if (rows) ed.src.push(rows);
    if (Array.isArray(rows)) {
      const have = new Set(list.map((s) => s.slug));
      for (const r of rows) {
        if (!Array.isArray(r) || typeof r[0] !== 'string' || typeof r[1] !== 'string') continue;
        const slug = `${p}/${r[0]}`;
        if (have.has(slug) || !SLUG.test(slug)) continue;
        ed.stubs.push({slug, name: r[1], m: typeof r[2] === 'string' ? r[2] : '', ...(typeof r[4] === 'string' && r[4] ? {also: r[4]} : {}), stub: true});
      }
    }
  }
  return ed;
};

// The player data of a station's page (the first data-station attribute is the page's own station).
const unescapeHtml = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const fromPage = async (store, slug) => {
  if (!SLUG.test(slug)) return null;
  const html = await store.text(`${ORIGIN}/${encodeURI(slug)}/`).catch(() => null);
  const m = html && /data-station="([^"]*)"/.exec(html);
  if (!m) return null;
  try {
    const st = JSON.parse(unescapeHtml(m[1]));
    return st && st.slug === slug && typeof st.stream === 'string' ? st : null;
  } catch { return null; }
};

module.exports = {ORIGIN, UA, httpGet, createStore, edition, fromPage, validEd, SLUG};
