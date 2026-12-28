# Citrus — an AI agent that is a lemon

A small, self-contained agent with a lemon for a body and opinions for a brain.
No build step, no dependencies, no API key required.

**Live website:** <https://lemon8dev.github.io/citrus-ai/> — the browser build, hosted on
GitHub Pages straight from this repository. It runs the local brain (and answers,
Roblox scripts, voice and chats) right in the page; plug an API key in **Plugins & models**
if you want to attach a remote model.

## Run it

### On GitHub Pages (the website build)

This repository is itself the website: `index.html`, `css/`, `js/`, `assets/` and
`manifest.webmanifest` at the root are all the page needs. `.github/workflows/pages.yml`
publishes those files to GitHub Pages on every push to `main` (Pages source: **GitHub
Actions**). The `electron/`, `dist/` and `node_modules/` parts are left out of the
published site.

### As a desktop app (Electron)

```bash
cd lemon-agent
npm install
npm start
```

That opens Citrus in its own native window (1320×860, resizable, single instance) with
no browser chrome and no server needed — it loads the same `index.html`. Chats and
settings are stored in the app's own `localStorage`. The renderer stays sandboxed
(`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`), external links open
in your normal browser, and the menu bar is hidden (press `Alt` if you want it back).
The first `npm install` downloads the Electron runtime (~100 MB) into `node_modules`.

The desktop window has no separate system title bar: the page draws its own 40px cream
title bar ("Citrus AI · lemon-class agent"), and the native minimize / maximize / close
buttons float on its right edge in a matching gold-brown colour (Electron's Window
Controls Overlay on Windows/Linux, inset traffic lights on macOS), so the controls blend
into the app. In a normal browser that strip isn't shown.

### In a browser

```bash
cd lemon-agent
python -m http.server 8099
```

Then open <http://localhost:8099>.

You can also just double-click `index.html`, but a local server is better because
browsers treat `file://` pages as a null origin (localStorage and API calls get weird).

## What it does

- **Opens with a splash.** On launch, a full-screen loading screen plays for a moment: the
  lemon pops in inside a filling progress ring with orbiting droplets, a turning sunburst,
  rising fizz bubbles, twinkling sparkles, a staggered shimmering "Citrus AI" wordmark and
  cycling status lines ("Waking the lemon…", "Squeezing the juice…"). A click or key press
  skips it, `prefers-reduced-motion` shortens it, and it then irises away to reveal the app
  settling in behind it.
- **Talks — and keeps track.** A rule-based "local brain" handles greetings, small talk,
  opinions, jokes, lemon facts, compliments, insults, mood scoring, and the question
  "are you real". It holds a conversation: it remembers your name, what you like and
  hate, and your favourite things ("I like pizza", "I hate Mondays", "my favourite
  colour is blue" → "what do I like?", "what's my favourite colour?", "what do you know
  about me?"), and keeps the current topic in mind for follow-ups — "tell me more",
  "what about Germany?", "what's its population?", "how old is it?", "who made it?",
  "was it a dating platform?", "is it free?", "who owns it?", "was Lemon8 free?".
- **Does the quick stuff offline.** Arithmetic and word problems, percentages, square
  roots, powers and factorials, unit and temperature conversions ("convert 100 C to F",
  "12 km in miles"), the time, date and countdowns ("how many days until Christmas"),
  dice and coin flips.
- **Knows things.** World capitals ("capital of France" → Paris, including current
  world leaders and elements) and a large table of common quick facts ("how far is the
  moon", "who painted the Mona Lisa", "why is the sky blue", "who invented the
  telephone", "do penguins have knees", …) work offline from built-in tables. Other
  general-knowledge questions ("who is Albert Einstein?", "what is a black hole?",
  "who is the CEO of Roblox?") are answered from Wikipedia (Action API, `origin=*`, no
  key), with DuckDuckGo's Instant Answer API as a backup when Wikipedia is unreachable
  or throttling. Answers are cached in memory; if both services fail or you're offline,
  it gives an honest "no idea" line instead of making something up.
- **Answers specifics, not just intros.** Measurement and creator questions
  ("how tall is Mount Everest?", "how long is the Nile?", "how old is the Eiffel
  Tower?", "how fast is a cheetah?", "what's the population of Finland?", "how many
  people live in France?", "who made Roblox?", "who wrote Hamlet?") pull the article
  intro and pick out the sentence that actually answers the question, with the lead
  sentence for context. "How old…" turns the build/found year into "About N years old."
- **Stays on the subject.** Follow-up questions about the thing you were just talking
  about — "was it a dating platform?", "is it free?", "who owns it?", "is it on
  TikTok?", "was he a physicist?", or naming the subject again ("was Lemon8 a dating
  platform?") — are answered from that subject's own Wikipedia article (intro and early
  sections), not by searching the web for the follow-up's own words. The article's own
  definition can answer "is it a …?" plainly ("No — Lemon8 isn't a dating platform. It's
  a social media app owned by …"), and when the article doesn't cover something it says
  so ("Lemon8's Wikipedia article doesn't mention "free".") with the intro for context.
  Filler-only questions ("what is it", "what about it") get an honest answer or more on
  the same subject instead of a random lookup. After a weather answer, "is it raining?"
  / "will it rain tomorrow?" reuse the same city unless a new one is named.
- **Defines and forecasts.** "Define serendipity" / "what does ephemeral mean" uses the
  free dictionaryapi.dev entries (part of speech, definition), and "weather in London"
  / "will it rain in Tokyo tomorrow" uses wttr.in for current conditions and the next
  few days.
- **Gives steps.** "How do I …" questions with a built-in guide get a short bold
  summary followed by numbered steps (websites, GitHub and GitHub Pages, Git, lemonade,
  tea, coffee, boiled eggs, pancakes, learning to code). Unknown how-to questions get
  an honest "I don't know the exact steps" rather than a random article.
- **Writes Roblox Luau.** Roblox Studio script requests get working server-side Luau in
  a formatted code block: killpart, damage brick, speed pad, jump pad, heal pad,
  proximity door, leaderstats, and a coin pickup, plus a quick Luau explainer and a
  getting-started guide. "Make me a killpart…" or "how do I make a brick that kills
  players in roblox" returns the code with setup notes. Each code block sits in a dark
  card with its language label and a **Copy** button (custom copy icon, turns into a green
  check and "Copied!" for a moment) that copies the whole script to the clipboard. Code
  blocks are chat-only and never read aloud; other custom script requests point you to
  the plug-in model.
- **Speaks only the important part — unless it's instructions.** Text wrapped in
  `**bold**` is shown in bold in the chat and is the *only* thing read aloud for
  normal answers (Wikipedia answers bold their first sentence, short replies are read
  whole). Step-by-step replies — anything with a numbered or bulleted list, like the
  how-to guides — are read aloud in full: the summary and every step. The rest stays
  on screen, unspoken.
- **Shows its effort.** Under the lemon and the "online · medium" status line sits a
  big **effort slider** with **Low / Medium / High / Max** stops. Drag the thumb (or
  use the arrow keys) to set how hard the lemon is working, or click a level to jump
  straight to it; the fill runs green → yellow → orange → red, the matching label
  lights up, and the status line and sidebar chip follow. It is the old sourness
  score under a friendlier name, so it also rises when you're rude or try to squeeze
  it and drops when you're nice. The face reacts too — happy eyes at Low, a flat
  pucker at High, angled brows at Max — while the eyes stay open in every state. At
  **Max** the lemon literally catches fire: flickering flame tongues rise behind it,
  licks of flame hug its lower sides, embers drift up and a warm halo glows around it
  (the flames sit inside the lemon SVG, so they sway and follow when you drag it). The
  fire fades in at 78% and freezes into a still flame for reduced-motion users. The
  value persists across reloads, so a Max lemon is still ablaze when you come back.
- **Speaks out loud.** Replies are voiced by default with a natural online British
  English voice (played through a plain `<audio>` element — no API key), while the
  lemon's mouth flaps in a syllable-ish rhythm driven by the audio. In the settings
  you can switch to American/Australian online voices or any installed system voice.
  If the online voice can't be reached (offline, blocked), Citrus automatically falls
  back to the browser's speech synthesis, preferring British English → any English →
  whatever is installed. Dashes, numeric ranges (`5–6` → "5 to 6"), markdown symbols
  and stray line breaks are cleaned out before speaking so nothing says "dash". The
  speaker button in the corner mutes voice and sound. The page sets
  `<meta name="referrer" content="no-referrer">`, which the online voice needs because
  the TTS endpoint rejects requests that carry a localhost Referer.
- **Looks at you.** The pupils follow your cursor. It blinks. It bobs. It gets sprayed
  with juice if you press **Squirt** (with a small procedural sound).
- **Remembers you.** Say "my name is …" or "call me …" once; tell it "I like pizza",
  "I hate Mondays" or "my favourite colour is blue" and it keeps your likes, dislikes
  and favourites (saved with the mood in `citrus.memory.v1`, shared across chats) and
  can recall them or list everything it knows with "what do you know about me?". Plugged-
  in models get the same facts in their system prompt.
- **Keeps multiple chats — with a ChatGPT-style sidebar.** Everything sits flat on the
  page background: no cards or panels. The left sidebar starts with **Citrus AI** (with
  a small chevron), a search button (toggles a search box that matches chat titles and
  what you asked) and a collapse button. Below are **New chat**, **Library**,
  **Plugins** and **More**, then the **Pinned**, **Projects** and **Recents** sections.
  **Library** opens a grid of starter prompts (each starts a fresh chat and sends it).
  **Plugins** opens the models dialog, and **More** (or the Citrus AI title) offers
  Export chats, Mute, Plugins & models and Clear all chats. Every chat has a three-dot
  menu button: pin/unpin it, move it to a project (or out of one), start a new project
  with it, or delete it. Projects can be collapsed by clicking their name and deleted
  with their small close button (the chats simply return to Recents). The footer holds
  your profile chip (the name you told the lemon, or "You", plus the current effort
  label) and an export button. New chats open on a centred "Where should we begin?"
  welcome instead of a stored greeting; chats are titled from their first message, and
  everything — chats, projects, pins, collapsed projects, the active chat — is saved in
  `localStorage` (`citrus.chats.v1`). The top-bar close button clears just the current
  chat. The sidebar can be hidden with its chevron button and brought back with the
  panel button in the top bar; that state is remembered too. On narrow screens the
  sidebar stacks above the lemon and chat, and the page scrolls.
- **Custom icons.** Every icon in the interface is a hand-drawn inline SVG in
  `js/icons.js` (in the same warm lemon style as the mascot) rather than a system emoji:
  pencil, book, puzzle piece, folder, lemon avatar, sliders, paper plane, speaker,
  trash, chevrons and so on. Static markup uses `<span class="ic" data-icon="…">`
  placeholders which `CITRUS_ICONS.hydrate()` fills at boot; script-built UI calls
  `CITRUS_ICONS.make(name)` or `CITRUS_ICONS.set(node, name)`.
- **Handles typos.** Small spelling slips ("conneted", "capitol of france", "lemomade")
  are corrected against the words the brain listens for before matching.
- **Thinks out loud.** Idle for a while and it mutters something in a thought bubble.

## Plugging in a real model (Plugins)

Open the sliders button in the top bar (or **Plugins** in the sidebar). The dialog is
called **Plugins & models** and accepts any OpenAI-compatible
`…/v1/chat/completions` endpoint:

| field | value |
|---|---|
| Endpoint | `http://127.0.0.1:11435/v1/chat/completions` (the bundled CitrusAI engine) or any provider URL |
| Model | leave empty (**Auto**) for the local engine, or type a model your endpoint serves |
| API key | your key — leave empty for CitrusAI and other local endpoints |
| (browser) | press **Check CitrusAI** with Endpoint empty to run CitrusAI in the page — no key, no endpoint |

**Only CitrusAI works without a key.** Local endpoints and the in-browser engine run
keyless. Anything else — any non-local endpoint or remote
model — is a plug-in and needs an API key in the **API key** field: ticking **Use the
plugged-in model** for a remote endpoint without a key is refused, a saved remote config
without a key is switched back off, and the page never contacts a non-local endpoint
without a key. In the browser build the key stays in this browser's `localStorage` and is
sent directly from the page to the endpoint you chose — it never goes through GitHub or
any Citrus server (there isn't one).

Tick **Use the plugged-in model** and save. Citrus sends its persona prompt
(`LEMON_BRAIN.SYSTEM_PROMPT`), a note of your name / likes / favourites, plus the last 12 turns to that endpoint and speaks the
reply in character. If the request fails, it shows a small error bubble and falls back
to the local brain instead of going silent. The top-bar subtitle shows which brain is
active (`local brain · no key required`, `CitrusAI · local engine`,
`CitrusAI · in-browser engine`, or `remote brain · …`).

### CitrusAI in the browser

The website (and the plain-browser build) has no `local-engine.exe` to start, so
**CitrusAI can run inside the page itself**. Open **Plugins & models** and press
**Check CitrusAI**:

1. Citrus first looks for a local engine at `http://127.0.0.1:11434` and then
   `http://127.0.0.1:11435` (the desktop app's engine). If one answers, it is used as
   usual (`CitrusAI · local engine`).
2. If none answers, Citrus loads its in-browser engine (`js/browser-engine.js`):
   Qwen3-0.6B as 8-bit ONNX, run by transformers.js on WebAssembly (no WebGPU or
   server needed). The status line shows `Loading CitrusAI… N%` while the model files
   download once from Hugging Face (about 590 MB, then cached by the browser — later
   loads take a few seconds), then `Running · in-browser engine`. Press **Save**.
3. The Endpoint stays empty, Model stays **Auto** and no API key is needed. The
   top-bar subtitle shows `CitrusAI · in-browser engine`, and replies are generated on
   this device using a compact persona prompt and the last few turns. Nothing is sent
   anywhere except the one-time model download.

The in-browser model is deliberately small, so it is best at short chat and simple
questions; after a page reload the model is loaded again on the next message (cached
files, no re-download). For built-in Roblox scripts, exact maths/conversions or quick
offline facts, switch **Use the plugged-in model** off (or untick **Use CitrusAI**) to
use the local brain. The in-browser engine needs network access to
`cdn.jsdelivr.net` (transformers.js) and `huggingface.co` (model files).

### CitrusAI — the bundled local engine

The desktop app ships with its own local engine so a real model works out of the box,
with no separate install, account or key:

- In the portable folder, the engine lives beside the app as
  `resources/engine/local-engine.exe` (lemon icon, named **Local Engine**) together with its
  runtime libraries in `resources/engine/lib/` and the bundled `llama3.2` model in
  `resources/engine/models/`.
- `electron/main.js` starts it hidden when Citrus opens, on
  `http://127.0.0.1:11435` (the next free port if that one is taken), and passes the
  port to the page as `?engine=…`. It has no window, no tray icon and no quit button:
  if it is stopped from outside while Citrus is running, it is restarted straight
  away, and it shuts down together with Citrus. `npm start` uses the same engine if
  `dist/Citrus-win32-x64/resources/engine` is present.
- Open **Plugins & models** and press **Check CitrusAI**, or tick **Use CitrusAI
  (local)**. Citrus fills in the endpoint, keeps the Model field on **Auto** (the
  bundled model is chosen automatically) and shows `Running · N model`. Press **Save**.
- The page stays sandboxed and talks to the engine over plain HTTP on loopback; the
  engine's cross-origin policy is opened for the app's local page. It is never exposed
  beyond `127.0.0.1`.

The browser build (`python -m http.server` or GitHub Pages) has no bundled engine.
**Check CitrusAI** uses a local OpenAI-compatible server if you run one yourself (the
default local address is `http://127.0.0.1:11434`), and otherwise falls back to the
in-browser CitrusAI engine described above.

Notes:

- The key is stored in this browser's `localStorage` and sent directly from the page to
  the endpoint you configured. On the public GitHub Pages site it is visible to anyone
  using that browser profile, so only plug in a key on a machine you trust (and use a
  restricted/limited key).
- Some providers reject browser-origin requests (CORS). If you get a network error,
  point the endpoint at a tiny proxy you control.

## Files

```
index.html       markup: flat sidebar, top bar, lemon SVG, effort slider, chat, dialogs, title bar
css/style.css    all styling, custom icon sizing, face moods, animations, responsive layout
js/icons.js      hand-drawn inline SVG icon set (CITRUS_ICONS)
js/brain.js      the local agent: intents, lines, mood scoring, persona prompt
js/browser-engine.js  CitrusAI in the browser: transformers.js + Qwen3-0.6B on WebAssembly
js/app.js        UI wiring: chats, sidebar menus, library, typewriter, effort meter, voice, squirt, remote LLM / CitrusAI engine
electron/main.js Electron main process: desktop window, bundled CitrusAI engine lifecycle
assets/lemon.ico lemon app icon (window, executable and engine branding)
package.json     npm scripts + Electron dependency (`npm start`)

.github/workflows/pages.yml            GitHub Pages deploy (static site files only)
.nojekyll                              serve the site as-is, no Jekyll pass

dist/Citrus-win32-x64/                 portable desktop app
  Citrus.exe                           Citrus Application with lemon icon
  resources/app/                       copy of the files above
  resources/engine/local-engine.exe    local engine (lemon icon, named Local Engine)
  resources/engine/lib/                engine runtime libraries (CPU + Vulkan)
  resources/engine/models/             bundled llama3.2 model
```

## Teaching it new tricks

Everything the local brain says lives in `js/brain.js` as plain arrays and tables
(`JOKES`, `FACTS`, `DEFLECT`, `CAPITALS`, `QUICK`, …). Add a line, add a regex branch in
`route()`, done. `respondAsync()` is the entry point the UI calls: it tries the rules
first, then the lookup services, and `respond()` is the synchronous offline-only version.

```js
if (/\b(pancake|breakfast)\b/.test(t)) {
  return { text: "I'm not breakfast. I'm a condiment with a personality." };
}
```

Mood scoring is `rate()` in the same file: return a positive number to make the lemon
sourer, negative to sweeten it up.
