'use strict';
// A station's streams as Alexa can play them. Alexa's AudioPlayer takes an HTTPS address on port 443 with a trusted
// certificate, in AAC/MP4, MP3, PLS, M3U/M3U8 or HLS (16 to 384 kbps). So: https only (an http station already comes as
// the relay's signed https address, the build's rule); a stream on another port only through its relay copy (`fb`, the
// relay's signed address on 443), else not at all; the measured formats Alexa does not decode (Ogg, Opus, FLAC, xHE-AAC,
// AC-3) left out; the formats it surely plays first, in the site's order, then the ones not measured.

const RELAY = /\/s\/[A-Za-z0-9_-]{8,4000}\.[A-Za-z0-9_-]{43}$/;
const PLAYS = new Set(['mp3', 'aac', 'he', 'hev2']);
const NEVER = new Set(['ogg', 'ogg-vorbis', 'ogg-opus', 'ogg-flac', 'opus', 'flac', 'xhe', 'ac3', 'ec3']);

const httpsUrl = (u) => {
  try {
    const x = new URL(u);
    return x.protocol === 'https:' && !x.username && !x.password ? x : null;
  } catch { return null; }
};
const relayed = (u) => typeof u === 'string' && u.startsWith('https://') && RELAY.test(u);

// → [{url, f, hls}] in the order to try; [] when none of the station's streams can play on Alexa.
const alexaStreams = (st) => {
  if (!st || typeof st !== 'object') return [];
  const sure = [];
  const maybe = [];
  const seen = new Set();
  for (const c of [st, ...(Array.isArray(st.alts) ? st.alts : [])]) {
    if (!c || typeof c.stream !== 'string') continue;
    const f = typeof c.f === 'string' ? c.f : '';
    if (NEVER.has(f)) continue;
    const u = httpsUrl(c.stream);
    if (!u) continue;
    let url = u.href;
    // port 443 only: another port through the relay's copy
    if (u.port && u.port !== '443') {
      if (!relayed(c.fb)) continue;
      url = c.fb;
    }
    if (seen.has(url)) continue;
    seen.add(url);
    (PLAYS.has(f) || c.hls ? sure : maybe).push({url, f, hls: c.hls ? 1 : 0});
  }
  return [...sure, ...maybe];
};

module.exports = {alexaStreams, relayed};
