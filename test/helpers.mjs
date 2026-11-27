// Shared by the tests: the skill wired to a stand-in for radioko.com (the fixtures, or with LIVE=1 the live site),
// request envelopes as Alexa sends them, and a response's shape.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const FIX = path.join(here, 'fixtures');
export const LAMBDA = path.join(here, '..', 'lambda');
const require = createRequire(import.meta.url);
export const {createSkill, parseToken, makeToken, spokenName} = require('../lambda/index.js');
export const {createStore, httpGet} = require('../lambda/data.js');
export const {LOCALES, tiersOf} = require('../lambda/locales.js');
export const {alexaStreams} = require('../lambda/streams.js');
export const {variants} = require('../lambda/spoken.js');
export const LIVE = process.env.LIVE === '1';

// radioko.com as the fixtures hold it. opts.all: editions also served as /ext/all/<p>.json; opts.fail: every request fails.
export const fixtureGet = (opts = {}) => {
  const asked = [];
  const get = async (url) => {
    asked.push(url);
    if (opts.fail) throw new Error('network down');
    const u = new URL(url);
    if (u.origin !== 'https://radioko.com') throw new Error(`asked a host other than radioko.com: ${url}`);
    let m;
    let file = null;
    if ((m = /^\/ext\/all\/([a-z]{2})\.json$/.exec(u.pathname))) file = opts.all && opts.all.includes(m[1]) ? path.join(FIX, 'ext', `${m[1]}.json`) : null;
    else if ((m = /^\/ext\/([a-z]{2})\.json$/.exec(u.pathname))) file = path.join(FIX, 'ext', `${m[1]}.json`);
    else if ((m = /^\/([a-z]{2})\/search\.json$/.exec(u.pathname))) file = path.join(FIX, 'search', `${m[1]}.json`);
    else file = path.join(FIX, 'pages', `${encodeURIComponent(decodeURI(u.pathname.replace(/^\/|\/$/g, '')))}.html`);
    if (file && fs.existsSync(file)) return {status: 200, body: fs.readFileSync(file, 'utf8')};
    return {status: 404, body: 'not found'};
  };
  return {get, asked};
};

export const makeSkill = (opts = {}) => {
  const fx = fixtureGet(opts);
  const clicks = [];
  const logs = [];
  const get = LIVE && !opts.fail ? async (url) => { fx.asked.push(url); if (!url.startsWith('https://radioko.com/')) throw new Error(url); return httpGet(url, 8000); } : fx.get;
  const skill = createSkill({store: createStore({get}), click: async (uuid) => { clicks.push(uuid); }, log: (m) => logs.push(m)});
  return {skill, clicks, logs, asked: fx.asked};
};

const SYSTEM = (audio = true) => ({application: {applicationId: 'amzn1.ask.skill.test'}, user: {userId: 'amzn1.ask.account.test'}, device: {deviceId: 'amzn1.ask.device.test', supportedInterfaces: audio ? {AudioPlayer: {}} : {}}});
export const envelope = (locale, request, {audio = true, player, session = true} = {}) => ({
  version: '1.0',
  ...(session ? {session: {new: true, sessionId: 'amzn1.echo-api.session.test', application: {applicationId: 'amzn1.ask.skill.test'}, user: {userId: 'amzn1.ask.account.test'}}} : {}),
  context: {System: SYSTEM(audio), ...(player ? {AudioPlayer: player} : {})},
  request: {requestId: 'amzn1.echo-api.request.test', timestamp: '2026-11-28T06:00:00Z', locale, ...request},
});
export const intent = (locale, name, slots = {}, opts) => envelope(locale, {type: 'IntentRequest', intent: {name, confirmationStatus: 'NONE', slots: Object.fromEntries(Object.entries(slots).map(([k, v]) => [k, {name: k, value: v, confirmationStatus: 'NONE'}]))}}, opts);
export const play = (locale, q, opts) => intent(locale, 'PlayStationIntent', {query: q}, opts);
export const event = (locale, type, extra = {}, opts = {}) => envelope(locale, {type, ...extra}, {session: false, ...opts});

export const speech = (r) => r.response.outputSpeech && r.response.outputSpeech.text;
export const playOf = (r) => (r.response.directives || []).find((d) => d.type === 'AudioPlayer.Play');
