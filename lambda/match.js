'use strict';
// Which station a spoken request names. The site's own search (search.js: accents aside, "radio" and "FM" not needed,
// frequencies with or without their point) runs every reading of the request (spoken.js) over the editions tier by tier
// (locales.js: the device's country, then its neighbours, then the world); a reading that finds a name is graded by how
// well it names it, and when no reading names one anywhere, a fuzzy pass forgives what speech recognition gets wrong
// ("sunshine life", "radio siti").
const {searchRow, searchHits, fold, BARE_WORDS} = require('./search');
const {variants, NON_LATIN, toLatin} = require('./spoken');

const dePoint = (x) => x.replace(/(\d)[.,](?=\d)/g, '$1');
const wordsOf = (x) => (fold(x || '').match(/[\p{L}\p{M}\p{N}]+(?:[.,]\d+)*/gu) || []).map(dePoint);
const named = (x) => { const w = wordsOf(x); const k = w.filter((v) => !BARE_WORDS.has(v)); return k.length ? k : w; };

// An edition's stations ready to search: the site's search rows, each with its station and its place in the edition's
// order (the featured order, the most listened first).
const prepare = (p, list) => list.map((st, rank) => {
  const row = searchRow(p, [st.slug.slice(p.length + 1), st.name, st.m || '', '', st.also || '']);
  row.st = st;
  row.rank = rank;
  row.p = p;
  row.nameWords = named(st.name);
  row.alsoWords = st.also ? named(st.also) : [];
  row.metaWords = wordsOf(`${st.name} ${st.m || ''} ${st.also || ''}`);
  return row;
});

const isPhrase = (hay, needle) => {
  if (!needle.length || needle.length > hay.length) return false;
  for (let i = 0; i + needle.length <= hay.length; i++) if (needle.every((w, j) => hay[i + j] === w)) return true;
  return false;
};
// How well a reading names a row: 4 its name exactly (radio words aside), 3.5 a run of its name's words or its start,
// 3 each word starting a word of the name, 2 of the name, genres or place ("jazz", "seattle"), 1 the search's looser
// finds (inside a word).
// (a number said is a whole number: "1" is not the start of "104.9")
const wordMatch = (n, w) => (/^\d+$/.test(w) ? n === w : n.startsWith(w));
const quality = (q, row) => {
  const qw = named(q);
  const qc = qw.join('');
  if (!qc) return 0;
  const sets = [row.nameWords, row.alsoWords].filter((s) => s.length);
  if (sets.some((s) => s.join('') === qc)) return 4;
  if (sets.some((s) => isPhrase(s, qw) || (s.join('').startsWith(qc) && !/^\d+$/.test(qc)))) return 3.5;
  if (sets.some((s) => qw.every((w) => s.some((n) => wordMatch(n, w))) || (qc.length >= 3 && s.join('').includes(qc)))) return 3;
  if (qw.every((w) => row.metaWords.some((n) => wordMatch(n, w)))) return 2;
  return 1;
};

// ---- fuzzy: edit distance on a rough phonetic key
const lev = (a, b) => {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({length: b.length + 1}, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
};
const ratio = (a, b) => (a.length || b.length ? 1 - lev(a, b) / Math.max(a.length, b.length) : 0);
// Spelling that sounds the same reads the same: "city" and "siti", "bharti" and "bharati" (Hindi), "rotana" and "rwtana".
const phonetic = (s) => s.toLowerCase()
  .replace(/ph/g, 'f').replace(/c(?=[eiy])/g, 's').replace(/ck/g, 'k').replace(/[cq]/g, 'k').replace(/x/g, 'ks')
  .replace(/([kgbdtjp])h/g, '$1').replace(/sh/g, 's').replace(/w/g, 'v').replace(/z/g, 's').replace(/y/g, 'i')
  .replace(/ee/g, 'i').replace(/(?:oo|ou)/g, 'u').replace(/(.)\1+/g, '$1');
const keyOf = (ws) => phonetic(ws.join(''));
const similarity = (qk, nk) => {
  if (qk.length < 3 || nk.length < 2) return qk === nk ? 1 : 0;
  let s = ratio(qk, nk);
  // a name with more after it ("mirchi" for "Radio Mirchi Hindi")
  if (nk.length > qk.length) s = Math.max(s, ratio(qk, nk.slice(0, qk.length)) * 0.9);
  // without vowels, for scripts that do not write them (Arabic) or write them otherwise
  const sk = (x) => x.replace(/[aeiou]/g, '');
  const a = sk(qk);
  const b = sk(nk);
  if (a.length >= 3 && b.length >= 3) s = Math.max(s, ratio(a, b) * 0.85, b.length > a.length ? ratio(a, b.slice(0, a.length)) * 0.8 : 0);
  return s;
};

const STRONG = 3; // a name found: stop at this tier
const FUZZY_SURE = 0.82;
const FUZZY_MIN = 0.72;

// find(query, lang, loadTier, playable) → {row, how, tier, via} or null. loadTier(i) resolves the prepared rows of tier i
// (an array of rows from its editions, home first) or null past the last tier; it is called only as far as needed.
// playable(station): whether Alexa can play it; among finds of the same kind (a name, a genre or place, a looser find)
// a playable one goes first, so that "jazz" plays a jazz station rather than naming one Alexa cannot play.
const CLASS = (how) => (how >= STRONG ? 2 : how >= 2 ? 1 : 0);
const find = async (query, lang, loadTier, playable = () => true) => {
  const qs = variants(query, lang);
  if (!qs.length) return null;
  const qKeys = qs.map((q) => keyOf(named(NON_LATIN.test(q) ? toLatin(q) : q))).filter((k) => k.length);
  const pool = [];
  let weak = null; // the best strict find below STRONG so far
  const order = (a, b) => CLASS(b.how) - CLASS(a.how) || b.ok - a.ok || b.how - a.how || a.tier - b.tier || a.row.rank - b.row.rank || a.vi - b.vi;
  const better = (a, b) => !b || order(a, b) < 0;
  for (let tier = 0; ; tier++) {
    const rows = await loadTier(tier);
    if (!rows) break;
    pool.push(...rows);
    // per edition, so that the featured order (rank) compares stations of one country
    const byEd = new Map();
    for (const r of rows) { if (!byEd.has(r.p)) byEd.set(r.p, []); byEd.get(r.p).push(r); }
    let best = null;
    for (const edRows of byEd.values()) {
      qs.forEach((q, vi) => {
        const hits = searchHits(edRows, q);
        for (const row of hits.slice(0, 400)) {
          const c = {row, how: quality(q, row), tier, vi, via: 'search', ok: playable(row.st) ? 1 : 0};
          if (better(c, best)) best = c;
        }
      });
    }
    // The home edition may answer with a genre or a place ("jazz", "seattle"); another country only with a name.
    if (best && (best.how >= STRONG || (tier === 0 && best.how >= 2))) return best;
    if (best && better(best, weak)) weak = best;
  }
  // No name anywhere: the closest-sounding name, if it is close; else the search's looser find.
  let fz = null;
  if (qKeys.length) {
    for (const row of pool) {
      const keys = [keyOf(row.nameWords), row.alsoWords.length ? keyOf(row.alsoWords) : ''].filter(Boolean);
      let s = 0;
      for (const qk of qKeys) for (const nk of keys) s = Math.max(s, similarity(qk, nk));
      // (the pool is in tier order and each edition in its featured order: on a tie the first stays)
      if (s > 0 && (!fz || s > fz.sim || (s === fz.sim && !fz.ok && playable(row.st)))) fz = {row, sim: s, ok: playable(row.st)};
    }
  }
  if (fz && fz.sim >= FUZZY_SURE) return {row: fz.row, how: 0, sim: fz.sim, via: 'fuzzy'};
  if (weak) return weak;
  if (fz && fz.sim >= FUZZY_MIN) return {row: fz.row, how: 0, sim: fz.sim, via: 'fuzzy'};
  return null;
};

module.exports = {find, prepare, quality, similarity, phonetic, keyOf, named};
