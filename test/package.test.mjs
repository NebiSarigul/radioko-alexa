// The skill package against the rules Amazon states that can be checked offline (interaction model schema and limits,
// sample utterance and slot rules, invocation names, the manifest's listing and privacy fields, icons), and the code
// against the project's own rules (hosts it may contact, Node.js 16, the keyboard hyphen, no Turkey).
//   node --test alexa/test/
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {LOCALES} from './helpers.mjs';
import {MODEL, INVOCATION, EXAMPLES, EXAMPLE_FORMS, LISTING, TESTING} from '../tools/content.mjs';
import {SEARCHQUERY_LOCALES, SLOT_TYPE} from '../tools/build.mjs';
import {T} from '../lambda/i18n.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, '..');
const PKG = path.join(ROOT, 'skill-package');
const MODELS = path.join(PKG, 'interactionModels', 'custom');
const manifest = JSON.parse(fs.readFileSync(path.join(PKG, 'skill.json'), 'utf8')).manifest;
const models = Object.fromEntries(fs.readdirSync(MODELS).map((f) => [f.replace(/\.json$/, ''), JSON.parse(fs.readFileSync(path.join(MODELS, f), 'utf8'))]));

// Amazon's lists: words an invocation name may not contain (launch phrases, connecting words, wake words, "skill", "app"),
// per language as far as they apply to our names.
const FORBIDDEN_IN_INVOCATION = ['alexa', 'amazon', 'echo', 'computer', 'skill', 'app', 'ask', 'tell', 'open', 'launch', 'start', 'run', 'use', 'load', 'begin', 'resume', 'play', 'to', 'from', 'for', 'about', 'the', 'a', 'an'];
const AUDIO_INTENTS = ['AMAZON.PauseIntent', 'AMAZON.ResumeIntent'];
const AUDIO_RECOMMENDED = ['AMAZON.CancelIntent', 'AMAZON.LoopOffIntent', 'AMAZON.LoopOnIntent', 'AMAZON.NextIntent', 'AMAZON.PreviousIntent', 'AMAZON.RepeatIntent', 'AMAZON.ShuffleOffIntent', 'AMAZON.ShuffleOnIntent', 'AMAZON.StartOverIntent'];
const REQUIRED = ['AMAZON.HelpIntent', 'AMAZON.StopIntent', 'AMAZON.CancelIntent', 'AMAZON.NavigateHomeIntent', 'AMAZON.FallbackIntent', ...AUDIO_INTENTS, ...AUDIO_RECOMMENDED];
const norm = (s) => s.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
const DASHES = /[\u2013\u2014]/;

test('the package has the layout the console imports: skill-package/skill.json, a model per locale, icons, lambda/index.js', () => {
  for (const f of ['skill-package/skill.json', 'skill-package/assets/images/small-icon.png', 'skill-package/assets/images/large-icon.png', 'lambda/index.js', 'lambda/package.json', 'ask-resources.json']) {
    assert.ok(fs.existsSync(path.join(ROOT, f)), `${f} is missing`);
  }
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'lambda', 'package.json'), 'utf8'));
  assert.equal(pkg.main, 'index.js');
  assert.deepEqual(pkg.dependencies, {}, 'no dependencies: the Lambda runs as committed');
  assert.deepEqual(Object.keys(models).sort(), Object.keys(LOCALES).sort());
  assert.deepEqual(Object.keys(manifest.publishingInformation.locales).sort(), Object.keys(LOCALES).sort());
  const ask = JSON.parse(fs.readFileSync(path.join(ROOT, 'ask-resources.json'), 'utf8'));
  assert.equal(ask.profiles.default.skillMetadata.src, './skill-package');
  assert.equal(ask.profiles.default.code.default.src, './lambda');
});

test('lambda/search.js is site/search.js as generated (sync-search.mjs)', {skip: !fs.existsSync(path.join(ROOT, '..', 'site', 'search.js')) && 'outside the radioko repo'}, () => {
  execFileSync(process.execPath, [path.join(ROOT, 'tools', 'sync-search.mjs'), '--check'], {stdio: 'pipe'});
});

test('invocation names: lowercase, the locale\'s script, no launch, connecting or wake words', () => {
  for (const [locale, m] of Object.entries(models)) {
    const inv = m.interactionModel.languageModel.invocationName;
    const {lang} = LOCALES[locale];
    assert.equal(inv, INVOCATION[lang]);
    if (lang === 'ja') assert.match(inv, /^[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}ー]+$/u, locale);
    else if (lang === 'ar') assert.match(inv, /^[\p{Script=Arabic} ]+$/u, locale);
    else if (lang === 'hi') assert.match(inv, /^[\p{Script=Devanagari} ]+$/u, locale);
    // (a language's own letters: "rádios do mundo", 3 Dec 2026)
    else assert.ok(/^\p{Script=Latin}[\p{Script=Latin}' ]*\p{Script=Latin}$/u.test(inv) && inv === inv.toLowerCase(), locale);
    for (const w of inv.split(' ')) assert.ok(!FORBIDDEN_IN_INVOCATION.includes(w), `${locale}: "${w}" in the invocation name`);
    assert.ok(inv.length >= 2 && inv.length <= 50);
  }
});

test('intents and slots: names, the built-in intents an AudioPlayer skill handles, slot types defined', () => {
  for (const [locale, m] of Object.entries(models)) {
    const lm = m.interactionModel.languageModel;
    const names = lm.intents.map((i) => i.name);
    for (const r of REQUIRED) assert.ok(names.includes(r), `${locale}: ${r} missing`);
    const custom = lm.intents.filter((i) => !i.name.startsWith('AMAZON.'));
    const types = new Set((lm.types || []).map((t) => t.name));
    const seen = new Set();
    for (const i of custom) {
      assert.match(i.name, /^[A-Za-z_]+$/, `${locale}: intent name ${i.name}`);
      assert.ok(!seen.has(i.name.toLowerCase()));
      seen.add(i.name.toLowerCase());
      for (const s of i.slots || []) {
        assert.match(s.name, /^[A-Za-z_]+$/);
        assert.ok(!seen.has(s.name.toLowerCase()), `${locale}: slot ${s.name} overlaps an intent or slot name`);
        seen.add(s.name.toLowerCase());
        assert.ok(s.type.startsWith('AMAZON.') || types.has(s.type), `${locale}: slot type ${s.type} not defined`);
      }
      // at most one SearchQuery slot per intent, and only where the locale offers it
      const sq = (i.slots || []).filter((s) => s.type === 'AMAZON.SearchQuery');
      assert.ok(sq.length <= 1);
      if (sq.length) assert.ok(SEARCHQUERY_LOCALES.has(locale), `${locale} has no AMAZON.SearchQuery`);
    }
    // built-ins: no slots, no samples of ours on FallbackIntent
    for (const i of lm.intents.filter((x) => x.name.startsWith('AMAZON.'))) {
      assert.ok(!i.slots || !i.slots.length);
      if (i.name === 'AMAZON.FallbackIntent') assert.deepEqual(i.samples, []);
    }
    for (const t of lm.types || []) assert.match(t.name, /^[A-Za-z_]+$/);
    assert.ok(Buffer.byteLength(JSON.stringify(m)) < 1.5 * 1024 * 1024, `${locale}: model over 1.5 MB`);
  }
});

test('sample utterances: unique across intents, words only (numbers spelled out), slots referenced and carried', () => {
  for (const [locale, m] of Object.entries(models)) {
    const {lang} = LOCALES[locale];
    const lm = m.interactionModel.languageModel;
    const all = new Map();
    for (const i of lm.intents) {
      const slots = new Map((i.slots || []).map((s) => [s.name, s.type]));
      for (const u of i.samples || []) {
        const key = norm(u);
        assert.ok(!all.has(key), `${locale}: "${u}" in ${i.name} and ${all.get(key)}`);
        all.set(key, i.name);
        assert.ok(u.length > 0 && u.length <= 200);
        assert.ok(!/\d/.test(u), `${locale}: digits in "${u}"`);
        assert.equal(u, u.trim());
        const refs = [...u.matchAll(/\{([^}]*)\}/g)].map((x) => x[1]);
        for (const r of refs) assert.ok(slots.has(r), `${locale}: {${r}} is not a slot of ${i.name}`);
        assert.equal(new Set(refs).size, refs.length, `${locale}: a slot twice in "${u}"`);
        const text = u.replace(/\{[^}]*\}/g, ' ');
        // letters, marks, spaces; an apostrophe; a hyphen inside a word; a period only after a single letter
        assert.match(text, /^[\p{L}\p{M}\s'-]*$/u, `${locale}: a sign in "${u}"`);
        assert.ok(!/(^|\s)-|-(\s|$)/.test(text), `${locale}: a hyphen not inside a word in "${u}"`);
        if (lang === 'fr' || lang === 'it') assert.ok(!/'\S/.test(text), `${locale}: no space after an apostrophe in "${u}"`);
        // AMAZON.SearchQuery: a carrier phrase, and no other slot beside it
        if (refs.some((r) => slots.get(r) === 'AMAZON.SearchQuery')) {
          assert.ok(text.trim().length > 0, `${locale}: "${u}" is the SearchQuery slot alone`);
          assert.equal(refs.length, 1);
        }
      }
    }
    // the play intent's carrier phrases are the language's own
    // (Japanese: tools/build.mjs puts a space on each side of a slot, as the console's build needs)
    const unspaced = (x) => (lang === 'ja' ? x.replace(/\s*(\{[^}]*\})\s*/g, '$1') : x);
    assert.deepEqual(lm.intents.find((i) => i.name === 'PlayStationIntent').samples.map(unspaced), [...MODEL[lang].play, ...MODEL[lang].bare].map(unspaced));
  }
});

test('the station slot type: values unique, words only, within 140 characters', () => {
  for (const [locale, m] of Object.entries(models)) {
    const t = m.interactionModel.languageModel.types.find((x) => x.name === SLOT_TYPE);
    assert.ok(t && t.values.length >= 20, `${locale}: ${t && t.values.length} values`);
    const seen = new Set();
    for (const v of t.values) {
      for (const s of [v.name.value, ...(v.name.synonyms || [])]) {
        assert.ok(s.length >= 2 && s.length <= 140, `${locale}: "${s}"`);
        assert.ok(!/\d/.test(s), `${locale}: digits in "${s}"`);
        assert.match(s, /^[\p{L}\p{M}' .ー]+$/u, `${locale}: a sign in "${s}"`);
        assert.ok(!/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(s) || locale === 'ja-JP', `${locale}: CJK in "${s}"`);
      }
      for (const k of [v.name.value, ...(v.name.synonyms || [])].map((x) => x.toLowerCase())) {
        assert.ok(!seen.has(k), `${locale}: "${k}" twice among the values and synonyms`);
        seen.add(k);
      }
    }
  }
});

test('example phrases: three, the first opens the skill, each one-shot is a sample utterance', () => {
  for (const [locale, L] of Object.entries(LOCALES)) {
    const info = manifest.publishingInformation.locales[locale];
    const phrases = info.examplePhrases;
    assert.equal(phrases.length, 3);
    const [launch, oneShot] = EXAMPLE_FORMS[L.lang];
    assert.ok(launch.some((r) => r.test(phrases[0])), `${locale}: first phrase "${phrases[0]}"`);
    const lm = models[locale].interactionModel.languageModel;
    // (a sample with words of its own: "{station}" alone would match any phrase)
    const samples = lm.intents.flatMap((i) => i.samples || []).filter((s) => s.replace(/\{[^}]*\}/g, '').trim());
    for (const p of phrases.slice(1)) {
      const m = oneShot.map((r) => r.exec(p)).find(Boolean);
      assert.ok(m, `${locale}: "${p}" is no one-shot form`);
      const said = norm(m[1]);
      // (Japanese: the spaces around a slot are the console's, not words a listener says)
      const bare = (x) => (L.lang === 'ja' ? x.replace(/\s*(\{[^}]*\})\s*/g, '$1') : x);
      const hit = samples.find((s) => new RegExp(`^${bare(norm(s)).replace(/[.*+?^$()[\]\\|]/g, '\\$&').replace(/\\?\{[^}]*\\?\}/g, '.+')}$`, 'u').test(said));
      assert.ok(hit, `${locale}: "${m[1]}" matches no sample utterance`);
    }
    for (const p of phrases) {
      assert.ok(!DASHES.test(p) && !/[\u{1F300}-\u{1FAFF}]/u.test(p));
      if (!['ja', 'hi', 'ar'].includes(L.lang)) {
        assert.match(p, /^Alexa, /);
        assert.match(p, /\.$/);
        const inv = INVOCATION[L.lang];
        const at = p.toLowerCase().indexOf(` ${inv}`);
        assert.ok(at >= 0 && p[at + 1] === p[at + 1].toUpperCase(), `${locale}: the invocation name, capitalized`);
      }
    }
  }
});

test('the listing: name, summary, description, keywords, icons, category, privacy answers, worldwide', () => {
  const pi = manifest.publishingInformation;
  assert.equal(manifest.manifestVersion, '1.0');
  assert.equal(pi.category, 'STREAMING_SERVICE');
  assert.equal(pi.isAvailableWorldwide, true);
  assert.deepEqual(pi.distributionCountries, []);
  assert.ok(pi.testingInstructions.length > 100 && pi.testingInstructions.length <= 4000);
  for (const [locale, info] of Object.entries(pi.locales)) {
    assert.equal(info.name, 'radioko');
    assert.ok(info.summary.length > 20 && info.summary.length <= 160, `${locale}: summary ${info.summary.length}`);
    assert.ok(info.description.length > 200 && info.description.length <= 4000, `${locale}: description ${info.description.length}`);
    assert.ok(info.keywords.length >= 3 && info.keywords.length <= 30);
    for (const k of info.keywords) assert.ok(k.length <= 50);
    assert.equal(info.smallIconUri, 'file://assets/images/small-icon.png');
    assert.equal(info.largeIconUri, 'file://assets/images/large-icon.png');
    assert.equal(info.updatesDescription, undefined, 'no "what\'s new" on a first version');
    // the description's sample phrases are the store's example phrases' requests
    for (const p of info.examplePhrases.slice(1)) assert.ok(info.description.includes(p.replace(/^Alexa, |^أليكسا، |^アレクサ、/, '')) || info.description.includes(p), `${locale}: "${p}" not in the description`);
    for (const s of [info.summary, info.description, ...info.keywords]) assert.ok(!DASHES.test(s), `${locale}: an en or em dash`);
    // no outbound link but radioko.com
    for (const u of info.description.match(/\b[a-z0-9-]+\.(?:com|org|net|info)\b/g) || []) assert.equal(u, 'radioko.com');
  }
  const pc = manifest.privacyAndCompliance;
  assert.deepEqual([pc.allowsPurchases, pc.usesPersonalInfo, pc.isChildDirected, pc.isExportCompliant, pc.containsAds], [false, false, false, true, false]);
  for (const [locale, p] of Object.entries(pc.locales)) {
    assert.match(p.privacyPolicyUrl, /^https:\/\/radioko\.com\/privacy\/([a-z]{2}\/)?$/, locale);
    assert.match(p.termsOfUseUrl, /^https:\/\/radioko\.com\/terms\/([a-z]{2}\/)?$/, locale);
  }
  assert.deepEqual(manifest.apis.custom.interfaces, [{type: 'AUDIO_PLAYER'}]);
  assert.equal(manifest.apis.custom.endpoint, undefined, 'an Alexa-hosted skill gets its endpoint from the import');
});

test('icons: 108 and 512 px PNG with transparency', () => {
  for (const [f, size] of [['small-icon.png', 108], ['large-icon.png', 512]]) {
    const b = fs.readFileSync(path.join(PKG, 'assets', 'images', f));
    assert.equal(b.toString('latin1', 1, 4), 'PNG');
    assert.equal(b.readUInt32BE(16), size);
    assert.equal(b.readUInt32BE(20), size);
    assert.equal(b[25], 6, `${f}: RGBA`);
  }
});

test('the code contacts only radioko.com (no play reported to Radio Browser), and runs on Node.js 16', () => {
  const dir = path.join(ROOT, 'lambda');
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js'))) {
    const src = fs.readFileSync(path.join(dir, f), 'utf8');
    for (const u of src.match(/https?:\/\/[^\s'"`)]+/g) || []) {
      const host = new URL(u.replace(/\$\{.*$/, '')).host;
      assert.ok(['radioko.com', 'relay.radioko-relay.workers.dev'].includes(host), `${f}: ${u}`);
    }
    // APIs newer than Node 16 (Alexa-hosted skills' runtime)
    for (const re of [/\bfetch\(/, /structuredClone/, /\.findLast(Index)?\(/, /AbortSignal\.timeout/, /\.toSorted\(/, /Object\.groupBy/, /\.at\(-/]) assert.ok(!re.test(src), `${f}: ${re}`);
    assert.ok(!/^import |^export /m.test(src), `${f}: CommonJS only`);
    if (f !== 'search.js') assert.ok(!DASHES.test(src), `${f}: an en or em dash (K60)`);
    assert.ok(!/console\.log\(/.test(src), `${f}: console.log (nothing about a request is logged)`);
  }
});

test('our own text: the keyboard hyphen (K60), every language complete, no Turkish locale', () => {
  for (const [lang, table] of Object.entries(T)) {
    assert.deepEqual(Object.keys(table).sort(), Object.keys(T.en).sort(), lang);
    for (const [k, s] of Object.entries(table)) assert.ok(!DASHES.test(s), `${lang}.${k}`);
  }
  for (const L of Object.values(LISTING)) for (const s of [L.summary, L.description, ...L.keywords]) assert.ok(!DASHES.test(s));
  assert.ok(!DASHES.test(TESTING));
  for (const p of Object.values(EXAMPLES).flat()) assert.ok(!DASHES.test(p));
  assert.ok(!Object.keys(LOCALES).some((l) => l.startsWith('tr')));
  assert.ok(!Object.values(LOCALES).some((L) => L.home === 'tr' || L.near.includes('tr')));
});
