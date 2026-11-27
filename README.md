# radioko for Alexa

"Alexa, ask Radioko to play KEXP" plays the station's own live stream. An Alexa-hosted custom skill (Node.js, hosted by
Amazon, no AWS account, no cost) in 17 locales, laid out so the developer console's **Import skill** takes it from a public
Git repository. Nothing here is online yet: the owner imports and submits it.

## Layout

```
alexa/
  ask-resources.json                 ASK CLI v2 project file (skill-package + lambda); the import itself reads the two folders
  skill-package/
    skill.json                       store listing per locale, privacy answers, AUDIO_PLAYER interface (no endpoint: the import sets it)
    interactionModels/custom/<locale>.json   17 models: invocation name, intents, sample utterances, station slot type
    assets/images/small-icon.png     108 x 108 PNG (from site/app/icon-512.png)
    assets/images/large-icon.png     512 x 512 PNG
  lambda/                            what Amazon runs (Node.js 16, CommonJS, no dependencies)
    index.js                         the handler: requests in, responses out
    data.js                          radioko.com's station lists, cached in memory
    match.js                         which station a request names (tiers, grading, fuzzy pass)
    spoken.js                        speech to queries: spelled letters, number words, other scripts
    streams.js                       a station's streams Alexa can play
    locales.js                       locale -> home edition, neighbours, example stations
    i18n.js                          what the skill says, in 10 languages
    search.js                        GENERATED copy of site/search.js (the site's own search)
    package.json
  tools/
    build.mjs                        writes skill-package/ (models, skill.json, icons) and lambda/search.js
    content.mjs                      the words: utterances, invocation names, example phrases, listing texts
    sync-search.mjs                  site/search.js -> lambda/search.js (--check)
    fixtures.mjs                     the tests' copy of radioko.com's lists
  test/                              node --test alexa/test/
```

## How it works

- **Where it looks.** The device's locale picks a home edition (en-US: us, en-GB: uk, de-DE: de, fr-CA: ca, es-US: us,
  hi-IN and en-IN: in, ar-SA: sa ...), then the editions next to it (same language or region), then the large editions
  of the world (`lambda/locales.js`). The home edition is read whole from `/ext/all/<p>.json` when the build writes it;
  until then `/ext/<p>.json` (top 300) plus `/<p>/search.json`, a find there completed from the station page's player
  data. Neighbours and the world tier use the top-300 files. Lists are cached 3 hours in the Lambda's memory.
- **What it understands.** The slot value goes through `spoken.js` (spelled letters "k. e. x. p." -> kexp; number words
  in en/de/fr/es/it/pt/nl/ja/hi/ar -> "93.9", "1010"; letter names "efe eme", "エフエム", "एफएम", "ام بي سي" -> fm, mbc;
  Hindi, Arabic and kana read in Latin for Latin names; filler words dropped as a second try), then the site's own search
  (`site/search.js`, copied) runs every reading. A find is graded (exact name, run of the name's words, words at word
  starts, genre or place, looser); the home edition may answer with a genre or place ("jazz", "noticias"), another
  country only with a name; a playable station beats one Alexa cannot play; no name anywhere -> a fuzzy pass on a
  phonetic key ("sunshine life" -> Sunshine Live, "radio siti" -> Radio City).
- **What it plays.** HTTPS on port 443 only (Alexa's rule): a stream on another port through its relay copy (`fb`),
  else left out; Ogg/Opus/FLAC/xHE-AAC/AC-3 left out; MP3/AAC/HE-AAC/HLS first in the site's order, then unmeasured ones.
  `AudioPlayer.Play` REPLACE_ALL, offset 0, metadata title = station name, subtitle "radioko", art
  `https://radioko.com/app/icon-512.png` and background `https://radioko.com/og.png` (station logos are WebP, which
  Alexa's audio metadata does not take: JPEG or PNG only).
- **The token** (`rk1|<stream index>|<rejoin count>|<uuid>|<slug>`) carries what plays, so nothing is stored: resume,
  next/previous, the fallback stream and the play count all read it back from Alexa.
- **Events.** PlaybackStarted: one GET `https://all.api.radio-browser.info/json/url/<uuid>` per press (not for a rejoined
  stream, not for our own registry's version-7 ids, as the site does). PlaybackNearlyFinished: the same stream ENQUEUEd
  (a dropped live stream is joined again, 10 times at most). PlaybackFailed: the station's next stream. Stopped/Finished:
  nothing. PlaybackController Play/Pause/Next/Previous: Play/Stop/next or previous station of the same edition. No
  speech in any of these (Amazon's rule). System.ExceptionEncountered and SessionEndedRequest: an empty answer.
- **Intents.** PlayStationIntent ({query}: AMAZON.SearchQuery; in nl-NL, which has no SearchQuery, the station slot
  type), StationNameIntent ({station} alone: the answer to "Which station?"; a command said there, "stop", "help",
  "next", is taken as that command), NowPlayingIntent, and Help, Stop, Cancel, NavigateHome, Fallback, Pause, Resume,
  Next, Previous, Repeat (says what plays), StartOver (reconnects), Loop/Shuffle (says live radio cannot).
- **Contacts and keeps.** radioko.com, the stations (the device plays them) and Radio Browser's click counter, nothing
  else. No user data is stored, nothing about a request is logged (errors only, without identifiers). No ads.

## Invocation names

| Locales | Invocation name | Why |
| --- | --- | --- |
| en-*, de-DE, fr-*, es-*, it-IT, pt-BR, nl-NL, hi-IN | `radioko` | The brand, as on radioko.com and the apps, and the phrase the owner wants ("Alexa, open radioko"). Not a dictionary word, so it cannot collide with a built-in command; Alexa biases recognition toward registered invocation names. Amazon allows one-word names only when unique to the developer's brand: the testing instructions state the ownership (radioko.com, the Play/Microsoft/Chrome/Edge/Firefox listings). Hindi: Latin script, Amazon's rule for an English-derived word. |
| ja-JP | `ラジオコ` | Japanese names must be kana/kanji; the brand in katakana. |
| ar-SA | `راديوكو` | Arabic script where possible (Amazon's rule); the brand transliterated. |

Fallback if certification refuses the one-word name: `radioko player` (ja `ラジオコ プレーヤー`, ar `مشغل راديوكو`).
Change `INVOCATION`, `EXAMPLES`, `EXAMPLE_FORMS` and the example lines in `LISTING` in `tools/content.mjs`, run
`node alexa/tools/build.mjs`, run the tests.

## Tests

```sh
node --test alexa/test/                 # 26 tests, offline, against alexa/test/fixtures (silent: nothing is played)
LIVE=1 node --test alexa/test/skill.test.mjs   # the same requests against the live radioko.com lists (only radioko.com is asked)
node alexa/tools/sync-search.mjs --check       # lambda/search.js still matches site/search.js
```

`test/skill.test.mjs` sends request envelopes to the handler: launch in every locale, every locale's example stations,
spoken forms (spelled letters, number words, Hindi/Japanese/Arabic, a misheard name), not found, empty slot, commands
said as a station name, a device without AudioPlayer, all AudioPlayer and PlaybackController events, all built-in
intents, session end, exceptions, a network failure, the /ext/all/ and search-index paths, stream rules, tokens.
`test/package.test.mjs` holds the package to Amazon's offline-checkable rules: import layout, invocation names,
intent/slot names, required AudioPlayer built-ins, unique sample utterances without digits or signs, SearchQuery with a
carrier phrase and no other slot, slot values (unique, <= 140 characters), model size < 1.5 MB, example phrases taken
from the sample utterances, listing limits (summary <= 160, description <= 4000), icons, privacy answers; and the code:
hosts it may contact, no API newer than Node.js 16, no console.log, the keyboard hyphen (K60), no Turkish locale.

## Regenerating

```sh
node alexa/tools/build.mjs          # models (station names from live /ext/<p>.json), skill.json, icons (magick), lambda/search.js
node alexa/tools/fixtures.mjs       # refresh the tests' fixtures from radioko.com
```

The station names in the models only bias speech recognition; the Lambda searches the live lists, so new stations are
found without a new model. A changed model (or code) reaches the live skill only through a new certification.

## The public repository

The import clones a public Git repository whose **root** holds `skill-package/` and `lambda/` (`ask-resources.json`,
`README.md`, `tools/` and `test/` may come along; nothing in them is secret). Not the radioko repo itself: a new public
repo with the contents of `alexa/`. For example:

```sh
cp -R ~/projects/radioko/alexa ~/projects/radioko-alexa && cd ~/projects/radioko-alexa
git init -b main && git add . && git commit -m "radioko for Alexa"
# create an empty public GitHub repo (e.g. radioko-alexa), then:
git remote add origin https://github.com/<account>/radioko-alexa.git && git push -u origin main
```

The import is a one-time copy: the repo can be made private or deleted afterwards (the hosted skill has its own code
repository in the console's Code tab). Archive limit 50 MB (this is about 1.3 MB).

## Developer console

**Import**
1. https://developer.amazon.com/alexa/console/ask -> **Create Skill**.
2. Skill name `radioko`, primary locale **English (US)**.
3. Experience: **Music & Audio**; model: **Custom**; hosting: **Alexa-hosted (Node.js)**; region: US East (N. Virginia).
4. On the template page choose **Import skill**, paste `https://github.com/<account>/radioko-alexa.git`, **Import**.
5. When it is done: **Build** tab, language menu at the top: for each of the 17 languages, **Build skill** (Interaction
   Model -> Build). Fix nothing in the JSON editor by hand: change `tools/content.mjs` and rebuild, so the repo stays the source.
6. **Code** tab: check `index.js` is radioko's, then **Deploy**.

**Test**
7. **Test** tab -> "Skill testing is enabled in: Development". Pick a locale and type or say: `open radioko`, then
   `play kexp`; `ask radioko to play wnyc`; `ask radioko what's playing`; `help`; `stop`. The simulator shows the JSON:
   look for `AudioPlayer.Play` with the stream URL. It does not play audio, and it cannot send PlaybackController events.
8. On a device: an Echo or the Alexa app signed in with the same Amazon account as the developer account (a skill in
   development is enabled there). Set the device's language to the locale to test. Listen at a low volume.
   Try pause, resume, next, previous, stop, and the hardware buttons.

**Distribution** (the fields are filled from skill.json; check each language)
9. Skill preview: name, one-sentence description, detailed description, example phrases, icons, category
   (Music & Audio > Streaming Service), keywords, privacy policy URL, terms of use URL.
10. Privacy & Compliance: purchases no, personal information no, directed to children under 13 no, advertising no,
    export compliance checked, testing instructions present.
11. Availability: Public, all countries and regions where Amazon distributes skills.

**Certification**
12. **Certification** tab -> Validation -> run (must be 0 errors); Functional test -> run.
13. **Submission** -> Certify and publish now. Amazon replies by email (usually within a few days).

## Certification risks

- One-word invocation "radioko" may be refused without proof of brand ownership: the testing instructions give it; fallback `radioko player` above.
- A reviewer may ask for the rights to stream third-party stations: the skill only plays each station's own public stream, as a directory does; answer in the submission's notes if asked.
- A stream that is down or geo-blocked during review fails a test: the examples are large, stable stations; play each locale's examples on a device the day you submit.
- hi-IN, ar-SA and ja-JP reviewers speak names in their script while most station names are Latin; transliteration covers the examples, others may miss. A failing locale can be dropped (remove it from `lambda/locales.js`, rebuild, resubmit).
- hi-IN: "radioko" sounds like Hindi "रेडियो को" ("to the radio"); a reviewer may flag it as close to a generic phrase.
- ja-JP: ラジオコ is one sound away from ラジコ (radiko, a well-known service); recognition may route to radiko's skill.
- nl-NL has no AMAZON.SearchQuery: names outside the model's station list rely on free recognition of the custom slot.
- The privacy policy (radioko.com/privacy/) does not mention the Alexa skill yet; reviewers open the link and may check it covers the skill (the project's disclose rule also wants a new client named there in 40 languages).

## Notes

- Radio Browser sees all plays coming from Amazon's servers, so it may count at most one click per station per day from them.
- Relay plays (http-only stations, other ports) count toward the relay Worker's daily request quota like the site's.
- If Cloudflare ever challenges AWS addresses (bot fight mode is off today), the Lambda cannot read the lists.
