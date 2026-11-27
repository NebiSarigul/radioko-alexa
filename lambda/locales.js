'use strict';
// Each Alexa locale the skill speaks, and where it looks for a station: its own edition first (the device's country),
// then the editions next to it (same language or region), then the large editions of the world. `ex`: two stations of
// the home edition that the prompts and the store's example phrases name (the tests check each one is found and plays);
// `genre`: a style the home edition's station data names (absent where the edition writes genres in another script).
// No Turkish locale and no Turkish edition, ever.

// The world tier: the large editions, tried last for any locale.
const WORLD = ['us', 'uk', 'de', 'fr', 'es', 'it', 'br', 'mx', 'nl', 'ca', 'au', 'in', 'jp'];

const LOCALES = {
  'en-US': {lang: 'en', cc: 'US', home: 'us', near: ['ca', 'uk', 'au', 'ie', 'nz'], ex: ['KEXP', 'WNYC'], genre: 'jazz'},
  'en-GB': {lang: 'en', cc: 'GB', home: 'uk', near: ['ie', 'us', 'au', 'ca', 'nz'], ex: ['LBC', 'Classic FM'], genre: 'jazz'},
  'en-CA': {lang: 'en', cc: 'CA', home: 'ca', near: ['us', 'uk', 'au', 'ie', 'nz'], ex: ['CKNW', 'CHFI'], genre: 'jazz'},
  'en-AU': {lang: 'en', cc: 'AU', home: 'au', near: ['nz', 'uk', 'us', 'ca', 'ie'], ex: ['Triple J', 'ABC Classic'], genre: 'jazz'},
  'en-IN': {lang: 'en', cc: 'IN', home: 'in', near: ['uk', 'us', 'pk', 'bd', 'lk', 'np', 'ae'], ex: ['Radio Mirchi', 'Big FM'], genre: 'Bollywood'},
  'hi-IN': {lang: 'hi', cc: 'IN', home: 'in', near: ['np', 'pk', 'bd', 'uk', 'us', 'ae'], ex: ['Radio Mirchi', 'Big FM']},
  'de-DE': {lang: 'de', cc: 'DE', home: 'de', near: ['at', 'ch', 'lu', 'li'], ex: ['Deutschlandfunk', 'Antenne Bayern'], genre: 'Jazz'},
  'fr-FR': {lang: 'fr', cc: 'FR', home: 'fr', near: ['be', 'ch', 'lu', 'mc', 'ca'], ex: ['France Inter', 'FIP'], genre: 'jazz'},
  'fr-CA': {lang: 'fr', cc: 'CA', home: 'ca', near: ['fr', 'be', 'ch', 'us'], ex: ['Ici Première', 'Rouge FM'], genre: 'jazz'},
  'es-ES': {lang: 'es', cc: 'ES', home: 'es', near: ['mx', 'ar', 'co', 'cl', 'pe', 've', 'us'], ex: ['Cadena SER', 'Los 40'], genre: 'flamenco'},
  'es-MX': {lang: 'es', cc: 'MX', home: 'mx', near: ['us', 'es', 'co', 'ar', 'cl', 'pe', 'gt'], ex: ['W Radio', 'Alfa'], genre: 'noticias'},
  'es-US': {lang: 'es', cc: 'US', home: 'us', near: ['mx', 'pr', 'es', 'co', 'do', 'sv'], ex: ['Exa FM', 'KEXP'], genre: 'jazz'},
  'it-IT': {lang: 'it', cc: 'IT', home: 'it', near: ['ch', 'sm', 'va', 'mt'], ex: ['Radio Deejay', 'Virgin Radio'], genre: 'jazz'},
  'ja-JP': {lang: 'ja', cc: 'JP', home: 'jp', near: ['us', 'uk'], ex: ['FM世田谷', 'NHKワールド'], genre: 'ジャズ'},
  'pt-BR': {lang: 'pt', cc: 'BR', home: 'br', near: ['pt', 'ao', 'mz', 'cv'], ex: ['Kiss FM', 'Rádio Gaúcha'], genre: 'rock'},
  'nl-NL': {lang: 'nl', cc: 'NL', home: 'nl', near: ['be', 'sr'], ex: ['Qmusic', 'Sky Radio'], genre: 'jazz'},
  'ar-SA': {lang: 'ar', cc: 'SA', home: 'sa', near: ['ae', 'kw', 'qa', 'bh', 'om', 'eg', 'jo', 'lb', 'ma', 'dz', 'tn', 'iq'], ex: ['MBC FM', 'إذاعة القرآن الكريم']},
};

// A locale Alexa sends that is not listed (a future one): its language's first locale, else en-US.
const localeOf = (tag) => {
  if (LOCALES[tag]) return tag;
  const lang = String(tag || '').slice(0, 2).toLowerCase();
  return Object.keys(LOCALES).find((l) => LOCALES[l].lang === lang) || 'en-US';
};

// The editions to search, tier by tier: [[home], [near ...], [world ... not yet named]].
const tiersOf = (tag) => {
  const L = LOCALES[localeOf(tag)];
  const seen = new Set([L.home]);
  const near = L.near.filter((p) => !seen.has(p) && seen.add(p));
  const world = WORLD.filter((p) => !seen.has(p) && seen.add(p));
  return [[L.home], near, world].filter((t) => t.length);
};

module.exports = {LOCALES, WORLD, localeOf, tiersOf};
