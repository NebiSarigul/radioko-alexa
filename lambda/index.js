'use strict';
// radioko for Alexa: "Alexa, ask Radioko to play KEXP" plays the station's own live stream. An Alexa-hosted skill's
// Lambda handler (Node.js 16, CommonJS, no dependencies): a request envelope in, a response envelope out.
//
// What it contacts: radioko.com (the station lists, data.js), the stations' streams (the device plays them, not this
// code), and Radio Browser's click counter when a station of its directory starts (its terms ask directories to count a
// play; a station of our own registry has a version-7 id Radio Browser does not know: no click). It keeps nothing about
// the listener: what plays now travels in the AudioPlayer token Alexa hands back, and the logs carry no identifier.
const https = require('https');
const {LOCALES, localeOf, tiersOf} = require('./locales');
const {t} = require('./i18n');
const {createStore, edition, fromPage, UA, ORIGIN} = require('./data');
const {find, prepare} = require('./match');
const {alexaStreams} = require('./streams');

const ART = `${ORIGIN}/app/icon-512.png`;
const BACKGROUND = `${ORIGIN}/og.png`;
const RB_CLICK = 'https://all.api.radio-browser.info/json/url/';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const BUDGET_MS = 6000; // Alexa waits 8 s for an answer
// A station name alone is a catch-all utterance ("{station}"): a word that is a command there is that command, not a
// station called "Stop".
const CONTROL = {
  en: {stop: ['stop', 'cancel', 'exit', 'quit', 'never mind', 'nevermind', 'shut up', 'goodbye', 'bye', 'no', 'nothing', 'enough', 'turn off'], help: ['help', 'help me', 'what can i say', 'what can i do'], pause: ['pause'], resume: ['resume', 'continue', 'unpause'], next: ['next', 'skip', 'next station'], previous: ['previous', 'go back', 'previous station']},
  de: {stop: ['stopp', 'stop', 'abbrechen', 'beenden', 'ende', 'tschüss', 'nein', 'nichts', 'aus', 'schluss', 'halt'], help: ['hilfe', 'hilf mir', 'was kann ich sagen'], pause: ['pause', 'pausieren'], resume: ['fortsetzen', 'weiterspielen'], next: ['weiter', 'nächster', 'nächster sender', 'nächste'], previous: ['zurück', 'vorheriger', 'vorheriger sender']},
  fr: {stop: ['stop', 'arrête', 'arrêter', 'annule', 'annuler', 'au revoir', 'non', 'rien', 'quitter', 'tais-toi'], help: ['aide', 'aide-moi'], pause: ['pause'], resume: ['reprends', 'reprendre', 'continue'], next: ['suivant', 'suivante', 'station suivante'], previous: ['précédent', 'précédente', 'retour']},
  es: {stop: ['para', 'parar', 'detente', 'cancela', 'cancelar', 'adiós', 'no', 'nada', 'salir', 'apaga', 'basta'], help: ['ayuda', 'ayúdame'], pause: ['pausa', 'pausar'], resume: ['continúa', 'continuar', 'reanuda'], next: ['siguiente', 'la siguiente'], previous: ['anterior', 'la anterior', 'atrás']},
  it: {stop: ['stop', 'basta', 'ferma', 'fermati', 'annulla', 'ciao', 'no', 'niente', 'esci', 'spegni'], help: ['aiuto', 'aiutami'], pause: ['pausa'], resume: ['riprendi', 'continua'], next: ['avanti', 'prossima', 'successiva'], previous: ['indietro', 'precedente']},
  pt: {stop: ['pare', 'parar', 'para', 'cancelar', 'cancela', 'tchau', 'não', 'nada', 'sair', 'desligar'], help: ['ajuda', 'me ajuda'], pause: ['pausa', 'pausar'], resume: ['continuar', 'continua', 'retomar'], next: ['próxima', 'próximo', 'seguinte'], previous: ['anterior', 'voltar']},
  nl: {stop: ['stop', 'stoppen', 'annuleer', 'annuleren', 'doei', 'nee', 'niets', 'uit', 'klaar'], help: ['help', 'hulp'], pause: ['pauze', 'pauzeer'], resume: ['hervat', 'verder'], next: ['volgende'], previous: ['vorige', 'terug']},
  ja: {stop: ['ストップ', '止めて', 'とめて', '停止', 'キャンセル', '終了', '終わり', 'おしまい', 'いいえ', 'やめて'], help: ['ヘルプ', '助けて'], pause: ['一時停止', 'ポーズ'], resume: ['再開', '続けて'], next: ['次', '次の局'], previous: ['前', '前の局']},
  hi: {stop: ['बंद करो', 'रुको', 'बंद', 'स्टॉप', 'stop', 'नहीं', 'बस'], help: ['मदद', 'help', 'सहायता'], pause: ['पॉज़', 'पॉज', 'रोको'], resume: ['फिर से चलाओ', 'जारी रखो'], next: ['अगला', 'next'], previous: ['पिछला']},
  ar: {stop: ['إيقاف', 'توقف', 'أوقفي', 'وقفي', 'خروج', 'لا', 'إلغاء', 'مع السلامة'], help: ['مساعدة', 'ساعديني'], pause: ['إيقاف مؤقت'], resume: ['استئناف', 'كملي'], next: ['التالي', 'المحطة التالية'], previous: ['السابق', 'المحطة السابقة']},
};
const AS_INTENT = {stop: 'AMAZON.StopIntent', help: 'AMAZON.HelpIntent', pause: 'AMAZON.PauseIntent', resume: 'AMAZON.ResumeIntent', next: 'AMAZON.NextIntent', previous: 'AMAZON.PreviousIntent'};
const plain = (s) => String(s || '').normalize('NFKC').toLowerCase().replace(/[.!?。！？،]+$/u, '').replace(/\s+/g, ' ').trim();
const controlOf = (lang, said) => {
  const x = plain(said);
  const c = CONTROL[lang] || CONTROL.en;
  for (const k of Object.keys(c)) if (c[k].some((w) => plain(w) === x)) return AS_INTENT[k];
  return null;
};
const MAX_REQUEUE = 10; // a live stream that ends is joined again, at most this often

// ---- the AudioPlayer token: which station, which of its streams, how often requeued; uuid for Radio Browser's count
const makeToken = (slug, i = 0, n = 0, uuid = '') => `rk1|${i}|${n}|${UUID.test(uuid) ? uuid : ''}|${slug}`;
const parseToken = (tok) => {
  const m = /^rk1\|(\d{1,2})\|(\d{1,3})\|([0-9a-f-]{36})?\|([a-z]{2}\/[\p{L}\p{M}\p{N}-]{1,120})$/u.exec(String(tok || ''));
  return m ? {i: +m[1], n: +m[2], uuid: m[3] || '', slug: m[4]} : null;
};

// ---- responses
const out = (response = {}) => ({version: '1.0', response});
const say = (text) => ({type: 'PlainText', text});
const ask = (text, reprompt) => out({outputSpeech: say(text), reprompt: {outputSpeech: say(reprompt || text)}, shouldEndSession: false});
const tell = (text, directives) => out({outputSpeech: say(text), ...(directives ? {directives} : {}), shouldEndSession: true});
const playDirective = (st, stream, token, behavior = 'REPLACE_ALL', previous) => ({
  type: 'AudioPlayer.Play',
  playBehavior: behavior,
  audioItem: {
    stream: {url: stream.url, token, ...(previous ? {expectedPreviousToken: previous} : {}), offsetInMilliseconds: 0},
    metadata: {title: String(st.name).trim().slice(0, 150), subtitle: 'radioko', art: {sources: [{url: ART}]}, backgroundImage: {sources: [{url: BACKGROUND}]}},
  },
});
const STOP = {type: 'AudioPlayer.Stop'};
// A name as it is spoken: without quotes and what is in brackets ("WDCB 90.9 "Jazz & Blues"" → WDCB 90.9 Jazz & Blues).
const spokenName = (name) => {
  const s = String(name || '').replace(/\s*[([（【][^)\]）】]*(?:[)\]）】]|$)\s*/g, ' ').replace(/["“”„«»]/g, '').replace(/\s+/g, ' ').trim();
  return (s || String(name || '').trim()).replace(/[\s,·:-]+$/, '');
};

const createSkill = ({store = createStore(), click, now = () => Date.now(), log = (m) => console.error(m)} = {}) => {
  const count = click || ((uuid) => new Promise((resolve) => {
    const req = https.get(RB_CLICK + uuid, {headers: {'User-Agent': UA}}, (res) => { res.resume(); res.on('end', resolve); });
    req.setTimeout(2000, () => req.destroy());
    req.on('error', () => resolve());
    req.on('close', resolve);
  }));

  // prepared search rows per edition source (the store keeps the sources a few hours)
  const rowsCache = new WeakMap();
  const rowsOf = (ed) => {
    const key = ed.src[ed.src.length - 1];
    const hit = rowsCache.get(key);
    if (hit && hit.ed === ed.src[0]) return hit.rows;
    const rows = prepare(ed.p, [...ed.list, ...ed.stubs]);
    rowsCache.set(key, {ed: ed.src[0], rows});
    return rows;
  };

  // The station a request names, or null.
  // A find from the search rows alone (a stub: no /ext/all/ file yet) is completed from its page; one that turns out not
  // to play on Alexa is set aside and the search runs again (twice at most).
  const resolve = async (query, locale, t0) => {
    const tiers = tiersOf(locale);
    const aside = new Set();
    let first = null;
    for (let round = 0; round < 3; round++) {
      const hit = await find(query, LOCALES[locale].lang, async (i) => {
        if (i >= tiers.length || (i > 0 && now() - t0 > BUDGET_MS)) return null;
        const eds = await Promise.all(tiers[i].map((p) => edition(store, p, i === 0 ? {full: true, stubs: true} : {}).catch(() => null)));
        return eds.filter(Boolean).flatMap(rowsOf).filter((r) => !aside.has(r.st.slug));
      }, (st) => !!st.stub || alexaStreams(st).length > 0);
      if (!hit) return first;
      let st = hit.row.st;
      if (!st.stub) return st;
      st = (await fromPage(store, st.slug)) || {...st, unplayable: true};
      if (!st.unplayable && alexaStreams(st).length) return st;
      first = first || {...st, unplayable: true};
      aside.add(st.slug);
    }
    return first;
  };

  // A station by its address (a token's): its edition's list, else its page.
  const bySlug = async (slug) => {
    const ed = await edition(store, slug.slice(0, 2), {full: true}).catch(() => null);
    const st = ed && ed.list.find((s) => s.slug === slug);
    return st || fromPage(store, slug);
  };

  // The next or previous station of the same edition that Alexa can play.
  const step = async (slug, dir) => {
    const ed = await edition(store, slug.slice(0, 2), {full: true}).catch(() => null);
    if (!ed || !ed.list.length) return null;
    const len = ed.list.length;
    const at = ed.list.findIndex((s) => s.slug === slug);
    for (let k = 1; k <= Math.min(len, 40); k++) {
      const st = ed.list[(((at < 0 ? (dir > 0 ? -1 : 0) : at) + dir * k) % len + len) % len];
      if (alexaStreams(st).length) return st;
    }
    return null;
  };

  const playResponse = (locale, st, {speak = true} = {}) => {
    const streams = st && !st.unplayable ? alexaStreams(st) : [];
    if (!streams.length) return ask(t(locale, 'cantPlay', {name: spokenName(st && st.name)}), t(locale, 'which', {ex: LOCALES[locale].ex[0]}));
    const d = [playDirective(st, streams[0], makeToken(st.slug, 0, 0, st.uuid))];
    return speak ? tell(t(locale, 'playing', {name: spokenName(st.name)}), d) : out({directives: d, shouldEndSession: true});
  };
  // to an AudioPlayer or PlaybackController event: directives only
  const directiveOnly = (directives) => out(directives && directives.length ? {directives} : {});

  // [what was heard, the slot type's value it resolved to (custom slot types only)]
  const slotText = (slot) => {
    if (!slot) return ['', ''];
    const auth = slot.resolutions && Array.isArray(slot.resolutions.resolutionsPerAuthority) ? slot.resolutions.resolutionsPerAuthority : [];
    const res = auth.find((a) => a && a.status && a.status.code === 'ER_SUCCESS_MATCH' && Array.isArray(a.values) && a.values.length);
    return [typeof slot.value === 'string' ? slot.value.trim() : '', res ? String(res.values[0].value.name || '') : ''];
  };

  const handle = async (env) => {
    const t0 = now();
    const req = (env && env.request) || {};
    const type = req.type || '';
    const locale = localeOf(req.locale);
    const L = LOCALES[locale];
    const ctx = (env && env.context) || {};
    const ap = ctx.AudioPlayer || {};
    const sys = ctx.System || {};
    const canAudio = !!(sys.device && sys.device.supportedInterfaces && sys.device.supportedInterfaces.AudioPlayer);
    const ex = L.ex[0];
    const which = t(locale, 'which', {ex});
    const current = parseToken(ap.token);
    const playing = ap.playerActivity === 'PLAYING';

    if (type === 'LaunchRequest') return ask(t(locale, 'welcome', {ex}), which);
    if (type === 'SessionEndedRequest') {
      if (req.reason === 'ERROR' && req.error) log(`radioko: session ended with ${req.error.type || 'an error'}`);
      return out();
    }
    if (type === 'System.ExceptionEncountered') {
      log(`radioko: exception ${req.error ? req.error.type : ''} ${req.error ? req.error.message : ''}`);
      return out();
    }

    // ---- AudioPlayer events (no speech allowed)
    if (type.startsWith('AudioPlayer.')) {
      const tok = parseToken(req.token);
      if (type === 'AudioPlayer.PlaybackStarted') {
        // One count per press: not for a stream joined again after it ended, not for a second stream of the station.
        if (tok && tok.n === 0 && tok.uuid && tok.uuid[14] !== '7') await count(tok.uuid);
        return out();
      }
      if (type === 'AudioPlayer.PlaybackNearlyFinished') {
        // A live stream that ends (a dropped connection) is joined again.
        if (!tok || tok.n >= MAX_REQUEUE) return out();
        const st = await bySlug(tok.slug);
        const streams = alexaStreams(st);
        const s = streams[tok.i] || streams[0];
        if (!s) return out();
        return directiveOnly([playDirective(st, s, makeToken(st.slug, streams.indexOf(s), tok.n + 1, st.uuid), 'ENQUEUE', req.token)]);
      }
      if (type === 'AudioPlayer.PlaybackFailed') {
        // The next stream of the same station, if it has one.
        if (!tok) return out();
        const st = await bySlug(tok.slug);
        const streams = alexaStreams(st);
        const i = tok.i + 1;
        if (!streams[i]) { log(`radioko: no stream of ${tok.slug} played (${req.error ? req.error.type : 'failed'})`); return out(); }
        return directiveOnly([playDirective(st, streams[i], makeToken(st.slug, i, 0, st.uuid))]);
      }
      return out(); // Finished, Stopped: nothing to do
    }

    // ---- the device's buttons (no speech allowed)
    if (type.startsWith('PlaybackController.')) {
      if (type === 'PlaybackController.PauseCommandIssued') return directiveOnly([STOP]);
      if (!current) return out();
      if (type === 'PlaybackController.PlayCommandIssued') {
        const st = await bySlug(current.slug);
        const streams = alexaStreams(st);
        return directiveOnly(streams.length ? [playDirective(st, streams[0], makeToken(st.slug, 0, 0, st.uuid))] : []);
      }
      if (type === 'PlaybackController.NextCommandIssued' || type === 'PlaybackController.PreviousCommandIssued') {
        const st = await step(current.slug, type === 'PlaybackController.NextCommandIssued' ? 1 : -1);
        const streams = alexaStreams(st);
        return directiveOnly(streams.length ? [playDirective(st, streams[0], makeToken(st.slug, 0, 0, st.uuid))] : []);
      }
      return out();
    }

    if (type !== 'IntentRequest') return out();
    const slots = (req.intent && req.intent.slots) || {};
    let intent = (req.intent && req.intent.name) || '';
    if (intent === 'StationNameIntent') intent = controlOf(L.lang, slots.station && slots.station.value) || intent;
    const needsAudio = ['PlayStationIntent', 'StationNameIntent', 'AMAZON.ResumeIntent', 'AMAZON.NextIntent', 'AMAZON.PreviousIntent', 'AMAZON.StartOverIntent'];
    if (needsAudio.includes(intent) && !canAudio) return tell(t(locale, 'noAudio'));

    switch (intent) {
      case 'PlayStationIntent':
      case 'StationNameIntent': {
        const [said, resolved] = slotText(slots.query || slots.station);
        const q = said || resolved;
        if (!q) return ask(which, which);
        let st = await resolve(q, locale, t0);
        if (!st && resolved && resolved !== said) st = await resolve(resolved, locale, t0);
        if (!st) return ask(t(locale, 'notFound', {q}), which);
        return playResponse(locale, st);
      }
      case 'NowPlayingIntent':
      case 'AMAZON.RepeatIntent': {
        const st = current && (await bySlug(current.slug));
        return st ? tell(t(locale, 'nowPlaying', {name: spokenName(st.name)})) : ask(t(locale, 'nothing'), which);
      }
      case 'AMAZON.ResumeIntent':
      case 'AMAZON.StartOverIntent': {
        const st = current && (await bySlug(current.slug));
        if (!st) return ask(t(locale, 'nothing'), which);
        return playResponse(locale, st, {speak: intent === 'AMAZON.StartOverIntent'});
      }
      case 'AMAZON.NextIntent':
      case 'AMAZON.PreviousIntent': {
        if (!current) return ask(t(locale, 'nothing'), which);
        const st = await step(current.slug, intent === 'AMAZON.NextIntent' ? 1 : -1);
        return st ? playResponse(locale, st) : tell(t(locale, 'live'));
      }
      case 'AMAZON.PauseIntent':
        return out({...(canAudio ? {directives: [STOP]} : {}), shouldEndSession: true});
      case 'AMAZON.StopIntent':
      case 'AMAZON.CancelIntent':
      case 'AMAZON.NavigateHomeIntent':
        return out({...(playing ? {} : {outputSpeech: say(t(locale, 'goodbye'))}), ...(canAudio ? {directives: [STOP]} : {}), shouldEndSession: true});
      case 'AMAZON.HelpIntent':
        return ask(t(locale, 'help', {ex, genre: L.genre}), which);
      case 'AMAZON.LoopOnIntent':
      case 'AMAZON.LoopOffIntent':
      case 'AMAZON.ShuffleOnIntent':
      case 'AMAZON.ShuffleOffIntent':
        return current ? tell(t(locale, 'live')) : ask(`${t(locale, 'live')} ${which}`, which);
      case 'AMAZON.FallbackIntent':
      default:
        return ask(t(locale, 'fallback', {ex}), which);
    }
  };

  return async (env) => {
    try {
      return await handle(env);
    } catch (e) {
      const type = env && env.request && env.request.type;
      log(`radioko: ${type || 'request'} failed: ${e && e.message}`);
      if (type === 'LaunchRequest' || type === 'IntentRequest') {
        const locale = localeOf(env.request.locale);
        return tell(t(locale, 'error'));
      }
      return out();
    }
  };
};

const skill = createSkill();
exports.handler = async (event) => skill(event);
exports.createSkill = createSkill;
exports.makeToken = makeToken;
exports.parseToken = parseToken;
exports.spokenName = spokenName;
