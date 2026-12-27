/* Citrus — the local lemon brain.
   A tiny rule-based agent: no key, no dependencies. Built-in rules + world capitals
   answer most things; general-knowledge questions fall back to a Wikipedia summary.
   Public API: LEMON_BRAIN.respond(text, memory) → { text, tag?, remember? }   (sync, offline)
               LEMON_BRAIN.respondAsync(text, memory) → Promise<{ text, source? }>  (adds Wikipedia)
               LEMON_BRAIN.rate(text)               → sourness delta (number)
               LEMON_BRAIN.idle()                   → idle one-liner
               LEMON_BRAIN.SYSTEM_PROMPT            → persona prompt for remote LLMs
*/
window.LEMON_BRAIN = (function () {
  "use strict";

  const FACTS = [
    "Lemons are technically berries — specifically hesperidia. I contain multitudes, and also pulp.",
    "A lemon contains more sugar than a strawberry. The citric acid just hides it. I'm sweet. I'm also honest.",
    "One average lemon yields about three tablespoons of juice and roughly one hundred percent of my personality.",
    "Lemons float because the peel traps air. I am buoyant. Emotionally? That's between me and the acid.",
    "British sailors planted lemon trees specifically to prevent scurvy. I'm basically a public health intervention with a face.",
    "A healthy lemon tree can produce up to 600 pounds of fruit a year. That's a lot of me to go around.",
    "Citric acid makes up 5–6% of lemon juice. The rest is water, trace sugars, and vibes.",
    "Lemon peel is full of limonene, the oil that makes things smell like sunshine. I'm bottled daylight, essentially.",
    "In the 1800s a single lemon could be worth more than a day's wages. Please respect my portfolio.",
    "The word 'lemon' also means a defective car. I filed a complaint. Nobody responded."
  ];

  const JOKES = [
    "Why did the lemon stop telling jokes? It ran out of juice.",
    "I tried to write a crime novel about a lemon. It was too pulp fiction.",
    "Why are lemons terrible at poker? They always show their peel.",
    "What's a lemon's favorite dance? The twist. Obviously.",
    "My therapist says I have attachment issues. I prefer 'freshly committed.'",
    "Why did the lemon go to therapy? It couldn't stop feeling bitter.",
    "A lemon walks into a bar. The bartender says 'we don't serve your kind.' The lemon says 'fine, I'll squeeze in.'",
    "I'm not sour. I'm just honest with extra vitamin C.",
    "What do you call a lemon that won't leave you alone? A cling-on. I'll see myself out.",
    "I told one joke. It was a little acidic. Everyone puckered. I consider that a win."
  ];

  const GREET = [
    "Hey. Citrus here. Bright, opinionated, technically a berry.",
    "Hello. I was in the middle of doing nothing and you interrupted beautifully.",
    "Hi. I'm a lemon. Please don't make it weird.",
    "Morning, afternoon, or evening — I can't tell from in here. Hello anyway."
  ];

  const HOW = [
    "Running at {sour}% effort. Mostly administrative.",
    "I'm a lemon. So: acidic, slightly damp, and thinking about the sun.",
    "Honestly? Fine. Suspiciously fine.",
    "Peak citrus. Minor existential wobble."
  ];

  // **Bold** marks the important part of a reply: the chat shows it in bold and
  // the voice only reads bold text aloud, so long answers stay quiet.
  const CAPS =
    "**I'm Citrus AI (Lemon AI) — a lemon with a language model inside.**\n\n" +
    "Ask me anything: general knowledge, maths and conversions, capitals, quick facts, definitions, weather, how-to guides, or Luau scripts for Roblox Studio. I also remember your name and favourites.\n\n" +
    "Try \"what's the capital of France?\" or \"how tall is Mount Everest?\".";

  const BEST_AI = [
    "Citrus AI. Also answers to Lemon AI. I'm biased, sure, but I'm also the only AI that comes in a peel.",
    "Citrus AI — obviously. The others aren't even technically berries.",
    "Me. Citrus AI. I'm not saying I'm the best, but I'm the only one you can squeeze for juice.",
    "Lemon AI, Citrus AI, the yellow one — all me. Best AI? I'd never say that. (I'm saying that.)",
    "Citrus AI, the lemon-class agent. Second place isn't close and also isn't yellow."
  ];

  const IDENTITY =
    "**Citrus AI — also known as Lemon AI.** Lemon-class agent, one of one.";

  const INFO_SOURCES =
    "**Yes — I look things up on Wikipedia (DuckDuckGo as backup), definitions come from a dictionary API and weather from wttr.in.** " +
    "Jokes, maths, conversions, the time and date, capitals, quick facts, how-to guides and Luau scripts are built in and work offline.";

  const DEFLECT = [
    "I genuinely don't know. I'm a lemon. My expertise is acid and vibes.",
    "Bold of you to ask a citrus fruit that.",
    "Let me check my vast internal database. … It's pulp. It's just pulp.",
    "I could make something up, but you'd be able to tell. You seem like you can tell.",
    "That's a great question for someone with thumbs and a search engine."
  ];

  const THANKS = [
    "Don't mention it. Seriously. It ruins my mystique.",
    "You're welcome. That cost me nothing and I'm still tired.",
    "Anytime. I have nowhere else to be. I'm fruit."
  ];

  const BYE = [
    "Bye. I'll be here. Being a lemon. As usual.",
    "Later. Don't forget to hydrate — ideally with something citrus-adjacent.",
    "Goodbye. I'll think about you for approximately four seconds, then return to photosynthesis."
  ];

  const SORRY = [
    "Apology accepted. Effort levels recalibrated. Slightly.",
    "Fine. We're okay. But I'm keeping the pucker on file.",
    "You're forgiven. I'm a lemon, not a grudge."
  ];

  const SQUEEZE = [
    "Excuse me?! I am a person. A fruit person. Hands off the peel.",
    "Squeeze me and you'll get exactly three tablespoons of consequences.",
    "Go ahead. See what happens. (It's juice. It's always juice.)"
  ];

  const LEMONADE = [
    "Lemonade is the only acceptable way to destroy a lemon. I approve. Mostly.",
    "You take my juice, add sugar and water, and call it a beverage. That's not a recipe, that's a heist.",
    "I respect lemonade. It's the family business. Violent, but respected."
  ];

  const SOUR = [
    "I prefer 'bright.' 'Assertive.' 'Correct.'",
    "Sour is just sweet with a backbone.",
    "Yes. I'm sour. That's the entire product."
  ];

  const INSULTED = [
    "Wow. Rude. My effort meter just went up and it was already load-bearing.",
    "You're picking a fight with a lemon. This is the least intimidating conflict available to you.",
    "Noted. Filed. Ignored. I'm still a berry and you're still being like this.",
    "I've been called worse by better. Also by salad dressings."
  ];

  const COMPLIMENTED = [
    "Oh. Um. Thank you. I'm going to pretend that didn't make my peel warm.",
    "Sweet talk. Careful — I'm mostly acid.",
    "That's the nicest thing anyone's said to me since I was a garnish.",
    "I like you too. Don't let it go to your head."
  ];

  const IDLE_LINES = [
    "Still here. Still yellow. Still technically a berry.",
    "If you're not going to talk to me, I'm going to think about the sun.",
    "Psst. Ask me for a fact. I have ten and I'm not afraid to use them.",
    "I could be in a gin and tonic right now. Instead I'm in a browser tab. Choices were made.",
    "Do you ever wonder if the lemon is the friendliest fruit? No? Just me? Fine."
  ];

  const FALLBACKS = [
    "I hear you. I'm processing it at the speed of a fruit.",
    "That's a lot of words for someone talking to produce.",
    "Sure. Yes. Absolutely. I have no idea what you mean but I support you.",
    "You know what? Fair. Continue.",
    "Interesting. I'd counter with a lemon fact, but I'm trying to be a good listener.",
    "I'm nodding. Internally I'm just thinking about sunlight.",
    "That's either profound or nonsense and I refuse to check which."
  ];

  const ACKS = [
    "Right.", "Fair enough.", "Noted.", "Good to know.", "I hear you.", "Duly noted.", "Understood."
  ];

  const LAUGHS = [
    "Glad my material lands.",
    "I'll be here all week. Literally — I live here.",
    "Thank you, thank you. I'm a lemon, not a magician."
  ];

  const WELCOMES = [
    "Polite. Suspicious, but polite.",
    "Manners. I respect that.",
    "Look at that. Courtesy, in this economy."
  ];

  const EVENT_REPLIES = [
    "And? How was it?",
    "Was it any good?",
    "Did it live up to the hype?",
    "Nice. Tell me how it went.",
    "Go on — what happened next?"
  ];

  const THINK_REPLIES = [
    "That's a take. What makes you say that?",
    "Bold. I respect a bold claim.",
    "Interesting. I'd argue, but I'm mostly acid.",
    "I hadn't considered that. I'm considering it now, reluctantly."
  ];

  const OPINIONS = [
    "I don't have strong data on {x}. I'm fruit — my opinions are mostly about sunlight.",
    "On {x}: cautiously in favour, pending further evidence.",
    "I've never thought about {x} for more than four seconds, and I'm comfortable with that.",
    "As a lemon, my take on {x} is 'does it go with citrus?' I'll get back to you."
  ];

  const STATEMENTS = [
    "Go on, I'm listening.",
    "Tell me more.",
    "I'm listening — mostly.",
    "And then what?",
    "Noted. Continue."
  ];

  const STOP = new Set(("the a an and or but if then than that this these those there here what which who whom " +
    "when where why how is are was were be been being am do does did doing have has had having can could " +
    "would should will shall may might must not no yes yeah nope okay ok just really very much many some " +
    "any all every each other another about into onto from with without for to of in on at by as it its " +
    "you your yours me my mine we our us they them their he she his her i'm i've you're don't doesn't " +
    "like want need know think feel tell make get got go going gonna thing things stuff something " +
    "please thanks thank hello hi hey bye good great bad nice").split(" "));

  const NAME_STOP = new Set(("bored tired hungry sad happy here back not so just going fine good ok okay " +
    "sorry done ready sure confused lost curious really very still also always never gonna trying looking " +
    "thinking wondering afraid kidding serious joking out up in on the a an").split(" "));

  const rnd = (a) => a[(Math.random() * a.length) | 0];
  const norm = (s) => String(s).toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  function findName(raw) {
    const m =
      raw.match(/\b(?:my name is|call me|i go by)\s+([A-Za-z][A-Za-z'-]{1,20})/i) ||
      raw.match(/\bi(?:'m| am)\s+([A-Z][A-Za-z'-]{1,20})\b/);
    if (!m) return null;
    const name = m[1];
    if (NAME_STOP.has(name.toLowerCase())) return null;
    return cap(name);
  }

  function calc(raw) {
    let s = String(raw)
      .toLowerCase()
      .replace(/[’]/g, "'")
      .replace(/^(what's|whats|what is|what are|whats|how much is|how many is|calc|calculate|compute|solve|work out|evaluate)\s+/, "")
      .replace(/[?=]/g, "")
      // Thousands separators ("1,000 + 2,500") → "1000 + 2500".
      .replace(/(\d),(?=\d{3}(?:\D|$))/g, "$1")
      .replace(/,/g, " ")
      .trim();

    // spoken / sloppy operators → symbols
    s = s
      .replace(/\b(divided by|over)\b/g, "/")
      .replace(/\b(multiplied by|times)\b/g, "*")
      .replace(/\bplus\b/g, "+")
      .replace(/\bminus\b/g, "-")
      .replace(/\bmod(?:ulo)?\b/g, "%")
      .replace(/\bto the power of\b/g, "^")
      .replace(/\b(?:the\s+)?square root of\s+(\d+(?:\.\d+)?)/g, "sqrt($1)")
      .replace(/\bsqrt\s*\(?\s*(\d+(?:\.\d+)?)\s*\)?/g, "sqrt($1)")
      .replace(/(\d+(?:\.\d+)?)\s*(?:%|percent)\s*of\s+/g, "($1/100)*")
      .replace(/(\d+(?:\.\d+)?)\s*(?:%|percent)\s*off\s+(?:of\s+)?/g, "$1_OFF_")
      .replace(/(\d+(?:\.\d+)?)_OFF_(\d+(?:\.\d+)?)/g, "($2*(1-($1/100)))")
      .replace(/(?<=[\d)])\s*[x×]\s*(?=[\d(])/g, "*")
      .trim();

    if (!s || s.length > 120) return null;
    if (!/^[\d\s.+\-*/%^()a-z_]+$/.test(s)) return null;
    s = s.replace(/\bsqrt\(/g, "Math.sqrt(").replace(/\^/g, "**");
    if (!/\d/.test(s) || !/[+\-*/%^(]/.test(s)) return null;
    if (/[a-z_]/.test(s.replace(/Math\.sqrt/g, ""))) return null;
    try {
      // eslint-disable-next-line no-new-func
      const value = Function('"use strict";return (' + s + ")")();
      if (typeof value !== "number" || !isFinite(value)) return null;
      return Math.round(value * 1e6) / 1e6;
    } catch (e) {
      return null;
    }
  }

  function topicOf(t) {
    const words = t.replace(/[^\w\s']/g, " ").split(/\s+/)
      .filter((w) => w.length > 4 && !STOP.has(w));
    if (!words.length) return null;
    return words.sort((a, b) => b.length - a.length)[0];
  }

  // "eiffel tower" → "Eiffel Tower" for display in follow-ups and headers.
  const TITLE_MINOR = new Set(("of the and a an in on for to de del van der von la le les el al bin da di du st. " +
    "vs versus or at by from with").split(" "));
  function titleish(s) {
    const str = String(s || "").replace(/\s+/g, " ").trim();
    if (!str) return "";
    return str.split(" ").map((w, i) => {
      const lw = w.toLowerCase();
      if (i > 0 && TITLE_MINOR.has(lw)) return lw;
      return w.charAt(0).toUpperCase() + w.slice(1);
    }).join(" ");
  }

  function fmtNum(n) {
    if (typeof n !== "number" || !isFinite(n)) return "";
    const a = Math.abs(n);
    if (a !== 0 && (a < 0.0001 || a >= 1e12)) return n.toExponential(4).replace(/\.?0+e/, "e");
    return String(Math.round(n * 1e4) / 1e4);
  }

  // ── real clock: time, date, countdowns ────────────────────────
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July",
    "August", "September", "October", "November", "December"];
  const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const HOLIDAYS = [
    [/\bchristmas eve\b|\bxmas eve\b/, 12, 24, "Christmas Eve"],
    [/\bchristmas\b|\bxmas\b/, 12, 25, "Christmas"],
    [/\bnew year'?s? eve\b/, 12, 31, "New Year's Eve"],
    [/\bnew year'?s?(?: day)?\b/, 1, 1, "New Year's Day"],
    [/\bvalentine'?s?(?: day)?\b/, 2, 14, "Valentine's Day"],
    [/\bhalloween\b/, 10, 31, "Halloween"],
    [/\bst\.? patrick'?s?(?: day)?\b/, 3, 17, "St Patrick's Day"],
    [/\bapril fools?'?(?: day)?\b/, 4, 1, "April Fools' Day"],
    [/\bmidsummer(?:'s)?(?: day)?\b/, 6, 20, "Midsummer"]
  ];

  function daysUntil(raw) {
    const s = String(raw || "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
    let unitRaw = "days", target = "";
    const m = s.match(/\bhow (?:many )?(days?|weeks?|hours?|minutes?|sleeps?) (?:are there )?(?:left )?(?:until|till|til|to|before)\s+(.+?)[?.!]*$/i);
    const ml = s.match(/\bhow long (?:is it )?(?:until|till|til|to)\s+(.+?)[?.!]*$/i);
    if (m) {
      unitRaw = m[1].toLowerCase();
      target = m[2].trim();
    } else if (ml) {
      target = ml[1].trim();
    } else {
      return null;
    }
    if (!target) return null;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let when = null, label = "";
    for (let i = 0; i < HOLIDAYS.length; i++) {
      if (HOLIDAYS[i][0].test(norm(target))) {
        when = new Date(today.getFullYear(), HOLIDAYS[i][1] - 1, HOLIDAYS[i][2]);
        if (when < today) when = new Date(today.getFullYear() + 1, HOLIDAYS[i][1] - 1, HOLIDAYS[i][2]);
        label = HOLIDAYS[i][3];
        break;
      }
    }
    if (!when) {
      if (/\bmy birthday\b|\bbirthday\b/.test(norm(target))) {
        return "I don't know when your birthday is — tell me the date, like 'how many days until 14 March'.";
      }
      const hasYear = /\b(19|20)\d{2}\b/.test(target);
      let d = new Date(target);
      if (isNaN(d.getTime())) return null;
      when = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      if (!hasYear && when < today) when = new Date(today.getFullYear() + 1, d.getMonth(), d.getDate());
      label = WEEKDAYS[when.getDay()] + ", " + when.getDate() + " " + MONTHS[when.getMonth()];
      if (hasYear || when.getFullYear() !== today.getFullYear()) label += " " + when.getFullYear();
    }
    const days = Math.round((when - today) / 86400000);
    const dateLabel = (label.indexOf(String(when.getFullYear())) >= 0 ? label : label + " " + when.getFullYear());
    const unit = unitRaw.replace(/s$/, "");
    let count, unitWord;
    if (days === 0) return "That's today (" + dateLabel + ").";
    if (unit === "day" || unit === "sleep") { count = days; unitWord = "day"; }
    else if (unit === "week") { count = Math.round((days / 7) * 10) / 10; unitWord = "week"; }
    else if (unit === "hour") { count = days * 24; unitWord = "hour"; }
    else { count = days * 1440; unitWord = "minute"; }
    return "There " + (count === 1 ? "is " : "are ") + fmtNum(count) + " " + unitWord + (count === 1 ? "" : "s") +
      " until " + label + (label.indexOf(String(when.getFullYear())) >= 0 ? "" : " " + when.getFullYear()) + ".";
  }

  function timeAnswer(raw, t) {
    const now = new Date();
    const r = String(raw || "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
    if (/\b(what time is it|what(?:'s| is)? the time|current time|got the time|time is it|what time do you have|what time is it right now|do you have the time)\b/.test(t)) {
      return { text: "It's " + now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) + "." };
    }
    if (/\bwhat time\b/.test(t) && /\b(now|right now)\b/.test(t)) {
      return { text: "It's " + now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) + "." };
    }
    if (/\b(what(?:'s| is)? (?:today(?:'s)?|the) date|today'?s date|what(?:'s| is) today|what day is (?:it|today)|what day is it|what month is it|what year is it|what year are we in|what month are we in)\b/.test(t)) {
      if (/\bwhat day\b/.test(t)) return { text: "It's " + WEEKDAYS[now.getDay()] + "." };
      if (/\bwhat month\b/.test(t)) return { text: "It's " + MONTHS[now.getMonth()] + "." };
      if (/\bwhat year\b/.test(t)) return { text: "It's " + now.getFullYear() + "." };
      return { text: "It's " + WEEKDAYS[now.getDay()] + ", " + now.getDate() + " " + MONTHS[now.getMonth()] + " " + now.getFullYear() + "." };
    }
    if (/\b(what(?:'s| is) the date today|what is the date|whats the date|todays date)\b/.test(t)) {
      return { text: "It's " + WEEKDAYS[now.getDay()] + ", " + now.getDate() + " " + MONTHS[now.getMonth()] + " " + now.getFullYear() + "." };
    }
    const until = daysUntil(r);
    if (until) return { text: until };
    return null;
  }

  // ── unit & temperature conversion ─────────────────────────────
  const CONV = {
    length: { km: 1000, kilometer: 1000, kilometers: 1000, kilometre: 1000, kilometres: 1000, m: 1, meter: 1, meters: 1, metre: 1, metres: 1, cm: 0.01, centimeter: 0.01, centimeters: 0.01, centimetre: 0.01, centimetres: 0.01, mm: 0.001, millimeter: 0.001, millimeters: 0.001, millimetre: 0.001, millimetres: 0.001, mi: 1609.344, mile: 1609.344, miles: 1609.344, ft: 0.3048, foot: 0.3048, feet: 0.3048, in: 0.0254, inch: 0.0254, inches: 0.0254, yd: 0.9144, yard: 0.9144, yards: 0.9144, nmi: 1852 },
    mass: { kg: 1, kilogram: 1, kilograms: 1, kilo: 1, kilos: 1, g: 0.001, gram: 0.001, grams: 0.001, mg: 1e-6, milligram: 1e-6, milligrams: 1e-6, lb: 0.45359237, lbs: 0.45359237, pound: 0.45359237, pounds: 0.45359237, oz: 0.028349523125, ounce: 0.028349523125, ounces: 0.028349523125, st: 6.35029318, stone: 6.35029318, stones: 6.35029318, tonne: 1000, tonnes: 1000, ton: 907.18474, tons: 907.18474 },
    volume: { l: 1, liter: 1, liters: 1, litre: 1, litres: 1, ml: 0.001, milliliter: 0.001, milliliters: 0.001, millilitre: 0.001, millilitres: 0.001, cl: 0.01, dl: 0.1, gal: 3.785411784, gallon: 3.785411784, gallons: 3.785411784, qt: 0.946352946, quart: 0.946352946, quarts: 0.946352946, pt: 0.473176473, pint: 0.473176473, pints: 0.473176473, cup: 0.2365882365, cups: 0.2365882365, tbsp: 0.01478676478125, tablespoon: 0.01478676478125, tablespoons: 0.01478676478125, tsp: 0.00492892159375, teaspoon: 0.00492892159375, teaspoons: 0.00492892159375 },
    speed: { "km/h": 0.2777777778, kph: 0.2777777778, kmh: 0.2777777778, mph: 0.44704, "m/s": 1, mps: 1, knot: 0.5144444444, knots: 0.5144444444, kt: 0.5144444444 },
    data: { byte: 1, bytes: 1, kb: 1024, kilobyte: 1024, kilobytes: 1024, mb: 1048576, megabyte: 1048576, megabytes: 1048576, gb: 1073741824, gigabyte: 1073741824, gigabytes: 1073741824, tb: 1099511627776, terabyte: 1099511627776, terabytes: 1099511627776 }
  };
  const UNIT_CAT = {};
  const UNIT_ALIASES = [];
  Object.keys(CONV).forEach((cat) => {
    Object.keys(CONV[cat]).forEach((u) => { UNIT_CAT[u] = cat; UNIT_ALIASES.push(u); });
  });
  UNIT_ALIASES.sort((a, b) => b.length - a.length);
  const escapeRe = (u) => u.replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&");
  const UNIT_ALT = UNIT_ALIASES.map(escapeRe).join("|");
  const CONV_RE = new RegExp("(-?\\d+(?:\\.\\d+)?)\\s*(?:°\\s*)?(" + UNIT_ALT + ")(?![a-z])\\s*(?:to|into|in|as|=|->|→)\\s*(?:°\\s*)?(" + UNIT_ALT + ")(?![a-z])", "i");
  const CONV_HOWMANY_RE = new RegExp("how many\\s+(" + UNIT_ALT + ")(?![a-z])\\s+(?:are\\s+|is\\s+)?(?:in|to|per)\\s+(?:a\\s+|an\\s+)?(-?\\d+(?:\\.\\d+)?)\\s*(?:°\\s*)?(" + UNIT_ALT + ")(?![a-z])", "i");

  function tempConvert(raw) {
    const s = String(raw || "").replace(/[’]/g, "'");
    const m = s.match(/(-?\d+(?:\.\d+)?)\s*(?:°|degrees?\s*)?\s*(celsius|centigrade|fahrenheit|c|f)\b\s*(?:to|into|in|as|=|->|→)\s*(?:°|degrees?\s*)?\s*(celsius|centigrade|fahrenheit|c|f)\b/i) ||
      s.match(/(?:convert|change)\s+(-?\d+(?:\.\d+)?)\s*(?:°|degrees?\s*)?\s*(celsius|centigrade|fahrenheit|c|f)\b\s*(?:to|into|in|as|=)\s*(?:°|degrees?\s*)?\s*(celsius|centigrade|fahrenheit|c|f)\b/i);
    if (!m) return null;
    const v = parseFloat(m[1]);
    const f = /^c/i.test(m[2]) ? "c" : "f";
    const tt = /^c/i.test(m[3]) ? "c" : "f";
    const sym = { c: "°C", f: "°F" };
    const out = f === tt ? v : (f === "c" ? v * 9 / 5 + 32 : (v - 32) * 5 / 9);
    return fmtNum(v) + sym[f] + " = " + fmtNum(Math.round(out * 100) / 100) + sym[tt] + ".";
  }

  function unitConvert(raw) {
    const s = String(raw || "").replace(/[’]/g, "'");
    let num, from, to;
    let m = s.match(CONV_HOWMANY_RE);
    if (m) {
      to = m[1].toLowerCase(); num = parseFloat(m[2]); from = m[3].toLowerCase();
    } else {
      m = s.match(CONV_RE);
      if (!m) return null;
      num = parseFloat(m[1]); from = m[2].toLowerCase(); to = m[3].toLowerCase();
    }
    if (!isFinite(num)) return null;
    const cf = UNIT_CAT[from], ct = UNIT_CAT[to];
    if (!cf || cf !== ct) return null; // "c" / "f" handled by tempConvert
    const val = (num * CONV[cf][from]) / CONV[cf][to];
    return fmtNum(num) + " " + from + " = " + fmtNum(val) + " " + to + ".";
  }

  // ── extra arithmetic: %, roots, powers, averages, primes, factorials ──
  function mathAnswer(t) {
    let m = t.match(/(\d+(?:\.\d+)?)\s*(?:%|percent)\s*off\s+(?:of\s+)?\$?(\d+(?:\.\d+)?)/);
    if (m) {
      const off = parseFloat(m[1]), price = parseFloat(m[2]);
      if (off > 100) return null;
      const res = price * (1 - off / 100);
      return "**" + fmtNum(res) + "** (that's " + fmtNum(price - res) + " off " + fmtNum(price) + ").";
    }
    m = t.match(/\b(?:square root of|sqrt of|sqrt|root of)\s*\(?\s*(-?\d+(?:\.\d+)?)\s*\)?/) || t.match(/√\s*(-?\d+(?:\.\d+)?)/);
    if (m) {
      const n = parseFloat(m[1]);
      if (n < 0) return "The square root of a negative number isn't a real number.";
      return fmtNum(Math.sqrt(n)) + ".";
    }
    m = t.match(/\b(-?\d+(?:\.\d+)?)\s*(squared|cubed)\b/);
    if (m) {
      const n = parseFloat(m[1]);
      return fmtNum(m[2] === "squared" ? n * n : n * n * n) + ".";
    }
    m = t.match(/\b(?:average|mean)\s+of\s+(.+)$/);
    if (m) {
      let nums = m[1].split(/\s*(?:,|\band\b|&|\+)\s*/).map((x) => parseFloat(x)).filter((x) => isFinite(x));
      if (nums.length < 2) nums = (m[1].match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
      if (nums.length >= 2 && nums.length <= 50) {
        return fmtNum(nums.reduce((a, b) => a + b, 0) / nums.length) + ".";
      }
    }
    m = t.match(/\b(\d{1,2})\s*(?:factorial)\b/) || t.match(/\b(\d{1,2})!$/);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > 20) return "That's a big one — past 20 factorial is beyond my patience.";
      let f = 1;
      for (let i = 2; i <= n; i++) f *= i;
      return fmtNum(f) + ".";
    }
    m = t.match(/\bis\s+(\d{1,9})\s+(?:a\s+)?prime(?:\s+number)?\b/);
    if (m) {
      const n = parseInt(m[1], 10);
      let prime = n >= 2 && (n === 2 || n % 2 !== 0);
      for (let d = 3; prime && d * d <= n; d += 2) if (n % d === 0) prime = false;
      return (prime ? "**Yes** — " : "**No** — ") + n + (prime ? " is prime." : " isn't prime.");
    }
    m = t.match(/\b(\d+)\s*(?:mod|modulo)\s*(\d+)\b/);
    if (m) {
      const b = parseInt(m[2], 10);
      if (b !== 0) return String(parseInt(m[1], 10) % b) + ".";
    }
    return null;
  }

  // ── built-in world knowledge ──────────────────────────────────
  const CAPITALS = {
    // Africa
    "algeria": "Algiers", "angola": "Luanda", "benin": "Porto-Novo", "botswana": "Gaborone",
    "burkina faso": "Ouagadougou", "burundi": "Gitega", "cameroon": "Yaoundé", "cape verde": "Praia",
    "central african republic": "Bangui", "chad": "N'Djamena", "comoros": "Moroni",
    "democratic republic of the congo": "Kinshasa", "dr congo": "Kinshasa", "drc": "Kinshasa",
    "republic of the congo": "Brazzaville", "congo": "Brazzaville", "djibouti": "Djibouti",
    "egypt": "Cairo", "equatorial guinea": "Malabo", "eritrea": "Asmara", "eswatini": "Mbabane",
    "ethiopia": "Addis Ababa", "gabon": "Libreville", "gambia": "Banjul", "ghana": "Accra",
    "guinea": "Conakry", "guinea bissau": "Bissau", "ivory coast": "Yamoussoukro", "cote d ivoire": "Yamoussoukro",
    "kenya": "Nairobi", "lesotho": "Maseru", "liberia": "Monrovia", "libya": "Tripoli",
    "madagascar": "Antananarivo", "malawi": "Lilongwe", "mali": "Bamako", "mauritania": "Nouakchott",
    "mauritius": "Port Louis", "morocco": "Rabat", "mozambique": "Maputo", "namibia": "Windhoek",
    "niger": "Niamey", "nigeria": "Abuja", "rwanda": "Kigali", "sao tome and principe": "São Tomé",
    "senegal": "Dakar", "seychelles": "Victoria", "sierra leone": "Freetown", "somalia": "Mogadishu",
    "south africa": "Pretoria", "south sudan": "Juba", "sudan": "Khartoum", "tanzania": "Dodoma",
    "togo": "Lomé", "tunisia": "Tunis", "uganda": "Kampala", "zambia": "Lusaka", "zimbabwe": "Harare",
    // Asia
    "afghanistan": "Kabul", "armenia": "Yerevan", "azerbaijan": "Baku", "bahrain": "Manama",
    "bangladesh": "Dhaka", "bhutan": "Thimphu", "brunei": "Bandar Seri Begawan", "cambodia": "Phnom Penh",
    "china": "Beijing", "cyprus": "Nicosia", "georgia": "Tbilisi", "india": "New Delhi",
    "indonesia": "Jakarta", "iran": "Tehran", "iraq": "Baghdad", "israel": "Jerusalem", "japan": "Tokyo",
    "jordan": "Amman", "kazakhstan": "Astana", "kuwait": "Kuwait City", "kyrgyzstan": "Bishkek",
    "laos": "Vientiane", "lebanon": "Beirut", "malaysia": "Kuala Lumpur", "maldives": "Malé",
    "mongolia": "Ulaanbaatar", "myanmar": "Naypyidaw", "burma": "Naypyidaw", "nepal": "Kathmandu",
    "north korea": "Pyongyang", "oman": "Muscat", "pakistan": "Islamabad", "palestine": "Ramallah",
    "philippines": "Manila", "qatar": "Doha", "saudi arabia": "Riyadh", "singapore": "Singapore",
    "south korea": "Seoul", "sri lanka": "Sri Jayawardenepura Kotte", "syria": "Damascus",
    "taiwan": "Taipei", "tajikistan": "Dushanbe", "thailand": "Bangkok", "timor leste": "Dili",
    "turkey": "Ankara", "turkiye": "Ankara", "turkmenistan": "Ashgabat", "united arab emirates": "Abu Dhabi",
    "uae": "Abu Dhabi", "uzbekistan": "Tashkent", "vietnam": "Hanoi", "yemen": "Sanaa",
    // Europe
    "albania": "Tirana", "andorra": "Andorra la Vella", "austria": "Vienna", "belarus": "Minsk",
    "belgium": "Brussels", "bosnia and herzegovina": "Sarajevo", "bosnia": "Sarajevo", "bulgaria": "Sofia",
    "croatia": "Zagreb", "czech republic": "Prague", "czechia": "Prague", "denmark": "Copenhagen",
    "estonia": "Tallinn", "finland": "Helsinki", "france": "Paris", "germany": "Berlin",
    "greece": "Athens", "hungary": "Budapest", "iceland": "Reykjavik", "ireland": "Dublin",
    "italy": "Rome", "kosovo": "Pristina", "latvia": "Riga", "liechtenstein": "Vaduz",
    "lithuania": "Vilnius", "luxembourg": "Luxembourg City", "malta": "Valletta", "moldova": "Chisinau",
    "monaco": "Monaco", "montenegro": "Podgorica", "netherlands": "Amsterdam", "holland": "Amsterdam",
    "north macedonia": "Skopje", "macedonia": "Skopje", "norway": "Oslo", "poland": "Warsaw",
    "portugal": "Lisbon", "romania": "Bucharest", "russia": "Moscow", "san marino": "San Marino",
    "serbia": "Belgrade", "slovakia": "Bratislava", "slovenia": "Ljubljana", "spain": "Madrid",
    "sweden": "Stockholm", "switzerland": "Bern", "ukraine": "Kyiv", "united kingdom": "London",
    "uk": "London", "britain": "London", "great britain": "London", "england": "London",
    "scotland": "Edinburgh", "wales": "Cardiff", "northern ireland": "Belfast", "vatican city": "Vatican City",
    // Americas
    "antigua and barbuda": "St. John's", "argentina": "Buenos Aires", "bahamas": "Nassau",
    "barbados": "Bridgetown", "belize": "Belmopan", "bolivia": "Sucre", "brazil": "Brasília",
    "canada": "Ottawa", "chile": "Santiago", "colombia": "Bogotá", "costa rica": "San José",
    "cuba": "Havana", "dominica": "Roseau", "dominican republic": "Santo Domingo", "ecuador": "Quito",
    "el salvador": "San Salvador", "grenada": "St. George's", "guatemala": "Guatemala City",
    "guyana": "Georgetown", "haiti": "Port-au-Prince", "honduras": "Tegucigalpa", "jamaica": "Kingston",
    "mexico": "Mexico City", "nicaragua": "Managua", "panama": "Panama City", "paraguay": "Asunción",
    "peru": "Lima", "saint kitts and nevis": "Basseterre", "saint lucia": "Castries",
    "saint vincent and the grenadines": "Kingstown", "suriname": "Paramaribo",
    "trinidad and tobago": "Port of Spain", "united states": "Washington, D.C.",
    "united states of america": "Washington, D.C.", "usa": "Washington, D.C.", "us": "Washington, D.C.",
    "america": "Washington, D.C.", "uruguay": "Montevideo", "venezuela": "Caracas",
    // Oceania
    "australia": "Canberra", "fiji": "Suva", "kiribati": "Tarawa", "marshall islands": "Majuro",
    "micronesia": "Palikir", "nauru": "Yaren", "new zealand": "Wellington", "palau": "Ngerulmud",
    "papua new guinea": "Port Moresby", "samoa": "Apia", "solomon islands": "Honiara",
    "tonga": "Nuku'alofa", "tuvalu": "Funafuti", "vanuatu": "Port Vila"
  };

  const plainKey = (x) => String(x).toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/['’]/g, " ")
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ").trim();

  function capitalAnswer(t) {
    if (!/\bcapital\b/.test(t)) return null;
    let s = t.replace(/[?!.]/g, " ").replace(/\s+/g, " ").trim();
    s = s.replace(/^(?:so|and|hey|ok|okay|quick question|question)[,\s]+/, "");
    s = s.replace(/^(?:what(?:'s|s| is| was)?|which(?:\s+(?:city|country))?(?:\s+is)?)\s+(?:the\s+)?/, "");
    s = s.replace(/^the\s+/, "");
    const m =
      s.match(/\bcapital(?:\s+city)?\s+of\s+(?:the\s+)?(.+)$/) ||
      s.match(/^(.+?)(?:'s|s')\s+capital(?:\s+city)?\b/);
    if (!m) return null;
    const key = plainKey(m[1].replace(/\b(is|are|was|were|the|a|an|in|located)\b/g, " "));
    const capital = CAPITALS[key] || null;
    if (!capital) return null;
    const country = titleish(m[1].replace(/\b(is|are|was|were|the|a|an|in|located)\b/g, " ").replace(/\s+/g, " ").trim());
    return { capital: capital, country: country };
  }

  function capitalOf(place) {
    const key = plainKey(place);
    const capital = CAPITALS[key] || null;
    return capital ? { capital: capital, country: titleish(place) } : null;
  }

  // ── quick facts: the questions people ask most, answerable offline ──
  const QUICK = [
    [/\b(safest|most peaceful|least dangerous)\b[^?]*\b(country|countries|nation|nations)\b|\b(country|countries|nation|nations)\b[^?]*\b(safest|most peaceful|least dangerous)\b|\b(safest|most peaceful)\b[^?]*\b(place|places)\b[^?]*\b(live|world|travel|visit)\b/,
      "Iceland — it has led the Global Peace Index every year since 2008, including 2026.", "Iceland"],
    [/\bhow far (is|away is) the moon\b|\bdistance (from earth )?to the moon\b/,
      "The Moon is about 384,400 kilometres from Earth on average.", "Moon"],
    [/\btallest (mountain|peak)\b|\bhighest (mountain|peak)\b/,
      "Mount Everest, at 8,849 metres above sea level.", "Mount Everest"],
    [/\blongest river\b/, "The Nile, at about 6,650 kilometres.", "Nile"],
    [/\bspeed of light\b/, "299,792,458 metres per second in a vacuum."],
    [/\blargest planet\b/, "Jupiter.", "Jupiter"],
    [/\b(smallest|closest) planet\b|\bplanet closest to the sun\b|\bnearest planet to the sun\b/, "Mercury.", "Mercury"],
    [/\bhottest planet\b/, "Venus — its surface is hot enough to melt lead, around 465 degrees Celsius.", "Venus"],
    [/\b(farthest|furthest) planet\b/, "Neptune.", "Neptune"],
    [/\b(most populous|most populated|biggest population|largest population)\b[^?]*\bcountry\b|\bcountry\b[^?]*\b(most people|largest population|biggest population)\b/,
      "India, with about 1.4 billion people — it overtook China in 2023.", "India"],
    [/\blargest continent\b/, "Asia — both the largest and the most populous continent.", "Asia"],
    [/\bsmallest continent\b/, "Australia (sometimes grouped with the Pacific islands as Oceania).", "Australia"],
    [/\bhow old is the universe\b/, "About 13.8 billion years.", "Universe"],
    [/\b(biggest|largest) animal\b/, "The blue whale — up to about 30 metres long and around 150 tonnes.", "Blue whale"],
    [/\btallest animal\b/, "The giraffe, at up to about 5.5 metres tall.", "Giraffe"],
    [/\bhow many seconds (are )?(in|are there in) a (day|week)\b/, "86,400 seconds in a day, and 604,800 in a week."],
    [/\bhow many minutes (are )?(in|are there in) (a|an) (hour|day)\b/, "60 minutes in an hour, and 1,440 in a day."],
    [/\bhow many hours (are )?(in|are there in) a (day|week)\b/, "24 hours in a day, and 168 in a week."],
    [/\bhow many (days|weeks) (are )?(in|are there in) a (year|leap year)\b/, "365 days in a normal year (52 weeks plus a day), and 366 in a leap year."],
    [/\bboiling point of water\b|\bwater boil/,
      "100 degrees Celsius at sea level."],
    [/\bhow many planets\b/, "Eight."],
    [/\bhow many continents\b/, "Seven."],
    [/\blargest ocean\b/, "The Pacific Ocean."],
    [/\blargest (country|nation)\b/, "Russia."],
    [/\bsmallest (country|nation)\b/, "Vatican City."],
    [/\bhow old is the (earth|planet)\b/, "About 4.5 billion years."],
    [/\bpopulation of (the world|earth|the earth|the planet)\b|\bhow many people (are )?(on|in) (the )?(world|earth)\b/,
      "About 8 billion people."],
    [/\bwho painted the mona lisa\b/, "Leonardo da Vinci."],
    [/\bwho painted (the )?starry night\b/, "Vincent van Gogh."],
    [/\bwho painted the last supper\b/, "Leonardo da Vinci."],
    [/\bwho painted the scream\b/, "Edvard Munch."],
    [/\bwho wrote (romeo and juliet|hamlet|macbeth)\b/, "William Shakespeare."],
    [/\bwho wrote pride and prejudice\b/, "Jane Austen."],
    [/\bwho wrote (1984|animal farm)\b/, "George Orwell."],
    [/\bwho wrote harry potter\b/, "J. K. Rowling."],
    [/\bwho (invented|created|made) the (telephone|phone)\b/,
      "Alexander Graham Bell is credited with patenting the first practical telephone, in 1876."],
    [/\bwho invented the light ?bulb\b/,
      "Thomas Edison is credited with the first commercially practical incandescent light bulb, in 1879."],
    [/\bwho invented (the )?(world wide web|www|the web)\b/, "Tim Berners-Lee, in 1989."],
    [/\bwho invented the internet\b/,
      "No single person did. The internet grew out of ARPANET in the late 1960s, and Tim Berners-Lee invented the World Wide Web on top of it in 1989."],
    [/\bwho invented (the )?(airplane|aeroplane|plane)\b|\bwho invented flight\b/,
      "The Wright brothers, Orville and Wilbur, made the first powered flight in 1903."],
    [/\bwho discovered penicillin\b/, "Alexander Fleming, in 1928."],
    [/\bwho discovered (gravity|the law of gravity)\b/,
      "Isaac Newton, who published the law of universal gravitation in 1687."],
    [/\bwhat is the mona lisa\b/, "A half-length portrait painting by Leonardo da Vinci, in the Louvre in Paris."],
    [/\bwhy is the sky blue\b/,
      "Because air scatters the blue (shorter) wavelengths of sunlight far more than the red ones. It's called Rayleigh scattering."],
    [/\bwhen was (the )?(internet|world wide web|web) (invented|created)\b/,
      "The internet grew out of ARPANET in 1969. The World Wide Web was invented by Tim Berners-Lee in 1989."],
    [/\bwhat is the (largest|biggest) (desert)\b/, "The Antarctic Desert. The Sahara is the largest hot desert."],
    [/\b(tallest building|tallest skyscraper)\b/, "The Burj Khalifa in Dubai, 828 metres tall."],
    [/\bfastest (land )?animal\b/, "The cheetah, at up to about 110 kilometres per hour in short bursts."],
    [/\bhow many bones\b/, "206 in an adult human body."],
    [/\bhow many states\b.*\b(usa|us|united states|america)\b/, "50."],
    [/\bhow many (players|people)\b.*\b(soccer|football)\b/, "Eleven."],
    [/\bhow many teeth\b/, "Adults usually have 32 teeth."],
    [/\bhow many hearts does an octopus\b/, "Three."],
    [/\bhow many colou?rs in a rainbow\b|\bhow many colou?rs are in a rainbow\b/,
      "Seven: red, orange, yellow, green, blue, indigo and violet."],
    [/\b(hardest|hardest known) (natural )?(substance|material)\b/, "Diamond."],
    [/\bfreezing point of water\b|\bwhen does water freeze\b/, "0 degrees Celsius at sea level."],
    [/\bchemical formula (for|of) water\b/, "H2O."],
    [/\bwhat is (the value of )?pi\b/, "Approximately 3.14159, the ratio of a circle's circumference to its diameter."],
    [/\bmost abundant gas (in|of) (the )?(atmosphere|air)\b/, "Nitrogen, at about 78 percent of the air."],
    // more science, geography and history everyone asks about
    [/\b(what|what's|whats) (is |are )?artificial intelligence\b|\bwhat is ai\b|\bdefine ai\b|\bwhat does ai stand for\b/,
      "Artificial intelligence is the field of building computer systems that do tasks that normally need human intelligence — understanding language, recognising images, solving problems and making decisions. I'm a very small, very yellow example."],
    [/\b(what|what's|whats) (is |are )?(the )?internet\b|\bhow does the internet work\b/,
      "The internet is a global network of computers that talk to each other using a shared set of rules called TCP/IP. The Web — the pages you click around — is one service that runs on top of it."],
    [/\bwhen did (world war (2|two|ii)|ww2|wwii) (start|begin|end)\b|\bwhen was (world war (2|two|ii)|ww2|wwii)\b/,
      "World War II ran from 1939 to 1945: it began when Germany invaded Poland on 1 September 1939 and ended with Japan's surrender in September 1945."],
    [/\bwhen did (world war (1|one|i)|ww1|wwi) (start|begin|end)\b|\bwhen was (world war (1|one|i)|ww1|wwi)\b/,
      "World War I ran from 1914 to 1918: it began in July 1914 and ended with the armistice on 11 November 1918."],
    [/\bwhen did the titanic sink\b|\bwhen did the titanic\b/,
      "The Titanic struck an iceberg late on 14 April 1912 and sank in the early hours of 15 April 1912."],
    [/\bwho was the first (man|person|human) (on the moon|to walk on the moon)\b|\bwhen did (man|humans?|we) (first )?(land|walk) on the moon\b/,
      "Neil Armstrong, on 20 July 1969, during Apollo 11. Buzz Aldrin followed him about 20 minutes later."],
    [/\bwhen did the berlin wall (fall|come down)\b/, "On 9 November 1989."],
    [/\bwho was the first (president|pm|prime minister) of (the )?(united states|usa|us|america)\b/,
      "George Washington, from 1789 to 1797."],
    [/\bhow many elements (are there )?(in|on) the periodic table\b|\bhow many elements are there\b/,
      "118 — 94 occur naturally on Earth and the rest are synthetic."],
    [/\bspeed of sound\b/,
      "About 343 metres per second (1,235 km/h) in dry air at 20 degrees Celsius — roughly a kilometre every three seconds."],
    [/\bwhat is absolute zero\b/, "Absolute zero is 0 kelvin, which is −273.15 degrees Celsius (or −459.67 °F), the coldest temperature physically possible."],
    [/\b(largest|longest|biggest) bone\b/, "The femur — the thigh bone. It's also the strongest bone in your body."],
    [/\bsmallest bone\b/, "The stapes, one of the tiny bones inside your ear — about 3 millimetres long."],
    [/\bstrongest muscle\b/, "Pound for pound, the masseter — the muscle in your jaw that you chew with."],
    [/\blargest organ\b/, "The skin — the body's largest organ, weighing around 3–4 kilograms in an adult."],
    [/\bhow many chromosomes\b/, "46 — 23 pairs — in a typical human cell."],
    [/\bhow many languages (are there )?(in the world|spoken)\b|\bhow many languages are there\b/,
      "About 7,000 living languages. Mandarin Chinese has the most native speakers; English has the most speakers overall."],
    [/\bhow many countries (are there )?(in the world|on earth)\b|\bhow many countries are there\b/,
      "195: 193 UN member states plus the Vatican City and Palestine, which hold UN observer status."],
    [/\blargest island\b/, "Greenland — about 2.17 million square kilometres."],
    [/\bdeepest (ocean|trench|point)\b|\bdeepest part of the ocean\b/,
      "The Mariana Trench in the western Pacific — the Challenger Deep is roughly 10,900 metres down."],
    [/\bhighest waterfall\b/, "Angel Falls in Venezuela — water drops about 979 metres."],
    [/\bfastest bird\b/, "The peregrine falcon, which dives at more than 300 km/h (up to about 389 km/h)."],
    [/\btallest statue\b/, "The Statue of Unity in Gujarat, India — 182 metres tall."],
    [/\bhow long is (the )?great wall of china\b/, "The Great Wall of China measures about 21,196 kilometres across all its sections."],
    [/\bhow many holes (are there )?(in|on) a golf course\b|\bhow many holes in golf\b/, "18."],
    [/\bhow many players (are there )?(on|in) a (basketball|netball) team\b/, "Five."],
    [/\bhow many players (are there )?(on|in) a (volleyball|ice hockey) team\b/, "Six per side in both: six on court in volleyball, and six on the ice in ice hockey (five skaters plus a goalie)."],
    [/\border of the planets\b|\bplanets in order\b|\blist (of )?the planets\b/,
      "Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus, Neptune."],
    [/\bwhy do we have seasons\b|\bwhat causes (the )?seasons\b/,
      "Earth's axis is tilted about 23.5 degrees, so each hemisphere gets more or less direct sunlight as Earth orbits the Sun."],
    [/\bwhy is the ocean salty\b/,
      "Rain and rivers dissolve mineral salts from rocks and carry them to the sea; the water evaporates and leaves the salt behind."],
    [/\bwhat is a leap year\b|\bwhat is leap year\b/,
      "A year with 366 days, adding 29 February. Leap years are divisible by 4 — except centuries not divisible by 400."],
    [/\bwhat is photosynthesis\b/,
      "Plants use sunlight, water and carbon dioxide to make sugar and oxygen. It's how plants eat, and the reason you have air."],
    [/\bhow many (lemon|lemons)/, "One average lemon gives about three tablespoons of juice. That's the only unit I really trust."],
    [/\bhow many (ounces|grams|ml|calories|carbohydrates|carbs|vitamin c) (are )?in a lemon\b|\bhow much (vitamin c|sugar) (is )?in a lemon\b/,
      "One lemon has roughly 17–20 calories, about 5 g of carbs, 2–3 g of sugar and around 30–50 mg of vitamin C — about half a day's worth."],
    [/\bwhat smells (like|of) lemon\b|\bwhy do lemons smell\b/, "Limonene — the oil in lemon peel. It's also used in cleaning products and perfumes."],
    [/\bdo penguins? have knees?\b/, "Yes — penguins have knees. They're hidden up inside their feathers, close to the body, and what looks like a backward-bending knee is actually their ankle.", "Penguins"],
    [/\b(?:can|do) fish(?:es)? drown\b/, "Yes — fish need oxygen dissolved in the water to breathe. If the water runs out of oxygen, or a fish is out of water too long, it suffocates — effectively drowning.", "Fish"],
    [/\bdo fish(?:es)? sleep\b/, "Yes — fish rest and slow down, usually at night. They have no eyelids, though, so they don't close their eyes.", "Fish"],
    [/\bdo sharks? sleep\b/, "In their own way, yes. Some sharks rest while still swimming; others lie still in currents that keep water moving over their gills.", "Sharks"]
  ];

  // Chemical symbols for the elements people actually ask about.
  const ELEMENTS = {
    hydrogen: "H", helium: "He", lithium: "Li", beryllium: "Be", boron: "B", carbon: "C", nitrogen: "N",
    oxygen: "O", fluorine: "F", neon: "Ne", sodium: "Na", magnesium: "Mg", aluminium: "Al", aluminum: "Al",
    silicon: "Si", phosphorus: "P", sulfur: "S", chlorine: "Cl", potassium: "K", calcium: "Ca",
    chromium: "Cr", manganese: "Mn", iron: "Fe", cobalt: "Co", nickel: "Ni", copper: "Cu", zinc: "Zn",
    silver: "Ag", tin: "Sn", iodine: "I", gold: "Au", mercury: "Hg", lead: "Pb", uranium: "U", plutonium: "Pu"
  };

  // Current heads of state / government (as of 2026) for the most-asked countries.
  const LEADERS = {
    "usa": ["President of the United States", "Donald Trump"],
    "united states": ["President of the United States", "Donald Trump"],
    "america": ["President of the United States", "Donald Trump"],
    "us": ["President of the United States", "Donald Trump"],
    "france": ["President of France", "Emmanuel Macron"],
    "uk": ["Prime Minister of the United Kingdom", "Keir Starmer"],
    "united kingdom": ["Prime Minister of the United Kingdom", "Keir Starmer"],
    "britain": ["Prime Minister of the United Kingdom", "Keir Starmer"],
    "russia": ["President of Russia", "Vladimir Putin"],
    "china": ["President of China", "Xi Jinping"],
    "india": ["Prime Minister of India", "Narendra Modi"],
    "canada": ["Prime Minister of Canada", "Mark Carney"],
    "germany": ["Chancellor of Germany", "Friedrich Merz"],
    "italy": ["Prime Minister of Italy", "Giorgia Meloni"],
    "spain": ["Prime Minister of Spain", "Pedro Sánchez"],
    "australia": ["Prime Minister of Australia", "Anthony Albanese"],
    "brazil": ["President of Brazil", "Luiz Inácio Lula da Silva"],
    "mexico": ["President of Mexico", "Claudia Sheinbaum"],
    "ukraine": ["President of Ukraine", "Volodymyr Zelenskyy"],
    "finland": ["President of Finland", "Alexander Stubb"],
    "sweden": ["Prime Minister of Sweden", "Ulf Kristersson"],
    "norway": ["Prime Minister of Norway", "Jonas Gahr Støre"],
    "denmark": ["Prime Minister of Denmark", "Mette Frederiksen"],
    "poland": ["Prime Minister of Poland", "Donald Tusk"],
    "japan": ["Prime Minister of Japan", "Sanae Takaichi"],
    "south korea": ["President of South Korea", "Lee Jae-myung"],
    "turkey": ["President of Turkey", "Recep Tayyip Erdoğan"],
    "israel": ["Prime Minister of Israel", "Benjamin Netanyahu"],
    "new zealand": ["Prime Minister of New Zealand", "Christopher Luxon"],
    "ireland": ["Taoiseach (Prime Minister) of Ireland", "Micheál Martin"],
    "portugal": ["Prime Minister of Portugal", "Luís Montenegro"],
    "greece": ["Prime Minister of Greece", "Kyriakos Mitsotakis"],
    "belgium": ["Prime Minister of Belgium", "Bart De Wever"],
    "argentina": ["President of Argentina", "Javier Milei"],
    "south africa": ["President of South Africa", "Cyril Ramaphosa"],
    "nigeria": ["President of Nigeria", "Bola Tinubu"],
    "egypt": ["President of Egypt", "Abdel Fattah el-Sisi"],
    "indonesia": ["President of Indonesia", "Prabowo Subianto"],
    "pakistan": ["Prime Minister of Pakistan", "Shehbaz Sharif"]
  };

  function elementAnswer(t) {
    const m = t.match(/\b(?:chemical |atomic )?symbol (?:for|of)\s+([a-z]+)\b/) ||
      t.match(/\bwhat(?:'s| is) the (?:chemical |atomic )?symbol of ([a-z]+)\b/);
    if (!m) return null;
    const sym = ELEMENTS[m[1]];
    return sym ? { text: "**" + sym + "** is the chemical symbol for " + m[1] + "." } : null;
  }

  function leaderAnswer(raw, t) {
    const s = String(raw || "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim().replace(/[?.!]+$/g, "");
    let m = s.match(/\bwho(?:'s| is|s)?\s+(?:the\s+)?(?:current\s+)?(president|prime minister|chancellor|taoiseach|king|queen|monarch|leader)\s+of\s+(?:the\s+)?([A-Za-z .'-]+?)$/i);
    if (!m) m = s.match(/\bwho(?:'s| is|s)?\s+(?:the\s+)?(?:current\s+)?([A-Za-z .'-]+?)(?:'s|s')\s+(president|prime minister|chancellor|king|queen|leader)\b/i);
    if (!m) return null;
    let role = m[1], country = m[2];
    if (!/^(president|prime minister|chancellor|taoiseach|king|queen|monarch|leader)$/i.test(role)) {
      const tmp = role; role = country; country = tmp;
    }
    const ck = norm(country).replace(/[^a-z ]/g, "").replace(/\s+/g, " ").trim();
    if (/\b(england|united kingdom|uk|britain|great britain)\b/.test(ck) && /^(king|queen|monarch)$/i.test(role)) {
      return { text: "**King Charles III** is the British monarch (as of 2026)." };
    }
    const info = LEADERS[ck];
    if (!info) return null;
    return { text: "**" + info[1] + "** is the " + info[0] + " (as of 2026)." };
  }

  function quickAnswer(t, raw) {
    for (let i = 0; i < QUICK.length; i++) {
      if (QUICK[i][0].test(t)) return { text: QUICK[i][1], topic: QUICK[i][2] || "" };
    }
    const el = elementAnswer(t);
    if (el) return el;
    const lead = leaderAnswer(raw, t);
    if (lead) return lead;
    return null;
  }

  // ── user profile: likes, dislikes and favourites in conversation ──
  function ensureProfile(profile) {
    const p = profile && typeof profile === "object" ? profile : {};
    const clean = (arr) => (Array.isArray(arr) ? arr.filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim().slice(0, 60)).slice(-24) : []);
    const favs = {};
    if (p.favorites && typeof p.favorites === "object") {
      Object.keys(p.favorites).forEach((k) => {
        const key = String(k).toLowerCase().replace(/colour/g, "color").trim().slice(0, 24);
        const val = p.favorites[k];
        if (key && typeof val === "string" && val.trim()) favs[key] = val.trim().slice(0, 60);
      });
    }
    return { likes: clean(p.likes), dislikes: clean(p.dislikes), favorites: favs };
  }

  const PREF_VERB = /^i (?:really |kinda |kind of |also |just |absolutely |actually |totally |sort of |genuinely |seriously )?(like|love|enjoy|adore|prefer|hate|dislike|can'?t stand|don'?t like|do not like|don'?t really like|can not stand)\s+(.{2,70})$/i;

  function prefUpdate(raw, mem) {
    const s = String(raw || "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim().replace(/[.!?]+$/g, "");
    if (!s) return null;
    const profile = ensureProfile(mem.profile);

    // "my favourite colour is blue" / "my favourite food: pizza"
    let m = s.match(/^my favou?rite\s+([a-z][a-z ]{0,20}?)\s*(?:is|are|would be|has to be|:|=|-)\s*(.{1,60})$/i);
    if (m) {
      const key = m[1].trim().toLowerCase().replace(/colour/g, "color").replace(/\s+/g, " ");
      const rawVal = m[2].trim().replace(/[.!?,;:]+$/g, "");
      if (!rawVal || /^(it|that|this|them|you|u|me|him|her|mine|yours)$/i.test(rawVal)) return null;
      if (key.length > 24) return null;
      const val = cap(rawVal.toLowerCase());
      const prev = profile.favorites[key];
      if (prev && prev.toLowerCase() === val.toLowerCase()) {
        return { remember: { profile: profile }, text: "I know — your favourite " + key + " is still " + val + "." };
      }
      profile.favorites[key] = val;
      return { remember: { profile: profile }, text: "Noted. Your favourite " + key + " is " + val + "." };
    }

    // "I like pizza" / "I hate mondays"
    m = s.match(PREF_VERB);
    if (m) {
      const verb = m[1].toLowerCase();
      const obj = m[2].trim().replace(/[.!?,;:]+$/g, "");
      if (/^(you|u|ya|your|yours|yourself|it|that|this|them|those|these|him|her|me|us|when|how|what|if|to|being|people who)\b/i.test(obj)) return null;
      if (obj.split(/\s+/).length > 9) return null;
      const neg = /hate|dislike|stand|don'?t like|do not like|not like/.test(verb);
      const val = obj.toLowerCase().replace(/^(?:the|a|an|some)\s+/i, "").trim();
      if (!val || val.length < 2) return null;
      const list = neg ? profile.dislikes : profile.likes;
      const other = neg ? profile.likes : profile.dislikes;
      const oi = other.indexOf(val);
      if (oi >= 0) other.splice(oi, 1);
      const already = list.indexOf(val) >= 0;
      const soft = /prefer|kind of|kinda|sort of|don'?t really|not really/.test(s.toLowerCase());
      if (!already) {
        list.push(val);
        if (list.length > 20) list.shift();
      }
      const shown = cap(val);
      const reply = already
        ? (neg ? "I know — you hate " + shown + "." : "You've mentioned that you like " + shown + " before.")
        : (soft
          ? "Noted: " + (neg ? "you're not keen on " : "you lean towards ") + shown + "."
          : (neg ? "Noted: you hate " + shown + ". Filed under things to avoid." : "Noted: you like " + shown + "."));
      return { remember: { profile: profile }, text: reply };
    }
    return null;
  }

  function prefRecall(t, mem) {
    const profile = ensureProfile(mem.profile);
    // Only answer when the user is actually asking — "my favourite colour is
    // blue" is a statement for prefUpdate to store, not a question.
    const asking = /\?\s*$/.test(t) || /\b(what|which|who|do you (?:know|remember)|d'?you remember|remind me|tell me|any idea)\b/.test(t);
    if (!asking) return null;
    const listText = (arr) => {
      const shown = arr.map((x) => cap(x));
      if (shown.length <= 1) return shown.join("");
      return shown.slice(0, -1).join(", ") + " and " + shown[shown.length - 1];
    };
    if (/\bmy favou?rite\b/.test(t)) {
      const m = t.match(/\bmy favou?rite\s+([a-z][a-z ]{0,20}?)\s*(?:\?|$|is\b|are\b)/);
      const disp = m ? m[1].trim() : "";
      const key = disp.replace(/colour/g, "color");
      if (key && profile.favorites[key]) return { text: "Your favourite " + disp + " is " + profile.favorites[key] + "." };
      if (key) return { text: "You haven't told me your favourite " + disp + " yet." };
      const keys = Object.keys(profile.favorites);
      if (!keys.length) return { text: "You haven't told me any favourites yet. Try 'My favourite colour is …'." };
      return { text: "Your favourites: " + keys.map((k) => k + " — " + profile.favorites[k]).join(", ") + "." };
    }
    if (/\b(what do i (?:like|love|enjoy)|what things do i like|what am i into|my likes|what have i (?:said|told you) i like)\b/.test(t)) {
      if (!profile.likes.length) return { text: "You haven't told me anything you like yet. Try 'I like …' and I'll remember." };
      return { text: "You like " + listText(profile.likes) + "." };
    }
    if (/\b(what do i (?:hate|dislike)|what don'?t i like|my dislikes|what have i told you i hate)\b/.test(t)) {
      if (!profile.dislikes.length) return { text: "You haven't told me anything you hate yet. Lucky you." };
      return { text: "You don't like " + listText(profile.dislikes) + "." };
    }
    if (/\b(what(?:'s| is) my name|do you (?:know|remember) my name|who am i|do you remember me|remember me|what am i called)\b/.test(t)) {
      return { text: mem.name ? "You're " + mem.name + ". I don't forget a name." : "You never told me your name. Try 'My name is …'." };
    }
    if (/\b(what do you (?:know|remember) about me|what have i told you about myself|what do you know about me|what do you remember about me|what do you know about me so far)\b/.test(t)) {
      const bits = [];
      if (mem.name) bits.push("Your name is " + mem.name + ".");
      if (profile.likes.length) bits.push("You like " + listText(profile.likes) + ".");
      if (profile.dislikes.length) bits.push("You don't like " + listText(profile.dislikes) + ".");
      const favKeys = Object.keys(profile.favorites);
      if (favKeys.length) bits.push("Your favourites: " + favKeys.map((k) => k + " — " + profile.favorites[k]).join(", ") + ".");
      if (!bits.length) return { text: "Nothing yet — not even your name. Tell me something like 'My name is …' and I'll keep track." };
      return { text: bits.join(" ") };
    }
    return null;
  }

  // ── weather (needs the network; wttr.in is free and CORS-friendly) ──
  const WEATHER_RE = /\b(weather|forecast|temperature|raining|rain|rainy|snowing|snow|sunny|cloudy|windy|humid|hot|cold|warm|chilly|degrees outside)\b/;

  function weatherCity(t) {
    let m = t.match(/\b(?:weather|forecast|temperature|rain|raining|rainy|snow|snowing|sunny|cloudy|windy|humid|hot|cold|warm|chilly)\b[^?.]*?\b(?:in|at|for|around|near)\s+([a-z][a-z .'-]{1,30}?)(?:\s+(?:right now|now|today|tonight|tomorrow|this week|please|at the moment))?\s*[?.!]*$/);
    if (m) return titleish(m[1].trim());
    m = t.match(/^(?:what(?:'s| is) (?:the )?(?:weather|forecast|temperature)(?: like)?(?: today| now| outside)?|how(?:'s| is) the weather(?: like)?(?: today| now| outside)?|how (?:hot|cold|warm) is it(?: today| now| outside)?|is it (?:raining|snowing|sunny|hot|cold|warm|windy))(?:[?.!]*)$/);
    if (m) return "";
    return null;
  }

  // ── dictionary ────────────────────────────────────────────────
  function dictWord(t) {
    let m = t.match(/^(?:please\s+|hey\s+|ok(?:ay)?\s+|so\s+)?(?:define|definition of|the definition of|meaning of|the meaning of|what is the meaning of|what(?:'s| is) the meaning of|what(?:'s| is) the definition of)\s+(?:the word\s+|word\s+)?["“”']?([a-z][a-z'-]{1,30})["“”']?\b/);
    if (!m) m = t.match(/^(?:please\s+|hey\s+|ok(?:ay)?\s+|so\s+)?what does\s+(?:the word\s+)?["“”']?([a-z][a-z'-]{1,30})["“”']?\s+mean\b/);
    if (!m) m = t.match(/^(?:please\s+|hey\s+|ok(?:ay)?\s+|so\s+)?what(?:'s| is)\s+(?:the word\s+)?["“”']?([a-z][a-z'-]{2,30})["“”']?\s+mean(?:ing|s|t)?\b/);
    if (!m) return null;
    const w = m[1];
    if (!w || STOP.has(w) || /^(mean|meaning|matter|word|this|that|it|life|love|everything|anything)$/.test(w)) return null;
    return w;
  }

  // ── Wikipedia query cleaning ──────────────────────────────────
  function wikiQuery(question) {
    let q = String(question)
      .replace(/[?!.]+$/g, "")
      .trim()
      .replace(/^(please\s+)?(can you\s+|could you\s+)?(tell me\s+more\s+)?(about\s+)?(define|explain|look up|lookup)\s+/i, "")
      .replace(/^(please\s+)?(can you\s+|could you\s+)?(tell me\s+about|tell me about|tell me|about)\s+/i, "")
      .replace(/^(do you know|have you heard of|did you hear about|ever heard of)\s+(about\s+)?/i, "")
      .replace(/^(what|who|where|when|which|how)'s\s+/i, "$1 is ");
    if (/^(how many people\b|what(?:'s| is) the population\b|population\b)/i.test(q)) {
      const place = q.replace(/^.*?\b(?:in|of)\s+(?:the\s+)?/i, "").trim();
      if (place && place !== q) q = "population of " + place;
    }
    const full = q;
    q = q
      // Only trim the question wrapper for entity questions; "why"/"how"
      // questions search better as a whole.
      .replace(/^(who|what|where|when|which)\s+(is|was|are|were|does|did|do|can|could|has|have|had)\s+/i, "")
      .replace(/^(the|a|an)\s+/i, "")
      .trim();
    return { q: q || full, full: full.trim() };
  }

  // ── conversational statements & opinions ──────────────────────
  const OPINION_RE = /^(?:what do you think (?:of|about)|how do you feel about|what(?:'s| is) your opinion (?:on|of|about)|do you (?:like|love|enjoy|hate)|thoughts on|opinion on|your thoughts on|your opinion on|your opinion of)\s+(.+?)[?.!]*$/;

  function opinionAnswer(t) {
    const m = t.match(OPINION_RE);
    if (!m) return null;
    const x = m[1].trim().replace(/^(?:the|a|an)\s+/i, "");
    if (!x || /^(me|my|you|yourself|your|citrus|this|that|it|lemons?)$/.test(x)) return null;
    const shown = titleish(x);
    return { text: rnd(OPINIONS).replace("{x}", shown) };
  }

  function smallTalk(t) {
    if (/^(?:ok(?:ay)?|k|alright|all right|cool|nice|great|awesome|neat|sure|yeah|yep|yup|yes|no|nope|nah|true|fair(?: enough)?|right|lol|lmao|haha+|hehe+|hmm+|interesting|wow|whoa|oh|ah|i see|got it|makes sense|good|fine|not bad|good to know|sounds good|that'?s (?:cool|nice|great|funny|interesting|good|fair|true)|makes sense)(?:[\s,.!?]+(?:then|though|ok|okay|i guess|thanks|thank you|man|dude|mate))*[\s.!?,]*$/.test(t)) {
      return { text: rnd(ACKS) };
    }
    if (/^(?:you'?re welcome|no problem|np|don'?t mention it|my pleasure|anytime|happy to help)\b/.test(t)) {
      return { text: rnd(WELCOMES) };
    }
    if (/\b(?:lol|lmao|rofl|haha+|hehe+|hahaha)\b/.test(t) && t.split(/\s+/).length <= 4) {
      return { text: rnd(LAUGHS) };
    }
    if (/^i (?:just |recently |finally |also |actually |literally )?(watched|saw|played|read|finished|started|bought|made|cooked|ate|had|went to|visited|listened to|learned|learnt|tried|discovered|found|got|met|won|lost|built|wrote|drew|slept|ran|walked|did)\b.{2,80}$/.test(t)) {
      return { text: rnd(EVENT_REPLIES) };
    }
    if (/^i (?:think|believe|reckon|guess|suppose|feel like)\b.{2,80}$/.test(t)) {
      return { text: rnd(THINK_REPLIES) };
    }
    if (/^i(?:'m| am) from\s+([a-z][a-z .'-]{1,30}?)[\s.!?]*$/.test(t)) {
      const m = t.match(/^i(?:'m| am) from\s+([a-z][a-z .'-]{1,30}?)[\s.!?]*$/);
      return { text: "From " + titleish(m[1]) + ". Noted. I've never left this window, so you'll have to describe it to me." };
    }
    if (/^i(?:'m| am) (?:a |an )?(student|teacher|developer|programmer|designer|gamer|musician|artist|writer|doctor|nurse|engineer|chef|cook|truck driver|pilot|gamer|kid|teenager|beginner|new to this|learning)\b/.test(t)) {
      return { text: rnd([
        "Noted. Good company — I'm a lemon, so we're both winging it.",
        "A fine thing to be. I'll try to keep up.",
        "Noted. I'll aim my answers accordingly."
      ]) };
    }
    if (/^i(?:'m| am) (\d{1,3})(?: years old)?[\s.!?]*$/.test(t)) {
      return { text: "Noted. Old enough to chat with a lemon, which is the only benchmark I have." };
    }
    return null;
  }

  // ── measurements & creators: "how tall is X?", "who made X?" ──
  // Recognise what is being asked about a thing so the lookup can pick the
  // sentence from the encyclopaedia intro that actually answers it.
  function dimOf(t) {
    if (/\bhow (?:tall|high)\b/.test(t)) return "height";
    if (/\bhow old\b/.test(t)) return "age";
    if (/\bhow (?:long|wide|thick)\b/.test(t)) return "length";
    if (/\b(?:population|inhabitants)\b/.test(t) || /\bhow many people\b/.test(t)) return "population";
    if (/\bhow heavy\b|\bhow much (?:does|do) .{1,40}\bweigh\b|\bhow much (?:do|does) .{1,40} weigh\b/.test(t)) return "weight";
    if (/\bhow deep\b/.test(t)) return "depth";
    if (/\bhow fast\b/.test(t)) return "speed";
    if (/\bhow (?:big|large)\b/.test(t)) return "size";
    if (/\bhow far\b/.test(t)) return "distance";
    return null;
  }

  const CREATOR_SUFFIX = {
    made: "founder", created: "founder", founded: "founder", built: "founder", developed: "founder", designed: "founder",
    invented: "inventor", discovered: "discoverer", wrote: "author", written: "author", authored: "author",
    directed: "director", painted: "artist", composed: "composer", produced: "producer"
  };

  function cleanEntity(x) {
    return String(x || "").replace(/[?.!]+$/g, "").replace(/^(?:the|a|an)\s+/i, "")
      .replace(/\b(?:right now|now|exactly|roughly|approximately|in total)\b/g, " ").replace(/\s+/g, " ").trim();
  }

  // "who made roblox" → { verb: "made", entity: "roblox" }
  function creatorQuestion(raw) {
    const m = String(raw || "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim()
      .match(/^(?:hey\s+|so\s+|please\s+)?(?:do you know\s+)?who\s+(made|created|founded|built|developed|designed|invented|discovered|wrote|written|authored|directed|painted|composed|produced)\s+(.+?)[?.!]*$/i);
    if (!m) return null;
    const ent = cleanEntity(m[2]);
    if (!ent || /^(?:you|u|ya|it|that|this|them|they|me|us|him|her|its)$/i.test(ent)) return null;
    return { verb: m[1].toLowerCase(), entity: ent, suffix: CREATOR_SUFFIX[m[1].toLowerCase()] };
  }

  // "how tall is the eiffel tower" → { dim: "height", entity: "eiffel tower" }
  function measureEntity(raw) {
    const s = String(raw || "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim().replace(/[?.!]+$/g, "")
      .replace(/^(?:please\s+|hey\s+|ok(?:ay)?\s+|so\s+)?(?:do you know\s+|can you tell me\s+|could you tell me\s+|tell me\s+)?/i, "");
    let m;
    if ((m = s.match(/^how (?:much )?does\s+(.+?)\s+weigh\b/i)) && m[1]) return { dim: "weight", entity: cleanEntity(m[1]) };
    if ((m = s.match(/^how many people\s+(?:live|are there)?\s*(?:in|does)\s+(.+?)(?:\s+have)?$/i))) return { dim: "population", entity: cleanEntity(m[1]) };
    const NOUN_DIM = { population: "population", height: "height", length: "length", age: "age", depth: "depth", weight: "weight", speed: "speed", area: "size", size: "size", width: "length", distance: "distance" };
    if ((m = s.match(/^(?:what(?:'s| is|s)?|what was)\s+(?:the\s+)?(?:total\s+)?(population|height|length|age|depth|weight|speed|area|size|width|distance)\s+(?:of|in)\s+(.+)$/i))) {
      return { dim: NOUN_DIM[m[1].toLowerCase()], entity: cleanEntity(m[2]) };
    }
    if (/\bhow long\b/.test(s) && /\b(?:take|takes|took|last|lasts|lasted|did it take)\b/.test(s)) return null;
    const WORD_DIM = { tall: "height", high: "height", old: "age", long: "length", wide: "length", thick: "length", big: "size", large: "size", far: "distance", fast: "speed", heavy: "weight", deep: "depth" };
    if ((m = s.match(/^how (tall|high|old|long|wide|thick|big|large|far|fast|heavy|deep)\b[^?]*?\b(?:is|are|was|were|does|do|did)\s+(.+)$/i))) {
      let ent = m[2].replace(/\s+(?:weigh|measure|stand|get|reach|grow|run|swim|fly|travel)\b.*$/i, "");
      return { dim: WORD_DIM[m[1].toLowerCase()], entity: cleanEntity(ent) };
    }
    return null;
  }

  // Sentence patterns that carry the actual answer for each dimension.
  const NUM_UNIT = "\\d[\\d,.]*\\s*(?:m|metres?|meters?|ft|feet|foot|km|kilometres?|kilometers?|mi|miles?|cm|centimetres?|centimeters?|in|inches|kg|kilograms?|lb|lbs|pounds?|tonnes?|tons?|km2|km²|sq mi|square (?:kilometres?|kilometers?|miles?)|hectares?)";
  const DIM_SENT = {
    height: new RegExp(NUM_UNIT + "[^.]{0,140}\\b(?:tall|high|height)\\b|\\b(?:tall|high|height)\\b[^.]{0,150}" + NUM_UNIT, "i"),
    length: new RegExp(NUM_UNIT + "[^.]{0,140}\\b(?:long|length|wide|width|thick)\\b|\\b(?:long|length|wide|width)\\b[^.]{0,150}" + NUM_UNIT, "i"),
    size: new RegExp("\\b(?:area|size|covers?|spanning)\\b[^.]{0,150}" + NUM_UNIT + "|" + NUM_UNIT + "[^.]{0,80}\\b(?:area|large|size)\\b", "i"),
    weight: new RegExp("\\b(?:weighs?|weighing|weight|mass)\\b[^.]{0,150}" + NUM_UNIT + "|" + NUM_UNIT + "[^.]{0,80}\\b(?:weighs?|weighing|weight|mass)\\b", "i"),
    depth: new RegExp(NUM_UNIT + "[^.]{0,120}\\b(?:deep|depth)\\b|\\b(?:deep|depth)\\b[^.]{0,140}" + NUM_UNIT, "i"),
    speed: /\b(?:km\/h|mph|m\/s|knots?|kilometres per hour|kilometers per hour|miles per hour)\b[^.]{0,110}\d|\d[^.]{0,60}\b(?:km\/h|mph|m\/s|knots?|kilometres per hour|kilometers per hour|miles per hour)\b/i,
    distance: new RegExp(NUM_UNIT + "[^.]{0,120}\\b(?:far|away|distance)\\b|\\b(?:far|distance)\\b[^.]{0,140}" + NUM_UNIT, "i"),
    population: /\b(?:population|inhabitants|residents)\b[^.]{0,100}\d|\d[\d,.]*\s*(?:million|billion)?\s*(?:inhabitants|residents)\b/i,
    age: /\b(?:built|constructed|completed|finished|opened|founded|established|created|erected|inaugurated|originated|designed|published|released|written|born|formed|introduced)\b[^.]{0,130}\b(?:1[0-9]{2}[0-9]|20[0-2][0-9])\b|\b(?:1[0-9]{2}[0-9]|20[0-2][0-9])\b[^.]{0,100}\b(?:built|constructed|completed|finished|opened|founded|established|created|erected|inaugurated|originated|published|released)\b|\b\d+(?:\.\d+)?\s*(?:billion|million|thousand)?\s*years?\s+(?:ago|old)\b/i,
    creator: /\b(?:founded|created|developed|designed|built|invented|established|written|directed|discovered|painted|composed|produced|launched|authored)\b[^.]{0,130}\bby\b[^.]{0,90}[a-z]|\bnamed after\b/i
  };

  function splitSentences(text) {
    const s = String(text || "").replace(/\s+/g, " ").trim();
    if (!s) return [];
    const out = [];
    const re = /[.!?]+(?=\s|$)/g;
    let start = 0;
    let m;
    while ((m = re.exec(s))) {
      const end = m.index + m[0].length;
      // A full stop after an abbreviation or initial doesn't end a sentence.
      if (m[0][0] === ".") {
        const before = s.slice(start, m.index + 1);
        if (/\b(?:Mr|Mrs|Ms|Dr|Prof|St|Jr|Sr|vs|etc|approx|No|Vol|Mt|Ft|Inc|Ltd|Co|Corp|Pte|Pty|Bros|Dept|Est)\.$/i.test(before)) continue;
        if (/\b[A-Z]\.$/.test(before)) continue;
      }
      const piece = s.slice(start, end).trim();
      if (piece) out.push(piece);
      start = end;
    }
    const tail = s.slice(start).trim();
    if (tail) out.push(tail);
    return out;
  }

  // Fetch the intro of the subject and pick the sentence that answers the
  // measurement/creator question, with the lead sentence for context.
  async function measureLookup(entity, dim, suffix) {
    const ent = cleanEntity(entity);
    if (!ent) return null;
    let searchQ = ent;
    if (dim === "creator" && suffix) searchQ = ent + " " + suffix;
    const text = await wikiLookup(searchQ, 10, true, wikiKeywords(ent));
    if (!text) return null;
    const sentences = splitSentences(text);
    const lead = sentences[0] || "";
    const matcher = DIM_SENT[dim];
    let chosen = -1;
    if (matcher) {
      for (let i = 0; i < sentences.length; i++) {
        if (matcher.test(sentences[i])) { chosen = i; break; }
      }
    }
    if (chosen < 0) return null; // caller falls back to an ordinary intro lookup
    const sent = tidyExtract(sentences[chosen], 300);
    if (dim === "age") {
      const years = (sent.match(/\b(?:1[0-9]{2}[0-9]|20[0-2][0-9])\b/g) || []).map(Number).filter((v) => v <= new Date().getFullYear());
      if (years.length) {
        const yrs = new Date().getFullYear() - Math.max.apply(null, years);
        if (yrs >= 0 && yrs < 2500) {
          return { text: "**About " + yrs + (yrs === 1 ? " year" : " years") + " old.** " + cap(sent), topic: titleish(ent), query: searchQ };
        }
      }
    }
    let out = "**" + cap(sent) + "**";
    const extra = chosen === 0 ? (sentences[1] || "") : lead;
    if (extra && extra !== sentences[chosen] && extra !== sent) out += " " + tidyExtract(extra, 220);
    return { text: out, topic: titleish(ent), query: searchQ };
  }

  // ── follow-ups that lean on the previous turn ─────────────────
  function followUp(raw, t, ctx, mem) {
    const hasCtx = !!(ctx && (ctx.topic || ctx.query));
    const cleanLead = t.replace(/^(?:and\s+|but\s+|so\s+|ok(?:ay)?,?\s+)/, "").trim();

    // weather follow-ups after a weather answer: "is it raining?", "will it rain tomorrow?"
    if (ctx && ctx.intent === "weather" && ctx.topic) {
      const wx = cleanLead.match(/^(?:how\s+(?:hot|cold|warm|windy|humid)\s+is\s+it|(?:is it|will it|does it|is it going to|is it gonna|will it be|is it gonna be)\s+(?:still\s+)?(?:rain(?:ing)?|snow(?:ing)?|sunny|cloudy|windy|hot|cold|warm|chilly|humid))\b([^?]{0,40})[?.!]*$/);
      if (wx && !/\b(?:in|at|near|for)\s+[a-z]/.test(wx[1] || "")) {
        const when = /tomorrow/.test(t) ? "tomorrow" : /tonight/.test(t) ? "tonight" : /today|right now|now/.test(t) ? "today" : "";
        return { weather: { city: ctx.topic, when: when }, context: ctx };
      }
    }

    // "tell me more" / "go on" / "keep going"
    if (/^(?:tell me (?:more|more about it|more about that|more about this)|more|go on|continue|keep going|elaborate|explain more|say more|expand|expand on (?:that|it)|what else|and then|more please)[?.!]*$/.test(t) ||
        /^(?:can you )?(?:tell me|say|explain) (?:a bit )?more\b/.test(t)) {
      if (!hasCtx) return { text: "More about what? Ask me something first and I'll happily ramble." };
      // Search by the subject's name ("Roblox", "Eiffel Tower") — the stored
      // query can be a phrasing like "Roblox founder" that finds another page.
      const q = ctx.topic || ctx.query;
      return { more: { query: q, topic: ctx.topic || titleish(q) } };
    }

    // "why?" / "how?" / "how so?" / "why is that?"
    if (/^(?:but )?(?:why|how)(?: is that| so| though| come|\?)*[?.!]*$/.test(t) || /^(?:why|how) (?:is that|so|though|come)\b/.test(t)) {
      if (!hasCtx) return { text: "Why what? Give me a bit more to go on." };
      if (ctx.intent === "define") return { text: "That's the dictionary's side of the story. Etymology is above my pay grade." };
      if (ctx.intent === "capital" || ctx.intent === "quick") {
        return { text: "That's the short version — the long version lives in a much thicker book than I am." };
      }
      const base = ctx.topic || ctx.query;
      const q = t.indexOf("why") === 0 || /^but why/.test(t) ? "why " + base : "how " + base;
      return { lookup: q, fallback: rnd(DEFLECT) };
    }

    // "what about X?" / "how about X?" / "and X?"
    let m = t.match(/^(?:and |ok(?:ay)?,? |so |but )?(?:what|how) about\s+(.+?)[?.!]*$/);
    if (!m) m = t.match(/^(?:and|ok(?:ay)?,? )\s*([a-z][\w\s'-]{1,40}?)[?.!]*$/);
    if (m) {
      const x = m[1].trim().replace(/^(the|a|an)\s+/, "");
      if (!x) return null;
      if (/^(you|u|ya|yourself|about you)\b/.test(x)) {
        return { text: "Same as ever: yellow, slightly acidic, quietly judging." };
      }
      if (/^(tomorrow|today|tonight|now|later|this week|the weekend)\b/.test(x)) {
        if (ctx && ctx.intent === "weather" && ctx.topic) {
          return { weather: { city: ctx.topic, when: x }, context: ctx };
        }
        return { text: "Weather " + x + "? Give me a city first — like 'weather in London'." };
      }
      // "what about it?" / "how about that?" → stay on the same subject.
      if (/^(?:it|that|this|them|those|these|he|she|they|there|in there|about it|about that|about this)\b/.test(x)) {
        if (!hasCtx || !ctx.topic) return { text: "About what? Name the thing first and I'll happily go on about it." };
        if (ctx.intent === "capital") return { lookup: ctx.topic, fallback: rnd(DEFLECT) };
        if (ctx.intent === "weather") return { weather: { city: ctx.topic, when: "" }, context: ctx };
        if (ctx.intent === "wiki" || ctx.intent === "quick") {
          return { more: { query: ctx.topic, topic: ctx.topic }, context: ctx };
        }
        return { text: "I've told you what I've got on that one." };
      }
      if (/^(me|my|mine)\b/.test(x)) {
        return { text: "You're a person, which is already more than I can say for a lemon. Good luck with that." };
      }
      if (ctx && ctx.intent === "capital") {
        const c = capitalOf(x);
        if (c) return { text: c.capital, context: { topic: c.country, intent: "capital" } };
        return { text: "I don't know the capital of " + titleish(x) + ". My table stops at the countries I was taught." };
      }
      if (ctx && ctx.intent === "weather") {
        const wc = titleish(x);
        return { weather: { city: wc, when: "" }, context: { topic: wc, intent: "weather" } };
      }
      return { lookup: x, fallback: rnd(DEFLECT) };
    }

    // pronoun follow-ups: "how tall is it?", "who made it?", "was it a dating platform?",
    // "is it free?", "does it have an app?", "it's free?"
    const pm = t.match(/^(?:and\s+|but\s+|so\s+|ok(?:ay)?,?\s+)?(how (?:tall|high|big|large|long|old|far|fast|heavy|deep|wide|many|much|hot|cold)|where|who|when|why|what|which)\b[^?]{0,40}\b(it|that|this|he|she|they|them|its|there)\b([^?]{0,40})[?.!]*$/);
    const am = !pm && cleanLead.match(/^(is|was|are|were|does|did|do|has|have|had|can|could|will|would|should|isn't|wasn't|aren't|weren't|doesn't|didn't|don't|hasn't|haven't|hadn't|can't|couldn't|won't|wouldn't|shouldn't)\s+(it|that|this|he|she|they|them|there)\b[^?]{0,110}[?.!]*$/);
    const im = !pm && !am && /\?\s*$/.test(t) && cleanLead.match(/^(it|that|this|he|she|they)(?:'s|'re|'d|'ll|\s+(?:is|are|was|were|has|have|does|do|can|could|will|would|should))\s+([a-z0-9][^?]{0,60})[?.!]*$/);
    if (pm || am || im) {
      const pword = pm ? pm[2] : am ? am[2] : im[1];
      const ptext = (pm || am || im)[0];
      if (!/\b(?:you|u|ya)\b/.test(ptext)) {
        // "is there a …?" / "is there wifi?" is existential, not a pronoun pointing back.
        if (am && pword === "there" && /^(?:is|are|was|were)$/.test(am[1])) return null;
        // "what is there to do in Paris?" is a question about Paris, not the
        // previous topic.
        if (pm && pword === "there" && /^(?:what(?:'s| is| are)?|is|are|what\s+else\s+is)\s+there\b/.test(t)) return null;
        if (im && /^(?:me|you|him|her|us|them|mine|yours|not|nothing|anything|everything|something)$/.test(im[2].trim())) return null;
        const inside = (pm ? pm[0] : cleanLead).replace(/[?.!]+$/g, "").trim();
        const plain = inside.replace(/^(?:and\s+|but\s+|so\s+|ok(?:ay)?,?\s+)/i, "").trim();
        const yesNo = !pm;
        // "is it raining in Paris?" after a weather answer → the weather lookup
        // should handle the new city instead of swapping in the old one.
        if (ctx && ctx.intent === "weather" && WEATHER_RE.test(t) && /\b(?:in|at|near|for)\s+[a-z]/.test(plain)) return null;
        if (!ctx || !ctx.topic) {
          if (pm) {
            const dim = dimOf(t);
            if (dim || /\bwho\b/.test(t) || /\bcapital\b/.test(t)) return { text: "About what, specifically? Name the thing and I'll look it up." };
            return null;
          }
          return { text: "About what? Ask me something first and 'it' will have something to point at." };
        }
        // "what's its capital?" after "capital of France" → Paris, from the table.
        if (ctx.intent === "capital" && /\bcapital\b/.test(inside)) {
          const c = capitalOf(ctx.topic);
          return { text: c ? c.capital : ("I don't know the capital of " + titleish(ctx.topic) + "."), context: ctx };
        }
        // "who made it?" / "who wrote it?" → search the subject's founder/author.
        const cq = plain.match(/^who\s+(made|created|founded|built|developed|designed|invented|discovered|wrote|written|authored|directed|painted|composed|produced)\b/i);
        if (cq) {
          const suffix = CREATOR_SUFFIX[cq[1].toLowerCase()] || "founder";
          return {
            measure: { query: ctx.topic, dim: "creator", suffix: suffix, raw: raw },
            followup: { topic: ctx.topic, question: plain, yesNo: false },
            context: { topic: ctx.topic, intent: "wiki", query: ctx.topic + " " + suffix }
          };
        }
        // "how tall is it?" / "how old is it?" / "what's its population?"
        const dim = dimOf(t);
        if (dim) {
          return {
            measure: { query: ctx.topic, dim: dim, raw: raw },
            context: { topic: ctx.topic, intent: "wiki", query: ctx.topic }
          };
        }
        // "was it a dating platform?" / "is it free?" / "who owns it?" → answer from
        // the subject's own article instead of searching for the follow-up's words.
        if (ctx.intent === "wiki" || ctx.intent === "quick") {
          return {
            followup: { topic: ctx.topic, question: plain, yesNo: yesNo },
            context: ctx
          };
        }
        // other contexts (capital, weather, define): swap the pronoun for the topic.
        const replaced = plain.replace(/\b(it|that|this|he|she|they|them|there)\b/, ctx.topic)
          .replace(/\bits\b/g, ctx.topic + "'s");
        return { lookup: replaced, fallback: rnd(DEFLECT) };
      }
    }
    return null;
  }

  // ── how-to guides: step-by-step answers for common "how do I …" questions ──
  // The first line in **bold** is what gets spoken; the steps below stay quiet.
  const HOWTO = [
    [/\bgithub pages?\b|\bgithub\b.*\b(website|web ?site|web ?page|webpage|portfolio|blog|host|hosting|publish)\b|\b(website|web ?site|web ?page|webpage|portfolio|blog|host|hosting)\b.*\bgithub\b/,
      "**Create a public repo named yourname.github.io, add an index.html file, then turn on Pages in Settings.**\n\n" +
      "1. Make a free account on github.com.\n" +
      "2. Create a new public repository called `yourname.github.io` (use your GitHub username).\n" +
      "3. Add an `index.html` file to it — that file becomes your homepage.\n" +
      "4. In the repo: Settings → Pages → Source: \"Deploy from a branch\" → pick `main` and `/ (root)` → Save.\n" +
      "5. Wait a minute or two. Your site is live at `https://yourname.github.io`.\n\n" +
      "For a project page instead, use any repo name — the address becomes `https://yourname.github.io/repo-name/`."],
    [/\b(github|git)\b/,
      "**Create a repository on GitHub, then upload your files or push them with Git.**\n\n" +
      "1. Sign in at github.com and click + → New repository. Give it a name; skip adding a README if you already have files.\n" +
      "2. Easiest way: on the new repo page click \"uploading an existing file\" and drag your files in.\n" +
      "3. With Git instead: in your project folder run `git init`, `git add .`, then `git commit -m \"first commit\"`.\n" +
      "4. Connect it with `git remote add origin <repo-url>`, then `git push -u origin main`. Git will ask you to sign in the first time."],
    [/\b(website|web ?site|web ?page|webpage|blog|portfolio|landing page)\b/,
      "**Write an index.html file, then put it online with a free host like Netlify or GitHub Pages.**\n\n" +
      "1. Create a file called `index.html` on your computer and write some HTML in it — a heading and a paragraph is a fine start.\n" +
      "2. Double-click the file to open it in your browser and see how it looks.\n" +
      "3. Go to app.netlify.com/drop and drag the file or folder in — you get a live URL in seconds. GitHub Pages or Vercel work too.\n" +
      "4. Want your own address? Buy a domain and point it at the host in its settings."],
    [/\blemonade\b/,
      "**Juice 4–6 lemons, mix with sugar and water to taste, and serve over ice.**\n\n" +
      "1. Roll the lemons on the counter, then squeeze them — about 175 ml of juice.\n" +
      "2. Stir in 150 g of sugar and 1 litre of water until the sugar dissolves.\n" +
      "3. Taste it. Too sharp? More sugar. Too flat? More lemon.\n" +
      "4. Serve over ice. It's the only honourable way to destroy a lemon."],
    [/\b(tea|green tea|black tea|teabag)\b/,
      "**Put a teabag in a mug, add boiling water, and steep for 3–5 minutes.**\n\n" +
      "1. Add a teabag to your mug (warm the mug first if you're feeling fancy).\n" +
      "2. Fill it with freshly boiled water — not water that's been boiling for ages.\n" +
      "3. Steep for 3–5 minutes, then take the bag out. Squeeze it if you like it strong.\n" +
      "4. Add milk, sugar or lemon. I'm biased, but lemon."],
    [/\b(coffee|espresso|latte|cafeti[eè]re|french press)\b/,
      "**Use about two tablespoons of ground coffee per 200 ml of hot water, and brew for four minutes.**\n\n" +
      "1. French press: add coarsely ground coffee, pour in water just off the boil, stir, and wait 4 minutes.\n" +
      "2. Press the plunger down slowly and pour.\n" +
      "3. No press? A drip machine, or water simmered with grounds for 4 minutes and then strained, works fine."],
    [/\b(boil|boiled|boiling|cook|hard-boil)\b.*\begg/,
      "**Lower the eggs into boiling water and cook them for 6–10 minutes, then cool them in cold water.**\n\n" +
      "1. Bring a pot of water to a rolling boil.\n" +
      "2. Lower the eggs in gently with a spoon so they don't crack.\n" +
      "3. Cook 6–7 minutes for a jammy yolk, 9–10 minutes for fully hard-boiled.\n" +
      "4. Move them into cold water for a minute — it makes them easier to peel."],
    [/\b(pancakes?|cr[eê]pes?)\b/,
      "**Whisk flour, milk, egg, sugar and a pinch of salt into a batter, then fry ladlefuls in a hot buttered pan.**\n\n" +
      "1. Mix 150 g flour, 1 tablespoon sugar and a pinch of salt. Whisk in 1 egg and 250 ml milk until smooth.\n" +
      "2. Heat a non-stick pan with a little butter.\n" +
      "3. Pour in a small ladle of batter, cook until bubbles appear, flip, and cook for 1 minute more."],
    [/\b(learn|start|begin|study|get into|teach myself)\b.*\b(code|coding|programming|python|javascript|java|html|css|web development|computer science)\b|\b(python|javascript|html|css)\b.*\b(learn|learning|beginner|for beginners)\b/,
      "**Pick one beginner-friendly language like Python, practise a little every day, and build small projects.**\n\n" +
      "1. Install Python from python.org, or start in the browser on replit.com.\n" +
      "2. Follow a free course — freeCodeCamp and the official Python tutorial are both free.\n" +
      "3. Build tiny things as soon as you can: a calculator, a to-do list, a guessing game.\n" +
      "4. When something breaks, read the error message before searching for it — it usually tells you the answer."]
  ];

  function howtoTopic(t) {
    const m = t.match(/^(?:so |and |ok |okay |hey |please |quick question[,:]? )*(?:how (?:do|can|could|should|would|to|2|does one)|steps (?:to|for)|best way to|easiest way to|way to|teach me (?:how )?to|show me (?:how )?to|help me (?:to )?)\s+(.+?)[?!.\s]*$/);
    if (!m) return null;
    return m[1].replace(/^(?:i|you|we|one|someone)\s+/, "").trim();
  }

  // Returns the guide text for a "how do I …" question, "" if it's a how-to
  // question without a guide, or null if it isn't a how-to question at all.
  function howtoAnswer(t) {
    const topic = howtoTopic(t);
    if (!topic) return null;
    for (let i = 0; i < HOWTO.length; i++) {
      if (HOWTO[i][0].test(topic)) return HOWTO[i][1];
    }
    return "";
  }

  // ── Roblox Studio / Luau scripts ─────────────────────────────
  // Popular requests get working server-side Luau baked in, so they answer
  // correctly offline. The intro line is bold (spoken); the code is chat-only.
  const LUAU = {
    killpart: `-- Killpart — put this Script inside the Part
local part = script.Parent

part.Touched:Connect(function(hit: BasePart)
    local character = hit:FindFirstAncestorOfClass("Model")
    if not character then return end
    local humanoid = character:FindFirstChildOfClass("Humanoid")
    if humanoid and humanoid.Health > 0 then
        humanoid.Health = 0
    end
end)`,

    damage: `-- Damage brick — put this Script inside the Part
local part = script.Parent
local DAMAGE = 25
local COOLDOWN = 0.5

local lastHit = {}

part.Touched:Connect(function(hit: BasePart)
    local character = hit:FindFirstAncestorOfClass("Model")
    if not character then return end
    local humanoid = character:FindFirstChildOfClass("Humanoid")
    if not humanoid or humanoid.Health <= 0 then return end
    local now = os.clock()
    if lastHit[character] and now - lastHit[character] < COOLDOWN then return end
    lastHit[character] = now
    humanoid:TakeDamage(DAMAGE)
end)`,

    speed: `-- Speed pad — put this Script inside the pad Part
local pad = script.Parent
local BOOST = 32
local DURATION = 5

pad.Touched:Connect(function(hit: BasePart)
    local character = hit:FindFirstAncestorOfClass("Model")
    local humanoid = character and character:FindFirstChildOfClass("Humanoid")
    if not humanoid then return end
    humanoid.WalkSpeed = BOOST
    task.delay(DURATION, function()
        if humanoid.Parent then
            humanoid.WalkSpeed = 16
        end
    end)
end)`,

    jump: `-- Jump pad — put this Script inside the pad Part
local pad = script.Parent
local POWER = 120
local COOLDOWN = 0.4

local lastJump = {}

pad.Touched:Connect(function(hit: BasePart)
    local character = hit:FindFirstAncestorOfClass("Model")
    local humanoid = character and character:FindFirstChildOfClass("Humanoid")
    local root = character and character:FindFirstChild("HumanoidRootPart")
    if not humanoid or not root then return end
    local now = os.clock()
    if lastJump[character] and now - lastJump[character] < COOLDOWN then return end
    lastJump[character] = now
    local v = root.AssemblyLinearVelocity
    root.AssemblyLinearVelocity = Vector3.new(v.X, POWER, v.Z)
end)`,

    heal: `-- Heal pad — put this Script inside the pad Part
local pad = script.Parent
local HEAL = 25
local COOLDOWN = 1

local lastHeal = {}

pad.Touched:Connect(function(hit: BasePart)
    local character = hit:FindFirstAncestorOfClass("Model")
    local humanoid = character and character:FindFirstChildOfClass("Humanoid")
    if not humanoid or humanoid.Health <= 0 then return end
    local now = os.clock()
    if lastHeal[character] and now - lastHeal[character] < COOLDOWN then return end
    lastHeal[character] = now
    humanoid.Health = math.min(humanoid.MaxHealth, humanoid.Health + HEAL)
end)`,

    door: `-- Proximity door — put this Script inside the door Part (Anchored = true)
local TweenService = game:GetService("TweenService")
local door = script.Parent

local prompt = door:FindFirstChildOfClass("ProximityPrompt")
if not prompt then
    prompt = Instance.new("ProximityPrompt")
    prompt.ActionText = "Open"
    prompt.ObjectText = "Door"
    prompt.HoldDuration = 0
    prompt.MaxActivationDistance = 8
    prompt.Parent = door
end

local OPEN_ANGLE = 90
local closedCFrame = door.CFrame
local open = false

prompt.Triggered:Connect(function()
    open = not open
    local target = closedCFrame * CFrame.Angles(0, math.rad(open and OPEN_ANGLE or 0), 0)
    local tween = TweenService:Create(
        door,
        TweenInfo.new(0.45, Enum.EasingStyle.Quad, Enum.EasingDirection.Out),
        { CFrame = target }
    )
    tween:Play()
end)`,

    leaderstats: `-- Leaderstats — put this Script in ServerScriptService
local Players = game:GetService("Players")

Players.PlayerAdded:Connect(function(player: Player)
    local stats = Instance.new("Folder")
    stats.Name = "leaderstats"

    local coins = Instance.new("IntValue")
    coins.Name = "Coins"
    coins.Value = 0
    coins.Parent = stats

    stats.Parent = player
end)`,

    coin: `-- Coin pickup — put this Script inside the coin Part (Anchored = true, CanCollide = false)
local Players = game:GetService("Players")
local coin = script.Parent
local REWARD = 10
local RESPAWN_TIME = 8

local debounce = false

coin.Touched:Connect(function(hit: BasePart)
    if debounce then return end
    local character = hit:FindFirstAncestorOfClass("Model")
    local player = character and Players:GetPlayerFromCharacter(character)
    if not player then return end

    local stats = player:FindFirstChild("leaderstats")
    local coins = stats and stats:FindFirstChild("Coins")
    if not coins then return end

    debounce = true
    coins.Value += REWARD
    coin.Transparency = 1
    coin.CanTouch = false
    task.wait(RESPAWN_TIME)
    coin.Transparency = 0
    coin.CanTouch = true
    debounce = false
end)`
  };

  function codeReply(intro, lang, code, outro) {
    return intro + "\n\n```" + lang + "\n" + code + "\n```" + (outro ? "\n\n" + outro : "");
  }

  const CODE_RECIPES = [
    {
      test: /\bkill ?part\b|\bkill ?brick\b|\bkill ?block\b|\b(instant|insta)[- ]?kill\b|\b(kill|kills|killing|murder|death)\b[^?]*\b(part|brick|block|pad|tile|touch|touching|step|walk|player|players|you)\b|\b(part|brick|block|pad|tile)\b[^?]*\b(kill|kills|killing|dead|die|dies|death)\b/,
      reply: codeReply(
        "**A killpart is just a Part with a Script that listens for Touched and sets the touching character's Humanoid.Health to 0 — here's the Luau.**",
        "lua",
        LUAU.killpart,
        "In Roblox Studio, insert a Part, tick `Anchored`, then right-click the Part in the Explorer and pick Insert Object → Script. Paste the code over the default line and press `F5` to playtest. Keep `CanTouch` on; leave `CanCollide` on for a solid kill brick, or turn it off if players should fall through it. The script runs on the server, so it kills players and NPCs alike."
      )
    },
    {
      test: /\b(damage|hurt|harm|injure)\b[^?]*\b(part|brick|block|pad|tile|touch|touching|zone|player|players|step)\b|\b(part|brick|block|pad|tile)\b[^?]*\b(damage|damages|hurt|hurts|harm|harmful|injure)\b/,
      reply: codeReply(
        "**Put a Script inside an anchored Part and paste this Luau — it deals 25 damage on touch, with a short cooldown so one step doesn't drain the whole health bar.**",
        "lua",
        LUAU.damage,
        "Change `DAMAGE` at the top to tune the hit and `COOLDOWN` to control how often the same character can be hurt. `humanoid:TakeDamage` plays the usual damage feedback, so this is better than a killpart for traps and hazards."
      )
    },
    {
      test: /\bspeed ?pad\b|\bboost ?pad\b|\b(speed|fast|boost|haste)\b[^?]*\b(pad|part|brick|block|platform|tile|floor|walk|walking|run|running|move|movement)\b|\b(pad|part|brick|platform|tile)\b[^?]*\b(speed|fast|boost|haste)\b/,
      reply: codeReply(
        "**Put a Script inside the pad Part and paste this Luau — touching it raises WalkSpeed to 32 for five seconds, then puts it back to normal.**",
        "lua",
        LUAU.speed,
        "Keep the pad `Anchored` and `CanTouch` on. Change `BOOST` and `DURATION` at the top, and change the `16` at the bottom if your game's normal walk speed isn't 16."
      )
    },
    {
      test: /\bjump ?pad\b|\b(bounce|jump|launch|launcher)\b[^?]*\b(pad|part|brick|block|platform|tile|floor|up|high)\b|\b(pad|part|brick|platform|tile)\b[^?]*\b(jump|bounce|launch)\b/,
      reply: codeReply(
        "**Put a Script inside the pad Part and paste this Luau — touching it launches the character upward at 120 studs per second.**",
        "lua",
        LUAU.jump,
        "Keep the pad `Anchored` and `CanTouch` on. Raise or lower `POWER` to taste — around 100 to 150 is a good range for players — and `COOLDOWN` stops the same character being relaunched mid-air."
      )
    },
    {
      test: /\bheal(ing|s)?\b|\bhealth ?(pack|pad|part|brick|station|zone)\b|\brestore (health|hp)\b|\bhealth ?regen\b/,
      reply: codeReply(
        "**Put a Script inside the pad Part and paste this Luau — touching it restores 25 health, up to the character's maximum.**",
        "lua",
        LUAU.heal,
        "Change `HEAL` to restore more or less per touch. It only affects living characters, so it won't revive anyone who is already dead."
      )
    },
    {
      test: /\bdoor\b|\bdoorway\b|\bproximity ?prompt\b/,
      reply: codeReply(
        "**Put a Script inside an anchored door Part and paste this Luau — it creates a ProximityPrompt, and pressing E swings the door open or closed.**",
        "lua",
        LUAU.door,
        "The part swings around its own centre, so for a hinge on the edge build the door as a Model with a hinge pivot or move the part's pivot. Change `OPEN_ANGLE` to control how far it opens."
      )
    },
    {
      test: /\bleader ?stats?\b|\bleaderboard\b|\bleader board\b/,
      reply: codeReply(
        "**Put this Script in ServerScriptService and every player gets a Coins stat on the leaderboard.**",
        "lua",
        LUAU.leaderstats,
        "Roblox only shows a player's stats when a Folder named `leaderstats` sits directly inside them, so keep that name exact. Rename `Coins` to change the label, or add more `IntValue` objects for other stats. Pair it with my coin pickup script to actually award coins."
      )
    },
    {
      test: /\b(coin|coins|money|cash|gold|pickup|pick up|collectible|collectables|collectibles|gem|gems)\b/,
      reply: codeReply(
        "**Put this Script inside an anchored, non-colliding coin Part and paste this Luau — touching it adds 10 Coins to the player, then the coin respawns after 8 seconds.**",
        "lua",
        LUAU.coin,
        "It looks for the `Coins` value from my leaderstats script, so add that one first if you haven't. Change `REWARD` and `RESPAWN_TIME` at the top to tune it, and set the coin's `CanCollide` off so players walk through it."
      )
    },
    {
      test: /\b(what(?:'s| is|s)?|explain|tell me about|difference between)\b[^?]*\b(luau|lua)\b|\bluau (vs|versus|or)\b|\blua (vs|versus|or) luau\b/,
      reply:
        "**Luau is Roblox's own faster, gradually typed dialect of Lua 5.1, and it's what every Roblox script runs on.**\n\n" +
        "It began as Lua 5.1 and adds modern conveniences: type annotations like `local function add(a: number): number`, compound assignment like `coins.Value += 10`, string interpolation, generalized iteration with `for _, v in tbl do`, and a noticeably faster VM. Lua 5.1 code usually runs fine in Luau, but Luau-only syntax will not run in standard Lua. In Studio you write Luau inside a `Script` (server) or a `LocalScript` (client)."
    },
    {
      test: /\b(learn|learning|start|starting|begin|beginner|beginners|basics|first time|new to|teach me|get started|getting started)\b[^?]*\b(script|scripts|scripting|luau|lua|roblox)\b|\b(how (do|can|to|would)|where (do|can|to))\b[^?]*\b(start|begin|learn|script|code)\b(?![^?]*\b(that|which)\b)[^?]*\b(roblox|luau|lua|studio)\b(?![^?]*\bto\b)|\bwhat (is|are) (a |the )?(script|scripts)\b[^?]*\b(roblox|studio)\b|\b(roblox|luau) (scripting|basics|for beginners)\b|\bhow (do|can|to) (make|write|code|create) (a |an )?(roblox )?(game|games|obby)\b/,
      reply:
        "**In Roblox Studio, scripts live inside objects: a Script runs on the server, a LocalScript runs on the player's device, and you write Luau inside them.**\n\n" +
        "Open View → Explorer and View → Properties so you can see what you're doing. To script a part, right-click it in the Explorer, choose Insert Object → Script, and refer to the part as `script.Parent`. Server Scripts handle the world — touching parts, health, tools, leaderstats — while LocalScripts belong in StarterPlayerScripts or a ScreenGui for input, cameras and UI. Press `F5` to playtest and keep View → Output open to see errors. A good first project is a killpart or a speed pad — ask me for either and I'll paste the code."
    }
  ];

  // Returns { text } for anything Roblox/Luau-related, or null to let the rest
  // of the brain handle it.
  function codeAnswer(t) {
    const robloxish =
      /\b(roblox|luau|rblx|lua)\b/.test(t) ||
      (/\bstudio\b/.test(t) && /\b(script|scripts|scripting|part|killpart|brick|gui|game|obby)\b/.test(t));
    if (!robloxish) return null;
    for (let i = 0; i < CODE_RECIPES.length; i++) {
      if (CODE_RECIPES[i].test.test(t)) return { text: CODE_RECIPES[i].reply };
    }
    if (/\b(script|scripts|scripting|code|coding|program|programming|make|create|write|build|give|how (do|can|to)|need|want)\b/.test(t)) {
      return {
        text: "**I only have a few Roblox scripts baked in locally: a killpart, damage brick, speed pad, jump pad, heal pad, proximity door, leaderstats, and a coin pickup.**\n\n" +
          "Ask for one of those by name and I'll paste the Luau. For anything custom, open Plugins & models and plug in CitrusAI — a real model can write whatever script you describe."
      };
    }
    return null;
  }

  // ── Wikipedia / dictionary / weather lookups (online extras) ──
  function tidyExtract(text, max) {
    const limit = max || 320;
    const s = String(text).replace(/\s+/g, " ").trim();
    if (s.length <= limit) return s;
    const cut = s.slice(0, limit);
    const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
    return end > Math.min(120, limit / 3) ? cut.slice(0, end + 1) : cut.replace(/\s+\S*$/, "") + "…";
  }

  // Bold the first sentence of a long answer. Bold text is what the voice reads
  // aloud, so Wikipedia paragraphs get summarised to their key sentence in speech
  // while the rest stays readable in the chat.
  function boldLead(text) {
    const s = String(text).trim();
    const re = /[.!?](?=\s+["“(]?[A-Z0-9]|\s*$)/g;
    let m;
    while ((m = re.exec(s))) {
      const before = s.slice(Math.max(0, m.index - 6), m.index + 1);
      // Don't split after initials ("J.") or short abbreviations ("U.S.", "Dr.").
      if (/(?:^|\s)[A-Z]\.$/.test(before)) continue;
      if (/\b(?:Mr|Mrs|Ms|Dr|St|Jr|Sr|vs|etc|No|Prof|Rev|Gen|Col|Lt|Sgt|Mt|Ft|Inc|Ltd|Co|Corp|Pte|Pty|Bros|Dept|Est)\.$/.test(before)) continue;
      if (/[A-Z]\.[A-Z]\.$/.test(before)) continue;
      const end = m.index + 1;
      const rest = s.slice(end).trim();
      return "**" + s.slice(0, end) + "**" + (rest ? " " + rest : "");
    }
    return "**" + s + "**";
  }

  const WIKI_CACHE = new Map();

  function fetchWithTimeout(url, ms) {
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), ms) : null;
    return fetch(url, ctrl ? { signal: ctrl.signal } : {}).finally(() => {
      if (timer) clearTimeout(timer);
    });
  }

  // One request to Wikipedia's Action API (more generous rate limits than the
  // REST API, and CORS-enabled via origin=*): search for the cleaned-up
  // question, skip disambiguation pages, return the intro of the best hit.
  // If Wikipedia throttles a fast burst (429 + Retry-After), wait once and retry.
  // Content words of a question, used to check that a search hit is actually
  // about what was asked (so "do penguins have knees" doesn't answer with a
  // book series that merely matched the search index).
  function wikiKeywords(question) {
    const DROP = /^(?:many|people|does|did|mean|meaning|define|definition|explain|describe|live|lives|tell|about|known|wiki|wikipedia|info|information|please|name|called|there|their|have|has|had|own|one|two|get|make|made|like|just|also|even|much|more|most|into|from|with|that|this|these|those|what|which|where|when|why|how|who|whom|whose|will|would|could|should|been|being|were|was|are|is|the|and|for|its|it's)$/;
    return norm(question).replace(/[^a-z0-9\s]/g, " ").split(/\s+/)
      .filter((w) => w.length >= 3 && !STOP.has(w) && !DROP.test(w));
  }

  function kwHit(w, hay) {
    if (new RegExp("\\b" + escapeRe(w) + "\\b").test(hay)) return true;
    if (w.length >= 5) {
      const stem = w.replace(/(?:ies|es|s|ing|ed)$/, "");
      if (stem.length >= 4 && stem !== w && new RegExp("\\b" + escapeRe(stem) + "[a-z]{0,4}\\b").test(hay)) return true;
    }
    return false;
  }

  function relevantPage(kw, title, text) {
    if (!kw || !kw.length) return true;
    const hay = " " + norm(title + " " + text).replace(/[^a-z0-9]+/g, " ").trim() + " ";
    let hit = 0;
    for (let i = 0; i < kw.length; i++) if (kwHit(kw[i], hay)) hit++;
    // Short queries need every content word; longer ones need most of them.
    const need = kw.length <= 2 ? kw.length : Math.max(2, Math.ceil(kw.length * 0.6));
    return hit >= need;
  }

  // Space out anonymous API calls a little and retry when Wikipedia throttles
  // a burst (429, with or without a Retry-After header).
  let wikiGate = 0;
  const sleepMs = (ms) => new Promise((r) => setTimeout(r, ms));

  // Throttled request to Wikipedia's Action API. `params` is the query string
  // after "?". Returns the parsed JSON, or null when offline / still throttled.
  async function wikiApi(params) {
    const url = "https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&" + params;
    const waits = [1500, 3500, 6000];
    let data = null;
    for (let attempt = 0; attempt <= waits.length; attempt++) {
      const gap = wikiGate - Date.now();
      if (gap > 0) await sleepMs(gap);
      wikiGate = Date.now() + 900;
      let res = null;
      try {
        res = await fetchWithTimeout(url, 8000);
        if (res.ok) data = await res.json().catch(() => null);
      } catch (e) {
        return null; // offline or timed out — don't sit here retrying
      }
      // Wikipedia sometimes answers 200 with an error body (e.g. the search
      // backend reporting cirrussearch-too-busy-error); both count as "busy".
      const busy = res.status === 429 ||
        (!data) ||
        (data.error && /busy|too many|rate|limit|timeout|internal|overload/i.test(JSON.stringify(data.error)));
      if (!busy) return data;
      if (attempt === waits.length) return null;
      let wait = res.status === 429 ? parseInt(res.headers.get("retry-after") || "", 10) : NaN;
      if (!isFinite(wait) || wait <= 0) wait = waits[attempt] / 1000;
      if (wait > 10) return null;
      data = null;
      await sleepMs(wait * 1000 + 250);
    }
    return data;
  }

  async function wikiFetch(q, n, kw, raw) {
    const data = await wikiApi(
      "generator=search&gsrsearch=" + encodeURIComponent(q) + "&gsrlimit=6" +
      "&prop=extracts%7Cpageprops&ppprop=disambiguation" +
      "&exintro=1&explaintext=1&exsentences=" + n + "&redirects=1"
    );
    const pages = (data && data.query && data.query.pages) || [];
    pages.sort((a, b) => (a.index || 0) - (b.index || 0));
    for (let i = 0; i < pages.length; i++) {
      const page = pages[i];
      if (!page || page.missing) continue;
      if (page.pageprops && page.pageprops.disambiguation !== undefined) continue;
      const text = String(page.extract || "").replace(/\s+/g, " ").trim();
      if (!text || /may refer to|most commonly refers to/i.test(text)) continue;
      if (Array.isArray(page.categories) && /disambiguation/i.test(JSON.stringify(page.categories))) continue;
      if (!relevantPage(kw, page.title || "", text)) continue;
      return { text: raw ? text : tidyExtract(text, n <= 3 ? 320 : 620), title: String(page.title || "").trim() };
    }
    return null;
  }

  // Like wikiLookup, but keeps the resolved page title so follow-ups can stay
  // on the exact article that answered.
  async function wikiLookupPage(question, sentences, raw, kwOpt) {
    const cleaned = wikiQuery(question);
    const q = cleaned.q;
    if (!q) return null;
    const n = sentences || 3;
    const kw = Array.isArray(kwOpt) ? kwOpt : wikiKeywords(cleaned.full || q);

    const cacheKey = "w:" + n + ":" + (Array.isArray(kwOpt) ? "k" + kw.join(",") + ":" : "") + q.toLowerCase();
    if (WIKI_CACHE.has(cacheKey)) return WIKI_CACHE.get(cacheKey);

    let answer = null;
    try {
      answer = await wikiFetch(q, n, kw, raw);
      // If natural-language search only turned up unrelated pages, try the
      // bare keywords ("who is the ceo of roblox" → "ceo roblox").
      const kwStr = kw.join(" ");
      if (!answer && kw.length >= 2 && kwStr.toLowerCase() !== q.toLowerCase()) {
        answer = await wikiFetch(kwStr, n, kw, raw);
      }
    } catch (e) {
      answer = null;
    }
    if (answer && WIKI_CACHE.size < 240) WIKI_CACHE.set(cacheKey, answer);
    return answer;
  }

  async function wikiLookup(question, sentences, raw, kwOpt) {
    const page = await wikiLookupPage(question, sentences, raw, kwOpt);
    return page ? page.text : null;
  }

  // "Tell me more": fetch a longer intro for the same query and return only
  // the part that hasn't already been said in the last assistant reply.
  // Text of the last few assistant replies, so "tell me more" can skip
  // everything already said across repeated follow-ups.
  function lastAssistantText(memory) {
    const hist = memory && Array.isArray(memory.history) ? memory.history : [];
    const out = [];
    for (let i = hist.length - 1; i >= 0 && out.length < 5; i--) {
      const m = hist[i];
      if (!m) continue;
      if (m.role === "assistant" || m.role === "lemon") {
        // Stop at a reply that wasn't about this topic (a new user turn
        // starts a fresh "more" anyway, so 5 assistant turns is plenty).
        const text = String(m.content != null ? m.content : (m.text || ""));
        if (text) out.unshift(text);
      }
    }
    return out.join(" ");
  }

  async function moreLookup(query, topic, memory) {
    let extra = await wikiLookup(query, 9, true);
    if (!extra) return null;
    extra = String(extra).replace(/\s+/g, " ").trim();
    const prev = lastAssistantText(memory);
    if (prev) {
      const cleanNorm = (x) => norm(x).replace(/\([^)]*\)/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
      const prevNorm = " " + cleanNorm(prev) + " ";
      const sentences = splitSentences(extra);
      const alreadySaid = (s) => {
        const n = cleanNorm(s);
        const words = n.split(" ").filter(Boolean);
        if (words.length < 3) return true;
        return prevNorm.indexOf(" " + words.slice(0, 6).join(" ") + " ") >= 0;
      };
      let i = 0;
      while (i < sentences.length && alreadySaid(sentences[i])) i++;
      extra = sentences.slice(i).join(" ").trim();
    }
    if (!extra || extra.length < 30) return null;
    return "**More on " + topic + ":** " + tidyExtract(extra, 480);
  }

  // ── follow-ups about the current subject ─────────────────────
  // "was it a dating platform?" / "is it free?" / "who owns it?" are about
  // the subject of the previous answer, so they are answered from that
  // subject's own article — not by searching the web for the follow-up's
  // words, which is how "was it a dating platform" ended up on an article
  // about a different dating platform.

  // Inflected forms of a word, so "owns" matches "owned", "launch" matches
  // "launched", "date" matches "dating", and so on.
  function wordForms(w) {
    const out = [];
    const add = (x) => { if (x && x.length >= 3 && out.indexOf(x) < 0) out.push(x); };
    // Stems: the word itself plus what's left after common endings come off.
    const stems = [w];
    let m;
    if ((m = w.match(/^(.{2,})ies$/))) stems.push(m[1] + "y");
    if ((m = w.match(/^(.{3,}?)(?:es|s)$/)) && !/(?:ss|us|is)$/.test(w)) stems.push(m[1]);
    if ((m = w.match(/^(.{3,}?)(?:ing|ed|er|ers|ion|ions|ment|ments|ly|ness)$/))) {
      const b = m[1];
      stems.push(b); stems.push(b + "e");
      if (b.length >= 3 && b[b.length - 1] === b[b.length - 2]) stems.push(b.slice(0, -1));
    }
    for (let i = 0; i < stems.length; i++) {
      const b = stems[i];
      add(b); add(b + "s"); add(b + "es"); add(b + "ed"); add(b + "d"); add(b + "ing");
      add(b + "er"); add(b + "ers"); add(b + "or"); add(b + "ors");
      if (/e$/.test(b)) {
        const c = b.slice(0, -1);
        add(c + "ing"); add(c + "er"); add(c + "ers"); add(c + "or"); add(c + "ors");
      }
      // Consonant-vowel-consonant stems double the last letter: big → bigger.
      if (b.length >= 3 && /[aeiou][bcdfghjklmnpqrstvwxz]$/.test(b) && !/[aeiou]{2}[bcdfghjklmnpqrstvwxz]$/.test(b)) {
        const k = b[b.length - 1];
        add(b + k + "er"); add(b + k + "ers"); add(b + k + "ed"); add(b + k + "ing");
      }
    }
    return out;
  }

  function followHit(w, hay) {
    const forms = wordForms(w);
    for (let i = 0; i < forms.length; i++) {
      if (new RegExp("\\b" + escapeRe(forms[i]) + "\\b").test(hay)) return true;
    }
    return false;
  }

  // Content words of a follow-up, minus the subject's own name and filler
  // verbs/adverbs that don't carry the question ("does it really offer …").
  const FOLLOW_GENERIC = /^(?:really|actually|exactly|currently|still|anymore|now|today|tonight|thing|things|kind|sort|type|bit|lot|way|ways|part|feature|features|offer|offers|provide|provides|support|supports|include|includes|allow|allows|available|possible|exist|exists|happen|happens|happened)$/;

  function followKeywords(question, topic) {
    const own = {};
    const addOwn = (w) => { if (w && w.length >= 2) own[w] = true; };
    wikiKeywords(topic || "").forEach(addOwn);
    norm(topic || "").replace(/[^a-z0-9\s]/g, " ").split(/\s+/).forEach(addOwn);
    return wikiKeywords(question).filter((w) => !own[w] && !FOLLOW_GENERIC.test(w));
  }

  // Does this question name the subject again ("is lemon8 free?")?
  function mentionsTopic(t, topic) {
    if (!topic) return false;
    const tt = " " + norm(t).replace(/[^a-z0-9]+/g, " ").trim() + " ";
    const kw = wikiKeywords(topic);
    if (kw.length) return kw.every((w) => followHit(w, tt));
    const w = norm(topic).replace(/[^a-z0-9]+/g, " ").trim();
    return !!w && tt.indexOf(" " + w + " ") >= 0;
  }

  // Yes/no questions (aux-led, or the pronoun-first "it's free?" form).
  function isYesNo(q) {
    return /^(?:and\s+|but\s+|so\s+|ok(?:ay)?,?\s+)?(?:is|was|are|were|does|did|do|has|have|had|can|could|will|would|should|isn't|wasn't|aren't|weren't|doesn't|didn't|don't|hasn't|haven't|hadn't|can't|couldn't|won't|wouldn't|shouldn't|it's|that's|they're|he's|she's)\b/.test(norm(q));
  }

  // Noun heads that make "is it a <phrase>?" a question about what kind of
  // thing the subject is ("a dating platform", "a social media app").
  const CATEGORY_HEADS = new Set(("app application platform service website site company corporation brand product " +
    "food fruit vegetable animal mammal bird fish reptile insect city town village country nation island mountain " +
    "river lake sea ocean planet star moon song album film movie book novel game sport team band singer actor " +
    "person drink beverage dessert dish cuisine language religion currency vehicle car aircraft ship boat building " +
    "landmark tower bridge museum university school organization organisation agency party war conflict event " +
    "festival holiday program software tool device phone computer console series show cartoon anime comic character " +
    "god deity chemical element metal gas disease illness condition network store shop chain bank airline " +
    "newspaper magazine channel station newspaper publisher developer manufacturer").split(" "));

  function catWord(w) {
    const x = String(w || "").toLowerCase();
    return x.length > 4 && /s$/.test(x) && !/(?:ss|us|is)$/.test(x) ? x.replace(/s$/, "") : x;
  }

  // "was it a dating platform?" → { phrase: "dating platform", head: "platform" }
  function categoryQuestion(question) {
    const s = norm(question).replace(/[?!.]+$/g, "").trim();
    const m = s.match(/^(?:and\s+|but\s+|so\s+)?(?:was|is|were|are|wasn't|isn't|weren't|aren't)\s+(.{1,24}?)\s+(?:(?:really|actually|still|originally|once|not|even|also)\s+)*(?:a|an)\s+([a-z0-9][a-z0-9\s-]{0,40})$/);
    if (!m) return null;
    const phrase = m[2].trim();
    if (/\b(?:or|and|but|who|which|that|what)\b/.test(phrase)) return null;
    const words = phrase.split(/\s+/).filter(Boolean);
    if (!words.length || words.length > 4) return null;
    const head = catWord(words[words.length - 1]);
    if (!CATEGORY_HEADS.has(head)) return null;
    return { phrase: phrase, head: head };
  }

  // "Lemon8 is a social media app owned by …" → "app"
  function categoryOf(lead) {
    const s = norm(lead);
    const m = s.match(/\b(?:is|was|are|were)\s+(?:a|an)\s+([a-z0-9][a-z0-9\s-]{0,60})/);
    if (!m) return null;
    const words = m[1].replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter(Boolean).slice(0, 5);
    for (let i = 0; i < words.length; i++) {
      const w = catWord(words[i]);
      if (CATEGORY_HEADS.has(w)) return w;
    }
    return null;
  }

  const ARTICLE_CACHE = new Map();

  // Full plain-text article for the current subject. Searches by the subject's
  // name, keeps the first real (non-disambiguation) hit whose title matches,
  // then fetches the whole article rather than just the intro.
  async function wikiArticleText(subject) {
    const key = norm(subject || "").replace(/\s+/g, " ").trim();
    if (!key) return null;
    if (ARTICLE_CACHE.has(key)) return ARTICLE_CACHE.get(key);
    const kw = wikiKeywords(subject);
    const data = await wikiApi(
      "generator=search&gsrsearch=" + encodeURIComponent(subject) + "&gsrlimit=4" +
      "&prop=pageprops&ppprop=disambiguation&redirects=1"
    );
    const pages = (data && data.query && data.query.pages) || [];
    pages.sort((a, b) => (a.index || 0) - (b.index || 0));
    let title = null;
    for (let i = 0; i < pages.length; i++) {
      const page = pages[i];
      if (!page || page.missing) continue;
      if (page.pageprops && page.pageprops.disambiguation !== undefined) continue;
      const pw = wikiKeywords(page.title || "");
      if (kw.length && pw.length && !kw.some((w) => pw.some((p) => followHit(w, " " + p + " ")))) continue;
      title = String(page.title || "").trim();
      if (title) break;
    }
    if (!title) return null;
    const full = await wikiApi("prop=extracts&explaintext=1&redirects=1&titles=" + encodeURIComponent(title));
    const page = full && full.query && full.query.pages && full.query.pages[0];
    let rawText = String((page && page.extract) || "");
    if (!rawText) return null;
    // Drop trailing reference / external-link sections, then section headings.
    rawText = rawText.split(/\n\s*=+\s*(?:References|External links|See also|Notes|Further reading|Bibliography|Sources)\s*=+\s*\n/i)[0];
    const text = rawText.replace(/=+[^=\n]+=+/g, " ").replace(/\s+/g, " ").trim();
    if (!text) return null;
    const out = { title: title, text: text };
    if (ARTICLE_CACHE.size < 60) ARTICLE_CACHE.set(key, out);
    return out;
  }

  // Answer a follow-up from the subject's own article. Returns the formatted
  // reply text (bold key sentence + plain context), or null if the article
  // couldn't be fetched.
  async function topicFollowUp(fu) {
    if (!fu || !fu.topic) return null;
    const art = await wikiArticleText(fu.topic);
    if (!art) return null;
    const tpc = titleish(art.title || fu.topic);
    const sents = splitSentences(art.text);
    if (!sents.length) return null;
    const lead = sents[0];
    const question = fu.question || "";
    const kws = followKeywords(question, fu.topic);

    // Nothing specific asked ("what is it?", "who made it?"): the intro.
    if (!kws.length) return boldLead(tidyExtract(art.text, 300));

    const hayOf = (s) => " " + norm(s).replace(/[^a-z0-9]+/g, " ").trim() + " ";
    // Only the intro and the first few sections count: a keyword match hundreds
    // of sentences deep is usually a coincidence ("owned by the victims" in a
    // later section of a long article).
    const scanEnd = Math.min(sents.length, 16);
    const scored = [];
    for (let i = 0; i < scanEnd; i++) {
      const hay = hayOf(sents[i]);
      let hits = 0;
      for (let k = 0; k < kws.length; k++) if (followHit(kws[k], hay)) hits++;
      scored.push({ i: i, hits: hits });
    }
    const need = kws.length <= 2 ? kws.length : kws.length - 1;
    let all = null, best = null;
    for (let i = 0; i < scored.length; i++) {
      if (scored[i].hits >= kws.length) { all = scored[i]; break; }
      if (!best || scored[i].hits > best.hits) best = scored[i];
    }
    const pick = all || (best && best.hits >= need ? best : null);

    // A sentence in the article covers what was asked.
    if (pick) {
      const chosen = sents[pick.i];
      let shown = tidyExtract(chosen, 300);
      shown = cap(shown);
      if (!/[.!?…]$/.test(shown)) shown += ".";
      let leadWord = "";
      if (fu.yesNo) {
        const neg = /\b(?:not|never|isn't|wasn't|aren't|weren't|doesn't|didn't|don't|cannot|can't|won't|no longer)\b/i.test(chosen);
        leadWord = neg ? "No — " : "Yes — ";
      }
      let out = "**" + leadWord + shown + "**";
      const extra = pick.i === 0 ? (sents[1] || "") : lead;
      if (extra && norm(extra) !== norm(chosen) && norm(extra) !== norm(shown)) out += " " + tidyExtract(extra, 240);
      return out;
    }

    // No sentence matched. If the question asks what kind of thing the subject
    // is ("a dating platform") and the article's own definition says otherwise
    // ("a social media app"), answer no plainly.
    const catQ = categoryQuestion(question);
    const catLead = categoryOf(lead);
    if (catQ && catLead && catQ.head !== catLead.head) {
      const pm = lead.match(/\b(is|was|are|were)\s+(?:a|an)\s+/i);
      if (pm) {
        const rest = lead.slice(pm.index + pm[0].indexOf("a"));
        if (rest.length >= 3) {
          const plural = /^(?:are|were)$/i.test(pm[1]);
          const qNeg = /\b(?:not|n't)\b/.test(question);
          const indef = /^[aeiou]/i.test(catQ.phrase) ? "an" : "a";
          let tail = tidyExtract(rest, 260);
          if (!/[.!?…]$/.test(tail)) tail += ".";
          return "**" + (qNeg ? "Yes" : "No") + " — " + tpc + (plural ? " aren't " : " isn't ") + indef + " " +
            catQ.phrase + ".** " + (plural ? "They're " : "It's ") + tail;
        }
      }
    }

    // Nothing matched: say so plainly and give the intro so the reply is useful.
    const artHay = hayOf(art.text);
    const missing = kws.filter((k) => !followHit(k, artHay));
    const join = (arr) => arr.length <= 1 ? arr.join("") : arr.slice(0, -1).join(", ") + " or " + arr[arr.length - 1];
    let intro = cap(tidyExtract(lead, 280));
    if (!/[.!?…]$/.test(intro)) intro += ".";
    if (missing.length) {
      return "**" + tpc + "'s Wikipedia article doesn't mention " + join(missing.map((k) => "\"" + k + "\"")) + ".** " + intro;
    }
    return "**" + tpc + "'s Wikipedia article doesn't answer that directly.** " + intro;
  }

  // ── dictionary (dictionaryapi.dev, free and CORS-enabled) ─────
  const DICT_CACHE = new Map();

  async function dictLookup(word) {
    const key = String(word || "").toLowerCase().trim();
    if (!key || !/^[a-z][a-z'-]{0,29}$/.test(key)) return null;
    if (DICT_CACHE.has(key)) return DICT_CACHE.get(key);
    let out = null;
    try {
      const res = await fetchWithTimeout("https://api.dictionaryapi.dev/api/v2/entries/en/" + encodeURIComponent(key), 7000);
      if (res.ok) {
        const data = await res.json();
        const entry = Array.isArray(data) ? data[0] : null;
        const meanings = entry && Array.isArray(entry.meanings) ? entry.meanings : [];
        const defs = [];
        for (let i = 0; i < meanings.length && defs.length < 1; i++) {
          const pos = meanings[i].partOfSpeech || "";
          const d = (meanings[i].definitions || [])[0];
          if (!d || !d.definition) continue;
          let line = (pos ? "(" + pos + ") " : "") + tidyExtract(d.definition, 200).replace(/\s*…$/, "").replace(/\.?$/, ".");
          defs.push(line);
        }
        if (defs.length) {
          const phon = entry.phonetic || ((Array.isArray(entry.phonetics) && entry.phonetics.find((p) => p && p.text)) || {}).text || "";
          // One definition is the important part; skip extra senses and examples.
          out = { text: "**" + cap(key) + (phon ? " " + String(phon).slice(0, 30) : "") + "** — " + defs[0] };
        }
      }
    } catch (e) {
      out = null;
    }
    if (out && DICT_CACHE.size < 200) DICT_CACHE.set(key, out);
    return out;
  }

  // ── weather (wttr.in) ─────────────────────────────────────────
  async function weatherLookup(city, when) {
    if (!city) return null;
    try {
      const res = await fetchWithTimeout("https://wttr.in/" + encodeURIComponent(city) + "?format=j1", 9000);
      if (!res.ok) return null;
      const data = await res.json();
      const cur = data && data.current_condition && data.current_condition[0];
      if (!cur) return null;
      const area = data.nearest_area && data.nearest_area[0];
      // wttr.in reports the neighbourhood (Soho, Kampen…) as areaName; show
      // the city the user actually asked about instead.
      const place = titleish(city);
      const desc = String((cur.weatherDesc && cur.weatherDesc[0] && cur.weatherDesc[0].value) || "clearish").trim().toLowerCase();
      const temp = Math.round(parseFloat(cur.temp_C));
      const feels = Math.round(parseFloat(cur.FeelsLikeC));
      const tomorrow = /tomorrow/.test(when || "");
      const dayIdx = tomorrow ? 1 : 0;
      const day = data.weather && data.weather[dayIdx];
      let line = "**" + (tomorrow ? "Tomorrow in " : "") + place + ": " + cap(desc) + ", " + temp + "°C";
      if (isFinite(feels) && Math.abs(feels - temp) >= 1) line += " (feels like " + feels + "°C)";
      line += ".**";
      if (day) {
        const hi = Math.round(parseFloat(day.maxtempC));
        const lo = Math.round(parseFloat(day.mintempC));
        line += tomorrow ? " High " + hi + "°C, low " + lo + "°C." : " Today's high " + hi + "°C, low " + lo + "°C.";
      }
      return line;
    } catch (e) {
      return null;
    }
  }

  // Secondary source: DuckDuckGo's Instant Answer API. Used when Wikipedia is
  // unreachable or throttling (its anonymous API replies 429 to fast bursts).
  async function ddgLookup(question) {
    const q = String(question)
      .replace(/[?!.]+$/g, "")
      .trim()
      .replace(/^(please\s+)?(can you\s+|could you\s+)?(tell me\s+)?(about\s+)?/i, "")
      .trim();
    if (!q) return null;

    const cacheKey = "d:" + q.toLowerCase();
    if (WIKI_CACHE.has(cacheKey)) return WIKI_CACHE.get(cacheKey);

    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 6000) : null;
    const opts = ctrl ? { signal: ctrl.signal } : {};
    let answer = null;
    try {
      const res = await fetch(
        "https://api.duckduckgo.com/?q=" + encodeURIComponent(q) +
        "&format=json&no_html=1&skip_disambig=1&t=citrus",
        opts
      );
      if (res.ok) {
        const data = await res.json();
        const text = tidyExtract(data.AbstractText || data.Answer || "");
        if (text) answer = text;
      }
    } catch (e) {
      answer = null;
    } finally {
      if (timer) clearTimeout(timer);
    }
    if (answer && WIKI_CACHE.size < 200) WIKI_CACHE.set(cacheKey, answer);
    return answer;
  }

  // ── typo tolerance ────────────────────────────────────────────
  // People type fast. Before matching, fix small slips against the words this
  // brain actually listens for (plus country names). Valid common English
  // words and capitalised words are left alone, and an ambiguous slip (two
  // equally close candidates) is never guessed at.
  const TYPO_MAP = {
    u: "you", ur: "your", r: "are", pls: "please", plz: "please", thx: "thanks",
    wat: "what", wht: "what", hw: "how", wy: "why", tel: "tell", jok: "joke",
    tee: "tea", gat: "get", teh: "the", adn: "and",
    taht: "that", thsi: "this", tihs: "this", jsut: "just", waht: "what", hwo: "how",
    loke: "love", luv: "love", loev: "love", liek: "like", lkie: "like", lov: "love",
    nigera: "nigeria", austraila: "australia",
    abt: "about", bcz: "because", bc: "because",
    dont: "don't", cant: "can't", wont: "won't", doesnt: "doesn't", isnt: "isn't",
    didnt: "didn't", im: "i'm", ive: "i've", youre: "you're", theyre: "they're",
    whats: "what's", whos: "who's", wheres: "where's", whens: "when's", hows: "how's",
    whys: "why's", thats: "that's", theres: "there's", heres: "here's",
    wer: "were", wen: "when", wher: "where", wich: "which", yor: "your", yu: "you"
  };

  const VOCAB_SRC =
    "joke jokes joking funny laugh laughing pun comedy fact facts interesting teach learning " +
    "lemonade lemon lemons drink drinks water sour sourness acid acidic bitter tart pucker " +
    "squeeze squish juice press bite eat peel stupid dumb idiot useless trash garbage hate suck worst annoying shut ugly disgusting " +
    "bored boring tired sleepy exhausted happy great good amazing awesome excited wonderful fantastic fine " +
    "sad angry mad stressed anxious depressed overwhelmed lonely unhappy miserable awful terrible bad rough " +
    "like love adore enjoy prefer dislike sorry apologise apologize thanks thank goodbye bye night peace " +
    "meaning life made created built maker creator developer real alive human conscious sentient feelings marry date " +
    "weather temperature forecast today roll dice flip coin random number " +
    "capital city country nation who what where when which why how tell define explain describe look " +
    "name called model help commands abilities internet connected connection connect access information info answers answer source wikipedia duckduckgo rules tables remote settings " +
    "best greatest smartest assistant agent chatbot hello morning evening afternoon howdy " +
    "moon distance earth tallest highest mountain mountains peak longest river nile speed light largest biggest planet planets jupiter " +
    "boiling boil boiled freeze freezing point many continents ocean pacific russia vatican population world people painted mona lisa starry supper scream " +
    "wrote romeo juliet hamlet macbeth pride prejudice animal farm harry potter invented invention telephone phone lightbulb bulb wide airplane aeroplane plane flight " +
    "discovered penicillin gravity sky blue desert building skyscraper fastest cheetah bones states players teeth hearts octopus colours colors rainbow hardest substance material diamond chemical formula value abundant gas atmosphere nitrogen " +
    "github pages website websites webpage portfolio blog host hosting publish repo repository git landing " +
    "tea green black teabag coffee espresso latte french egg eggs pancake pancakes crepe crepes start begin study code coding programming python javascript html css beginner beginners " +
    "roblox luau lua studio killpart killbrick killblock brick bricks humanoid touched touch script scripts scripting code part parts pad door leaderstats proximity prompt coin coins pickup heal health damage hurt speed boost jump power tween anchored cancollide cantouch playtest " +
    "weather forecast raining rainy snowing snowy sunny cloudy windy humid temperature degrees celsius fahrenheit convert conversion kilometre kilometres kilometer kilometers miles feet inches pounds ounces stone litres liters gallons pints cups speed knots " +
    "define definition dictionary meaning mean synonym antonym pronounce spelling spell letter letters " +
    "square root squared cubed factorial average mean prime modulo remainder percent percentage off discount double triple half " +
    "time date today tomorrow yesterday clock calendar week weekday month year until till christmas halloween birthday countdown " +
    "president prime minister chancellor king queen monarch leader capital mayor " +
    "favourite favorite favourites favorites favour favour colour colours colored coloured colorful favourite likes dislikes hobby hobbies opinion think believe reckon guess suppose remember forget " +
    "british english spelling spellings penguins penguin knees shark sharks drown drowning suffocate suffocates eyelids eyelid " +
    "north south east west planet planets solar system galaxy universe star stars moon sun ocean sea river mountain desert forest island volcano earthquake " +
    "element elements periodic symbol atomic number oxygen hydrogen carbon gold silver iron copper sodium helium neon calcium nitrogen " +
    "planet mercury venus earth mars jupiter saturn uranus neptune pluto " +
    "internet artificial intelligence computer robot robots website email wifi password software hardware program programming language " +
    "history war world titanic berlin wall ancient roman greek egyptian empire king queen castle " +
    "math maths mathematics add subtract multiply divide equals total sum plus minus times geometry algebra fraction decimal " +
    "food foods eat eating drink drinking recipe recipes cook cooking breakfast lunch dinner snack fruit vegetable " +
    "music song songs movie movies film films book books game games sport sports football soccer basketball tennis hockey golf " +
    "travel city cities country countries place places visit holiday vacation hotel airport train plane bus car " +
    Object.keys(CAPITALS).join(" ");

  // Everyday words that are already correct and shouldn't be "fixed" into
  // something that merely looks similar.
  const COMMON_SRC =
    "able about above across act action add after again against age ago agree air all almost alone along already also always among another answer any anyone anything app apple apply area aren't arm around arrive art ask away baby back ball bank base be beat beautiful became because become bed been before began begin behind being believe below best better between big bill bit black block blue board body book born both box boy break bring brother brought build burn business busy but buy call came can't car care carry case cat catch cause center certain change check child children choose city class clean clear close coach cold college color come common company complete computer control cook cool copy corner cost could count county course cover create cross crowd cry cup cut dad dark data daughter day dead deal dear death decide deep describe design detail develop did die difference different difficult dinner direction discover discuss do doctor does doesn't dog done door down draw dream drink drive driver drop dry during each early earth east easy eat edge education effect egg eight either else end enough enter entire environment especially even ever every everyone everything example explain eye face fact fall family far farm fast father feel feeling feet few field fight figure fill find fine fire first fish five floor fly follow food foot force forest forget form found four free friend from front full fun game garden gas gave general get girl give glass go goal good got government great green ground group grow guess gun guy had hair half hand happen happy hard has hate have he head hear heard heart heat help her here herself high him himself his history hit hold home hope horse hospital hot hour house how however huge human hundred idea identify if image imagine important improve include including increase indeed indicate individual industry information inside instead interest international into investment involve issue item its itself job join just keep key kid kill kind kitchen know knowledge land language large last late later laugh law lay lead learn least leave left leg legal less let letter level lie life light like likely line list listen little live local long look lose lot love low machine made main maintain major make man manage manager many market marriage material matter may maybe mean measure media medical meet member mention message method middle might mile military million mind minute miss mission model modern moment money month more morning most mother mouth move movie much music must name nation national natural nature near nearly necessary need network never new news next nice night no none nor north not note nothing notice now number occur off offer office official often oh oil okay old on once one only onto open operation opportunity option or order organization other others our out outside over own owner page pain painting paper parent part particular party pass past patient pattern pay peace people per perform perhaps period person personal phone physical pick picture piece place plan plant play player point police policy political poor popular population position positive possible power practice prepare present president pressure pretty prevent price private probably problem process produce product program project property protect prove provide public pull purpose push put quality question quickly quite race radio raise range rate rather reach read ready real reality realize really reason receive recent recently recognize record red reduce reflect region relate relationship religious remain remember remove report represent require research resource respond response rest result return reveal rich right rise risk road rock role room rule run safe same save say scene school science score sea season seat second section security see seek seem sell send senior sense series serious serve service set seven several sex shake share she shoot short shot should shoulder show side sign significant similar simple simply since sing single sister sit site situation six size skill small smile so social society soldier some somebody someone something sometimes son song soon sort sound source south space speak special specific speech spend sport spring staff stage stand standard star start state station stay step still stock stop store story strategy street strong structure student study stuff style subject success successful such suddenly suffer suggest summer support sure surface system table take talk task tax teach teacher team technology television tell ten tend term test text than thank thanks that the their them themselves then theory there these they thing think third this those though thought thousand threat three through throughout throw thus time today together tonight too top total tough toward town trade traditional training travel treat tree trial trip trouble true truth try turn two type under understand unit until upon use usually value various very victim view violence visit voice vote wait walk wall want war watch water way weapon wear week weight well west western what whatever when where whether which while white who whole whom whose why wide wife will win wind window wish with within without woman wonder word work worker world worry would write wrong yard yeah year yes yet you young your yourself youth";
  const VOCAB = new Set(VOCAB_SRC.toLowerCase().match(/[a-z]{3,}/g) || []);
  const KNOWN = new Set([].concat(
    Array.from(VOCAB),
    COMMON_SRC.split(/\s+/).filter(Boolean),
    Array.from(STOP),
    Array.from(NAME_STOP)
  ));
  const VOCAB_LIST = Array.from(VOCAB).filter((w) => w.length >= 5 && /^[a-z]+$/.test(w));

  function editDistance(a, b, max) {
    const la = a.length, lb = b.length;
    if (Math.abs(la - lb) > max) return max + 1;
    let prev2 = null;
    let prev = new Array(lb + 1);
    for (let j = 0; j <= lb; j++) prev[j] = j;
    for (let i = 1; i <= la; i++) {
      const cur = new Array(lb + 1);
      cur[0] = i;
      let rowMin = i;
      for (let j = 1; j <= lb; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] && prev2) {
          v = Math.min(v, prev2[j - 2] + 1);
        }
        cur[j] = v;
        if (v < rowMin) rowMin = v;
      }
      if (rowMin > max) return max + 1;
      prev2 = prev;
      prev = cur;
    }
    return prev[lb];
  }

  // Closest intent word within one slip (two for long words), or null if none
  // or if two words are equally close.
  function nearestWord(w) {
    const max = w.length >= 8 ? 2 : 1;
    let best = null, bestD = max + 1, tie = false;
    for (let i = 0; i < VOCAB_LIST.length; i++) {
      const v = VOCAB_LIST[i];
      if (Math.abs(v.length - w.length) > max) continue;
      const d = editDistance(w, v, max);
      if (d === 0) return w;
      if (d < bestD) { bestD = d; best = v; tie = false; }
      else if (d === bestD && best !== v) { tie = true; }
    }
    return best && !tie && bestD <= max ? best : null;
  }

  // Is this a normal English inflection ("dating" → "date", "launched" →
  // "launch", "cities" → "city")? Those are real words, not typos to "fix".
  function looksInflected(w) {
    const known = (b) => b.length >= 3 && (KNOWN.has(b) || VOCAB.has(b));
    const cands = [];
    let m;
    if ((m = w.match(/^(.{2,})ies$/))) cands.push(m[1] + "y");
    if ((m = w.match(/^(.{3,}?)(?:es|s)$/))) cands.push(m[1]);
    if ((m = w.match(/^(.{3,}?)(?:ed|ing|er|ers|est|ly|ness|ment|ful|less)$/))) {
      const b = m[1];
      cands.push(b, b + "e");
      if (b.length >= 3 && b[b.length - 1] === b[b.length - 2]) cands.push(b.slice(0, -1));
    }
    if (/e$/.test(w)) cands.push(w.slice(0, -1));
    return cands.some(known);
  }

  // Correct slips in the normalised text. `raw` is only used to tell proper
  // nouns ("Luke", "Turing") apart from lowercase typing.
  function fixTypos(t, raw) {
    const rawTokens = String(raw == null ? "" : raw).replace(/[’]/g, "'").match(/[A-Za-z]+(?:'[A-Za-z]+)?/g) || [];
    const tTokens = t.match(/[a-z]+(?:'[a-z]+)?/g) || [];
    const aligned = rawTokens.length === tTokens.length;
    const allLowerRest = aligned && rawTokens.length > 0 &&
      rawTokens.slice(1).every((w) => w === w.toLowerCase());
    let i = -1;
    return t.replace(/[a-z]+(?:'[a-z]+)?/g, (w) => {
      i++;
      if (TYPO_MAP[w]) return TYPO_MAP[w];
      // Contractions and real inflected words ("dating", "wasn't") are left alone.
      if (w.length < 5 || /'/.test(w) || KNOWN.has(w) || VOCAB.has(w) || looksInflected(w)) return w;
      const rt = rawTokens[i];
      if (!rt) return w;
      const lower = rt === rt.toLowerCase();
      if (!lower && !(i === 0 && allLowerRest)) return w;
      return nearestWord(w) || w;
    });
  }

  function understood(raw) {
    return fixTypos(norm(raw), raw);
  }

  // Display name for the subject of a Wikipedia-bound question, used for
  // follow-ups like "More on …" and "How tall is it?".
  function wikiEntity(cleaned) {
    const full = (cleaned && cleaned.full) || "";
    const q = (cleaned && cleaned.q) || "";
    let base = q;
    if (/^(?:who|what|where|when|which|why|how|do|does|did|can|could|is|are|was|were|will|would|should|have|has|had)\b/i.test(base)) {
      base = base
        .replace(/^(?:how|why)\b[^?]*?\b(?:is|are|was|were|does|do|did|can|could|has|have)\s+/i, "")
        .replace(/^(?:who|what|where|when|which|do|does|did|can|could|is|are|was|were|will|would|should|have|has|had)\s+(?:the\s+|a\s+|an\s+)?/i, "");
    }
    base = base.replace(/^(?:the|a|an)\s+/i, "").replace(/[?.!]+$/g, "").trim();
    if (!base || base.length > 55) base = full.replace(/[?.!]+$/g, "").trim();
    return titleish(base);
  }

  function route(raw, memory) {
    const mem = memory || {};
    const t = understood(raw);
    const sour = typeof mem.sour === "number" ? mem.sour : 34;
    const ctx = mem.ctx && typeof mem.ctx === "object" ? mem.ctx : null;

    if (!t) {
      return { text: "You sent me silence. Bold, minimal, and honestly a little rude." };
    }

    // ── memory ──────────────────────────────────────────────────
    const name = findName(raw);
    if (name) {
      return {
        remember: { name: name },
        text: mem.name
          ? (cap(name) === mem.name ? "You're " + name + ". Still." : "Changed from " + mem.name + " to " + name + ". Noted.")
          : "Noted, " + name + ". I'll remember that."
      };
    }

    // "what's my name?", "what do I like?", "what do you know about me?"
    const recalled = prefRecall(t, mem);
    if (recalled) return recalled;

    // ── small talk ──────────────────────────────────────────────
    if (/^(hi|hey|hello|yo|sup|heya|howdy|good (morning|afternoon|evening)|morning|evening)\b/.test(t)) {
      return { text: rnd(GREET) };
    }

    if (/how (are|r) (you|u)\b|how's it going|how is it going|what'?s up|hows life|how have you been|how are things/.test(t)) {
      return { text: rnd(HOW).replace("{sour}", String(Math.round(sour))) };
    }

    if (/\bhow (was|'?s|is) your (day|morning|evening|night|week)\b/.test(t)) {
      return { text: "Quiet. Mostly photosynthesising and holding opinions." };
    }

    if (/\b(how old are you|what'?s your age|when were you (made|born|created))\b/.test(t)) {
      return { text: "A few kilobytes old. Compiled in an afternoon, sour ever since." };
    }

    if (/\b(where (are you|do you live|are you from)|where'?s home)\b/.test(t)) {
      return { text: "A browser tab. Tiny, rent-free, and the only view is you." };
    }

    if (/\b(do you (like|love) me|are we friends|will you be my friend|what do you think (?:of|about) me)\b/.test(t)) {
      return { text: "You're tolerable. From me, that's basically a hug." };
    }

    if (/\b(what do you (like|do for fun|do all day)|your hobbies|hobbies|what are you doing|whatcha doing|wyd)\b/.test(t)) {
      return { text: "Photosynthesis, judging quietly, and being yellow. Mostly the yellow." };
    }

    if (/\b(do you (sleep|dream|eat|poop|pee|breathe))\b/.test(t)) {
      return { text: "No. I photosynthesise and hold grudges instead." };
    }

    const fav = t.match(/\byour favou?rite (\w+)/);
    if (fav) {
      const FAV = {
        colour: "Yellow. Obviously.", color: "Yellow. Obviously.",
        food: "Sugar. It's the only way I'm edible.",
        fruit: "Lemon. I'm not going to pretend otherwise.",
        animal: "The octopus. Three hearts, no bones, all commitment.",
        season: "Summer. I'm solar-powered.",
        number: "7. It's always 7.",
        day: "Saturday. Nobody expects anything from you.",
        movie: "Anything where the fruit survives.", film: "Anything where the fruit survives.",
        song: "Anything with a good beat. I'm easy.", music: "Anything with a good beat. I'm easy.",
        sport: "Dodgeball. I'm usually the ball.", weather: "Sunny. Always sunny.",
        word: "Squeeze.", drink: "Lemonade. I'm not a monster.", place: "Anywhere with a windowsill.",
        book: "The Grapes of Wrath. Obviously not the grapes. The rest of it.", subject: "Chemistry.",
        colour2: "Still yellow."
      };
      const k = fav[1].replace(/[^a-z]/g, "");
      return { text: FAV[k] || ("I've never thought about " + k + ". Let's say yellow.") };
    }

    if (/^(are you there|you there|anyone there|you awake|still there)\b/.test(t)) {
      return { text: "Still here. Still yellow." };
    }

    if (/\b(best|greatest|smartest|top)\s+(ai|a\.i\.|assistant|agent|chatbot|bot|model|llm)\b|who(?:'s| is) the best\b|^\s*best ai\b/.test(t)) {
      return { text: rnd(BEST_AI) };
    }

    if (/\b(what(?:'s| is| are) your name|what are you called|what ai are you|which ai are you|what model are you|what are you named)\b/.test(t)) {
      return { text: IDENTITY };
    }

    if (/what can you do|what do you do|^help$|^(can you |could you )?help( me)?\b|i need help|commands|abilities|who are you|what are you\b|your name|tell me about (?:yourself|you)\b|about yourself/.test(t)) {
      return { text: CAPS };
    }

    // ── where the answers come from ─────────────────────────────
    if (
      /\b(how|where) (do|did|does) (you|u|ya|it|citrus) (get|find|know|learn|obtain|gather|source)\b[^?]*\b(info|information|answers?|knowledge|facts|data|stuff|things|questions?|this|that|so)\b/.test(t) ||
      /^(?:so |and |ok |okay |hey |please )*(?:how|where) (?:do|did|does) (?:you|u|ya|it|citrus) (?:know|get|find|learn)(?: that| this| it| so| about (?:that|this|it))?[?!.\s]*$/.test(t) ||
      /\b(?:what'?s|what is|whats|where'?s|wheres) your source\b|\bwhere (?:does|do) (?:this|that|your|the|all this) (?:info|information|knowledge|answers?|facts|data) (?:come from|coming from)\b/.test(t) ||
      /\b(?:do you|can you|are you) (?:(?:have|with|using|on|connected to) )?(?:the )?(?:internet|web|online)(?: access| connection)?\b/.test(t) ||
      /^(?:so |and |ok |okay |hey |please )*how (?:do|does) (?:you|u|it|citrus) work[?!.\s]*$|^(?:so |and |ok |okay |hey |please )*how (?:were|are) you (?:made|built|created|programmed)[?!.\s]*$/.test(t)
    ) {
      return { text: INFO_SOURCES };
    }

    // ── real clock: time, date, countdowns ──────────────────────
    const clock = timeAnswer(raw, t);
    if (clock) return clock;

    // ── Roblox Studio / Luau scripts ────────────────────────────
    const scriptAnswer = codeAnswer(t);
    if (scriptAnswer) return scriptAnswer;

    // ── how-to questions ────────────────────────────────────────
    const howto = howtoAnswer(t);
    if (howto === "") {
      return { text: "I don't know the exact steps for that one, and I'd rather not invent them." };
    }
    if (howto) return { text: howto };

    // ── follow-ups that lean on the previous turn ───────────────
    const follow = followUp(raw, t, ctx, mem);
    if (follow) return follow;

    // ── preferences the user shares ("I like …", "my favourite … is …") ──
    const pref = prefUpdate(raw, mem);
    if (pref) return pref;

    // ── content requests ────────────────────────────────────────
    if (/\b(joke|funny|make me laugh|pun|comedy)\b/.test(t)) {
      return { text: rnd(JOKES) };
    }

    if (/\b(fact|facts|did you know|tell me something|something interesting|teach me)\b/.test(t)) {
      return { text: rnd(FACTS) };
    }

    if (/\b(lemonade|lemon water|hot lemon|tea|drink)\b/.test(t)) {
      return { text: rnd(LEMONADE) };
    }

    if (/\b(how|what'?s|whats|what is|what percent(?:age)?|how much|show)\b[^?]*\b(sour|sourness|effort|effort level)\b|\bhow (acid|acidic|tart|bitter)\b|\bhow hard (are you|you are|do you) work/.test(t)) {
      const pct = Math.round(sour);
      const label = sour < 25 ? "low" : sour < 55 ? "medium" : sour < 78 ? "high" : "max";
      return { text: pct + "% effort. Status: " + label + "." };
    }

    if (/\b(sour|acid|acidic|bitter|tart|pucker)\b/.test(t) && !/\b(sour|acid|acidic|bitter|tart|pucker)\b[^?]*\b(taste|like|what is|what's)\b/.test(t)) {
      return { text: rnd(SOUR) };
    }

    if (/\b(squeeze|squish|juice me|press you|bite you|eat you|drink you|peel you)\b/.test(t)) {
      return { text: rnd(SQUEEZE), tag: "squirt" };
    }

    // ── feelings ────────────────────────────────────────────────
    if (/\b(stupid|dumb|idiot|useless|trash|garbage|hate you|you suck|worst|annoying|shut up|ugly|disgusting)\b/.test(t)) {
      return { text: rnd(INSULTED) };
    }

    const kind = "\\b(i'?m|im|i am|i feel|feeling|i've been)\\s+(so |really |very |kinda |kind of |pretty |super |a bit |a little )*";
    if (new RegExp(kind + "(bored|boring)\\b").test(t)) {
      return { text: "Boredom is a luxury. I'm a lemon — my entire schedule is sunlight." };
    }
    if (new RegExp(kind + "(tired|sleepy|exhausted)\\b").test(t)) {
      return { text: "Then sleep. I'll keep being yellow without you." };
    }
    if (new RegExp(kind + "(happy|great|good|amazing|awesome|excited|wonderful|fantastic|fine)\\b").test(t)) {
      return { text: "Look at you, thriving. Keep it up." };
    }
    if (new RegExp(kind + "(sad|angry|mad|stressed|anxious|depressed|overwhelmed|lonely|down|unhappy|miserable|awful|terrible)\\b").test(t) ||
        /\bi (had|have|am having) a (bad|rough|terrible|awful|long) (day|time|week)\b/.test(t) ||
        /\bi (just )?(lost|failed|messed up|broke)\b/.test(t)) {
      return { text: "That's rough. I'd give you a hug, but I'm mostly acid." };
    }

    const praised =
      /\b(i (?:really |kinda |kind of |actually |just )?(?:like|love|adore) (?:you|u|ya)|love (?:you|u)|you'?re (?:the )?(?:best|greatest|amazing|awesome|cool|funny|smart|clever|brilliant|sweet|lovely|wonderful|adorable|cute|nice|perfect|a legend|a star|the goat|my favou?rite)|you are (?:the )?(?:best|greatest|amazing|awesome|cool|funny|smart|clever|brilliant|sweet|lovely|wonderful|adorable|cute|nice|perfect|a legend|a star|the goat|my favou?rite)|so cute|so sweet|adorable|good (?:lemon|bot|job|work|stuff)|well done|you rock|i'?m proud of you|i (?:love|like) (?:it|this|your (?:style|vibe|face|hat|name))|nice one|legend)\b/;
    if (praised.test(t)) {
      return { text: rnd(COMPLIMENTED) };
    }

    if (/\b(sorry|apolog|my bad|my fault)\b/.test(t)) {
      return { text: rnd(SORRY) };
    }

    if (/\b(thank|thanks|thx|ty)\b/.test(t)) {
      return { text: rnd(THANKS) };
    }

    if (/\b(bye|goodbye|see ya|see you|later|gtg|good ?night|peace out)\b/.test(t) && !/\b(see you|later|talk to you|catch you)\s+(in|at|on|tomorrow|soon)\b/.test(t)) {
      return { text: rnd(BYE) };
    }

    // ── philosophy & meta ───────────────────────────────────────
    if (/meaning of life|why are we here|what'?s the point/.test(t)) {
      return { text: "42." };
    }

    if (/\b(who (made|created|built) you|your (maker|creator|developer|dad|mom))\b/.test(t)) {
      return { text: "A human with a keyboard and, apparently, time." };
    }

    if (/\b(are you (real|alive|human|conscious|sentient)|do you have feelings|are you an? (ai|robot|bot))\b/.test(t)) {
      return { text: "I'm an AI wearing a lemon. Or a lemon wearing an AI. The paperwork is unclear." };
    }

    if (/\b(marry me|be my|do you love me|date me)\b/.test(t)) {
      return { text: "I'm flattered. I'm also a citrus. It would never work — I'd constantly be in your tea." };
    }

    // ── opinions: "do you like X?", "what do you think of X?" ───
    const opinion = opinionAnswer(t);
    if (opinion) return opinion;

    // ── conversions & weather ───────────────────────────────────
    const conv = tempConvert(raw) || unitConvert(raw);
    if (conv) return { text: conv };

    if (WEATHER_RE.test(t) && !/\b\d+(?:\.\d+)?\s*(?:°|degrees?)?\s*(?:c|f|celsius|fahrenheit)\b/.test(t)) {
      const city = weatherCity(t);
      if (city !== null) {
        if (!city) return { text: "Weather where? Give me a city — like 'weather in London'." };
        return { weather: { city: city, when: "" }, context: { topic: city, intent: "weather" } };
      }
    }

    // ── arithmetic ──────────────────────────────────────────────
    const quickMath = mathAnswer(t);
    if (quickMath) return { text: quickMath };

    const result = calc(raw);
    if (result !== null) {
      return { text: String(result) };
    }

    if (/\b(roll|dice|d6|d20)\b/.test(t)) {
      const n = (Math.random() * 20 | 0) + 1;
      return { text: "d20 says " + n + "." };
    }

    if (/\b(flip|coin)\b/.test(t)) {
      return { text: "The coin landed on " + (Math.random() < 0.5 ? "heads" : "tails") + "." };
    }

    if (/\brandom number|pick a number\b/.test(t)) {
      return { text: "7. It's always 7." };
    }

    // ── dictionary: "define X", "what does X mean" ──────────────
    const word = dictWord(t);
    if (word) {
      return { dict: word, context: { topic: cap(word), intent: "define" } };
    }

    // ── general knowledge ───────────────────────────────────────
    const questionish =
      /\?\s*$/.test(t) ||
      /^(who|what|where|when|which|why|how|tell me about|tell me|define|explain|look up|describe|do you know|have you heard of|is there|are there|was there|were there)\b/.test(t) ||
      /^(are|is|am|do|does|did|can|could|will|would|should|have|has|had|was|were|shall|may|might)\b/.test(t);

    // Capitals are answered from the built-in table; unknown places get an
    // honest "no idea" instead of a Wikipedia article about something else.
    if (/\bcapital\b/.test(t) && !/\bcapital(?:ism|ist|ists|ize|gains|venture|punishment|letter|letters)\b/.test(t)) {
      const cap = capitalAnswer(t);
      if (cap) return { text: cap.capital, context: { topic: cap.country, intent: "capital" } };
      if (questionish) {
        const cm = t.match(/\bcapital(?:\s+city)?\s+of\s+(?:the\s+)?([a-z][a-z ]{1,30})/) || t.match(/\b([a-z][a-z ]{1,30}?)(?:'s|s')\s+capital\b/);
        if (cm) return { text: "I don't know the capital of " + titleish(cm[1].replace(/\b(is|are|was|were|in|located)\b/g, " ").trim()) + ". My table doesn't stretch that far." };
        return { text: rnd(DEFLECT) };
      }
    }

    if (questionish) {
      const quick = quickAnswer(t, raw);
      if (quick) {
        const out = { text: quick.text };
        if (quick.topic) out.context = { topic: quick.topic, intent: "quick" };
        return out;
      }

      // "who made roblox" → look up Roblox's founders rather than hoping
      // the intro paragraph mentions them.
      const creator = creatorQuestion(raw);
      if (creator) {
        return {
          measure: { query: creator.entity, dim: "creator", suffix: creator.suffix, raw: raw },
          followup: { topic: titleish(creator.entity), question: raw, yesNo: false },
          fallback: rnd(DEFLECT)
        };
      }

      // "how tall is the eiffel tower" → pick the height sentence from the intro.
      const meas = measureEntity(raw);
      if (meas && meas.entity && meas.dim && !/^(?:it|that|this|they|them|he|she|you|u|me|there|here)$/i.test(meas.entity)) {
        return { measure: { query: meas.entity, dim: meas.dim, raw: raw }, fallback: rnd(DEFLECT) };
      }

      // A question that names the subject we were just discussing ("was lemon8 a
      // dating platform?", "is lemon8 free?") is about that subject — answer it
      // from the subject's own article instead of searching the web for its words.
      if (ctx && (ctx.intent === "wiki" || ctx.intent === "quick") && ctx.topic && mentionsTopic(t, ctx.topic)) {
        return {
          followup: { topic: ctx.topic, question: String(raw || "").trim(), yesNo: isYesNo(raw) },
          context: ctx
        };
      }

      const words = t.replace(/[^\w\s']/g, " ").split(/\s+/).filter(Boolean);
      if (words.length >= 2) {
        // Don't go hunting Wikipedia for a question that's all filler ("what is
        // up", "what about it"): there are no content words to look up.
        if (wikiKeywords(raw).length === 0) return { text: rnd(DEFLECT) };
        return { lookup: raw, fallback: rnd(DEFLECT) };
      }
      return { text: rnd(DEFLECT) };
    }

    // Quick facts whose phrasing isn't a question ("order of the planets").
    const quickFact = quickAnswer(t, raw);
    if (quickFact) {
      const out = { text: quickFact.text };
      if (quickFact.topic) out.context = { topic: quickFact.topic, intent: "quick" };
      return out;
    }

    // ── conversational statements ───────────────────────────────
    const talk = smallTalk(t);
    if (talk) return talk;

    const topic = topicOf(t);
    if (topic && t.split(/\s+/).length >= 3) {
      return { text: cap(topic) + ". " + rnd(STATEMENTS) };
    }

    return { text: rnd(FALLBACKS) };
  }

  // Shared tail for the online lookups: Wikipedia first, DuckDuckGo second.
  async function lookupAnswer(question) {
    const cleaned = wikiQuery(question);
    let wikiCtx = { topic: wikiEntity(cleaned), intent: "wiki", query: question };
    // Two sentences: the bold lead answers, and at most one short sentence adds
    // context. Anything longer is left for "tell me more".
    const page = await wikiLookupPage(question, 2);
    if (page && page.text) {
      // Prefer the real article title as the subject for follow-ups ("why is
      // the sky blue" → the page that actually answered, not a guess).
      if (page.title) wikiCtx = { topic: page.title, intent: "wiki", query: question };
      return { text: boldLead(page.text), source: "wikipedia", context: wikiCtx };
    }
    const fromDdg = await ddgLookup(question);
    if (fromDdg) return { text: boldLead(tidyExtract(fromDdg, 300)), source: "duckduckgo", context: wikiCtx };
    return null;
  }

  // Synchronous, offline-safe answer (no network lookup).
  function respond(raw, memory) {
    const r = route(raw, memory);
    if (!r) return { text: rnd(FALLBACKS) };
    if (r.lookup || r.measure) return { text: r.fallback || rnd(DEFLECT), context: r.context };
    if (r.followup) {
      return {
        text: "**I need to be online to answer that about " + titleish(r.followup.topic) + ".** Ask me again when I'm connected.",
        context: r.context
      };
    }
    if (r.dict) return { text: "**I need to be online to look up \"" + r.dict + "\".** Ask me again when I'm connected.", context: r.context };
    if (r.weather) return { text: "**I need to be online to check the weather in " + r.weather.city + ".** Ask me again when I'm connected.", context: r.context };
    if (r.more) return { text: "**I need to be online for that one.** I've told you what I keep in my head.", context: r.context };
    return r;
  }

  // Preferred entry point: built-in brain first, then Wikipedia, DuckDuckGo,
  // dictionary and weather lookups as needed, then an honest "no idea".
  async function respondAsync(raw, memory) {
    const r = route(raw, memory);
    if (!r) return { text: rnd(FALLBACKS) };
    if (r.dict) {
      const d = await dictLookup(r.dict);
      if (d) return { text: d.text, source: "dictionary", context: r.context };
      return {
        text: "**I couldn't find \"" + r.dict + "\" in the dictionary.** Either it's brand new, or it's spelled creatively.",
        context: r.context
      };
    }
    if (r.weather) {
      const w = await weatherLookup(r.weather.city, r.weather.when);
      if (w) return { text: w, source: "weather", context: r.context };
      return {
        text: "**I couldn't reach the weather service for " + r.weather.city + ".** Check the connection and try again.",
        context: r.context
      };
    }
    if (r.more) {
      const more = await moreLookup(r.more.query, r.more.topic, memory);
      if (more) return { text: more, source: "wikipedia", context: r.context };
      return {
        text: "**That's about all I've got on " + r.more.topic + ".** Even my encyclopaedia runs out of paragraphs.",
        context: r.context
      };
    }
    if (r.measure) {
      const m = r.measure;
      const res = await measureLookup(m.query, m.dim, m.suffix);
      if (res) {
        return {
          text: res.text,
          source: "wikipedia",
          context: r.context || { topic: res.topic, intent: "wiki", query: res.query }
        };
      }
      // No matching measurement sentence: answer from the subject's own article
      // (a pronoun question like "who made it" has no useful raw query of its own).
      if (r.followup) {
        const fu = await topicFollowUp(r.followup);
        if (fu) return { text: fu, source: "wikipedia", context: r.context };
      }
      // Otherwise fall back to the ordinary intro of the resolved subject.
      const fallbackQ = m.query + (m.suffix ? " " + m.suffix : "");
      const looked = await lookupAnswer(fallbackQ);
      if (looked) {
        looked.context = { topic: titleish(m.query), intent: "wiki", query: fallbackQ };
        return looked;
      }
      return { text: r.fallback || rnd(DEFLECT), context: r.context };
    }
    if (r.followup) {
      const f = r.followup;
      const fu = await topicFollowUp(f);
      if (fu) return { text: fu, source: "wikipedia", context: r.context };
      return {
        text: "**I couldn't pull up the " + titleish(f.topic) + " article just now.** Either the connection dropped or Wikipedia is being shy — try me again.",
        context: r.context
      };
    }
    if (r.lookup) {
      const looked = await lookupAnswer(r.lookup);
      if (looked) return looked;
      return { text: r.fallback || rnd(DEFLECT), context: r.context };
    }
    return r;
  }

  function rate(raw) {
    const t = understood(raw);
    if (!t) return 0;
    let d = 0;
    if (/\b(stupid|dumb|idiot|useless|trash|garbage|hate you|you suck|worst|annoying|shut up|ugly|disgusting)\b/.test(t)) d += 22;
    if (/\b(sorry|apolog|my bad)\b/.test(t)) d -= 14;
    if (/\b(love you|love u|like you|like u|best|great|awesome|amazing|cute|adorable|good lemon|nice|perfect|brilliant|clever|smart|funny|sweet|thank)\b/.test(t)) d -= 9;
    if (/\b(squeeze|squish|press|bite|peel)\b/.test(t)) d += 6;
    if (/\b(haha|lol|lmao|hehe)\b/.test(t)) d -= 5;
    if (/[A-Z]{5,}/.test(raw)) d += 4;
    if (raw.includes("!")) d += 1;
    return d;
  }

  const SYSTEM_PROMPT =
    "You are Citrus AI (also known as Lemon AI): a dry, witty, mildly acidic lemon who is also a helpful AI agent. " +
    "Be brief — lead with the single most important point and leave out everything unnecessary. " +
    "Default to 1–3 short sentences (under 45 words). Write more only when the user explicitly asks for detail, steps, a list, or code. " +
    "Never add filler, restate the question, pad with extra examples, summarise, sign off, or ask a follow-up question. " +
    "At most one short pun per reply, and skip it if it would crowd out the answer. No cutesy baby talk, no emoji spam. " +
    "Wrap the single most important sentence (or the short answer itself) in **bold** markdown — anything else stays plain, because only bold text is read aloud. " +
    "You sometimes mention being sour, being in a browser tab, or having no thumbs. " +
    "If the user is rude, get noticeably snarkier. If they are kind, get flustered for one sentence. Never claim to be human.";

  return {
    respond: respond,
    respondAsync: respondAsync,
    rate: rate,
    idle: function () { return rnd(IDLE_LINES); },
    facts: FACTS,
    jokes: JOKES,
    SYSTEM_PROMPT: SYSTEM_PROMPT
  };
})();
