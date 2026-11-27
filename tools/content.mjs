// The words of the skill package, per language: sample utterances (MODEL), invocation names, the store's example phrases
// and listing (summary, description, keywords), the privacy and terms pages. build.mjs writes them into skill.json and
// the interaction models; the tests hold them to Amazon's rules. Our text uses the keyboard hyphen "-", never an en or
// em dash (K60). Sample utterances: numbers as words, no digits, no signs but an abbreviation's periods, a possessive or
// contraction's apostrophe (French and Italian: a space after it) and a word-internal hyphen.

export const SKILL_NAME = 'radioko';

// Invocation names: the brand; Japanese and Arabic take their own script (Amazon's rules for those locales).
export const INVOCATION = {en: 'radioko', de: 'radioko', fr: 'radioko', es: 'radioko', it: 'radioko', pt: 'radioko', nl: 'radioko', hi: 'radioko', ja: 'ラジオコ', ar: 'راديوكو'};

// play: with the station ({query}); bare: play without a station (the skill asks which); station: a station's name
// alone, as the answer to "Which station?"; now: what is playing.
export const MODEL = {
  en: {
    play: ['play {query}', 'play the station {query}', 'play the radio station {query}', 'play radio station {query}', 'play me {query}', 'please play {query}', 'can you play {query}',
      'listen to {query}', 'i want to listen to {query}', "i'd like to listen to {query}", 'let me listen to {query}', 'i want to hear {query}',
      'put on {query}', 'turn on {query}', 'tune in to {query}', 'tune to {query}', 'switch to {query}', 'change to {query}', 'find {query}', 'search for {query}', 'start {query}'],
    bare: ['play', 'play something', 'play the radio', 'play some radio', 'play a station', 'play a radio station'],
    station: ['{station}', '{station} please'],
    now: ["what's playing", 'what is playing', 'what station is this', 'which station is this', 'what am i listening to', 'what station is playing'],
  },
  de: {
    play: ['spiele {query}', 'spiel {query}', 'spiele den sender {query}', 'spiel den sender {query}', 'spiele den radiosender {query}', 'spiel mir {query}', 'spiele bitte {query}', 'spiel bitte {query}',
      'ich möchte {query} hören', 'ich will {query} hören', '{query} abspielen', '{query} spielen', '{query} hören', '{query} einschalten', 'schalte {query} ein', 'mach {query} an',
      'wechsle zu {query}', 'such {query}', 'suche nach {query}'],
    bare: ['spiele etwas', 'spiel was', 'spiel radio', 'spiele einen sender', 'spiele einen radiosender'],
    station: ['{station}', '{station} bitte'],
    now: ['was läuft', 'was läuft gerade', 'welcher sender ist das', 'welcher sender läuft', 'was höre ich gerade'],
  },
  fr: {
    play: ['mets {query}', 'mets moi {query}', 'joue {query}', 'lance {query}', 'passe {query}', 'passe sur {query}', 'écouter {query}', 'je veux écouter {query}', 'je voudrais écouter {query}',
      "j' aimerais écouter {query}", 'fais-moi écouter {query}', 'mets la radio {query}', 'mets la station {query}', 'joue la radio {query}', 'cherche {query}', 'allume {query}', 'branche-toi sur {query}'],
    bare: ['mets la radio', 'joue quelque chose', 'mets une station', 'mets une radio'],
    station: ['{station}', "{station} s' il te plaît"],
    now: ["qu' est-ce qui passe", 'quelle est cette station', 'quelle station est-ce', "qu' est-ce que j' écoute", "c' est quelle radio"],
  },
  es: {
    play: ['pon {query}', 'ponme {query}', 'reproduce {query}', 'toca {query}', 'quiero escuchar {query}', 'me gustaría escuchar {query}', 'escuchar {query}', 'quiero oír {query}',
      'pon la radio {query}', 'pon la emisora {query}', 'pon la estación {query}', 'reproduce la emisora {query}', 'sintoniza {query}', 'cambia a {query}', 'busca {query}'],
    bare: ['pon la radio', 'pon algo', 'pon una emisora', 'pon una estación', 'pon música'],
    station: ['{station}', '{station} por favor'],
    now: ['qué está sonando', 'qué emisora es esta', 'qué estación es esta', 'qué estoy escuchando', 'qué suena'],
  },
  it: {
    play: ['metti {query}', 'mettimi {query}', 'riproduci {query}', 'suona {query}', 'fammi ascoltare {query}', 'voglio ascoltare {query}', 'vorrei ascoltare {query}', 'ascoltare {query}',
      'metti la radio {query}', 'metti la stazione {query}', 'sintonizzati su {query}', 'passa a {query}', 'cerca {query}', 'accendi {query}'],
    bare: ['metti la radio', 'metti qualcosa', 'metti una stazione', 'metti una radio'],
    station: ['{station}', '{station} per favore'],
    now: ['cosa sta suonando', 'che stazione è questa', 'cosa sto ascoltando', 'che radio è questa'],
  },
  pt: {
    play: ['toque {query}', 'toca {query}', 'tocar {query}', 'coloque {query}', 'coloca {query}', 'bota {query}', 'quero ouvir {query}', 'eu quero ouvir {query}', 'ouvir {query}',
      'sintonize {query}', 'sintoniza {query}', 'muda para {query}', 'mude para {query}', 'coloca a rádio {query}', 'toca a rádio {query}', 'procure {query}', 'busca {query}'],
    bare: ['toca uma rádio', 'toca alguma coisa', 'liga o rádio', 'coloca uma rádio'],
    station: ['{station}', '{station} por favor'],
    now: ['o que está tocando', 'que rádio é essa', 'qual rádio é essa', 'o que eu estou ouvindo'],
  },
  nl: {
    play: ['speel {query}', 'speel de zender {query}', 'speel radiozender {query}', 'zet {query} op', 'zet {query} aan', 'ik wil naar {query} luisteren', 'ik wil luisteren naar {query}',
      'luister naar {query}', 'ga naar {query}', 'schakel over naar {query}', 'zoek {query}', 'speel {query} af', 'draai {query}'],
    bare: ['speel iets', 'zet de radio aan', 'speel een zender', 'speel radio'],
    station: ['{station}', '{station} alsjeblieft'],
    now: ['wat speelt er', 'welke zender is dit', 'waar luister ik naar', 'wat hoor ik'],
  },
  ja: {
    play: ['{query}をかけて', '{query}を再生して', '{query}を流して', '{query}をつけて', '{query}が聴きたい', '{query}が聞きたい', '{query}を聴かせて', '{query}を聞かせて', '{query}にして', '{query}に変えて', '{query}を探して', '{query}をお願い'],
    bare: ['ラジオをかけて', '何かかけて', 'ラジオを再生して', 'ラジオをつけて'],
    station: ['{station}'],
    now: ['今何がかかってる', 'これはどの局', '何の局', '今何を聴いてる'],
  },
  hi: {
    play: ['{query} चलाओ', '{query} चला दो', '{query} बजाओ', '{query} लगाओ', '{query} लगा दो', '{query} सुनाओ', '{query} प्ले करो', '{query} play करो', 'play {query}', 'मुझे {query} सुनना है', '{query} सुनना है'],
    bare: ['रेडियो चलाओ', 'कुछ चलाओ', 'कोई स्टेशन चलाओ', 'रेडियो लगाओ'],
    station: ['{station}'],
    now: ['क्या चल रहा है', 'यह कौन सा स्टेशन है', 'मैं क्या सुन रहा हूँ'],
  },
  ar: {
    play: ['شغلي {query}', 'شغلي محطة {query}', 'شغلي إذاعة {query}', 'تشغيل {query}', 'أبغى أسمع {query}', 'أريد أن أسمع {query}', 'أريد الاستماع إلى {query}', 'سمعيني {query}', 'حولي إلى {query}', 'ابحثي عن {query}'],
    bare: ['شغلي الراديو', 'شغلي شي', 'شغلي محطة', 'شغلي إذاعة'],
    station: ['{station}'],
    now: ['ماذا يعمل الآن', 'ما هذه المحطة', 'وش هذي المحطة', 'ماذا أسمع'],
  },
};

// The store's three example phrases: the first opens the skill, the others ask for a station in one go. Each request
// part is a sample utterance of MODEL (the tests check), in a phrasing Amazon lists for the language.
export const EXAMPLES = {
  en: ['Alexa, open Radioko.', 'Alexa, ask Radioko to play {ex1}.', 'Alexa, ask Radioko to play {genre}.'],
  de: ['Alexa, öffne Radioko.', 'Alexa, öffne Radioko und spiele {ex1}.', 'Alexa, öffne Radioko und spiele {ex2}.'],
  fr: ['Alexa, ouvre Radioko.', 'Alexa, ouvre Radioko et mets {ex1}.', 'Alexa, ouvre Radioko et mets {ex2}.'],
  es: ['Alexa, abre Radioko.', 'Alexa, abre Radioko y pon {ex1}.', 'Alexa, abre Radioko y pon {ex2}.'],
  it: ['Alexa, apri Radioko.', 'Alexa, apri Radioko e metti {ex1}.', 'Alexa, apri Radioko e metti {ex2}.'],
  pt: ['Alexa, abra o Radioko.', 'Alexa, abra o Radioko e toque {ex1}.', 'Alexa, abra o Radioko e toque {ex2}.'],
  nl: ['Alexa, open Radioko.', 'Alexa, open Radioko en speel {ex1}.', 'Alexa, open Radioko en speel {ex2}.'],
  ja: ['アレクサ、ラジオコを開いて', 'アレクサ、ラジオコで{ex1}をかけて', 'アレクサ、ラジオコで{ex2}をかけて'],
  hi: ['Alexa, Radioko खोलो', 'Alexa, Radioko खोलो और {ex1} चलाओ', 'Alexa, Radioko खोलो और {ex2} चलाओ'],
  ar: ['أليكسا، افتحي راديوكو', 'أليكسا، اطلبي من راديوكو تشغيل {ex1}', 'أليكسا، اطلبي من راديوكو تشغيل {ex2}'],
};

// How the example phrases are read back to a sample utterance (the tests): [launch-only patterns, one-shot patterns].
export const EXAMPLE_FORMS = {
  en: [[/^Alexa, open Radioko\.$/], [/^Alexa, ask Radioko to (.+)\.$/, /^Alexa, open Radioko and (.+)\.$/]],
  de: [[/^Alexa, öffne Radioko\.$/], [/^Alexa, öffne Radioko und (.+)\.$/]],
  fr: [[/^Alexa, ouvre Radioko\.$/], [/^Alexa, ouvre Radioko et (.+)\.$/]],
  es: [[/^Alexa, abre Radioko\.$/], [/^Alexa, abre Radioko y (.+)\.$/]],
  it: [[/^Alexa, apri Radioko\.$/], [/^Alexa, apri Radioko e (.+)\.$/]],
  pt: [[/^Alexa, abra o Radioko\.$/], [/^Alexa, abra o Radioko e (.+)\.$/]],
  nl: [[/^Alexa, open Radioko\.$/], [/^Alexa, open Radioko en (.+)\.$/]],
  ja: [[/^アレクサ、ラジオコを開いて$/], [/^アレクサ、ラジオコで(.+)$/]],
  hi: [[/^Alexa, Radioko खोलो$/], [/^Alexa, Radioko खोलो और (.+)$/]],
  ar: [[/^أليكسا، افتحي راديوكو$/], [/^أليكسا، اطلبي من راديوكو (.+)$/]],
};

export const COUNTRY = {
  'en-US': 'the United States', 'en-GB': 'the United Kingdom', 'en-CA': 'Canada', 'en-AU': 'Australia', 'en-IN': 'India', 'hi-IN': 'भारत',
  'de-DE': 'Deutschland', 'fr-FR': 'en France', 'fr-CA': 'au Canada', 'es-ES': 'España', 'es-MX': 'México', 'es-US': 'Estados Unidos',
  'it-IT': 'Italia', 'ja-JP': '日本', 'pt-BR': 'no Brasil', 'nl-NL': 'Nederland', 'ar-SA': 'السعودية',
};

const P = (lang) => (lang === 'en' ? 'https://radioko.com/privacy/' : `https://radioko.com/privacy/${lang}/`);
const TERMS = (lang) => (lang === 'en' ? 'https://radioko.com/terms/' : `https://radioko.com/terms/${lang}/`);

export const LISTING = {
  en: {
    summary: 'Live radio stations from around the world: ask for a station by name, call sign or frequency, and radioko plays it.',
    description: `radioko brings thousands of live radio stations from around the world to Alexa. Ask for a station by its name, its call sign or its frequency, or for a style such as jazz, and radioko plays the station's own live stream.

Try saying:
"Alexa, ask Radioko to play {ex1}."
"Alexa, open Radioko and play {ex2}."
"Alexa, ask Radioko to play {genre}."

radioko looks for the station in {country} first, then in other countries, so you can ask for stations from abroad too. While a station plays, say "Alexa, next" or "Alexa, previous" to move to the next of the most listened stations of the same country, "Alexa, pause" or "Alexa, stop" to stop, and "Alexa, ask Radioko what's playing" to hear the station's name.

No account, no subscription and no ads. radioko keeps nothing about you: it does not store what you ask for or what you listen to. When a station listed in Radio Browser's open directory starts, radioko tells Radio Browser that it was played, as Radio Browser's terms ask; nothing about you is sent.

radioko is a free directory of internet radio stations: radioko.com.`,
    keywords: ['radio', 'internet radio', 'live radio', 'radio stations', 'FM radio', 'AM radio', 'news radio', 'talk radio', 'music', 'world radio'],
    privacy: P('en'), terms: TERMS('en'),
  },
  de: {
    summary: 'Radiosender aus aller Welt live: Frag nach einem Sender, seiner Frequenz oder einer Musikrichtung, und radioko spielt ihn.',
    description: `radioko bringt Tausende Radiosender aus aller Welt live auf Alexa. Frag nach einem Sender, nach seiner Frequenz oder nach einer Musikrichtung wie Jazz, und radioko spielt den Livestream des Senders.

Sag zum Beispiel:
"Alexa, öffne Radioko und spiele {ex1}."
"Alexa, öffne Radioko und spiele {ex2}."
"Alexa, öffne Radioko und spiele {genre}."

radioko sucht den Sender zuerst in {country}, dann in Österreich, der Schweiz und weiteren Ländern, so findest du auch Sender aus dem Ausland. Während ein Sender läuft, wechselst du mit "Alexa, weiter" oder "Alexa, zurück" zum nächsten der meistgehörten Sender desselben Landes; "Alexa, Pause" oder "Alexa, stopp" beendet die Wiedergabe, und "Alexa, frag Radioko, was läuft" nennt dir den Sender.

Kein Konto, kein Abo, keine Werbung. radioko speichert nichts über dich: weder was du fragst noch was du hörst. Startet ein Sender aus dem offenen Verzeichnis Radio Browser, teilt radioko Radio Browser mit, dass er gespielt wurde, wie es die Bedingungen von Radio Browser verlangen; Daten über dich werden dabei nicht gesendet.

radioko ist ein kostenloses Verzeichnis von Internetradiosendern: radioko.com.`,
    keywords: ['Radio', 'Internetradio', 'Webradio', 'Radiosender', 'Livestream', 'UKW', 'Nachrichten', 'Musik', 'Weltradio'],
    privacy: P('de'), terms: TERMS('de'),
  },
  fr: {
    summary: "Des stations de radio du monde entier en direct : demandez une station par son nom, sa fréquence ou un style, et radioko la diffuse.",
    description: `radioko apporte à Alexa des milliers de stations de radio du monde entier, en direct. Demandez une station par son nom, sa fréquence ou un style comme le jazz, et radioko diffuse le flux en direct de la station.

Dites par exemple :
« Alexa, ouvre Radioko et mets {ex1}. »
« Alexa, ouvre Radioko et mets {ex2}. »
« Alexa, ouvre Radioko et mets {genre}. »

radioko cherche la station d'abord {country}, puis dans d'autres pays : vous pouvez aussi écouter des stations de l'étranger. Pendant l'écoute, dites « Alexa, suivant » ou « Alexa, précédent » pour passer à une autre des stations les plus écoutées du même pays, « Alexa, pause » ou « Alexa, stop » pour arrêter.

Pas de compte, pas d'abonnement, pas de publicité. radioko ne conserve rien sur vous : ni ce que vous demandez, ni ce que vous écoutez. Quand une station de l'annuaire ouvert Radio Browser démarre, radioko indique à Radio Browser qu'elle a été écoutée, comme le demandent ses conditions ; rien vous concernant n'est envoyé.

radioko est un annuaire gratuit de radios sur internet : radioko.com.`,
    keywords: ['radio', 'radio en direct', 'webradio', 'radio internet', 'stations de radio', 'FM', 'actualités', 'musique', 'radios du monde'],
    privacy: P('fr'), terms: TERMS('fr'),
    overrides: {'fr-FR': {}},
  },
  es: {
    summary: 'Emisoras de radio de todo el mundo en directo: pide una emisora por su nombre, su frecuencia o un estilo, y radioko la reproduce.',
    description: `radioko lleva a Alexa miles de emisoras de radio de todo el mundo, en directo. Pide una emisora por su nombre, su frecuencia o un estilo como el jazz, y radioko reproduce la señal en directo de la emisora.

Prueba a decir:
"Alexa, abre Radioko y pon {ex1}."
"Alexa, abre Radioko y pon {ex2}."
"Alexa, abre Radioko y pon {genre}."

radioko busca primero la emisora en {country} y después en otros países, así que también puedes escuchar emisoras del extranjero. Mientras suena, di "Alexa, siguiente" o "Alexa, anterior" para pasar a otra de las emisoras más escuchadas del mismo país, y "Alexa, pausa" o "Alexa, para" para detenerla.

Sin cuenta, sin suscripción y sin anuncios. radioko no guarda nada sobre ti: ni lo que pides ni lo que escuchas. Cuando empieza una emisora del directorio abierto Radio Browser, radioko le indica a Radio Browser que se escuchó, como piden sus condiciones; no se envía nada sobre ti.

radioko es un directorio gratuito de emisoras de radio por internet: radioko.com.`,
    keywords: ['radio', 'radio en directo', 'radio en vivo', 'radio por internet', 'emisoras', 'estaciones de radio', 'FM', 'noticias', 'música'],
    privacy: P('es'), terms: TERMS('es'),
    overrides: {
      'es-MX': {
        summary: 'Estaciones de radio de todo el mundo en vivo: pide una estación por su nombre, su frecuencia o un estilo, y radioko la reproduce.',
        description: `radioko lleva a Alexa miles de estaciones de radio de todo el mundo, en vivo. Pide una estación por su nombre, su frecuencia o un estilo, como noticias, y radioko reproduce la señal en vivo de la estación.

Prueba decir:
"Alexa, abre Radioko y pon {ex1}."
"Alexa, abre Radioko y pon {ex2}."
"Alexa, abre Radioko y pon {genre}."

radioko busca primero la estación en {country} y después en otros países, así que también puedes escuchar estaciones del extranjero. Mientras suena, di "Alexa, siguiente" o "Alexa, anterior" para pasar a otra de las estaciones más escuchadas del mismo país, y "Alexa, pausa" o "Alexa, para" para detenerla.

Sin cuenta, sin suscripción y sin anuncios. radioko no guarda nada sobre ti: ni lo que pides ni lo que escuchas. Cuando empieza una estación del directorio abierto Radio Browser, radioko le indica a Radio Browser que se escuchó, como piden sus condiciones; no se envía nada sobre ti.

radioko es un directorio gratuito de estaciones de radio por internet: radioko.com.`,
      },
      'es-US': {
        summary: 'Estaciones de radio de todo el mundo en vivo: pide una estación por su nombre, su frecuencia o un estilo, y radioko la reproduce.',
        description: `radioko lleva a Alexa miles de estaciones de radio de todo el mundo, en vivo. Pide una estación por su nombre, su frecuencia o un estilo como el jazz, y radioko reproduce la señal en vivo de la estación.

Prueba decir:
"Alexa, abre Radioko y pon {ex1}."
"Alexa, abre Radioko y pon {ex2}."
"Alexa, abre Radioko y pon {genre}."

radioko busca primero la estación en {country} y después en México y otros países, así que también puedes escuchar estaciones del extranjero. Mientras suena, di "Alexa, siguiente" o "Alexa, anterior" para pasar a otra de las estaciones más escuchadas del mismo país, y "Alexa, pausa" o "Alexa, para" para detenerla.

Sin cuenta, sin suscripción y sin anuncios. radioko no guarda nada sobre ti: ni lo que pides ni lo que escuchas. Cuando empieza una estación del directorio abierto Radio Browser, radioko le indica a Radio Browser que se escuchó, como piden sus condiciones; no se envía nada sobre ti.

radioko es un directorio gratuito de estaciones de radio por internet: radioko.com.`,
      },
    },
  },
  it: {
    summary: 'Stazioni radio di tutto il mondo in diretta: chiedi una stazione per nome, frequenza o genere, e radioko la fa partire.',
    description: `radioko porta su Alexa migliaia di stazioni radio di tutto il mondo, in diretta. Chiedi una stazione per nome, per frequenza o per genere, come il jazz, e radioko riproduce lo streaming in diretta della stazione.

Prova a dire:
"Alexa, apri Radioko e metti {ex1}."
"Alexa, apri Radioko e metti {ex2}."
"Alexa, apri Radioko e metti {genre}."

radioko cerca la stazione prima in {country}, poi in altri paesi, così puoi ascoltare anche stazioni dall'estero. Durante l'ascolto di' "Alexa, avanti" o "Alexa, indietro" per passare a un'altra delle stazioni più ascoltate dello stesso paese, e "Alexa, pausa" o "Alexa, stop" per fermarla.

Nessun account, nessun abbonamento, nessuna pubblicità. radioko non conserva nulla su di te: né quello che chiedi né quello che ascolti. Quando parte una stazione dell'elenco aperto Radio Browser, radioko comunica a Radio Browser che è stata ascoltata, come chiedono le sue condizioni; nulla su di te viene inviato.

radioko è un elenco gratuito di stazioni radio su internet: radioko.com.`,
    keywords: ['radio', 'radio in diretta', 'web radio', 'radio internet', 'stazioni radio', 'FM', 'notizie', 'musica', 'radio dal mondo'],
    privacy: P('it'), terms: TERMS('it'),
  },
  pt: {
    summary: 'Rádios do mundo todo ao vivo: peça uma rádio pelo nome, pela frequência ou por um estilo, e o radioko toca.',
    description: `O radioko leva para a Alexa milhares de rádios do mundo todo, ao vivo. Peça uma rádio pelo nome, pela frequência ou por um estilo, como rock, e o radioko toca a transmissão ao vivo da própria rádio.

Experimente dizer:
"Alexa, abra o Radioko e toque {ex1}."
"Alexa, abra o Radioko e toque {ex2}."
"Alexa, abra o Radioko e toque {genre}."

O radioko procura a rádio primeiro {country}, depois em outros países, então você também pode ouvir rádios do exterior. Enquanto uma rádio toca, diga "Alexa, próxima" ou "Alexa, anterior" para ir para outra das rádios mais ouvidas do mesmo país, e "Alexa, pausar" ou "Alexa, parar" para parar.

Sem conta, sem assinatura e sem anúncios. O radioko não guarda nada sobre você: nem o que você pede, nem o que você ouve. Quando começa a tocar uma rádio do diretório aberto Radio Browser, o radioko avisa o Radio Browser que ela foi ouvida, como pedem os termos dele; nada sobre você é enviado.

O radioko é um diretório gratuito de rádios na internet: radioko.com.`,
    keywords: ['rádio', 'rádio ao vivo', 'rádio online', 'rádio na internet', 'estações de rádio', 'FM', 'notícias', 'música', 'rádios do mundo'],
    privacy: P('pt'), terms: TERMS('pt'),
  },
  nl: {
    summary: 'Live radiozenders van over de hele wereld: vraag een zender op naam, frequentie of genre, en radioko speelt hem af.',
    description: `radioko brengt duizenden radiozenders van over de hele wereld live naar Alexa. Vraag een zender op naam, op frequentie of op genre, zoals jazz, en radioko speelt de livestream van de zender af.

Zeg bijvoorbeeld:
"Alexa, open Radioko en speel {ex1}."
"Alexa, open Radioko en speel {ex2}."
"Alexa, open Radioko en speel {genre}."

radioko zoekt de zender eerst in {country}, daarna in België en andere landen, zodat je ook naar zenders uit het buitenland kunt luisteren. Terwijl een zender speelt, zeg je "Alexa, volgende" of "Alexa, vorige" voor een andere van de meest beluisterde zenders van hetzelfde land, en "Alexa, pauze" of "Alexa, stop" om te stoppen.

Geen account, geen abonnement, geen advertenties. radioko bewaart niets over jou: niet wat je vraagt en niet waar je naar luistert. Als een zender uit de open lijst van Radio Browser start, laat radioko Radio Browser weten dat hij is afgespeeld, zoals de voorwaarden van Radio Browser vragen; er wordt niets over jou verstuurd.

radioko is een gratis overzicht van internetradiozenders: radioko.com.`,
    keywords: ['radio', 'live radio', 'internetradio', 'webradio', 'radiozenders', 'FM', 'nieuws', 'muziek', 'wereldradio'],
    privacy: P('nl'), terms: TERMS('nl'),
  },
  ja: {
    summary: '世界中のラジオ局をライブで。局の名前やジャンルを言うだけで、ラジオコが再生します。',
    description: `ラジオコ（radioko）は、世界中の数千のラジオ局をアレクサでライブ再生するスキルです。局の名前やジャンルを言うと、その局のライブ配信を再生します。

話しかけてみましょう：
「アレクサ、ラジオコで{ex1}をかけて」
「アレクサ、ラジオコで{ex2}をかけて」
「アレクサ、ラジオコを開いて」

ラジオコは、まず{country}の局から探し、見つからなければほかの国の局から探します。再生中は「アレクサ、次」「アレクサ、前」で同じ国のよく聴かれている局に切り替え、「アレクサ、一時停止」「アレクサ、ストップ」で止められます。

アカウント登録、料金、広告はありません。ラジオコはあなたについて何も保存しません。頼んだ内容も、聴いた局も記録しません。オープンなラジオ局リストRadio Browserに載っている局の再生が始まると、Radio Browserの利用条件に従って、その局が再生されたことだけをRadio Browserに伝えます。あなたに関する情報は送りません。

ラジオコは、インターネットラジオ局の無料ディレクトリradioko.comのスキルです。`,
    keywords: ['ラジオ', 'インターネットラジオ', 'ネットラジオ', 'ライブ', 'ラジオ局', 'FM', 'ニュース', '音楽', '海外ラジオ'],
    privacy: P('ja'), terms: TERMS('ja'),
  },
  hi: {
    summary: 'दुनिया भर के रेडियो स्टेशन लाइव: स्टेशन का नाम लीजिए, और radioko उसे चला देगा।',
    description: `radioko दुनिया भर के हज़ारों रेडियो स्टेशन Alexa पर लाइव लाता है। स्टेशन का नाम लीजिए, और radioko उस स्टेशन की लाइव स्ट्रीम चला देगा।

ऐसे कहिए:
"Alexa, Radioko खोलो और {ex1} चलाओ"
"Alexa, Radioko खोलो और {ex2} चलाओ"
"Alexa, Radioko खोलो"

radioko पहले {country} के स्टेशन खोजता है, फिर दूसरे देशों के। स्टेशन चलते समय "Alexa, अगला" या "Alexa, पिछला" कहकर उसी देश के सबसे ज़्यादा सुने जाने वाले दूसरे स्टेशन पर जाइए, और "Alexa, पॉज़" या "Alexa, बंद करो" कहकर बंद कीजिए।

कोई अकाउंट नहीं, कोई सब्सक्रिप्शन नहीं, कोई विज्ञापन नहीं। radioko आपके बारे में कुछ भी सेव नहीं करता: न आपने क्या माँगा, न आपने क्या सुना। जब Radio Browser की खुली सूची का कोई स्टेशन शुरू होता है, तो radioko, Radio Browser की शर्तों के अनुसार, उसे बताता है कि वह स्टेशन सुना गया; आपके बारे में कुछ नहीं भेजा जाता।

radioko इंटरनेट रेडियो स्टेशनों की एक मुफ़्त डायरेक्टरी है: radioko.com.`,
    keywords: ['रेडियो', 'लाइव रेडियो', 'इंटरनेट रेडियो', 'एफएम', 'रेडियो स्टेशन', 'radio', 'FM', 'बॉलीवुड', 'संगीत'],
    privacy: P('en'), terms: TERMS('en'),
  },
  ar: {
    summary: 'محطات راديو من كل أنحاء العالم مباشرة: اطلب المحطة باسمها، وراديوكو يشغلها لك.',
    description: `راديوكو (radioko) يجلب إلى أليكسا آلاف محطات الراديو من كل أنحاء العالم، مباشرة. اطلب المحطة باسمها، وراديوكو يشغل البث المباشر للمحطة نفسها.

جرّب أن تقول:
"أليكسا، اطلبي من راديوكو تشغيل {ex1}"
"أليكسا، اطلبي من راديوكو تشغيل {ex2}"
"أليكسا، افتحي راديوكو"

يبحث راديوكو عن المحطة أولاً في {country}، ثم في الإمارات والكويت ومصر ودول أخرى، فتستطيع أن تسمع محطات من الخارج أيضاً. أثناء التشغيل قل "أليكسا، التالي" أو "أليكسا، السابق" للانتقال إلى محطة أخرى من أكثر المحطات استماعاً في البلد نفسه، و"أليكسا، إيقاف مؤقت" أو "أليكسا، إيقاف" للإيقاف.

بلا حساب، بلا اشتراك، بلا إعلانات. لا يحفظ راديوكو أي شيء عنك: لا ما تطلبه ولا ما تسمعه. عندما تبدأ محطة من دليل Radio Browser المفتوح، يُبلغ راديوكو موقع Radio Browser بأنها شُغّلت، كما تطلب شروطه؛ ولا يُرسل أي شيء عنك.

راديوكو دليل مجاني لمحطات الراديو على الإنترنت: radioko.com.`,
    keywords: ['راديو', 'راديو مباشر', 'راديو الإنترنت', 'إذاعة', 'محطات راديو', 'إف إم', 'أخبار', 'موسيقى', 'قرآن'],
    privacy: P('ar'), terms: TERMS('ar'),
  },
};

// For Amazon's testers (one text for every locale).
export const TESTING = `No account or setup is needed. Open the skill ("Alexa, open Radioko") and ask for a station: "play KEXP" (en-US), "play LBC" (en-GB), "spiele Deutschlandfunk" (de-DE), "mets France Inter" (fr-FR), "pon Cadena SER" (es-ES), "metti Radio Deejay" (it-IT), "toque Kiss FM" (pt-BR), "speel Qmusic" (nl-NL), "FM世田谷をかけて" (ja-JP). One-shot: "Alexa, ask Radioko to play KEXP". A station name alone also works as the answer to "Which station would you like?". The skill plays each station's own public live stream with the AudioPlayer interface (an http-only station through radioko's HTTPS relay), so playback needs a device that plays audio. While a station plays: "next" and "previous" move to the neighbouring station of the same country in radioko's ranking; "pause", "resume", "stop" and "cancel" work as usual; "what's playing" or "repeat" says the station's name; loop and shuffle say that they are not possible on live radio, and "start over" reconnects the station. radioko (the invocation name) is our own brand, the name of our website radioko.com (whose privacy policy and terms this listing links) and of our apps on Google Play (com.radioko.app), the Microsoft Store, the Chrome Web Store, Microsoft Edge Add-ons and Firefox Add-ons. The skill stores no data about users and has no ads.`;
