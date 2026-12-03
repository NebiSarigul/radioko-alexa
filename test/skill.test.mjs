// The skill's handler with request envelopes as Alexa sends them, against the fixtures (LIVE=1: the live radioko.com).
//   node --test alexa/test/
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {makeSkill, play, intent, event, envelope, speech, playOf, parseToken, makeToken, spokenName, LOCALES, tiersOf, alexaStreams, variants, FIX, LIVE} from './helpers.mjs';

const QUESTION = /[?？؟]$/u;
// What every response with a Play directive must be: REPLACE_ALL from 0, an https address on 443, a token the skill
// reads back, the metadata with JPEG/PNG art on radioko.com.
const checkPlay = (r, {speak = true} = {}) => {
  const d = playOf(r);
  assert.ok(d, `no Play directive: ${JSON.stringify(r.response)}`);
  assert.equal(d.playBehavior, 'REPLACE_ALL');
  const s = d.audioItem.stream;
  assert.equal(s.offsetInMilliseconds, 0);
  assert.equal(s.expectedPreviousToken, undefined);
  const u = new URL(s.url);
  assert.equal(u.protocol, 'https:');
  assert.ok(u.port === '' || u.port === '443', `port ${u.port}`);
  assert.ok(s.token.length <= 1024);
  const tok = parseToken(s.token);
  assert.ok(tok, `token ${s.token}`);
  const md = d.audioItem.metadata;
  assert.ok(md.title && md.subtitle === 'radioko');
  for (const img of [md.art, md.backgroundImage]) assert.match(img.sources[0].url, /^https:\/\/radioko\.com\/.+\.(png|jpe?g)$/);
  assert.equal(r.response.shouldEndSession, true);
  if (speak) assert.ok(speech(r));
  return {d, tok};
};
const checkAsk = (r) => {
  assert.equal(r.response.shouldEndSession, false);
  assert.match(speech(r), QUESTION);
  assert.ok(r.response.reprompt && r.response.reprompt.outputSpeech.text);
  assert.equal(r.response.directives, undefined);
};
// A response to an AudioPlayer or PlaybackController event: directives only.
const checkEventResponse = (r) => {
  assert.equal(r.version, '1.0');
  for (const k of ['outputSpeech', 'card', 'reprompt', 'shouldEndSession']) assert.equal(r.response[k], undefined, `${k} in an event's response`);
};

test('launch: every locale welcomes and asks, with a reprompt', async () => {
  const {skill} = makeSkill();
  for (const locale of Object.keys(LOCALES)) {
    const r = await skill(envelope(locale, {type: 'LaunchRequest'}));
    checkAsk(r);
    assert.ok(speech(r).includes(LOCALES[locale].ex[0]), `${locale}: the welcome names its example station`);
  }
});

test("each locale's example stations (store phrases, prompts) are found at home and play", async () => {
  const {skill} = makeSkill();
  for (const [locale, L] of Object.entries(LOCALES)) {
    for (const q of [...L.ex, ...(L.genre ? [L.genre] : [])]) {
      const r = await skill(play(locale, q));
      const {tok} = checkPlay(r);
      assert.equal(tok.slug.slice(0, 2), L.home, `${locale} "${q}" → ${tok.slug}`);
    }
  }
});

// What speech recognition writes for a station → the station.
const SPOKEN = [
  ['en-US', 'k. e. x. p.', 'us/kexp'],
  ['en-US', 'kexp', 'us/kexp'],
  ['en-US', 'kay e x p', 'us/kexp'],
  ['en-US', 'ninety three point nine', 'us/wnyc-fm'],
  ['en-US', 'the w. n. y. c. station please', 'us/wnyc-fm'],
  ['en-US', 'b. b. c. radio one', 'uk/bbc-radio-one'], // not at home: the next tier
  ['en-GB', 'radio one', 'uk/bbc-radio-one'],
  ['en-GB', 'radio x', 'uk/radio-x-2'],
  ['de-DE', 'eins live', 'de/1live'],
  ['de-DE', 'swr drei', 'de/swr3'],
  ['de-DE', 'bayern drei', 'de/bayern-3'],
  ['de-DE', 'radio eins', 'de/radioeins-2'],
  ['de-DE', 'sunshine life', 'de/sunshine-live-11'], // misheard: the fuzzy pass
  ['it-IT', 'r. t. l. centodue punto cinque', 'it/rtl-102-5'],
  ['pt-BR', 'kiss efe eme', 'br/kiss-fm-sao-paulo'],
  ['hi-IN', 'radio मिर्ची', 'in/radio-mirchi-hindi'],
  ['hi-IN', 'बिग एफएम', 'in/big-92-7-fm'],
  ['ja-JP', 'エフエム世田谷', 'jp/fm-世田谷'],
  ['ar-SA', 'ام بي سي اف ام', 'sa/mbc-fm'],
  ['ar-SA', 'روتانا اف ام', 'sa/rotana-fm'],
];
test('spoken forms: spelled letters, number words, other scripts, misheard names', async () => {
  const {skill} = makeSkill();
  for (const [locale, q, slug] of SPOKEN) {
    const r = await skill(play(locale, q));
    const d = playOf(r);
    assert.ok(d, `${locale} "${q}": ${speech(r)}`);
    if (!LIVE) assert.equal(parseToken(d.audioItem.stream.token).slug, slug, `${locale} "${q}"`);
  }
});

test('number words become frequencies in each language', () => {
  const cases = [['en', 'ninety three point nine', '93.9'], ['en', 'one oh one point one', '101.1'], ['en', 'ten ten wins', '1010 wins'], ['en', 'one hundred and one point five', '101.5'],
    ['de', 'dreiundneunzig komma neun', '93.9'], ['de', 'einhundertvier komma sechs', '104.6'], ['fr', 'quatre-vingt-treize virgule neuf', '93.9'], ['fr', 'quatre vingt dix neuf', '99'],
    ['fr', 'soixante dix sept', '77'], ['es', 'noventa y tres punto nueve', '93.9'], ['es', 'ciento uno punto uno', '101.1'], ['it', 'novantatré virgola nove', '93.9'], ['it', 'centouno', '101'],
    ['pt', 'noventa e três ponto nove', '93.9'], ['nl', 'drieënnegentig komma negen', '93.9'], ['ja', '九十三点九', '93.9'], ['ar', '٩٣٫٩', '93.9']];
  for (const [lang, q, want] of cases) assert.ok(variants(q, lang).includes(want), `${lang} "${q}" → ${JSON.stringify(variants(q, lang))}`);
  // an article stays a word
  assert.deepEqual(variants('un', 'fr'), ['un']);
});

test('nothing found, nothing asked, a command said as a station name', async () => {
  const {skill} = makeSkill();
  let r = await skill(play('en-US', 'xyzzy plugh'));
  checkAsk(r);
  assert.match(speech(r), /couldn't find xyzzy plugh/);
  r = await skill(intent('de-DE', 'PlayStationIntent', {}));
  checkAsk(r);
  r = await skill(intent('en-US', 'StationNameIntent', {station: 'stop'}, {player: {token: makeToken('us/kexp', 0, 0), playerActivity: 'PLAYING', offsetInMilliseconds: 0}}));
  assert.deepEqual(r.response.directives, [{type: 'AudioPlayer.Stop'}]);
  r = await skill(intent('fr-FR', 'StationNameIntent', {station: 'aide'}));
  checkAsk(r);
  r = await skill(intent('en-US', 'StationNameIntent', {station: 'KEXP'}));
  checkPlay(r);
});

test('a device without AudioPlayer is told so, and gets no directive', async () => {
  const {skill} = makeSkill();
  const r = await skill(play('en-US', 'kexp', {audio: false}));
  assert.equal(r.response.directives, undefined);
  assert.equal(r.response.shouldEndSession, true);
  assert.match(speech(r), /can't play them/);
});

test('AudioPlayer events: report a play to no one, rejoin a dropped stream, fall back to the next stream', async () => {
  const {skill, asked} = makeSkill();
  const kexp = playOf(await skill(play('en-US', 'kexp')));
  const tok = kexp.audioItem.stream.token;
  // started: an empty answer and no request at all (no play is reported to Radio Browser since 29 Nov 2026), also for a
  // token from before then, which still carries the station's uuid
  const before = asked.length;
  let r = await skill(event('en-US', 'AudioPlayer.PlaybackStarted', {token: tok, offsetInMilliseconds: 0}));
  checkEventResponse(r);
  assert.deepEqual(r.response, {});
  r = await skill(event('en-US', 'AudioPlayer.PlaybackStarted', {token: 'rk1|0|0|42c0308b-908d-4243-92e5-05d658ecb781|us/kexp'}));
  assert.deepEqual(r.response, {});
  assert.deepEqual(asked.slice(before), []);
  // nearly finished: the same stream enqueued after the current one; not past the limit
  r = await skill(event('en-US', 'AudioPlayer.PlaybackNearlyFinished', {token: tok}));
  checkEventResponse(r);
  const q = r.response.directives[0];
  assert.equal(q.playBehavior, 'ENQUEUE');
  assert.equal(q.audioItem.stream.expectedPreviousToken, tok);
  assert.equal(q.audioItem.stream.url, kexp.audioItem.stream.url);
  assert.equal(parseToken(q.audioItem.stream.token).n, 1);
  r = await skill(event('en-US', 'AudioPlayer.PlaybackNearlyFinished', {token: makeToken('us/kexp', 0, 10)}));
  assert.deepEqual(r.response, {});
  // failed: KEXP's other stream (its mp3 alternative), then nothing more
  r = await skill(event('en-US', 'AudioPlayer.PlaybackFailed', {token: tok, error: {type: 'MEDIA_ERROR_UNKNOWN', message: 'x'}, currentPlaybackState: {}}));
  checkEventResponse(r);
  const f = r.response.directives[0];
  assert.equal(f.playBehavior, 'REPLACE_ALL');
  assert.notEqual(f.audioItem.stream.url, kexp.audioItem.stream.url);
  assert.equal(parseToken(f.audioItem.stream.token).i, 1);
  r = await skill(event('en-US', 'AudioPlayer.PlaybackFailed', {token: f.audioItem.stream.token, error: {type: 'MEDIA_ERROR_UNKNOWN'}}));
  assert.deepEqual(r.response, {});
  // stopped, finished: an empty answer
  for (const type of ['AudioPlayer.PlaybackStopped', 'AudioPlayer.PlaybackFinished']) assert.deepEqual(await skill(event('en-US', type, {token: tok})), {version: '1.0', response: {}});
});

test("PlaybackController: the device's buttons get directives only", async () => {
  const {skill} = makeSkill();
  const player = {token: makeToken('de/swr3', 0, 0), playerActivity: 'STOPPED', offsetInMilliseconds: 0};
  let r = await skill(event('de-DE', 'PlaybackController.PauseCommandIssued', {}, {player}));
  checkEventResponse(r);
  assert.deepEqual(r.response.directives, [{type: 'AudioPlayer.Stop'}]);
  r = await skill(event('de-DE', 'PlaybackController.PlayCommandIssued', {}, {player}));
  checkEventResponse(r);
  assert.equal(parseToken(playOf(r).audioItem.stream.token).slug, 'de/swr3');
  r = await skill(event('de-DE', 'PlaybackController.NextCommandIssued', {}, {player}));
  checkEventResponse(r);
  const next = parseToken(playOf(r).audioItem.stream.token).slug;
  assert.notEqual(next, 'de/swr3');
  assert.ok(next.startsWith('de/'));
  r = await skill(event('de-DE', 'PlaybackController.PreviousCommandIssued', {}, {player: {...player, token: makeToken(next, 0, 0)}}));
  assert.equal(parseToken(playOf(r).audioItem.stream.token).slug, 'de/swr3');
  // nothing played before: nothing to do
  r = await skill(event('de-DE', 'PlaybackController.PlayCommandIssued', {}));
  assert.deepEqual(r.response, {});
});

test('built-in intents: pause, resume, stop, cancel, next, previous, loop, shuffle, repeat, start over, help, fallback', async () => {
  const {skill} = makeSkill();
  const player = {token: makeToken('fr/fip', 0, 0), playerActivity: 'PLAYING', offsetInMilliseconds: 0};
  const opts = {player};
  let r = await skill(intent('fr-FR', 'AMAZON.PauseIntent', {}, opts));
  assert.deepEqual(r.response, {directives: [{type: 'AudioPlayer.Stop'}], shouldEndSession: true});
  r = await skill(intent('fr-FR', 'AMAZON.ResumeIntent', {}, {player: {...player, playerActivity: 'STOPPED'}}));
  checkPlay(r, {speak: false});
  r = await skill(intent('fr-FR', 'AMAZON.ResumeIntent', {}));
  checkAsk(r);
  for (const name of ['AMAZON.StopIntent', 'AMAZON.CancelIntent', 'AMAZON.NavigateHomeIntent']) {
    r = await skill(intent('fr-FR', name, {}, opts));
    assert.deepEqual(r.response.directives, [{type: 'AudioPlayer.Stop'}]);
    assert.equal(r.response.shouldEndSession, true);
    // in a conversation (nothing playing): a goodbye
    r = await skill(intent('fr-FR', name, {}));
    assert.equal(speech(r), 'Au revoir.');
  }
  for (const name of ['AMAZON.NextIntent', 'AMAZON.PreviousIntent']) {
    r = await skill(intent('fr-FR', name, {}, opts));
    const {tok} = checkPlay(r);
    assert.ok(tok.slug.startsWith('fr/') && tok.slug !== 'fr/fip');
  }
  r = await skill(intent('fr-FR', 'AMAZON.NextIntent', {}));
  checkAsk(r);
  for (const name of ['AMAZON.LoopOnIntent', 'AMAZON.LoopOffIntent', 'AMAZON.ShuffleOnIntent', 'AMAZON.ShuffleOffIntent']) {
    r = await skill(intent('fr-FR', name, {}, opts));
    assert.equal(r.response.shouldEndSession, true);
    assert.equal(r.response.directives, undefined);
    assert.match(speech(r), /radio en direct/);
  }
  for (const name of ['AMAZON.RepeatIntent', 'NowPlayingIntent']) {
    r = await skill(intent('fr-FR', name, {}, opts));
    assert.equal(speech(r), 'Vous écoutez FIP.');
  }
  r = await skill(intent('fr-FR', 'AMAZON.StartOverIntent', {}, opts));
  assert.equal(parseToken(checkPlay(r).d.audioItem.stream.token).slug, 'fr/fip');
  for (const locale of Object.keys(LOCALES)) {
    for (const name of ['AMAZON.HelpIntent', 'AMAZON.FallbackIntent', 'SomeUnknownIntent']) checkAsk(await skill(intent(locale, name, {})));
  }
});

test('session end, exceptions, unknown requests and a network failure', async () => {
  const {skill, logs} = makeSkill();
  assert.deepEqual(await skill(event('en-US', 'SessionEndedRequest', {reason: 'USER_INITIATED'})), {version: '1.0', response: {}});
  assert.deepEqual(await skill(event('en-US', 'System.ExceptionEncountered', {error: {type: 'INVALID_RESPONSE', message: 'x'}, cause: {requestId: 'r'}})), {version: '1.0', response: {}});
  assert.deepEqual(await skill(event('en-US', 'Something.New', {})), {version: '1.0', response: {}});
  assert.ok(logs.some((l) => l.includes('INVALID_RESPONSE')));
  // no identifier of a listener in any log line
  assert.ok(logs.every((l) => !/amzn1\./.test(l)));
  const down = makeSkill({fail: true});
  const r = await down.skill(play('en-US', 'kexp'));
  assert.equal(r.response.shouldEndSession, false);
  assert.match(speech(r), /couldn't find/);
  const ev = await down.skill(event('en-US', 'AudioPlayer.PlaybackFailed', {token: makeToken('us/kexp', 0, 0)}));
  assert.deepEqual(ev.response, {});
});

test('the full lists when the build writes them; else the search index, completed from the station page', {skip: LIVE}, async () => {
  const withAll = makeSkill({all: ['us']});
  await withAll.skill(play('en-US', 'kexp'));
  assert.ok(withAll.asked.some((u) => u.endsWith('/ext/all/us.json')));
  assert.ok(!withAll.asked.some((u) => u.endsWith('/ext/us.json')), 'the top list is not needed when the full one is there');
  const stub = JSON.parse(fs.readFileSync(path.join(FIX, 'pages', 'stub.json'), 'utf8'));
  const {skill, asked} = makeSkill();
  const r = await skill(play('ja-JP', stub.name));
  const {tok} = checkPlay(r);
  assert.equal(tok.slug, stub.slug);
  assert.ok(asked.some((u) => u.endsWith('/jp/search.json')));
  assert.ok(asked.some((u) => u.includes(encodeURI(stub.slug))));
});

test('streams: https on 443 only (another port through its relay copy), formats Alexa plays, the site order', () => {
  const relay = 'https://relay.radioko-relay.workers.dev/s/aHR0cHM6Ly94LmV4YW1wbGU6ODAwMC9h.' + 'A'.repeat(43);
  const st = {slug: 'xx/a', name: 'A', stream: 'https://x.example:8000/a', f: 'mp3', fb: relay, alts: [
    {stream: 'https://y.example/b.ogg', f: 'ogg-vorbis'}, {stream: 'http://z.example/c', f: 'mp3'}, {stream: 'https://w.example:8443/d', f: 'aac'},
    {stream: 'https://v.example/e', f: 'mp2'}, {stream: 'https://u.example/f.aac', f: 'aac'}, {stream: 'https://t.example/live.m3u8', hls: 1}]};
  assert.deepEqual(alexaStreams(st).map((s) => s.url), [relay, 'https://u.example/f.aac', 'https://t.example/live.m3u8', 'https://v.example/e']);
  assert.deepEqual(alexaStreams({slug: 'xx/b', name: 'B', stream: 'https://q.example/a.opus', f: 'ogg-opus'}), []);
});

test('tokens and spoken names', () => {
  const t = makeToken('jp/fm-世田谷', 1, 2);
  assert.equal(t, 'rk1|1|2||jp/fm-世田谷');
  assert.deepEqual(parseToken(t), {i: 1, n: 2, slug: 'jp/fm-世田谷'});
  // (a token from before 29 Nov 2026, with the uuid a play was reported to Radio Browser under, still parses)
  assert.deepEqual(parseToken('rk1|1|2|42c0308b-908d-4243-92e5-05d658ecb781|jp/fm-世田谷'), {i: 1, n: 2, slug: 'jp/fm-世田谷'});
  assert.equal(parseToken('something else'), null);
  assert.equal(makeToken('us/' + 'a'.repeat(120), 99, 999).length < 1024, true);
  assert.equal(spokenName('WDCB 90.9 "Jazz & Blues" Chicago, IL'), 'WDCB 90.9 Jazz & Blues Chicago, IL');
  assert.equal(spokenName('W Radio Ciudad de México (XEW-AM 900 kHz, XEW-FM 96.9…'), 'W Radio Ciudad de México');
  assert.equal(spokenName('Radio Marca (radio-marca-2)'), 'Radio Marca');
});

test('tiers: home first, never Turkey', () => {
  for (const locale of Object.keys(LOCALES)) {
    const tiers = tiersOf(locale);
    assert.deepEqual(tiers[0], [LOCALES[locale].home]);
    const all = tiers.flat();
    assert.equal(new Set(all).size, all.length);
    assert.ok(!all.includes('tr'));
  }
  assert.ok(!Object.keys(LOCALES).some((l) => /^tr|TR$/.test(l)));
});
