'use strict';
// What Alexa heard → the queries to try against the station index (search.js, the site's own search). Speech is not
// typing: a call sign comes as spelled letters ("k. e. x. p."), a frequency as words ("ninety three point nine",
// "dreiundneunzig komma neun", "quatre-vingt-treize virgule neuf"), a request carries words no name has ("the station",
// "bitte"), and Hindi, Arabic and Japanese speech is written in its own script while most names are Latin. variants()
// returns the readings to try, the one closest to what was said first; match.js picks the best station any of them finds.
const {fold, BARE_WORDS} = require('./search');

// ---- digits of other scripts, and the decimal sign
const DIGIT_MAP = {};
['٠١٢٣٤٥٦٧٨٩', '۰۱۲۳۴۵۶۷۸۹', '०१२३४५६७८९'].forEach((s) => [...s].forEach((c, i) => { DIGIT_MAP[c] = String(i); }));
const asciiDigits = (s) => s.replace(/[٠-٩۰-۹०-९]/g, (c) => DIGIT_MAP[c]).replace(/(\d)٫(\d)/g, '$1.$2');

// ---- number words. words: value of a word; weak: words that are numbers only beside another number word ("un", "ein",
// "een" are articles too); zero: zero only inside a number ("one oh one"); h/k: hundred and thousand as multipliers;
// dec: the decimal sign said aloud; join: a word allowed between two number words ("ninety and three" no, "vingt et un").
const RAW_NUM = {
  en: {words: {zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90},
    zero: ['oh', 'o'], h: ['hundred'], k: ['thousand'], dec: ['point', 'dot'], join: ['and']},
  de: {words: {null: 0, eins: 1, zwei: 2, zwo: 2, drei: 3, vier: 4, 'fünf': 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, 'zwölf': 12, dreizehn: 13, vierzehn: 14, 'fünfzehn': 15, sechzehn: 16, siebzehn: 17, achtzehn: 18, neunzehn: 19, zwanzig: 20, 'dreißig': 30, vierzig: 40, 'fünfzig': 50, sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90},
    weak: {ein: 1, eine: 1}, h: ['hundert'], k: ['tausend'], dec: ['komma', 'punkt'], join: ['und']},
  fr: {words: {'zéro': 0, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16, vingt: 20, vingts: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60, septante: 70, huitante: 80, octante: 80, nonante: 90},
    weak: {un: 1, une: 1}, h: ['cent', 'cents'], k: ['mille'], dec: ['virgule', 'point'], join: ['et']},
  es: {words: {cero: 0, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, 'dieciséis': 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiuno: 21, 'veintiún': 21, 'veintidós': 22, 'veintitrés': 23, veinticuatro: 24, veinticinco: 25, 'veintiséis': 26, veintisiete: 27, veintiocho: 28, veintinueve: 29, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90,
    cien: 100, ciento: 100, doscientos: 200, doscientas: 200, trescientos: 300, trescientas: 300, cuatrocientos: 400, cuatrocientas: 400, quinientos: 500, quinientas: 500, seiscientos: 600, seiscientas: 600, setecientos: 700, setecientas: 700, ochocientos: 800, ochocientas: 800, novecientos: 900, novecientas: 900},
    weak: {un: 1, una: 1}, k: ['mil'], dec: ['punto', 'coma'], join: ['y']},
  pt: {words: {zero: 0, dois: 2, duas: 2, 'três': 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, catorze: 14, quatorze: 14, quinze: 15, dezesseis: 16, dezasseis: 16, dezessete: 17, dezassete: 17, dezoito: 18, dezenove: 19, dezanove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90,
    cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300, quatrocentos: 400, quinhentos: 500, seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900},
    weak: {um: 1, uma: 1}, k: ['mil'], dec: ['ponto', 'vírgula'], join: ['e']},
  it: {words: {zero: 0, uno: 1, due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6, sette: 7, otto: 8, nove: 9, dieci: 10, undici: 11, dodici: 12, tredici: 13, quattordici: 14, quindici: 15, sedici: 16, diciassette: 17, diciotto: 18, diciannove: 19, venti: 20, trenta: 30, quaranta: 40, cinquanta: 50, sessanta: 60, settanta: 70, ottanta: 80, novanta: 90},
    weak: {un: 1, una: 1}, h: ['cento'], k: ['mille', 'mila'], dec: ['virgola', 'punto'], join: []},
  nl: {words: {nul: 0, twee: 2, drie: 3, vier: 4, vijf: 5, zes: 6, zeven: 7, acht: 8, negen: 9, tien: 10, elf: 11, twaalf: 12, dertien: 13, veertien: 14, vijftien: 15, zestien: 16, zeventien: 17, achttien: 18, negentien: 19, twintig: 20, dertig: 30, veertig: 40, vijftig: 50, zestig: 60, zeventig: 70, tachtig: 80, negentig: 90},
    weak: {een: 1}, h: ['honderd'], k: ['duizend'], dec: ['komma', 'punt'], join: []},
  hi: {words: {'शून्य': 0, 'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5, 'छह': 6, 'छः': 6, 'सात': 7, 'आठ': 8, 'नौ': 9, 'दस': 10},
    dec: ['दशमलव', 'पॉइंट', 'point'], join: []},
  ar: {words: {'صفر': 0, 'واحد': 1, 'اثنين': 2, 'اثنان': 2, 'ثلاثة': 3, 'أربعة': 4, 'خمسة': 5, 'ستة': 6, 'سبعة': 7, 'ثمانية': 8, 'تسعة': 9, 'عشرة': 10},
    dec: ['فاصلة', 'فاصله', 'نقطة', 'نقطه', 'point'], join: ['و']},
  ja: {words: {}, dec: [], join: []},
};

// Compound number words written as one word: German "dreiundneunzig", "einhundertdrei"; Italian "novantatré",
// "centouno"; Dutch "drieënnegentig", "honderdeen"; French and Spanish split them (hyphens become spaces).
const DE_U = {ein: 1, eins: 1, zwei: 2, drei: 3, vier: 4, funf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9};
const DE_T = {zwanzig: 20, dreissig: 30, vierzig: 40, funfzig: 50, sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90};
const IT_U = {uno: 1, due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6, sette: 7, otto: 8, nove: 9};
const IT_T = {vent: 20, trent: 30, quarant: 40, cinquant: 50, sessant: 60, settant: 70, ottant: 80, novant: 90};
const NL_U = {een: 1, twee: 2, drie: 3, vier: 4, vijf: 5, zes: 6, zeven: 7, acht: 8, negen: 9};
const NL_T = {twintig: 20, dertig: 30, veertig: 40, vijftig: 50, zestig: 60, zeventig: 70, tachtig: 80, negentig: 90};
const alt = (o) => Object.keys(o).sort((a, b) => b.length - a.length).join('|');
const below100 = (lang, w) => {
  const N = NUM[lang];
  if (N.words[w] !== undefined && N.words[w] < 100) return N.words[w];
  if (N.weak && N.weak[w] !== undefined) return N.weak[w];
  let m;
  if (lang === 'de' && (m = new RegExp(`^(${alt(DE_U)})und(${alt(DE_T)})$`).exec(w))) return DE_U[m[1]] + DE_T[m[2]];
  if (lang === 'it' && (m = new RegExp(`^(${alt(IT_T)})[ia]?(${alt(IT_U)})?$`).exec(w))) return IT_T[m[1]] + (m[2] ? IT_U[m[2]] : 0);
  if (lang === 'nl' && (m = new RegExp(`^(${alt(NL_U)})en(${alt(NL_T)})$`).exec(w))) return NL_U[m[1]] + NL_T[m[2]];
  return null;
};
const compound = (lang, w) => {
  if (!['de', 'it', 'nl'].includes(lang)) return null;
  const H = {de: 'hundert', it: 'cento', nl: 'honderd'}[lang];
  const K = {de: 'tausend', it: 'mille|mila', nl: 'duizend'}[lang];
  if (lang === 'it') w = w.replace(/cent(?=otto|ottanta)/, 'cento');
  let m = new RegExp(`^(.*?)(?:${K})(.*)$`).exec(w);
  if (m && (m[1] || m[2])) {
    const a = m[1] ? compound(lang, m[1]) : 1;
    const b = m[2] ? compound(lang, m[2]) : 0;
    return a !== null && b !== null && a > 0 && a < 1000 && b < 1000 ? a * 1000 + b : null;
  }
  m = new RegExp(`^(.*?)${H}(.*)$`).exec(w);
  if (m && (m[1] || m[2])) {
    const a = m[1] ? below100(lang, m[1]) : 1;
    const b = m[2] ? below100(lang, m[2]) : 0;
    return a !== null && b !== null && a > 0 && a < 10 && b < 100 ? a * 100 + b : null;
  }
  return below100(lang, w);
};

// The tables as the query is folded (search.js fold: accents and case aside, ß as ss).
const NUM = {};
for (const [lang, N] of Object.entries(RAW_NUM)) {
  const f = (o) => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [fold(k), v]));
  NUM[lang] = {words: f(N.words), weak: f(N.weak), zero: (N.zero || []).map(fold), h: (N.h || []).map(fold), k: (N.k || []).map(fold), dec: (N.dec || []).map(fold), join: (N.join || []).map(fold)};
}

// One word as a number item: {v} a value, {mul} a multiplier, {weak}, {zero}, {lit} digits as written, or null.
const numItem = (lang, w) => {
  const N = NUM[lang] || NUM.en;
  if (/^\d+(?:[.,]\d+)?$/.test(w)) return {lit: w.replace(',', '.')};
  if (N.words[w] !== undefined) return {v: N.words[w]};
  if (N.h.includes(w)) return {mul: 100};
  if (N.k.includes(w)) return {mul: 1000};
  if (N.weak[w] !== undefined) return {v: N.weak[w], weak: true};
  if (N.zero.includes(w)) return {v: 0, zero: true};
  const c = compound(lang, w);
  return c !== null ? {v: c} : null;
};

// Whether `v` goes on the number built so far (`cur`): "ninety" + "three", "hundred" + "one", French "soixante" + "treize",
// "dix" + "sept"; else it starts a number of its own ("ten ten" is 1010, "one oh one" 101).
const fits = (lang, cur, v) => {
  if (cur >= 1000 && cur % 1000 === 0 && v < 1000) return true;
  const r = cur % 100;
  if (cur >= 100 && r === 0 && v < 100) return true;
  if (r >= 20 && r % 10 === 0 && v > 0 && v < 10) return true;
  if (lang === 'fr' && (r === 60 || r === 80) && v >= 10 && v < 20) return true;
  if (lang === 'fr' && r === 10 && v >= 7 && v <= 9) return true;
  return false;
};

// The number items of a run → its digits: [joined ("93.9", "1010"), spaced ("10 10")].
const runDigits = (lang, items) => {
  const parts = [];
  let cur = null;
  const close = () => { if (cur !== null) parts.push(String(cur)); cur = null; };
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (it.dec) { close(); parts.push('.'); continue; }
    if (it.lit) { close(); parts.push(it.lit); continue; }
    if (it.mul) {
      if (cur === null) cur = it.mul;
      else if (cur < it.mul) cur *= it.mul;
      else { close(); cur = it.mul; }
      continue;
    }
    // French "quatre-vingt(s)": 80.
    if (lang === 'fr' && it.v === 20 && cur !== null && cur % 100 === 4) { cur = cur - 4 + 80; continue; }
    if (cur === null) cur = it.v;
    else if (fits(lang, cur, it.v)) cur += it.v;
    else { close(); cur = it.v; }
  }
  close();
  const joined = parts.join('').replace(/^\.|\.$/g, '');
  const spaced = parts.join(' ').replace(/ ?\. ?/g, '.').replace(/^\.|\.$/g, '');
  return [joined, spaced];
};

// Number words → digits in a list of words. Returns [joined, spaced] word lists.
const numbersToDigits = (lang, words) => {
  const N = NUM[lang] || NUM.en;
  const items = words.map((w) => numItem(lang, w));
  const outJ = [];
  const outS = [];
  for (let i = 0; i < words.length;) {
    if (!items[i] || items[i].zero) { outJ.push(words[i]); outS.push(words[i]); i++; continue; }
    // A run: number items, with a decimal word, a joiner or a zero word only between two of them.
    const run = [];
    let j = i;
    for (; j < words.length; j++) {
      const it = items[j];
      const nextIsNum = j + 1 < words.length && items[j + 1] && !items[j + 1].dec;
      if (it && !it.zero) { run.push(it); continue; }
      if (it && it.zero && run.length && nextIsNum) { run.push(it); continue; }
      if (N.dec.includes(words[j]) && run.length && nextIsNum) { run.push({dec: true}); continue; }
      if (N.join.includes(words[j]) && run.length && nextIsNum) continue;
      break;
    }
    // A weak word alone ("un", "ein") stays a word.
    if (run.length === 1 && run[0].weak) { outJ.push(words[i]); outS.push(words[i]); i++; continue; }
    const [jd, sd] = runDigits(lang, run);
    outJ.push(jd);
    outS.push(...sd.split(' '));
    i = j;
  }
  return [outJ, outS];
};

// ---- Japanese numerals (九十三点九 → 93.9)
const KANJI = {'〇': 0, '零': 0, '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9};
const kanjiNumber = (s) => {
  let total = 0;
  let part = 0;
  let digit = null;
  let digitsOnly = '';
  let positional = false;
  for (const c of s) {
    if (KANJI[c] !== undefined) { digit = KANJI[c]; digitsOnly += String(digit); continue; }
    positional = true;
    const mul = {'十': 10, '百': 100, '千': 1000}[c];
    part += (digit === null ? 1 : digit) * mul;
    digit = null;
  }
  if (!positional) return digitsOnly;
  total += part + (digit || 0);
  return String(total);
};
const japaneseNumbers = (s) => s.replace(/[〇零一二三四五六七八九十百千]+(?:点[〇零一二三四五六七八九]+)?/g, (m) => {
  // Only numerals that are not part of a word written in kanji (a lone 一 or 十 inside a name stays).
  if (m.length < 2 && !/[〇零二三四五六七八九]/.test(m)) return m;
  const [a, b] = m.split('点');
  return kanjiNumber(a) + (b ? `.${kanjiNumber(b)}` : '');
});

// ---- letters said by name in other scripts: "エフエム" FM, "एफएम" FM, "ام بي سي" MBC
const LETTER_NAMES = {
  ja: {'エー': 'a', 'エイ': 'a', 'ビー': 'b', 'シー': 'c', 'ディー': 'd', 'デー': 'd', 'イー': 'e', 'エフ': 'f', 'ジー': 'g', 'エイチ': 'h', 'エッチ': 'h', 'アイ': 'i', 'ジェー': 'j', 'ジェイ': 'j', 'ケー': 'k', 'ケイ': 'k', 'エル': 'l', 'エム': 'm', 'エヌ': 'n', 'オー': 'o', 'ピー': 'p', 'キュー': 'q', 'アール': 'r', 'エス': 's', 'ティー': 't', 'テー': 't', 'ユー': 'u', 'ブイ': 'v', 'ヴィー': 'v', 'ダブリュー': 'w', 'ダブル': 'w', 'エックス': 'x', 'ワイ': 'y', 'ゼット': 'z', 'ズィー': 'z'},
  hi: {'ए': 'a', 'बी': 'b', 'सी': 'c', 'डी': 'd', 'ई': 'e', 'एफ': 'f', 'एफ़': 'f', 'जी': 'g', 'एच': 'h', 'आई': 'i', 'जे': 'j', 'के': 'k', 'एल': 'l', 'एम': 'm', 'एन': 'n', 'ओ': 'o', 'पी': 'p', 'क्यू': 'q', 'आर': 'r', 'एस': 's', 'टी': 't', 'यू': 'u', 'वी': 'v', 'डब्ल्यू': 'w', 'एक्स': 'x', 'वाई': 'y', 'ज़ेड': 'z', 'जेड': 'z'},
  ar: {'ام': 'm', 'إم': 'm', 'بي': 'b', 'سي': 'c', 'دي': 'd', 'اف': 'f', 'إف': 'f', 'جي': 'g', 'اتش': 'h', 'إتش': 'h', 'آي': 'i', 'جاي': 'j', 'كي': 'k', 'إل': 'l', 'ان': 'n', 'إن': 'n', 'أو': 'o', 'كيو': 'q', 'آر': 'r', 'ار': 'r', 'اس': 's', 'إس': 's', 'تي': 't', 'يو': 'u', 'دبليو': 'w', 'اكس': 'x', 'إكس': 'x', 'واي': 'y', 'زد': 'z', 'زي': 'z'},
  es: {'be': 'b', 'ce': 'c', 'efe': 'f', 'ge': 'g', 'hache': 'h', 'jota': 'j', 'ka': 'k', 'ele': 'l', 'eme': 'm', 'ene': 'n', 'pe': 'p', 'cu': 'q', 'erre': 'r', 'ese': 's', 'uve': 'v', 'equis': 'x', 'zeta': 'z'},
  pt: {'bê': 'b', 'cê': 'c', 'dê': 'd', 'efe': 'f', 'gê': 'g', 'agá': 'h', 'jota': 'j', 'cá': 'k', 'ele': 'l', 'eme': 'm', 'ene': 'n', 'pê': 'p', 'quê': 'q', 'erre': 'r', 'esse': 's', 'tê': 't', 'vê': 'v', 'xis': 'x', 'zê': 'z'},
  it: {'bi': 'b', 'ci': 'c', 'di': 'd', 'effe': 'f', 'gi': 'g', 'acca': 'h', 'cappa': 'k', 'elle': 'l', 'emme': 'm', 'enne': 'n', 'pi': 'p', 'erre': 'r', 'esse': 's', 'ti': 't', 'vu': 'v', 'ics': 'x', 'zeta': 'z'},
  de: {'ef': 'f', 'em': 'm', 'en': 'n', 'es': 's', 'el': 'l', 'ha': 'h', 'jot': 'j', 'ka': 'k', 'pe': 'p', 'te': 't', 'vau': 'v', 'we': 'w', 'ix': 'x', 'zet': 'z', 'be': 'b', 'ce': 'c', 'de': 'd', 'ge': 'g', 'er': 'r'},
  fr: {'bé': 'b', 'cé': 'c', 'dé': 'd', 'èf': 'f', 'effe': 'f', 'gé': 'g', 'ache': 'h', 'ji': 'j', 'ka': 'k', 'èl': 'l', 'elle': 'l', 'èm': 'm', 'emme': 'm', 'ène': 'n', 'pé': 'p', 'erre': 'r', 'esse': 's', 'té': 't', 'vé': 'v', 'ixe': 'x', 'zède': 'z'},
  nl: {'bee': 'b', 'cee': 'c', 'dee': 'd', 'ef': 'f', 'gee': 'g', 'ha': 'h', 'jee': 'j', 'ka': 'k', 'el': 'l', 'em': 'm', 'en': 'n', 'pee': 'p', 'er': 'r', 'es': 's', 'tee': 't', 'vee': 'v', 'iks': 'x', 'zet': 'z'},
};
const LN = {};
for (const [lang, m] of Object.entries(LETTER_NAMES)) LN[lang] = Object.fromEntries(Object.entries(m).map(([k, v]) => [fold(k), v]));
// A word made only of letter names ("エフエム", "एफएम") → its letters, else null.
const segmentLetters = (map, w) => {
  const keys = Object.keys(map).sort((a, b) => b.length - a.length);
  let out = '';
  for (let i = 0; i < w.length;) {
    const k = keys.find((x) => w.startsWith(x, i));
    if (!k) return null;
    out += map[k];
    i += k.length;
  }
  return out.length >= 2 ? out : null;
};
// Letters said by name: a word that is only letter names (ja, hi), and runs of two or more letter-name words.
const letterNames = (lang, list) => {
  const map = LN[lang];
  if (!map) return list;
  const out = [];
  let run = []; // [{letter, word}]
  const flush = () => {
    if (run.length >= 2) out.push(run.map((x) => x.letter).join(''));
    else out.push(...run.map((x) => x.word));
    run = [];
  };
  for (const w of list) {
    if (lang === 'ja' || lang === 'hi') {
      // A word that is only letter names ("एफएम"), or begins with them ("エフエム世田谷" → fm世田谷).
      const seg = segmentLetters(map, w);
      if (seg) { flush(); out.push(seg); continue; }
      const m = /^([゙゚゠-ヿ]+)(.+)$/.exec(w);
      const lead = lang === 'ja' && m ? segmentLetters(map, m[1]) : null;
      if (lead) { flush(); out.push(lead + m[2]); continue; }
    }
    if (map[w] !== undefined) { run.push({letter: map[w], word: w}); continue; }
    flush();
    out.push(w);
  }
  flush();
  return out;
};

// ---- other scripts → a rough Latin reading, for names written in Latin ("मिर्ची" → mirchi, "روتانا" → rwtana)
const KANA = {'ア': 'a', 'イ': 'i', 'ウ': 'u', 'エ': 'e', 'オ': 'o', 'カ': 'ka', 'キ': 'ki', 'ク': 'ku', 'ケ': 'ke', 'コ': 'ko', 'サ': 'sa', 'シ': 'shi', 'ス': 'su', 'セ': 'se', 'ソ': 'so', 'タ': 'ta', 'チ': 'chi', 'ツ': 'tsu', 'テ': 'te', 'ト': 'to', 'ナ': 'na', 'ニ': 'ni', 'ヌ': 'nu', 'ネ': 'ne', 'ノ': 'no', 'ハ': 'ha', 'ヒ': 'hi', 'フ': 'fu', 'ヘ': 'he', 'ホ': 'ho', 'マ': 'ma', 'ミ': 'mi', 'ム': 'mu', 'メ': 'me', 'モ': 'mo', 'ヤ': 'ya', 'ユ': 'yu', 'ヨ': 'yo', 'ラ': 'ra', 'リ': 'ri', 'ル': 'ru', 'レ': 're', 'ロ': 'ro', 'ワ': 'wa', 'ヲ': 'o', 'ン': 'n',
  'ガ': 'ga', 'ギ': 'gi', 'グ': 'gu', 'ゲ': 'ge', 'ゴ': 'go', 'ザ': 'za', 'ジ': 'ji', 'ズ': 'zu', 'ゼ': 'ze', 'ゾ': 'zo', 'ダ': 'da', 'ヂ': 'ji', 'ヅ': 'zu', 'デ': 'de', 'ド': 'do', 'バ': 'ba', 'ビ': 'bi', 'ブ': 'bu', 'ベ': 'be', 'ボ': 'bo', 'パ': 'pa', 'ピ': 'pi', 'プ': 'pu', 'ペ': 'pe', 'ポ': 'po', 'ヴ': 'v',
  'ァ': 'a', 'ィ': 'i', 'ゥ': 'u', 'ェ': 'e', 'ォ': 'o', 'ャ': 'ya', 'ュ': 'yu', 'ョ': 'yo', 'ッ': '', 'ー': ''};
const kanaLatin = (s) => {
  const k = s.normalize('NFC').replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
  let out = '';
  for (let i = 0; i < k.length; i++) {
    const c = k[i];
    const small = k[i + 1];
    if (KANA[c] === undefined) { out += c; continue; }
    let r = KANA[c];
    // キャ kya, シャ sha, ファ fa, ティ ti, ウェ we
    if (small && /[ャュョァィゥェォ]/.test(small)) { r = r.replace(/i$/, '').replace(/u$/, '') + KANA[small].replace(/^y(?=[auo])/, /sh|ch|j$/.test(r.replace(/i$/, '')) ? '' : 'y'); i++; }
    if (c === 'ッ' && KANA[small]) { out += KANA[small][0]; continue; }
    out += r;
  }
  return out;
};
const DEVA_C = {'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n', 'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'n', 'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n', 'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h', 'क़': 'q', 'ख़': 'kh', 'ग़': 'g', 'ज़': 'z', 'ड़': 'r', 'ढ़': 'rh', 'फ़': 'f'};
const DEVA_V = {'अ': 'a', 'आ': 'a', 'इ': 'i', 'ई': 'i', 'उ': 'u', 'ऊ': 'u', 'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऑ': 'o'};
const DEVA_M = {'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o', 'ॅ': 'e'};
// (keys as NFC writes them: a nukta letter is its base letter and the nukta)
for (const k of Object.keys(DEVA_C)) { const n = k.normalize('NFC'); if (n !== k) { DEVA_C[n] = DEVA_C[k]; } }
const devaLatin = (s) => {
  const t = s.normalize('NFC');
  let out = '';
  for (let i = 0; i < t.length; i++) {
    let c = t[i];
    if (t[i + 1] === '़') { c += '़'; i++; } // nukta
    if (DEVA_C[c] !== undefined) {
      const next = t[i + 1];
      out += DEVA_C[c];
      if (next === '्') { i++; continue; } // virama: no vowel
      if (DEVA_M[next] !== undefined) { out += DEVA_M[next]; i++; continue; }
      // the inherent a, dropped at a word's end
      if (next && /[ऀ-ॿ]/.test(next) && !/[ँंः]/.test(next)) out += 'a';
      else if (next && /[ँं]/.test(next)) { out += 'an'; i++; }
      continue;
    }
    if (DEVA_V[c] !== undefined) { out += DEVA_V[c]; continue; }
    if (/[ँं]/.test(c)) { out += 'n'; continue; }
    if (/[ऀ-ॿ]/.test(c)) continue;
    out += c;
  }
  return out;
};
const ARAB = {'ا': 'a', 'أ': 'a', 'إ': 'i', 'آ': 'a', 'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'j', 'ح': 'h', 'خ': 'kh', 'د': 'd', 'ذ': 'dh', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'd', 'ط': 't', 'ظ': 'z', 'ع': '', 'غ': 'gh', 'ف': 'f', 'ق': 'q', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h', 'ة': 'a', 'و': 'o', 'ي': 'i', 'ى': 'a', 'ء': '', 'ؤ': 'o', 'ئ': 'i', 'پ': 'p', 'ڤ': 'v', 'گ': 'g', 'چ': 'ch'};
const arabLatin = (s) => [...s.normalize('NFC')].map((c) => (ARAB[c] !== undefined ? ARAB[c] : /[ً-ٰٟ]/.test(c) ? '' : c)).join('');
const NON_LATIN = /[؀-ۿऀ-ॿ぀-ヿ]/;
const toLatin = (s) => {
  let out = s;
  if (/[぀-ヿ]/.test(out)) out = kanaLatin(out);
  if (/[ऀ-ॿ]/.test(out)) out = devaLatin(out);
  if (/[؀-ۿ]/.test(out)) out = arabLatin(out);
  // the word for radio, as it reads in Latin
  return out.replace(/\b(?:rediyo|radiyo|rajio|radyo)\b/g, 'radio');
};

// ---- words a request carries that no name needs (folded), per language; tried without them when the whole fails
const RAW_STOP = {
  en: ['the', 'a', 'an', 'station', 'stations', 'channel', 'please', 'some', 'my', 'on', 'radioko', 'stream', 'live', 'me', 'and', 'of', 'to', 'for', 'radio station'],
  de: ['der', 'die', 'das', 'den', 'dem', 'sender', 'radiosender', 'station', 'kanal', 'bitte', 'mal', 'von', 'auf', 'im', 'radioko', 'stream', 'live', 'und'],
  fr: ['le', 'la', 'les', 'l', 'de', 'du', 'des', 'station', 'chaine', 'sil', 's', 'il', 'te', 'plait', 'sur', 'en', 'direct', 'radioko', 'et', 'moi'],
  es: ['el', 'la', 'los', 'las', 'de', 'del', 'emisora', 'estacion', 'por', 'favor', 'en', 'vivo', 'directo', 'radioko', 'y', 'me'],
  it: ['il', 'lo', 'la', 'i', 'gli', 'le', 'l', 'di', 'del', 'della', 'stazione', 'emittente', 'canale', 'per', 'favore', 'in', 'diretta', 'radioko', 'e'],
  pt: ['o', 'a', 'os', 'as', 'de', 'do', 'da', 'dos', 'das', 'estacao', 'emissora', 'por', 'favor', 'ao', 'vivo', 'radioko', 'e', 'na', 'no'],
  nl: ['de', 'het', 'een', 'zender', 'radiozender', 'station', 'kanaal', 'alsjeblieft', 'graag', 'radioko', 'naar', 'op', 'en'],
  hi: ['स्टेशन', 'चैनल', 'प्लीज़', 'प्लीज', 'पर', 'का', 'की', 'के', 'को', 'radioko', 'रेडियोको', 'station'],
  ar: ['محطة', 'محطه', 'قناة', 'قناه', 'من', 'فضلك', 'لو', 'radioko', 'راديوكو'],
  ja: ['ラジオコ', '世界のラジオ', 'radioko'],
};
const STOP = Object.fromEntries(Object.entries(RAW_STOP).map(([l, ws]) => [l, new Set(ws.map(fold))]));
// Japanese requests are written without spaces: words around the name that are not part of it.
const JA_TRIM = /^(?:世界のラジオで|世界のラジオの|ラジオコで|ラジオコの)|(?:というラジオ局|というラジオ|というチャンネル|という局|ってラジオ|のラジオ局|のラジオ|の局|を|が|に|で|お願い|ください)+$/;

// ---- the readings of a query, best first
const words = (s) => s.split(/\s+/).filter(Boolean);
const variants = (raw, lang = 'en') => {
  if (typeof raw !== 'string') return [];
  let s = asciiDigits(raw.normalize('NFKC').toLowerCase());
  if (lang === 'ja') s = japaneseNumbers(s).replace(JA_TRIM, '');
  // Spelled letters: "k.e.x.p." and "k. e. x. p." → kexp; signs that are not part of a name → spaces.
  s = s.replace(/\b((?:\p{L}\.){2,})/gu, (m) => m.replace(/\./g, ''))
    .replace(/(^|\s)(\p{L})\.(?=\s|$)/gu, '$1$2')
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/[^\p{L}\p{M}\p{N}.'&\s-]/gu, ' ')
    .replace(/(\D)\.|\.(\D)|\.$/g, '$1 $2')
    .replace(/-/g, ' ')
    .replace(/'/g, lang === 'fr' || lang === 'it' ? ' ' : '');
  let ws = words(fold(s));
  if (!ws.length) return [];
  // runs of single Latin letters are one word ("b b c radio one" → bbc radio one)
  const joinLetters = (list) => {
    const out = [];
    for (let i = 0; i < list.length;) {
      let j = i;
      while (j < list.length && /^[a-z]$/.test(list[j])) j++;
      if (j - i >= 2) { out.push(list.slice(i, j).join('')); i = j; } else { out.push(list[i]); i++; }
    }
    return out;
  };
  ws = joinLetters(ws);
  const named = joinLetters(letterNames(lang, ws));
  const stop = STOP[lang] || STOP.en;
  const strip = (list) => { const k = list.filter((w) => !stop.has(w)); return k.length ? k : list; };
  const out = [];
  const add = (list) => { const q = list.join(' ').trim(); if (q && !out.includes(q)) out.push(q); };
  for (const base of [ws, named]) {
    const [nj, ns] = numbersToDigits(lang, base);
    add(base);
    add(nj);
    add(ns);
    add(strip(base));
    add(strip(nj));
  }
  // other scripts read in Latin, for names written in Latin
  for (const q of out.slice()) if (NON_LATIN.test(q)) { const l = toLatin(q); add(words(l)); add(strip(words(l))); }
  // a query of radio words alone stays as said (the search needs them all then)
  return out.filter((q) => words(q).some((w) => !BARE_WORDS.has(w)) || q === out[0]);
};

module.exports = {variants, numbersToDigits, toLatin, kanaLatin, devaLatin, arabLatin, letterNames, japaneseNumbers, NON_LATIN};
