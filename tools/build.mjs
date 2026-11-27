// Writes the skill package the Alexa developer console imports: skill-package/skill.json (store listing per locale,
// privacy answers, the AudioPlayer interface), skill-package/interactionModels/custom/<locale>.json (invocation name,
// intents, sample utterances, the station-name slot type) and the two icons; and lambda/search.js (sync-search.mjs).
//
//   node alexa/tools/build.mjs                 station names from radioko.com's live /ext/<edition>.json
//   node alexa/tools/build.mjs --data=<dir>    station names from <dir>/<edition>.json (a saved copy)
//   node alexa/tools/build.mjs --no-icons      leave the icons as they are (magick needed to draw them)
//
// The station names only bias Alexa's speech recognition toward real names (a custom slot type's values); the Lambda
// searches the live lists, so a model a few weeks old still finds new stations. A changed model needs a new
// certification, so rebuild it only with a code change worth submitting.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {cjsSearch, SITE_SEARCH, LAMBDA_SEARCH} from './sync-search.mjs';
import {MODEL, INVOCATION, EXAMPLES, LISTING, COUNTRY, TESTING, SKILL_NAME} from './content.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, '..');
const require = createRequire(import.meta.url);
const {LOCALES} = require('../lambda/locales.js');
const PKG = path.join(ROOT, 'skill-package');
const UA = 'radioko-alexa/1.0.0 (+https://radioko.com)';
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);

// SearchQuery is not offered in every locale (Amazon's slot type reference): there the play intent takes the station
// slot type too.
export const SEARCHQUERY_LOCALES = new Set(['ar-SA', 'de-DE', 'en-AU', 'en-CA', 'en-GB', 'en-IN', 'en-US', 'es-ES', 'es-MX', 'es-US', 'fr-CA', 'fr-FR', 'hi-IN', 'it-IT', 'ja-JP', 'pt-BR']);
export const SLOT_TYPE = 'RADIOKO_STATION';
const BUILT_INS = ['AMAZON.CancelIntent', 'AMAZON.HelpIntent', 'AMAZON.StopIntent', 'AMAZON.NavigateHomeIntent', 'AMAZON.FallbackIntent',
  'AMAZON.PauseIntent', 'AMAZON.ResumeIntent', 'AMAZON.NextIntent', 'AMAZON.PreviousIntent', 'AMAZON.LoopOffIntent', 'AMAZON.LoopOnIntent',
  'AMAZON.RepeatIntent', 'AMAZON.ShuffleOffIntent', 'AMAZON.ShuffleOnIntent', 'AMAZON.StartOverIntent'];

// A station's name as a slot value: what can be said of it, letters only (sample values may not hold digits or signs),
// at most 140 characters; an initialism (KEXP, NDR) also spelled as Alexa writes spoken letters ("k. e. x. p.").
const BARE = new Set(['radio', 'fm', 'am', 'the']);
// The scripts a locale's values may use (a word in another script is left out: "KVTO 旧金山湾区中文电台" is KVTO in en-US).
const SCRIPT = {
  ja: /^[\p{Script=Latin}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}ー\p{M}']+$/u,
  hi: /^[\p{Script=Latin}\p{Script=Devanagari}\p{M}']+$/u,
  ar: /^[\p{Script=Latin}\p{Script=Arabic}\p{M}']+$/u,
};
const LATIN = /^[\p{Script=Latin}\p{M}']+$/u;
export const slotValue = (name, lang) => {
  const script = SCRIPT[lang] || LATIN;
  const words = String(name).replace(/[([（【][^)\]）】]*(?:[)\]）】]|$)/g, ' ').replace(/[&+]/g, ' ')
    .split(/[\s\-_/|·•・:.,!?…"“”„«»]+/).filter((w) => w && !/\d/.test(w)).map((w) => w.replace(/[^\p{L}\p{M}'ー]/gu, '')).filter((w) => w && script.test(w));
  const value = words.join(' ').replace(/'+(?=\s|$)/g, '').trim();
  if (value.length < 2 || value.length > 140 || !words.some((w) => !BARE.has(w.toLowerCase()))) return null;
  const latin = !['ja', 'ar'].includes(lang);
  const spelled = latin && words.some((w) => /^[A-Z]{2,5}$/.test(w))
    ? words.map((w) => (/^[A-Z]{2,5}$/.test(w) ? [...w.toLowerCase()].map((c) => `${c}.`).join(' ') : w)).join(' ') : null;
  return {value, ...(spelled && spelled !== value && spelled.length <= 140 ? {synonyms: [spelled]} : {})};
};

export const stationValues = (list, lang, max = 300) => {
  const seen = new Set();
  const out = [];
  for (const st of list) {
    const v = slotValue(st.name, lang);
    if (!v || seen.has(v.value.toLowerCase())) continue;
    seen.add(v.value.toLowerCase());
    // a synonym another value already says is left out (each spoken form names one value)
    if (v.synonyms) { v.synonyms = v.synonyms.filter((x) => !seen.has(x.toLowerCase())); v.synonyms.forEach((x) => seen.add(x.toLowerCase())); if (!v.synonyms.length) delete v.synonyms; }
    out.push({name: v});
    if (out.length >= max) break;
  }
  return out;
};

export const interactionModel = (locale, stations) => {
  const {lang} = LOCALES[locale];
  const M = MODEL[lang];
  const searchQuery = SEARCHQUERY_LOCALES.has(locale);
  return {
    interactionModel: {
      languageModel: {
        invocationName: INVOCATION[lang],
        intents: [
          {name: 'PlayStationIntent', slots: [{name: 'query', type: searchQuery ? 'AMAZON.SearchQuery' : SLOT_TYPE}], samples: [...M.play, ...M.bare]},
          {name: 'StationNameIntent', slots: [{name: 'station', type: SLOT_TYPE}], samples: M.station},
          {name: 'NowPlayingIntent', samples: M.now},
          ...BUILT_INS.map((name) => ({name, samples: []})),
        ],
        types: [{name: SLOT_TYPE, values: stationValues(stations, lang)}],
      },
    },
  };
};

const fill = (s, vars) => s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));
export const manifest = () => {
  const locales = {};
  const privacy = {};
  for (const [locale, L] of Object.entries(LOCALES)) {
    const vars = {ex1: L.ex[0], ex2: L.ex[1], genre: L.genre || L.ex[1], country: COUNTRY[locale]};
    const lst = LISTING[L.lang];
    const ov = (lst.overrides && lst.overrides[locale]) || {};
    locales[locale] = {
      name: SKILL_NAME,
      summary: fill(ov.summary || lst.summary, vars),
      description: fill(ov.description || lst.description, vars),
      examplePhrases: EXAMPLES[L.lang].map((p) => fill(p, vars)),
      keywords: lst.keywords,
      smallIconUri: 'file://assets/images/small-icon.png',
      largeIconUri: 'file://assets/images/large-icon.png',
    };
    privacy[locale] = {privacyPolicyUrl: lst.privacy, termsOfUseUrl: lst.terms};
  }
  return {
    manifest: {
      manifestVersion: '1.0',
      publishingInformation: {
        locales,
        isAvailableWorldwide: true,
        distributionCountries: [],
        testingInstructions: TESTING,
        category: 'STREAMING_SERVICE',
      },
      apis: {custom: {interfaces: [{type: 'AUDIO_PLAYER'}]}},
      privacyAndCompliance: {allowsPurchases: false, usesPersonalInfo: false, isChildDirected: false, isExportCompliant: true, containsAds: false, locales: privacy},
    },
  };
};

const getJson = async (url) => {
  const res = await fetch(url, {headers: {'User-Agent': UA}});
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
};

const main = async () => {
  // 1. the search the Lambda runs
  const search = cjsSearch(fs.readFileSync(SITE_SEARCH, 'utf8'));
  if (!fs.existsSync(LAMBDA_SEARCH) || fs.readFileSync(LAMBDA_SEARCH, 'utf8') !== search) fs.writeFileSync(LAMBDA_SEARCH, search);
  // 2. icons: the app's mark (site/app/icon-512.png), 512 and 108 px PNG with transparency
  if (!process.argv.includes('--no-icons')) {
    const src = path.join(ROOT, '..', 'site', 'app', 'icon-512.png');
    const img = path.join(PKG, 'assets', 'images');
    fs.mkdirSync(img, {recursive: true});
    execFileSync('magick', [src, '-resize', '512x512', '-strip', `PNG32:${path.join(img, 'large-icon.png')}`]);
    execFileSync('magick', [src, '-resize', '108x108', '-strip', `PNG32:${path.join(img, 'small-icon.png')}`]);
  }
  // 3. the models: each locale's home edition names its station values
  const data = arg('data');
  const lists = {};
  for (const p of new Set(Object.values(LOCALES).map((L) => L.home))) {
    const j = data ? JSON.parse(fs.readFileSync(path.join(data, `${p}.json`), 'utf8')) : await getJson(`https://radioko.com/ext/${p}.json`);
    lists[p] = Array.isArray(j.stations) ? j.stations : [];
    if (!lists[p].length) throw new Error(`no stations for ${p}`);
  }
  const dir = path.join(PKG, 'interactionModels', 'custom');
  fs.mkdirSync(dir, {recursive: true});
  for (const locale of Object.keys(LOCALES)) {
    const model = interactionModel(locale, lists[LOCALES[locale].home]);
    // (Japanese: a slot needs a space on each side, or the console's build fails with "Parsing error in sample")
    if (locale === 'ja-JP') {
      const space = (x) => x.replace(/\s*\{(\w+)\}\s*/g, ' {$1} ').replace(/\s+/g, ' ').trim();
      for (const it of model.interactionModel.languageModel.intents) {
        if (it.samples) it.samples = [...new Set(it.samples.map(space))];
        for (const sl of it.slots || []) if (sl.samples) sl.samples = [...new Set(sl.samples.map(space))];
      }
    }
    fs.writeFileSync(path.join(dir, `${locale}.json`), `${JSON.stringify(model, null, 2)}\n`);
  }
  for (const f of fs.readdirSync(dir)) if (!LOCALES[f.replace(/\.json$/, '')]) fs.unlinkSync(path.join(dir, f));
  // 4. the manifest
  fs.writeFileSync(path.join(PKG, 'skill.json'), `${JSON.stringify(manifest(), null, 2)}\n`);
  console.log(`skill package: ${Object.keys(LOCALES).length} locales, ${Object.values(lists).reduce((a, l) => a + l.length, 0)} station rows read`);
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e); process.exit(1); });
