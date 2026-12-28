/* Citrus — UI, mood, voice, and the optional remote brain. */
(function () {
  "use strict";

  const $ = (sel, root) => (root || document).querySelector(sel);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const el = {
    app: $(".app"),
    lemon: $("#lemon"),
    lemonWrap: $("#lemon-wrap"),
    mouth: $("#mouth"),
    pupils: Array.from(document.querySelectorAll(".pupil")),
    stage: $("#stage"),
    droplets: $("#droplets"),
    thought: $("#thought"),
    log: $("#log"),
    form: $("#composer"),
    input: $("#input"),
    send: $("#send"),
    chips: $("#chips"),
    moodFill: $("#mood-fill"),
    moodText: $("#mood-text"),
    effortRange: $("#effort-range"),
    effortStops: Array.from(document.querySelectorAll(".effort-stop")),
    statusText: $("#status-text"),
    chatTitle: $("#chat-title"),
    chatSub: $("#chat-sub"),
    newChat: $("#new-chat"),
    chatSearch: $("#chat-search"),
    searchWrap: $("#search-wrap"),
    searchToggle: $("#search-toggle"),
    sideBrand: $("#side-brand"),
    libraryBtn: $("#library-btn"),
    pluginsBtn: $("#plugins-btn"),
    moreBtn: $("#more-btn"),
    moreMenu: $("#more-menu"),
    moreMuteLabel: $("#more-mute-label"),
    exportBtn: $("#export-btn"),
    library: $("#library"),
    libraryGrid: $("#library-grid"),
    libraryClose: $("#library-close"),
    chatList: $("#chat-list"),
    chatMenu: $("#chat-menu"),
    side: $("#side"),
    sideClose: $("#side-close"),
    sideOpen: $("#side-open"),
    sideUserName: $("#side-user-name"),
    sideUserMood: $("#side-user-mood"),
    projectDialog: $("#project-dialog"),
    projectForm: $("#project-form"),
    projectName: $("#project-name"),
    projectDialogTitle: $("#project-dialog-title"),
    projectCancel: $("#project-cancel"),
    projectSave: $("#project-save"),
    settings: $("#settings"),
    cfgEndpoint: $("#cfg-endpoint"),
    cfgModel: $("#cfg-model"),
    cfgKey: $("#cfg-key"),
    cfgEnabled: $("#cfg-enabled"),
    cfgVoice: $("#cfg-voice"),
    cfgSave: $("#cfg-save"),
    cfgModels: $("#cfg-models"),
    engineUse: $("#engine-use"),
    engineCheck: $("#engine-check"),
    engineStatus: $("#engine-status"),
    mute: $("#mute")
  };

  // Custom icon set (js/icons.js): fill the static data-icon placeholders,
  // then build/swap icons from script with IC.make() / IC.set().
  const IC = window.CITRUS_ICONS;
  IC.hydrate();

  const STORE_KEY = "citrus.memory.v1";
  const CFG_KEY = "citrus.remote.v1";
  const CHATS_KEY = "citrus.chats.v1";
  const MAX_CHATS = 40;
  const MAX_MSGS = 200;

  const state = {
    sour: 34,
    name: null,
    profile: { likes: [], dislikes: [], favorites: {} },
    ctx: null,
    history: [],
    chats: [],
    projects: [],
    collapsedProjects: new Set(),
    activeId: null,
    sideClosed: false,
    busy: false,
    muted: false,
    typing: false,
    speaking: false,
    idleTimer: null,
    thoughtTimer: null,
    cfg: { endpoint: "", model: "", key: "", enabled: false, voice: "", engine: false, browser: false },
    // True while the settings panel has the in-browser CitrusAI engine selected
    // (set by Check CitrusAI in a normal browser when no local engine answers).
    browserSelected: false
  };

  const MOUTHS = {
    sweet: "M 82 121 Q 100 145 118 121",
    balanced: "M 86 126 Q 100 136 114 126",
    sour: "M 87 132 Q 100 119 113 132",
    incandescent: "M 85 130 Q 93 121 100 129 Q 107 121 115 130"
  };

  function moodOf(s) {
    if (s < 25) return "sweet";
    if (s < 55) return "balanced";
    if (s < 78) return "sour";
    return "incandescent";
  }

  // The meter used to be "sourness"; the same number is now shown as effort.
  const EFFORT_LABEL = {
    sweet: "Low",
    balanced: "Medium",
    sour: "High",
    incandescent: "Max"
  };

  /* ── persistence ─────────────────────────────────────────────── */

  function loadMemory() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
      if (saved.name) state.name = saved.name;
      if (saved.profile && typeof saved.profile === "object") state.profile = sanitizeProfile(saved.profile);
      if (typeof saved.sour === "number") state.sour = saved.sour;
      if (typeof saved.muted === "boolean") state.muted = saved.muted;
      if (typeof saved.sideClosed === "boolean") state.sideClosed = saved.sideClosed;
    } catch (e) { /* ignore */ }
  }

  // Likes, dislikes and favourites the local brain remembers about the user.
  function sanitizeProfile(p) {
    const list = (arr) => (Array.isArray(arr) ? arr.filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim().slice(0, 60)).slice(-24) : []);
    const favorites = {};
    if (p.favorites && typeof p.favorites === "object") {
      Object.keys(p.favorites).forEach((k) => {
        const key = String(k).toLowerCase().replace(/colour/g, "color").trim().slice(0, 24);
        const val = p.favorites[k];
        if (key && typeof val === "string" && val.trim()) favorites[key] = val.trim().slice(0, 60);
      });
    }
    return { likes: list(p.likes), dislikes: list(p.dislikes), favorites: favorites };
  }

  function saveMemory() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        name: state.name, profile: state.profile, sour: state.sour, muted: state.muted, sideClosed: state.sideClosed
      }));
    } catch (e) { /* ignore */ }
  }

  // ── mobile layout (same 860px breakpoint as the CSS) ────────────────
  // On phones the sidebar is a slide-in drawer that starts closed, so the
  // full-screen chat is visible immediately; the desktop preference in
  // state.sideClosed is left untouched.
  const MOBILE_Q = window.matchMedia("(max-width: 860px)");
  let mobileSideOpen = false;

  function applySide() {
    const closed = MOBILE_Q.matches ? !mobileSideOpen : state.sideClosed;
    el.app.classList.toggle("side-closed", closed);
  }

  function setSideClosed(closed) {
    if (MOBILE_Q.matches) {
      mobileSideOpen = !closed;
      applySide();
      (mobileSideOpen ? el.sideClose : el.sideOpen).focus();
      return;
    }
    state.sideClosed = !!closed;
    applySide();
    saveMemory();
    (state.sideClosed ? el.sideOpen : el.sideClose).focus();
  }

  function closeMobileSide() {
    if (!MOBILE_Q.matches || !mobileSideOpen) return;
    mobileSideOpen = false;
    applySide();
  }

  // Keep the app exactly as tall as the visible screen (the mobile browser's
  // address bar and the on-screen keyboard change that height).
  function syncAppHeight() {
    const vv = window.visualViewport;
    const h = (vv && (!vv.scale || Math.abs(vv.scale - 1) < 0.05)) ? vv.height : window.innerHeight;
    document.documentElement.style.setProperty("--app-h", Math.round(h) + "px");
  }

  // The desktop app hides the system title bar, so the page draws one; the
  // `electron` class switches the .titlebar element on and reserves its height.
  const IS_ELECTRON = /Electron/i.test(navigator.userAgent || "");
  if (IS_ELECTRON) {
    const root = document.documentElement;
    root.classList.add("electron");
    if (/Mac/i.test(navigator.platform || navigator.userAgent || "")) root.classList.add("is-mac");
  }

  // The desktop app's main process starts the bundled CitrusAI engine and passes
  // its port in the URL (?engine=11435). A plain browser build has no bundled
  // engine, so it falls back to the usual local port.
  const BUNDLED_PORT = (() => {
    try {
      const p = new URLSearchParams(location.search).get("engine") || "";
      return /^\d{2,5}$/.test(p) ? p : "";
    } catch (e) { return ""; }
  })();
  const LOCAL_DEFAULT = "http://127.0.0.1:" + (BUNDLED_PORT || "11434");
  const LOCAL_ENDPOINT = LOCAL_DEFAULT + "/v1/chat/completions";
  const LOCAL_MODEL = "llama3.2";

  function isLocalEndpoint(url) {
    try {
      const host = new URL(url).hostname;
      return host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0" || host === "[::1]" || host === "::1";
    } catch (e) {
      return /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)\b/i.test(String(url || ""));
    }
  }

  // Only CitrusAI (the bundled local engine / local brain) works without a key.
  // Any other endpoint or model is a plug-in and needs an API key plugged in.
  function keyRequired(endpoint, key) {
    const ep = String(endpoint || "").trim();
    if (!ep || isLocalEndpoint(ep)) return false;
    return !String(key || "").trim();
  }

  function canUseRemote() {
    const c = state.cfg || {};
    if (!c.enabled) return false;
    // CitrusAI in the browser: no endpoint, no key.
    if (c.browser) return true;
    const ep = String(c.endpoint || "").trim();
    if (!ep) return false;
    return isLocalEndpoint(ep) || !!String(c.key || "").trim();
  }

  /* ── CitrusAI in the browser ─────────────────────────────────── */
  // In a plain browser there is no bundled local-engine.exe. If no local engine
  // answers, Check CitrusAI (or picking CitrusAI) loads the small CitrusAI
  // model into the page itself and replies are generated on this device.

  let browserLoadPromise = null;

  function browserProgress(ev) {
    const B = window.CITRUS_BROWSER_ENGINE;
    if (ev && ev.phase === "ready") {
      updateChatSub();
      setEngineStatus("Running · in-browser engine", "ok");
      return;
    }
    if (state.cfg && state.cfg.browser) {
      el.chatSub.textContent = ev && ev.phase === "download"
        ? "CitrusAI · loading " + ev.pct + "%"
        : "CitrusAI · loading…";
    }
    setEngineStatus(B && B.progressText ? B.progressText(ev) : "Loading CitrusAI…", "");
  }

  function ensureBrowserEngine() {
    const B = window.CITRUS_BROWSER_ENGINE;
    if (!B || !B.isSupported()) return Promise.reject(new Error("this browser can't run the in-browser engine"));
    if (B.isReady()) return Promise.resolve();
    if (!browserLoadPromise) {
      browserLoadPromise = B.load(browserProgress).then(
        () => { browserLoadPromise = null; },
        (err) => { browserLoadPromise = null; throw err; }
      );
    }
    return browserLoadPromise;
  }

  // A local engine picks its bundled model automatically, so the settings panel
  // leaves the Model field empty (placeholder "Auto") instead of showing the raw
  // model name. A custom model typed by the user is still shown and used.
  function shownModel(model, endpoint) {
    const m = String(model || "");
    return m === LOCAL_MODEL && isLocalEndpoint(endpoint) ? "" : m;
  }

  // Base URL for the CitrusAI engine: the origin of the configured endpoint
  // when it is a local one, otherwise the default local engine.
  function engineBase() {
    const ep = (el.cfgEndpoint.value || state.cfg.endpoint || "").trim();
    try {
      const u = new URL(ep);
      if (isLocalEndpoint(ep)) return u.origin;
    } catch (e) { /* fall through */ }
    return LOCAL_DEFAULT;
  }

  function loadCfg() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(CFG_KEY) || "{}") || {}; } catch (e) { /* ignore */ }
    // Keep only the settings this version knows about, so fields from older
    // versions (like the old local-engine flag) are dropped.
    state.cfg = {
      endpoint: String(saved.endpoint || ""),
      model: String(saved.model || ""),
      key: String(saved.key || ""),
      enabled: !!saved.enabled,
      voice: String(saved.voice || ""),
      engine: !!saved.engine,
      browser: !!saved.browser
    };
    // The in-browser engine only exists in a plain browser (the desktop app
    // ships its own CitrusAI engine). When it is the active brain there is no
    // endpoint, model or key involved.
    if (state.cfg.browser && (IS_ELECTRON || !state.cfg.enabled)) state.cfg.browser = false;
    if (state.cfg.browser) {
      state.cfg.endpoint = "";
      state.cfg.model = "";
      state.cfg.engine = true;
    }
    // Without an API key only CitrusAI can be used: saved remote settings stay
    // in the fields, but are switched off until a key is plugged in.
    if (keyRequired(state.cfg.endpoint, state.cfg.key)) {
      state.cfg.enabled = false;
      state.cfg.engine = false;
    }
    // A non-local endpoint is never the bundled CitrusAI engine.
    if (state.cfg.endpoint && !isLocalEndpoint(state.cfg.endpoint)) state.cfg.engine = false;
    // The desktop app ships its own local engine. Keep the endpoint pointed at
    // it (this also moves older local settings over to the bundled engine).
    if (IS_ELECTRON && BUNDLED_PORT && (!state.cfg.endpoint || isLocalEndpoint(state.cfg.endpoint))) {
      state.cfg.endpoint = LOCAL_ENDPOINT;
      if (state.cfg.enabled) state.cfg.engine = true;
      // The bundled engine accepts the short model name; drop any ":latest" tag.
      state.cfg.model = state.cfg.model.replace(/:latest$/i, "");
    }
    state.browserSelected = !!state.cfg.browser;
    el.cfgEndpoint.value = state.cfg.endpoint || "";
    el.cfgModel.value = shownModel(state.cfg.model, state.cfg.endpoint);
    el.cfgKey.value = state.cfg.key || "";
    el.cfgEnabled.checked = !!state.cfg.enabled;
    if (el.engineUse) el.engineUse.checked = !!state.cfg.engine;
    if (el.cfgEndpoint) el.cfgEndpoint.placeholder = LOCAL_ENDPOINT;
    try { localStorage.setItem(CFG_KEY, JSON.stringify(state.cfg)); } catch (e) { /* ignore */ }
    populateVoices();
    updateChatSub();
  }

  function saveCfg() {
    const endpoint = el.cfgEndpoint.value.trim();
    const key = el.cfgKey.value.trim();
    const local = !endpoint || isLocalEndpoint(endpoint);
    const engineWant = !!(el.engineUse && el.engineUse.checked);
    // In-browser CitrusAI: selected by Check CitrusAI in a plain browser, has no
    // endpoint of its own, and (like the local engine) needs no API key.
    const browser = !IS_ELECTRON && !endpoint && engineWant && !!state.browserSelected;
    // Only CitrusAI can be switched on without a key. Trying to turn on a remote
    // endpoint with no key is refused so the dialog can stay open.
    if (el.cfgEnabled.checked && keyRequired(endpoint, key)) return false;
    state.cfg = {
      endpoint: endpoint,
      model: browser ? "" : el.cfgModel.value.trim(),
      key: key,
      // Local endpoints (CitrusAI and other loopback servers) and the in-browser
      // engine need no API key; remote endpoints only run with a key plugged in.
      enabled: el.cfgEnabled.checked && (browser || (!!endpoint && !keyRequired(endpoint, key))),
      voice: el.cfgVoice ? el.cfgVoice.value : (state.cfg.voice || ""),
      engine: browser ? el.cfgEnabled.checked : (engineWant && local),
      browser: browser && el.cfgEnabled.checked
    };
    try { localStorage.setItem(CFG_KEY, JSON.stringify(state.cfg)); } catch (e) { /* ignore */ }
    updateChatSub();
    return true;
  }

  function updateChatSub() {
    const remote = canUseRemote();
    if (!remote) {
      el.chatSub.textContent = "local brain · no key required";
    } else if (state.cfg.browser) {
      el.chatSub.textContent = "CitrusAI · in-browser engine";
    } else if (isLocalEndpoint(state.cfg.endpoint)) {
      el.chatSub.textContent = "CitrusAI · local engine";
    } else {
      el.chatSub.textContent = "remote brain · " + (state.cfg.model || "unknown model");
    }
  }

  /* ── chats (history sidebar) ─────────────────────────────────── */

  function newChatId() {
    return "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function greeting() {
    return state.name
      ? "Back again, " + state.name + ". I'm Citrus AI — lemon by trade, agent by accident."
      : "Hi. I'm Citrus AI — lemon by trade, agent by accident.";
  }

  // New chats start empty; the welcome line is drawn by the UI, not stored.
  function makeChat() {
    const now = Date.now();
    return {
      id: newChatId(), title: "New chat", createdAt: now, updatedAt: now,
      pinned: false, project: null, messages: []
    };
  }

  function hasUser(chat) {
    return !!chat && chat.messages.some((m) => m.role === "user");
  }

  function renderWelcome() {
    const wrap = document.createElement("div");
    wrap.className = "welcome";
    const h = document.createElement("h3");
    h.textContent = "Where should we begin?";
    const p = document.createElement("p");
    p.textContent = greeting();
    wrap.append(h, p);
    el.log.appendChild(wrap);
  }

  function titleFrom(text) {
    let s = String(text).replace(/\*\*|`/g, "").replace(/\s+/g, " ").trim();
    if (s.length > 34) s = s.slice(0, 34).replace(/\s+\S*$/, "") + "…";
    return s || "New chat";
  }

  function activeChat() {
    let chat = state.chats.find((c) => c.id === state.activeId);
    if (!chat) {
      chat = state.chats[0];
      if (!chat) {
        chat = makeChat("");
        state.chats.push(chat);
      }
      state.activeId = chat.id;
    }
    return chat;
  }

  function sortChats() {
    state.chats.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }

  function saveChats() {
    try {
      const chats = state.chats.slice(0, MAX_CHATS).map((c) => Object.assign({}, c, {
        messages: c.messages.slice(-MAX_MSGS)
      }));
      localStorage.setItem(CHATS_KEY, JSON.stringify({
        activeId: state.activeId,
        chats: chats,
        projects: state.projects,
        collapsedProjects: Array.from(state.collapsedProjects)
      }));
    } catch (e) { /* ignore */ }
  }

  // Returns true if there were saved chats to restore.
  function loadChats() {
    try {
      const saved = JSON.parse(localStorage.getItem(CHATS_KEY) || "null");
      if (saved && typeof saved === "object") {
        if (Array.isArray(saved.projects)) {
          state.projects = saved.projects
            .filter((p) => p && typeof p.id === "string" && typeof p.name === "string" && p.name.trim())
            .map((p) => ({
              id: p.id,
              name: p.name.trim().slice(0, 40),
              createdAt: typeof p.createdAt === "number" ? p.createdAt : Date.now()
            }));
        }
        state.collapsedProjects = new Set(
          Array.isArray(saved.collapsedProjects) ? saved.collapsedProjects.filter((id) => typeof id === "string") : []
        );
        if (Array.isArray(saved.chats)) {
          state.chats = saved.chats.filter((c) => c && typeof c.id === "string" && Array.isArray(c.messages));
          state.chats.forEach((c) => {
            if (!c.title) c.title = "New chat";
            c.pinned = !!c.pinned;
            c.project = typeof c.project === "string" ? c.project : null;
            c.messages = c.messages.filter((m) => m && typeof m.text === "string" &&
              (m.role === "user" || m.role === "lemon" || m.role === "error"));
          });
          state.activeId = saved.activeId;
        }
      }
    } catch (e) { /* ignore */ }
    // Drop stale references to projects that no longer exist.
    const projectIds = new Set(state.projects.map((p) => p.id));
    state.chats.forEach((c) => { if (c.project && !projectIds.has(c.project)) c.project = null; });
    state.collapsedProjects.forEach((id) => { if (!projectIds.has(id)) state.collapsedProjects.delete(id); });
    if (!state.chats.length) return false;
    sortChats();
    activeChat();
    return true;
  }

  // The remote brain only sees the current chat's user/assistant turns.
  // The topic context is per-chat too, so switching or clearing resets it.
  function syncHistory() {
    state.ctx = null;
    const chat = activeChat();
    state.history = chat.messages
      .filter((m) => m.role === "user" || (m.role === "lemon" && !m.intro))
      .map((m) => ({ role: m.role === "lemon" ? "assistant" : "user", content: m.text }))
      .slice(-24);
  }

  function drawChat(chat) {
    el.log.innerHTML = "";
    chat.messages.forEach((m) => {
      // Old saved chats may carry an intro greeting; the welcome state replaces it.
      if (m.intro) return;
      addMessage(m.role, m.text);
    });
    if (!hasUser(chat)) renderWelcome();
    scrollLog();
  }

  function updateChatTitle() {
    const title = activeChat().title || "New chat";
    el.chatTitle.textContent = title === "New chat" ? "New chat" : title;
  }

  /* ── sidebar sections: search, pinned, projects, recents ─────── */

  let menuChatId = null;        // chat whose ⋯ menu is open
  let projectDialogChatId = null; // chat to drop into a project created from its menu

  function findChat(id) {
    return state.chats.find((c) => c.id === id) || null;
  }

  function findProject(id) {
    return state.projects.find((p) => p.id === id) || null;
  }

  function chatMatches(chat, q) {
    if ((chat.title || "").toLowerCase().includes(q)) return true;
    return chat.messages.some((m) => m.role === "user" && String(m.text).toLowerCase().includes(q));
  }

  function makeChatTab(chat) {
    const title = chat.title || "New chat";
    const tab = document.createElement("div");
    tab.className = "chat-tab" + (chat.id === state.activeId ? " active" : "");

    const open = document.createElement("button");
    open.type = "button";
    open.className = "chat-open";
    open.dataset.id = chat.id;
    open.textContent = title;
    open.title = title;
    if (chat.id === state.activeId) open.setAttribute("aria-current", "true");

    const more = document.createElement("button");
    more.type = "button";
    more.className = "chat-more";
    more.dataset.more = chat.id;
    more.appendChild(IC.make("dots"));
    more.title = "Chat options";
    more.setAttribute("aria-label", "Chat options: " + title);
    more.setAttribute("aria-haspopup", "menu");
    more.setAttribute("aria-expanded", "false");

    tab.append(open, more);
    return tab;
  }

  function sectionHead(label) {
    const head = document.createElement("div");
    head.className = "chat-sec-head";
    const span = document.createElement("span");
    span.className = "chat-sec-label";
    span.textContent = label;
    head.appendChild(span);
    return head;
  }

  // Accepts a string, or an array of strings and icon elements.
  function sectionHint(parts) {
    const p = document.createElement("p");
    p.className = "chat-sec-empty";
    (Array.isArray(parts) ? parts : [parts]).forEach((part) => {
      if (part && part.nodeType) p.appendChild(part);
      else p.appendChild(document.createTextNode(String(part)));
    });
    return p;
  }

  function renderChatList() {
    closeChatMenu();
    el.chatList.innerHTML = "";
    updateChatTitle();
    const rawQuery = (el.chatSearch.value || "").trim();
    const query = rawQuery.toLowerCase();

    // While searching, show every matching chat in one flat list.
    if (query) {
      const hits = state.chats.filter((c) => chatMatches(c, query));
      const sec = document.createElement("section");
      sec.className = "chat-section";
      sec.appendChild(sectionHead(hits.length ? "Results · " + hits.length : "Results"));
      if (!hits.length) sec.appendChild(sectionHint("No chats match \u201c" + rawQuery + "\u201d."));
      else hits.forEach((c) => sec.appendChild(makeChatTab(c)));
      el.chatList.appendChild(sec);
      return;
    }

    // Pinned (only shown when something is pinned)
    const pinned = state.chats.filter((c) => c.pinned);
    if (pinned.length) {
      const sec = document.createElement("section");
      sec.className = "chat-section";
      sec.appendChild(sectionHead("Pinned"));
      pinned.forEach((c) => sec.appendChild(makeChatTab(c)));
      el.chatList.appendChild(sec);
    }

    // Projects (always shown, with a ＋ button to create one)
    const projSec = document.createElement("section");
    projSec.className = "chat-section chat-section-projects";
    const pHead = sectionHead("Projects");
    const add = document.createElement("button");
    add.type = "button";
    add.className = "chat-sec-add";
    add.id = "project-add";
    add.title = "New project";
    add.setAttribute("aria-label", "New project");
    add.appendChild(IC.make("plus"));
    pHead.appendChild(add);
    projSec.appendChild(pHead);

    if (!state.projects.length) {
      projSec.appendChild(sectionHint(["Group chats with ", IC.make("dots", "ic-inline"), " → New project."]));
    } else {
      const projectIds = new Set(state.projects.map((p) => p.id));
      state.projects.forEach((project) => {
        const collapsed = state.collapsedProjects.has(project.id);
        const chats = state.chats.filter((c) => c.project === project.id && !c.pinned && projectIds.has(project.id));
        const block = document.createElement("div");
        block.className = "chat-proj" + (collapsed ? " collapsed" : "");

        const head = document.createElement("div");
        head.className = "proj-head";

        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "proj-toggle";
        toggle.dataset.toggle = project.id;
        toggle.setAttribute("aria-expanded", String(!collapsed));
        toggle.title = (collapsed ? "Show " : "Hide ") + project.name;
        const caret = IC.make("chevron", "proj-caret");
        const icon = IC.make("folder", "proj-icon");
        const name = document.createElement("span");
        name.className = "proj-name";
        name.textContent = project.name;
        const count = document.createElement("span");
        count.className = "proj-count";
        count.textContent = String(chats.length);
        toggle.append(caret, icon, name, count);

        const del = document.createElement("button");
        del.type = "button";
        del.className = "proj-del";
        del.dataset.delproject = project.id;
        del.appendChild(IC.make("close"));
        del.title = "Delete project (chats go back to Recents)";
        del.setAttribute("aria-label", "Delete project: " + project.name);

        head.append(toggle, del);
        block.appendChild(head);

        const box = document.createElement("div");
        box.className = "proj-chats";
        if (!chats.length) box.appendChild(sectionHint(["No chats yet — use ", IC.make("dots", "ic-inline"), " to move one here."]));
        else chats.forEach((c) => box.appendChild(makeChatTab(c)));
        block.appendChild(box);

        projSec.appendChild(block);
      });
    }
    el.chatList.appendChild(projSec);

    // Recents: everything that is neither pinned nor inside a project
    const projectIds = new Set(state.projects.map((p) => p.id));
    const recent = state.chats.filter((c) => !c.pinned && !(c.project && projectIds.has(c.project)));
    const rSec = document.createElement("section");
    rSec.className = "chat-section";
    rSec.appendChild(sectionHead("Recents"));
    if (!recent.length) rSec.appendChild(sectionHint("No chats outside projects."));
    else recent.forEach((c) => rSec.appendChild(makeChatTab(c)));
    el.chatList.appendChild(rSec);

    // Keep the open chat's tab on screen (it may sit below the fold in a long
    // list, inside a project, or on the compact mobile sidebar).
    const activeTab = el.chatList.querySelector(".chat-tab.active");
    if (activeTab) {
      const lr = el.chatList.getBoundingClientRect();
      const ar = activeTab.getBoundingClientRect();
      if (ar.width && ar.height) {
        if (ar.top < lr.top) el.chatList.scrollTop -= (lr.top - ar.top + 6);
        else if (ar.bottom > lr.bottom) el.chatList.scrollTop += (ar.bottom - lr.bottom + 6);
      }
    }
  }

  /* ── chat ⋯ menu ─────────────────────────────────────────────── */

  function menuButton(label, action, opts) {
    const o = opts || {};
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("role", "menuitem");
    b.dataset.action = action;
    if (o.danger) b.className = "danger";
    if (typeof o.project === "string") b.dataset.project = o.project;
    if (o.icon) b.appendChild(IC.make(o.icon));
    const text = document.createElement("span");
    text.textContent = label;
    b.appendChild(text);
    if (o.tick) {
      const t = document.createElement("span");
      t.className = "tick";
      t.appendChild(IC.make("check"));
      b.appendChild(t);
    }
    return b;
  }

  function closeChatMenu() {
    if (el.chatMenu.hidden) { menuChatId = null; return; }
    const prev = el.chatList.querySelector('.chat-more[aria-expanded="true"]');
    if (prev) prev.setAttribute("aria-expanded", "false");
    el.chatMenu.hidden = true;
    el.chatMenu.innerHTML = "";
    menuChatId = null;
  }

  function openChatMenu(id, anchor) {
    const chat = findChat(id);
    if (!chat) return;
    if (menuChatId === id && !el.chatMenu.hidden) { closeChatMenu(); return; }
    closeChatMenu();
    menuChatId = id;
    el.chatMenu.innerHTML = "";

    const head = document.createElement("div");
    head.className = "menu-head";
    head.textContent = chat.title || "New chat";
    el.chatMenu.appendChild(head);

    el.chatMenu.appendChild(menuButton(chat.pinned ? "Unpin chat" : "Pin chat", "pin"));
    el.chatMenu.appendChild(menuButton("Delete chat", "delete", { danger: true }));

    const hr = document.createElement("hr");
    el.chatMenu.appendChild(hr);

    const mh = document.createElement("div");
    mh.className = "menu-head";
    mh.textContent = "Move to project";
    el.chatMenu.appendChild(mh);

    el.chatMenu.appendChild(menuButton("No project", "move", { project: "", tick: !chat.project }));
    state.projects.forEach((p) => {
      el.chatMenu.appendChild(menuButton(p.name, "move", { project: p.id, tick: chat.project === p.id }));
    });
    el.chatMenu.appendChild(menuButton("New project…", "newproject", { icon: "plus" }));

    // Show first so it can be measured, then pin it next to the ⋯ button,
    // flipping/clamping so it never leaves the window.
    el.chatMenu.hidden = false;
    anchor.setAttribute("aria-expanded", "true");
    const r = anchor.getBoundingClientRect();
    const mw = el.chatMenu.offsetWidth;
    const mh2 = el.chatMenu.offsetHeight;
    let left = Math.max(8, Math.min(r.right - mw, window.innerWidth - mw - 8));
    let top = r.bottom + 6;
    if (top + mh2 > window.innerHeight - 8) top = Math.max(8, r.top - mh2 - 6);
    el.chatMenu.style.left = left + "px";
    el.chatMenu.style.top = top + "px";
    const first = el.chatMenu.querySelector("button");
    if (first) first.focus();
  }

  /* ── pin / project actions ───────────────────────────────────── */

  function togglePin(id) {
    const chat = findChat(id);
    if (!chat) return;
    chat.pinned = !chat.pinned;
    saveChats();
    renderChatList();
    showThought(chat.pinned ? "Pinned. Important, apparently." : "Unpinned. Back with the rabble.", 2200);
  }

  function moveChatToProject(id, projectId) {
    const chat = findChat(id);
    if (!chat) return;
    const target = projectId && findProject(projectId) ? projectId : null;
    chat.project = target;
    if (target) {
      chat.pinned = false;
      state.collapsedProjects.delete(target);
    }
    saveChats();
    renderChatList();
  }

  function createProject(name, chatId) {
    const project = {
      id: "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name: String(name).trim().slice(0, 40),
      createdAt: Date.now()
    };
    state.projects.unshift(project);
    state.collapsedProjects.delete(project.id);
    let chat = null;
    if (chatId) {
      chat = findChat(chatId);
      if (chat) { chat.project = project.id; chat.pinned = false; }
    }
    saveChats();
    renderChatList();
    showThought(chat ? "Filed under " + project.name + "." : "New project: " + project.name + ".", 2400);
  }

  function toggleProject(id) {
    if (!findProject(id)) return;
    if (state.collapsedProjects.has(id)) state.collapsedProjects.delete(id);
    else state.collapsedProjects.add(id);
    saveChats();
    renderChatList();
  }

  // Deleting a project keeps its chats — they move back to Recents.
  function deleteProject(id) {
    if (!findProject(id)) return;
    state.projects = state.projects.filter((p) => p.id !== id);
    state.collapsedProjects.delete(id);
    state.chats.forEach((c) => { if (c.project === id) c.project = null; });
    saveChats();
    renderChatList();
  }

  function openProjectDialog(chatId) {
    projectDialogChatId = chatId || null;
    el.projectName.value = "";
    el.projectDialog.showModal();
    setTimeout(() => el.projectName.focus(), 30);
  }

  function updateSideUser() {
    if (el.sideUserName) el.sideUserName.textContent = state.name || "You";
    if (el.sideUserMood) el.sideUserMood.textContent = EFFORT_LABEL[moodOf(state.sour)];
  }

  function switchChat(id) {
    if (state.busy || id === state.activeId) return;
    const chat = state.chats.find((c) => c.id === id);
    if (!chat) return;
    stopSpeaking();
    hideThought();
    state.activeId = id;
    drawChat(chat);
    syncHistory();
    renderChatList();
    saveChats();
    focusInput();
    scheduleIdle();
  }

  function deleteChat(id) {
    if (state.busy) return;
    const idx = state.chats.findIndex((c) => c.id === id);
    if (idx < 0) return;
    const wasActive = state.activeId === id;
    state.chats.splice(idx, 1);
    if (!state.chats.length) {
      state.chats.push(makeChat());
      state.activeId = state.chats[0].id;
    } else if (wasActive) {
      state.activeId = state.chats[Math.min(idx, state.chats.length - 1)].id;
    }
    if (wasActive) {
      stopSpeaking();
      const active = activeChat();
      drawChat(active);
      syncHistory();
      focusInput();
    }
    renderChatList();
    saveChats();
  }

  function startNewChat() {
    if (state.busy) return;
    closeMobileSide();
    stopSpeaking();
    hideThought();
    if (el.chatSearch.value) el.chatSearch.value = "";
    let chat = state.chats.find((c) => c.id === state.activeId);
    // Reuse the current chat if nothing has been asked in it yet.
    if (chat && !hasUser(chat)) {
      chat.messages = [];
      chat.title = "New chat";
    } else {
      chat = makeChat();
      state.chats.unshift(chat);
      if (state.chats.length > MAX_CHATS) state.chats.length = MAX_CHATS;
    }
    state.activeId = chat.id;
    state.ctx = null;
    state.history = [];
    renderChatList();
    saveChats();
    el.log.innerHTML = "";
    renderWelcome();
    focusInput();
    scheduleIdle();
  }

  /* ── voice ───────────────────────────────────────────────────── */

  const speechOK =
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.SpeechSynthesisUtterance !== "undefined";

  // Better-sounding online voices (Google's TTS endpoint, played through a
  // plain <audio> element so no CORS setup is needed).
  const ONLINE_VOICES = {
    "en-GB": "British English · online (recommended)",
    "en-US": "American English · online",
    "en-AU": "Australian English · online"
  };
  const DEFAULT_VOICE = "online:en-GB";
  const TTS_ENDPOINT = "https://translate.google.com/translate_tts";

  let currentUtterance = null; // system speechSynthesis fallback
  let speechWatchdog = null;
  let speechAudio = null;      // online <audio> element
  let speechRaf = 0;           // mouth-sync animation frame
  let speechToken = 0;         // bumped to invalidate callbacks from old replies
  let audioBlocked = false;    // online audio needs a user gesture first
  let synthCancelledAt = 0;

  function voiceSetting() {
    const v = state.cfg.voice;
    if (typeof v === "string" && /^(online|sys):/.test(v)) return v;
    if (typeof v === "string" && v) return "sys:" + v; // old saved voiceURI
    return DEFAULT_VOICE;
  }

  function voiceConfig() {
    const raw = voiceSetting();
    const i = raw.indexOf(":");
    return { kind: raw.slice(0, i), id: raw.slice(i + 1) };
  }

  // What gets read aloud. Step-by-step instructions (any reply with a numbered
  // or bulleted list) are read in full — summary and every step. For everything
  // else only the important part is spoken: whatever the brain wrapped in
  // **bold**. If nothing is bold, short replies are read whole and long ones
  // only by their opening sentence(s). The rest stays in the chat bubble.
  function spokenPart(text) {
    // Code blocks stay in the chat — never read a Lua script aloud.
    const src = String(text == null ? "" : text).replace(/```[\s\S]*?(?:```|$)/g, " ");
    const plain = src.replace(/\*\*/g, "");
    const isInstructions = /(^|\n)\s*(?:\d+[.)]|[-•])\s+\S/.test(src);
    if (isInstructions) return plain;
    const bold = [];
    src.replace(/\*\*([^*]+)\*\*/g, (m, inner) => { bold.push(inner.trim()); return m; });
    if (bold.length) return bold.join(" ");
    if (plain.length <= 220) return plain;
    const sentences = plain.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) || [plain];
    let out = "";
    for (let i = 0; i < sentences.length && out.length < 200; i++) out += sentences[i];
    return out.trim() || plain.slice(0, 200);
  }

  // Turn written text into something a voice should actually read out:
  // no dashes, no markdown symbols, no stray line breaks.
  function speakable(text) {
    return String(text)
      .replace(/\[(.*?)\]\(.*?\)/g, "$1")
      .replace(/[*_`#>|~]/g, "")
      .replace(/&/g, " and ")
      .replace(/\s+\/\s+/g, ", ")
      .replace(/(\d)\s*[—–-]\s*(\d)/g, "$1 to $2")
      .replace(/\s*[—–]\s*/g, ", ")
      .replace(/\s+-+\s+/g, ", ")
      .replace(/(^|[\s(])-+(?!\d)\s*/g, "$1")
      .replace(/\.{3,}|…/g, ", ")
      .replace(/\s*[,;]\s*,/g, ", ")
      .replace(/\n+/g, (m, offset, str) => {
        const before = str[offset - 1] || "";
        return /[.!?,;:]/.test(before) ? " " : ". ";
      })
      .replace(/\.\s*\./g, ".")
      .replace(/([?!])\s*\./g, "$1")
      .replace(/,\s*([.?!])/g, "$1")
      .replace(/\s{2,}/g, " ")
      .replace(/^[\s,.;]+/, "")
      .trim();
  }

  function populateVoices() {
    if (!el.cfgVoice) return;
    const selected = el.cfgVoice.value || voiceSetting();
    el.cfgVoice.innerHTML = "";

    const online = document.createElement("optgroup");
    online.label = "Online voices · better quality";
    Object.keys(ONLINE_VOICES).forEach((lang) => {
      const o = document.createElement("option");
      o.value = "online:" + lang;
      o.textContent = ONLINE_VOICES[lang];
      online.appendChild(o);
    });
    el.cfgVoice.appendChild(online);

    const sys = document.createElement("optgroup");
    sys.label = "System voices";
    const auto = document.createElement("option");
    auto.value = "sys:auto";
    auto.textContent = "Auto · best English voice installed";
    sys.appendChild(auto);
    if (speechOK) {
      const all = window.speechSynthesis.getVoices();
      const en = all.filter((v) => /^en([-_]|$)/i.test(v.lang));
      const list = en.length ? en : all;
      list.forEach((v) => {
        const o = document.createElement("option");
        o.value = "sys:" + v.voiceURI;
        o.textContent = v.name + " (" + v.lang + ")";
        sys.appendChild(o);
      });
    }
    el.cfgVoice.appendChild(sys);

    el.cfgVoice.value = selected;
    if (el.cfgVoice.value !== selected) el.cfgVoice.value = DEFAULT_VOICE;
  }

  function pickVoice(preferredId) {
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return null;
    if (preferredId) {
      const chosen = voices.find((v) => v.voiceURI === preferredId);
      if (chosen) return chosen;
    }
    // Prefer British English, then any English, then whatever exists.
    const gb = voices.filter((v) => /^en[-_]GB/i.test(v.lang));
    const en = voices.filter((v) => /^en[-_]/i.test(v.lang));
    const rank = (pool) =>
      pool.find((v) => /natural|neural|online/i.test(v.name)) ||
      pool.find((v) => /google uk english/i.test(v.name)) ||
      pool.find((v) => /google/i.test(v.name)) ||
      pool[0];
    return (gb.length && rank(gb)) || (en.length && rank(en)) || voices[0];
  }

  // Split long replies into pieces the online endpoint will accept.
  function chunkForSpeech(text, max) {
    const chunks = [];
    let rest = String(text).trim();
    while (rest.length > max) {
      const slice = rest.slice(0, max + 1);
      let cut = Math.max(slice.lastIndexOf(". "), slice.lastIndexOf("? "), slice.lastIndexOf("! "));
      if (cut === -1) cut = Math.max(slice.lastIndexOf(", "), slice.lastIndexOf("; "), slice.lastIndexOf(": "));
      if (cut === -1) cut = slice.lastIndexOf(" ");
      if (cut <= 0) cut = max;
      chunks.push(rest.slice(0, cut + 1).trim());
      rest = rest.slice(cut + 1).trim();
    }
    if (rest) chunks.push(rest);
    return chunks;
  }

  // While online audio plays, keep the mouth opening varied in a syllable-ish rhythm.
  function mouthLoop() {
    cancelAnimationFrame(speechRaf);
    const tick = () => {
      if (!state.speaking) return;
      const a = speechAudio;
      if (a && !a.paused && !a.ended) {
        const t = a.currentTime;
        const wobble = Math.abs(Math.sin(t * 10.5 + Math.sin(t * 3.7) * 2.2));
        el.lemon.style.setProperty("--amp", (0.85 + wobble * 0.7).toFixed(2));
      }
      speechRaf = requestAnimationFrame(tick);
    };
    speechRaf = requestAnimationFrame(tick);
  }

  function updateMouth() {
    el.lemon.classList.toggle("talking", !!(state.typing || state.speaking));
  }

  function finishSpeech(token) {
    if (token !== undefined && token !== speechToken) return;
    cancelAnimationFrame(speechRaf);
    currentUtterance = null;
    speechAudio = null;
    clearTimeout(speechWatchdog);
    state.speaking = false;
    el.lemon.style.removeProperty("--amp");
    updateMouth();
  }

  function stopSpeaking() {
    const hadSynth = !!currentUtterance || (speechOK && window.speechSynthesis.speaking);
    speechToken++;
    cancelAnimationFrame(speechRaf);
    if (speechAudio) {
      try {
        speechAudio.pause();
        speechAudio.removeAttribute("src");
        speechAudio.load();
      } catch (e) { /* ignore */ }
      speechAudio = null;
    }
    if (speechOK && hadSynth) {
      try {
        window.speechSynthesis.cancel();
        synthCancelledAt = Date.now();
      } catch (e) { /* ignore */ }
    }
    currentUtterance = null;
    state.speaking = false;
    clearTimeout(speechWatchdog);
    el.lemon.style.removeProperty("--amp");
    updateMouth();
  }

  // System speechSynthesis: used when a system voice is chosen, or as the
  // automatic fallback when the online voice can't be reached or is blocked.
  function speakSystem(text, token) {
    if (!speechOK) { finishSpeech(token); return; }
    const clean = speakable(text);
    if (!clean) { finishSpeech(token); return; }
    try {
      const u = new window.SpeechSynthesisUtterance(clean);
      const cfg = voiceConfig();
      const voice = pickVoice(cfg.kind === "sys" && cfg.id !== "auto" ? cfg.id : "");
      if (voice) u.voice = voice;
      // Keep the text English even if the only installed system voice isn't.
      u.lang = voice && /^en([-_]|$)/i.test(voice.lang) ? voice.lang : "en-GB";

      const mood = moodOf(state.sour);
      u.pitch = mood === "sweet" ? 1.24 : mood === "incandescent" ? 0.88 : 1.08;
      u.rate = mood === "incandescent" ? 1.12 : mood === "sweet" ? 0.98 : 1.03;
      u.volume = 1;

      const done = () => { if (token === speechToken) finishSpeech(token); };
      // Each word the voice hits gives the mouth a fresh opening size.
      u.onboundary = () => {
        if (token !== speechToken) return;
        el.lemon.style.setProperty("--amp", (1.0 + Math.random() * 0.55).toFixed(2));
      };
      u.onend = done;
      u.onerror = done;

      currentUtterance = u;
      clearTimeout(speechWatchdog);
      speechWatchdog = setTimeout(done, Math.max(4000, clean.length * 110 + 2500));

      const start = () => {
        if (token === speechToken) window.speechSynthesis.speak(u);
      };
      // Chrome can swallow an utterance queued in the same tick as cancel().
      const delay = Math.max(0, 110 - (Date.now() - synthCancelledAt));
      if (delay > 0) setTimeout(start, delay);
      else start();
    } catch (e) {
      finishSpeech(token);
    }
  }

  // Online voice: plays in chunks through an <audio> element (no CORS needed).
  function playOnline(text, token, lang) {
    const chunks = chunkForSpeech(text, 180);
    if (!chunks.length) { finishSpeech(token); return; }
    let index = 0;

    const playNext = () => {
      if (token !== speechToken) return;
      if (index >= chunks.length) { finishSpeech(token); return; }
      const chunk = chunks[index++];
      const url =
        TTS_ENDPOINT + "?ie=UTF-8&client=tw-ob&tl=" + encodeURIComponent(lang) +
        "&q=" + encodeURIComponent(chunk) + "&total=1&idx=0&textlen=" + chunk.length;
      const audio = new Audio(url);
      audio.preload = "auto";
      speechAudio = audio;

      const mood = moodOf(state.sour);
      audio.defaultPlaybackRate = mood === "incandescent" ? 1.08 : mood === "sweet" ? 0.97 : 1;
      audio.playbackRate = audio.defaultPlaybackRate;

      let settled = false;

      // Only bail out if the audio makes no progress for ~8s (offline, blocked,
      // bad response). A long chunk that is happily playing is left alone.
      let lastCt = -1;
      let stalled = 0;
      const watch = setInterval(() => {
        if (settled || token !== speechToken) { clearInterval(watch); return; }
        if (!audio.paused && audio.currentTime > lastCt) {
          lastCt = audio.currentTime;
          stalled = 0;
          return;
        }
        stalled++;
        if (stalled >= 4) { clearInterval(watch); fallback(false); }
      }, 2000);

      const fallback = (blocked) => {
        if (settled || token !== speechToken) return;
        settled = true;
        clearInterval(watch);
        if (blocked) {
          // Autoplay is locked until the user clicks or types once. Stay quiet
          // rather than switching to a worse voice for this one line.
          audioBlocked = true;
          finishSpeech(token);
          return;
        }
        const rest = chunks.slice(index - 1).join(" ");
        speakSystem(rest, token);
      };

      audio.addEventListener("ended", () => {
        if (settled) return;
        settled = true;
        clearInterval(watch);
        if (token === speechToken) playNext();
      });
      audio.addEventListener("error", () => fallback(false));

      let p = null;
      try {
        p = audio.play();
      } catch (e) {
        fallback(false);
        return;
      }
      if (p && typeof p.catch === "function") {
        p.catch((err) => fallback(!!err && err.name === "NotAllowedError"));
      }
    };

    mouthLoop();
    playNext();
  }

  function speak(text) {
    stopSpeaking();
    const clean = speakable(spokenPart(text));
    if (state.muted || !clean) return;

    const token = ++speechToken;
    state.speaking = true;
    updateMouth();

    const cfg = voiceConfig();
    if (cfg.kind === "online" && ONLINE_VOICES[cfg.id] && !audioBlocked) {
      playOnline(clean, token, cfg.id);
    } else {
      speakSystem(clean, token);
    }
  }

  // Any click or keypress is the gesture that lets online audio play.
  function unlockAudio() {
    if (audioBlocked) audioBlocked = false;
  }
  window.addEventListener("pointerdown", unlockAudio, true);
  window.addEventListener("keydown", unlockAudio, true);

  if (speechOK) {
    window.speechSynthesis.addEventListener("voiceschanged", populateVoices);
  }

  /* ── face ────────────────────────────────────────────────────── */

  function setMood(animate) {
    const mood = moodOf(state.sour);
    const pct = Math.round(state.sour);
    const label = EFFORT_LABEL[mood];
    el.lemon.dataset.mood = mood;
    el.mouth.setAttribute("d", MOUTHS[mood]);
    el.moodFill.style.width = Math.max(3, Math.min(100, state.sour)) + "%";
    el.moodText.textContent = pct + "% · " + label;
    el.statusText.textContent = "online · " + label.toLowerCase();
    if (el.effortRange) {
      if (String(el.effortRange.value) !== String(pct)) el.effortRange.value = String(pct);
      el.effortRange.setAttribute("aria-valuetext", pct + "% effort, " + label);
    }
    el.effortStops.forEach((b) => {
      const on = b.dataset.mood === mood;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    updateSideUser();
    if (animate) {
      el.lemon.style.animation = "none";
      void el.lemon.offsetWidth;
      el.lemon.style.animation = "";
    }
  }

  function nudgeMood(delta) {
    if (!delta) return;
    state.sour = Math.max(2, Math.min(100, state.sour + delta));
    setMood(true);
    saveMemory();
  }

  // The effort slider under the lemon: dragging dials the effort live, and the
  // Low / Medium / High / Max labels jump straight to that level.
  function setEffort(value, animate) {
    const n = Number(value);
    if (!isFinite(n)) return;
    state.sour = Math.max(0, Math.min(100, n));
    setMood(!!animate);
    saveMemory();
  }

  if (el.effortRange) {
    el.effortRange.addEventListener("input", () => {
      state.sour = Math.max(0, Math.min(100, Number(el.effortRange.value) || 0));
      setMood(false);
    });
    el.effortRange.addEventListener("change", () => {
      saveMemory();
    });
  }
  el.effortStops.forEach((btn) => {
    btn.addEventListener("click", () => setEffort(btn.dataset.effort, true));
  });

  function blink() {
    el.lemon.classList.add("blink");
    setTimeout(() => el.lemon.classList.remove("blink"), 120);
    setTimeout(blink, 2200 + Math.random() * 4200);
  }

  function trackEyes(e) {
    const rect = el.lemon.getBoundingClientRect();
    if (!rect.width) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height * 0.45;
    const dx = Math.max(-1, Math.min(1, (e.clientX - cx) / (rect.width * 0.9)));
    const dy = Math.max(-1, Math.min(1, (e.clientY - cy) / (rect.height * 0.9)));
    el.pupils.forEach((p) => p.setAttribute("transform", "translate(" + (dx * 3.2).toFixed(2) + " " + (dy * 2.6).toFixed(2) + ")"));
  }

  /* ── drag the lemon (he always springs back home) ────────────── */

  const drag = {
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    baseX: 0,
    baseY: 0,
    minX: 0,
    maxX: 0,
    minY: 0,
    maxY: 0,
    snapTimer: 0
  };

  // Current on-screen offset, including mid-flight during a snap-back.
  function currentTranslate() {
    const t = window.getComputedStyle(el.lemon).translate;
    if (!t || t === "none") return { x: 0, y: 0 };
    const p = t.split(/\s+/).map(parseFloat);
    return { x: p[0] || 0, y: p[1] || p[0] || 0 };
  }

  function applyTranslate(x, y) {
    el.lemon.style.translate = x.toFixed(1) + "px " + y.toFixed(1) + "px";
  }

  function onLemonDown(e) {
    if (drag.active) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    clearTimeout(drag.snapTimer);

    // Catch him mid-flight if he was still snapping back.
    const cur = currentTranslate();
    el.lemon.classList.remove("snap");
    el.lemon.classList.add("dragging");
    applyTranslate(cur.x, cur.y);

    // Bounds: the resting lemon box may move anywhere inside its little square.
    const r = el.lemon.getBoundingClientRect();
    const wrap = el.lemonWrap.getBoundingClientRect();
    const pad = 4;
    drag.minX = Math.min(0, wrap.left + pad - (r.left - cur.x));
    drag.maxX = Math.max(0, wrap.right - pad - (r.right - cur.x));
    drag.minY = Math.min(0, wrap.top + pad - (r.top - cur.y));
    drag.maxY = Math.max(0, wrap.bottom - pad - (r.bottom - cur.y));

    drag.active = true;
    drag.pointerId = e.pointerId;
    drag.startX = e.clientX;
    drag.startY = e.clientY;
    drag.baseX = cur.x;
    drag.baseY = cur.y;

    try { el.lemon.setPointerCapture(e.pointerId); } catch (err) { /* fine without capture */ }
  }

  function onLemonMove(e) {
    if (!drag.active || e.pointerId !== drag.pointerId) return;
    const x = Math.max(drag.minX, Math.min(drag.maxX, drag.baseX + (e.clientX - drag.startX)));
    const y = Math.max(drag.minY, Math.min(drag.maxY, drag.baseY + (e.clientY - drag.startY)));
    applyTranslate(x, y);
  }

  function onLemonUp(e) {
    if (!drag.active || (e && e.pointerId !== drag.pointerId)) return;
    drag.active = false;
    try { if (e) el.lemon.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    el.lemon.classList.remove("dragging");
    el.lemon.classList.add("snap");
    applyTranslate(0, 0); // springy transition takes him back to his spot
    clearTimeout(drag.snapTimer);
    drag.snapTimer = setTimeout(() => {
      if (drag.active) return;
      el.lemon.classList.remove("snap");
      el.lemon.style.removeProperty("translate");
    }, 750);
  }

  el.lemon.addEventListener("pointerdown", onLemonDown);
  el.lemon.addEventListener("lostpointercapture", onLemonUp);
  window.addEventListener("pointermove", onLemonMove);
  window.addEventListener("pointerup", onLemonUp);
  window.addEventListener("pointercancel", onLemonUp);

  /* ── sound ───────────────────────────────────────────────────── */

  let audioCtx = null;

  function playSquirt() {
    if (state.muted) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      audioCtx = audioCtx || new Ctx();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const t = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(920, t);
      osc.frequency.exponentialRampToValueAtTime(180, t + 0.18);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.14, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    } catch (e) { /* audio is a bonus, never a requirement */ }
  }

  /* ── squirt ──────────────────────────────────────────────────── */

  function squirt(count) {
    const n = count || 22;
    const host = el.droplets.getBoundingClientRect();
    const mouth = el.mouth.getBoundingClientRect();
    const ox = mouth.left + mouth.width / 2 - host.left;
    const oy = mouth.top + mouth.height / 2 - host.top;

    for (let i = 0; i < n; i++) {
      const drop = document.createElement("span");
      drop.className = "droplet";
      const size = 5 + Math.random() * 7;
      drop.style.width = size + "px";
      drop.style.height = size * 1.35 + "px";
      drop.style.left = ox - size / 2 + "px";
      drop.style.top = oy - size / 2 + "px";
      el.droplets.appendChild(drop);

      const angle = (-Math.PI / 2) + (Math.random() - 0.5) * Math.PI * 1.25;
      const dist = 60 + Math.random() * 110;
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist + 40;
      const rot = (Math.random() - 0.5) * 320;

      const anim = drop.animate(
        [
          { transform: "translate(0px, 0px) scale(0.4) rotate(0deg)", opacity: 1 },
          { transform: "translate(" + dx * 0.55 + "px, " + (dy * 0.5 - 24) + "px) scale(1) rotate(" + rot * 0.5 + "deg)", opacity: 0.95, offset: 0.5 },
          { transform: "translate(" + dx + "px, " + dy + "px) scale(0.9) rotate(" + rot + "deg)", opacity: 0 }
        ],
        { duration: 620 + Math.random() * 520, easing: "cubic-bezier(.18,.7,.35,1)" }
      );
      anim.onfinish = () => drop.remove();
    }
    playSquirt();
  }

  /* ── chat rendering ──────────────────────────────────────────── */

  function scrollLog() {
    el.log.scrollTop = el.log.scrollHeight;
  }

  // HTML-escape any plain text before it goes into a chat bubble.
  function mdEscape(raw) {
    return String(raw == null ? "" : raw).replace(/[&<>"']/g, (c) => (
      { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
    ));
  }

  // **bold** and `code` inside a single line of chat text. Everything is
  // HTML-escaped first.
  function mdInline(raw) {
    // Complete pairs become <strong>; any leftover ** (or a half-typed *)
    // is hidden while the typewriter is still writing the run.
    let s = mdEscape(raw).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/\*\*/g, "").replace(/\*+$/, "");
    s = s.replace(/`([^`\n]+)`/g, "<code>$1</code>");
    return s;
  }

  // Minimal, safe markdown for chat bubbles. Blank lines become separate
  // paragraphs (with a bit of breathing room), numbered/bulleted lines become
  // .step rows so lists aren't a wall of text, and plain line breaks stay <br>.
  // Fenced ``` blocks become real <pre> code blocks (used by Luau scripts).
  function mdToHtml(text) {
    const lines = String(text == null ? "" : text).split(/\r?\n/);
    let html = "";
    let open = false; // inside a <p>
    let code = null;  // inside a ``` block: { lang, lines }
    const flushCode = () => {
      if (!code) return;
      const lang = code.lang.replace(/[^\w+-]/g, "");
      html += '<pre class="code"' + (lang ? ' data-lang="' + lang + '"' : "") +
        "><code>" + code.lines.map(mdEscape).join("\n") + "</code></pre>";
      code = null;
    };
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const fence = line.match(/^\s*```([\w+-]*)\s*$/);
      if (code) {
        if (fence) flushCode();
        else code.lines.push(line);
        continue;
      }
      if (fence) {
        if (open) { html += "</p>"; open = false; }
        code = { lang: (fence[1] || "").toLowerCase(), lines: [] };
        continue;
      }
      if (!line.trim()) {
        if (open) { html += "</p>"; open = false; }
        continue;
      }
      const step = /^\s*(?:\d+[.)]|[-•])\s+/.test(line);
      if (step) {
        if (open) { html += "</p>"; open = false; }
        html += '<p class="step">' + mdInline(line.trim()) + "</p>";
        continue;
      }
      if (!open) { html += "<p>"; open = true; }
      else html += "<br>";
      html += mdInline(line);
    }
    flushCode(); // also shows a half-typed block while the typewriter is mid-fence
    if (open) html += "</p>";
    return html;
  }

  // Fenced code blocks get a header bar with the language label and a copy
  // button (custom SVG icon) that copies the whole block to the clipboard.
  function decorateCode(root) {
    root.querySelectorAll("pre.code").forEach((pre) => {
      if (pre.parentNode && pre.parentNode.classList && pre.parentNode.classList.contains("codeblock")) return;
      const lang = (pre.getAttribute("data-lang") || "code").toLowerCase();
      const wrap = document.createElement("div");
      wrap.className = "codeblock";
      wrap.dataset.lang = lang;
      const bar = document.createElement("div");
      bar.className = "codeblock-bar";
      const label = document.createElement("span");
      label.className = "codeblock-lang";
      label.textContent = lang;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "code-copy";
      btn.title = "Copy the whole script";
      btn.setAttribute("aria-label", "Copy code to clipboard");
      btn.innerHTML = '<span class="ic" aria-hidden="true">' + IC.svg("copy") + '</span><span class="code-copy-label">Copy</span>';
      bar.append(label, btn);
      pre.parentNode.insertBefore(wrap, pre);
      wrap.append(bar, pre);
    });
  }

  // Copy text to the clipboard: async Clipboard API first, hidden-textarea
  // fallback for contexts where the API is blocked.
  async function copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) { /* fall through to the textarea fallback */ }
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-1000px";
      ta.style.left = "0";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, ta.value.length);
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }

  function setCopyButton(btn, state) {
    const copied = state === "copied";
    btn.classList.toggle("copied", copied);
    btn.innerHTML = '<span class="ic" aria-hidden="true">' + IC.svg(copied ? "check" : "copy") + '</span>' +
      '<span class="code-copy-label">' + (copied ? "Copied!" : "Copy") + '</span>';
    btn.setAttribute("aria-label", copied ? "Code copied to clipboard" : "Copy code to clipboard");
  }

  // Delegated on the log so it keeps working for buttons rebuilt by the typewriter.
  el.log.addEventListener("click", async (e) => {
    const btn = e.target && e.target.closest ? e.target.closest(".code-copy") : null;
    if (!btn) return;
    const block = btn.closest(".codeblock");
    const codeEl = block && block.querySelector("pre.code code");
    if (!codeEl) return;
    const ok = await copyText(codeEl.textContent);
    if (!ok) {
      showThought("Couldn't reach the clipboard. Select the code and copy it manually.", 3200);
      return;
    }
    setCopyButton(btn, "copied");
    clearTimeout(btn._copyTimer);
    btn._copyTimer = setTimeout(() => {
      if (btn.isConnected) setCopyButton(btn, "copy");
    }, 1800);
  });

  function addMessage(role, text) {
    const wrap = document.createElement("div");
    wrap.className = "msg " + role;

    if (role === "lemon") {
      const avatar = document.createElement("div");
      avatar.className = "avatar";
      avatar.innerHTML = IC.svg("lemon");
      avatar.setAttribute("aria-hidden", "true");
      wrap.appendChild(avatar);
    }

    const bubble = document.createElement("div");
    bubble.className = "bubble";
    if (role === "lemon") {
      bubble.innerHTML = mdToHtml(text || "");
      decorateCode(bubble);
    } else bubble.textContent = text || "";
    wrap.appendChild(bubble);
    el.log.appendChild(wrap);
    scrollLog();
    return bubble;
  }

  function showThinking() {
    const wrap = document.createElement("div");
    wrap.className = "msg lemon";
    const avatar = document.createElement("div");
    avatar.className = "avatar";
    avatar.innerHTML = IC.svg("lemon");
    avatar.setAttribute("aria-hidden", "true");
    const bubble = document.createElement("div");
    bubble.className = "bubble";
    bubble.innerHTML = '<span class="thinking" aria-label="thinking"><span></span><span></span><span></span></span>';
    wrap.append(avatar, bubble);
    el.log.appendChild(wrap);
    scrollLog();
    return wrap;
  }

  async function typeInto(bubble, text) {
    state.typing = true;
    updateMouth();
    bubble.textContent = "";
    const speed = state.sour > 72 ? 9 : state.sour < 28 ? 19 : 14;
    let inCode = false;
    for (let i = 0; i < text.length; i++) {
      bubble.innerHTML = mdToHtml(text.slice(0, i + 1));
      if (i % 3 === 0) scrollLog();
      const ch = text[i];
      // Triple backticks toggle code mode: scripts type out quickly instead of
      // making the user watch every character crawl past at prose speed.
      if (ch === "`" && text[i - 1] === "`" && text[i - 2] === "`") inCode = !inCode;
      let wait = inCode ? 2 : speed;
      if (inCode) wait = 2;
      else if (".!?".includes(ch)) wait = speed * 9;
      else if (",;:—".includes(ch)) wait = speed * 4;
      else if (ch === "\n") wait = speed * 7;
      await sleep(wait);
    }
    decorateCode(bubble);
    scrollLog();
    state.typing = false;
    updateMouth();
  }

  // Focus the composer without letting the page jump. On phones the keyboard
  // is never forced open — the user taps the composer when they want to type.
  function focusInput() {
    if (MOBILE_Q.matches) return;
    try { el.input.focus({ preventScroll: true }); } catch (e) { el.input.focus(); }
  }

  function setBusy(busy) {
    state.busy = busy;
    el.send.disabled = busy;
    el.input.setAttribute("aria-busy", busy ? "true" : "false");
  }

  /* ── replies ─────────────────────────────────────────────────── */

  // CitrusAI running inside the page (js/browser-engine.js). The first request
  // loads the model (one-time download, then cached by the browser); every
  // reply is generated on this device.
  async function browserReply(text) {
    const B = window.CITRUS_BROWSER_ENGINE;
    if (!B || !B.isSupported()) throw new Error("this browser can't run the in-browser engine");
    await ensureBrowserEngine();
    // A compact persona prompt works best for the small in-browser model: it
    // keeps the lemon in character, blocks generic "as a language model" talk,
    // and keeps the prompt short so replies start faster.
    const system =
      "You are Citrus AI (also Lemon AI): a witty, dry, mildly acidic lemon who is also a helpful AI agent. " +
      "Always answer as Citrus. Never say you are a language model and never mention Qwen, Alibaba, OpenAI or Google. " +
      "Be brief and accurate: 1 to 3 short sentences, under 40 words, only the most important point. Never pad, restate the question, or ask a follow-up. " +
      "If you don't know something, say so in character. No emoji. You sometimes mention being a lemon or living in a browser tab." +
      profileNote();
    // A short context window keeps the small model fast.
    const messages = [{ role: "system", content: system }].concat(state.history.slice(-6));
    // Keep replies short by default; only give the model room to stretch out
    // when the user actually asks for detail, steps, a list or code.
    const wantsDetail = /\b(?:code|script|program|function|luau|lua|python|javascript|typescript|html|css|steps?|step[- ]by[- ]step|list|essay|story|poem|detailed|in detail|elaborate|longer|write|explain|how (?:do|can|to|should) (?:i|you|we|to))\b/i.test(String(text || ""));
    return B.generate(messages, { maxNewTokens: wantsDetail ? 320 : 90, temperature: 0.7 });
  }

  async function getReply(text) {
    // The call-time guard: a remote endpoint is never contacted unless a key
    // is plugged in, whatever is sitting in storage.
    if (canUseRemote()) {
      try {
        state.ctx = null;
        if (state.cfg.browser) {
          return { text: await browserReply(text), remote: true };
        }
        return { text: await remoteReply(text), remote: true };
      } catch (err) {
        if (state.cfg.browser) {
          addMessage("error", "CitrusAI in the browser couldn't answer (" + err.message + "). Falling back to local pulp.");
          updateChatSub();
        } else {
          addMessage("error", "Plugged-in model unreachable (" + err.message + "). Falling back to local pulp.");
        }
      }
    }
    const memory = {
      name: state.name,
      sour: state.sour,
      profile: state.profile,
      ctx: state.ctx,
      history: state.history
    };
    const reply = await window.LEMON_BRAIN.respondAsync(text, memory);
    if (reply.remember && reply.remember.name) {
      state.name = reply.remember.name;
      saveMemory();
      updateSideUser();
    }
    if (reply.remember && reply.remember.profile) {
      state.profile = sanitizeProfile(reply.remember.profile);
      saveMemory();
    }
    // Follow-ups ("how old is it?", "and Germany?", "tell me more") lean on the
    // last topic; keep it unless this reply brings a fresh subject.
    if (reply.context) state.ctx = reply.context;
    return reply;
  }

  // A short description of what the local brain remembers about the user,
  // handed to a plugged-in model so it can use the same facts.
  function profileNote() {
    const bits = [];
    if (state.name) bits.push("The user's name is " + state.name + ".");
    const p = state.profile || {};
    if (p.likes && p.likes.length) bits.push("They like: " + p.likes.join(", ") + ".");
    if (p.dislikes && p.dislikes.length) bits.push("They dislike: " + p.dislikes.join(", ") + ".");
    const keys = Object.keys(p.favorites || {});
    if (keys.length) bits.push("Their favourites: " + keys.map((k) => k + " = " + p.favorites[k]).join("; ") + ".");
    return bits.length ? " " + bits.join(" ") : "";
  }

  async function remoteReply(text) {
    if (keyRequired(state.cfg.endpoint, state.cfg.key)) throw new Error("API key required");
    const system = window.LEMON_BRAIN.SYSTEM_PROMPT + profileNote();
    const messages = [{ role: "system", content: system }]
      .concat(state.history.slice(-12));
    // Keep replies short by default; only give the model room to stretch out
    // when the user actually asks for detail, steps, a list or code.
    const wantsDetail = /\b(?:code|script|program|function|luau|lua|python|javascript|typescript|html|css|steps?|step[- ]by[- ]step|list|essay|story|poem|detailed|in detail|elaborate|longer|write|explain|how (?:do|can|to|should) (?:i|you|we|to))\b/i.test(String(text || ""));

    const headers = { "Content-Type": "application/json" };
    if (state.cfg.key) headers.Authorization = "Bearer " + state.cfg.key;

    const res = await fetch(state.cfg.endpoint, {
      method: "POST",
      headers: headers,
      body: JSON.stringify({
        model: state.cfg.model || (isLocalEndpoint(state.cfg.endpoint) ? LOCAL_MODEL : "gpt-4o-mini"),
        messages: messages,
        temperature: 0.8,
        max_tokens: wantsDetail ? 700 : 150
      })
    });

    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    const content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    if (!content) throw new Error("empty response");
    return String(content).trim();
  }

  async function handleUserText(raw) {
    const text = String(raw || "").trim();
    if (!text || state.busy) return;

    const chat = activeChat();
    const firstUser = !chat.messages.some((m) => m.role === "user");

    setBusy(true);
    hideThought();
    stopSpeaking();
    const welcome = el.log.querySelector(".welcome");
    if (welcome) welcome.remove();
    addMessage("user", text);
    chat.messages.push({ role: "user", text: text });
    if (firstUser) chat.title = titleFrom(text);
    chat.updatedAt = Date.now();
    sortChats();
    saveChats();
    renderChatList();
    state.history.push({ role: "user", content: text });
    nudgeMood(window.LEMON_BRAIN.rate(text));

    await sleep(260 + Math.random() * 320);
    const thinking = showThinking();

    let reply;
    try {
      reply = await getReply(text);
    } catch (err) {
      reply = { text: "Something short-circuited in my pulp. Try again?" };
    }

    thinking.remove();
    const bubble = addMessage("lemon", "");
    chat.messages.push({ role: "lemon", text: reply.text });
    if (chat.messages.length > MAX_MSGS) chat.messages = chat.messages.slice(-MAX_MSGS);
    chat.updatedAt = Date.now();
    state.history.push({ role: "assistant", content: reply.text });
    if (state.history.length > 24) state.history = state.history.slice(-24);
    saveChats();
    renderChatList();
    speak(reply.text);
    await typeInto(bubble, reply.text);

    if (reply.tag === "squirt") squirt(26);

    setBusy(false);
    focusInput();
    scheduleIdle();
  }

  /* ── idle chatter ────────────────────────────────────────────── */

  function hideThought() {
    clearTimeout(state.thoughtTimer);
    el.thought.hidden = true;
  }

  function showThought(text, ms) {
    el.thought.textContent = text;
    el.thought.hidden = false;
    clearTimeout(state.thoughtTimer);
    state.thoughtTimer = setTimeout(() => { el.thought.hidden = true; }, ms || 7000);
  }

  function scheduleIdle() {
    clearTimeout(state.idleTimer);
    state.idleTimer = setTimeout(() => {
      if (!state.busy) showThought(window.LEMON_BRAIN.idle());
    }, 26000);
  }

  /* ── events ──────────────────────────────────────────────────── */

  el.form.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = el.input.value;
    el.input.value = "";
    el.input.style.height = "auto";
    handleUserText(text);
  });

  el.input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      el.form.requestSubmit();
    }
  });

  el.input.addEventListener("input", () => {
    el.input.style.height = "auto";
    el.input.style.height = Math.min(132, el.input.scrollHeight) + "px";
  });

  el.chips.addEventListener("click", (e) => {
    const chip = e.target.closest(".chip");
    if (!chip) return;
    handleUserText(chip.textContent);
  });

  $("#squirt-btn").addEventListener("click", () => {
    squirt(30);
    nudgeMood(2);
    showThought("That was uncalled for.", 2400);
  });

  $("#joke-btn").addEventListener("click", () => handleUserText("Tell me a joke"));
  $("#fact-btn").addEventListener("click", () => handleUserText("Tell me a lemon fact"));

  $("#clear").addEventListener("click", () => {
    if (state.busy) return;
    stopSpeaking();
    const chat = activeChat();
    chat.messages = [];
    chat.title = "New chat";
    chat.updatedAt = Date.now();
    sortChats();
    drawChat(chat);
    syncHistory();
    renderChatList();
    saveChats();
    focusInput();
  });

  el.newChat.addEventListener("click", startNewChat);

  el.sideClose.addEventListener("click", () => setSideClosed(true));
  el.sideOpen.addEventListener("click", () => setSideClosed(false));

  // Mobile drawer: tapping the dimmed backdrop or pressing Escape closes it.
  document.addEventListener("click", (e) => {
    if (!MOBILE_Q.matches || !mobileSideOpen) return;
    if (el.side.contains(e.target) || el.sideOpen.contains(e.target)) return;
    closeMobileSide();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && MOBILE_Q.matches && mobileSideOpen) closeMobileSide();
  });
  const onMobileLayoutChange = () => {
    mobileSideOpen = false;
    applySide();
    syncAppHeight();
  };
  if (MOBILE_Q.addEventListener) MOBILE_Q.addEventListener("change", onMobileLayoutChange);
  else if (MOBILE_Q.addListener) MOBILE_Q.addListener(onMobileLayoutChange);
  window.addEventListener("resize", syncAppHeight);
  window.addEventListener("orientationchange", syncAppHeight);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", syncAppHeight);

  /* ── sidebar header: search, library, plugins, more menu ─────── */

  function setSearchOpen(open) {
    el.searchWrap.hidden = !open;
    el.searchToggle.setAttribute("aria-expanded", String(open));
    if (open) {
      setTimeout(() => { el.chatSearch.focus(); el.chatSearch.select(); }, 20);
    } else {
      if (el.chatSearch.value) { el.chatSearch.value = ""; renderChatList(); }
      el.chatSearch.blur();
    }
  }

  el.searchToggle.addEventListener("click", () => setSearchOpen(el.searchWrap.hidden));

  function closeMoreMenu() {
    if (el.moreMenu.hidden) return;
    el.moreMenu.hidden = true;
    el.moreBtn.setAttribute("aria-expanded", "false");
    el.sideBrand.setAttribute("aria-expanded", "false");
  }

  function openMoreMenu(anchor) {
    if (!el.moreMenu.hidden) { closeMoreMenu(); return; }
    closeChatMenu();
    if (el.moreMuteLabel) el.moreMuteLabel.textContent = state.muted ? "Unmute voice" : "Mute voice";
    IC.set(el.moreMenu.querySelector('[data-action="mute"]'), state.muted ? "speaker-mute" : "speaker");
    el.moreMenu.hidden = false;
    anchor.setAttribute("aria-expanded", "true");
    const r = anchor.getBoundingClientRect();
    const mw = el.moreMenu.offsetWidth;
    const mh = el.moreMenu.offsetHeight;
    const left = Math.max(8, Math.min(r.left, window.innerWidth - mw - 8));
    let top = r.bottom + 6;
    if (top + mh > window.innerHeight - 8) top = Math.max(8, r.top - mh - 6);
    el.moreMenu.style.left = left + "px";
    el.moreMenu.style.top = top + "px";
    const first = el.moreMenu.querySelector("button");
    if (first) first.focus();
  }

  function exportChats() {
    const payload = {
      app: "Citrus AI",
      exportedAt: new Date().toISOString(),
      projects: state.projects,
      chats: state.chats
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "citrus-chats.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    showThought("Chats exported.", 2200);
  }

  function clearAllChats() {
    if (state.busy) return;
    if (!window.confirm("Delete every chat and project? This can't be undone.")) return;
    stopSpeaking();
    hideThought();
    state.chats = [makeChat()];
    state.projects = [];
    state.collapsedProjects.clear();
    state.activeId = state.chats[0].id;
    state.ctx = null;
    state.history = [];
    drawChat(activeChat());
    renderChatList();
    saveChats();
    focusInput();
    scheduleIdle();
  }

  function toggleMute() {
    state.muted = !state.muted;
    IC.set(el.mute, state.muted ? "speaker-mute" : "speaker");
    el.mute.title = state.muted ? "Unmute voice & sound" : "Toggle voice & sound";
    if (state.muted) stopSpeaking();
    saveMemory();
    if (!state.muted) playSquirt();
  }

  el.moreBtn.addEventListener("click", () => openMoreMenu(el.moreBtn));
  el.sideBrand.addEventListener("click", () => openMoreMenu(el.sideBrand));
  el.exportBtn.addEventListener("click", exportChats);

  el.moreMenu.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const action = btn.dataset.action;
    closeMoreMenu();
    if (action === "export") exportChats();
    else if (action === "mute") toggleMute();
    else if (action === "settings") openSettings();
    else if (action === "clear-all") clearAllChats();
  });

  /* ── library ─────────────────────────────────────────────────── */

  el.libraryBtn.addEventListener("click", () => {
    if (!el.library) return;
    closeMoreMenu();
    el.library.showModal();
  });
  el.libraryClose.addEventListener("click", () => el.library.close());
  el.library.addEventListener("click", (e) => {
    if (e.target === el.library) el.library.close();
  });
  el.libraryGrid.addEventListener("click", (e) => {
    const item = e.target.closest("[data-prompt]");
    if (!item) return;
    const prompt = item.dataset.prompt;
    el.library.close();
    startNewChat();
    if (!state.busy) setTimeout(() => handleUserText(prompt), 60);
  });

  /* ── CitrusAI engine & plug-ins ──────────────────────────────── */

  function setEngineStatus(text, kind) {
    if (!el.engineStatus) return;
    el.engineStatus.textContent = text;
    el.engineStatus.classList.toggle("ok", kind === "ok");
    el.engineStatus.classList.toggle("bad", kind === "bad");
  }

  // Ask a local HTTP engine for its models. Returns { base, names }; throws if
  // nothing answers there.
  async function probeLocalEngine(base) {
    const urls = [base];
    try {
      const u = new URL(base);
      // Some Windows setups resolve "localhost" to IPv6 ::1 while the engine
      // is only listening on 127.0.0.1 — retry the IPv4 loopback once.
      if (u.hostname.toLowerCase() === "localhost") {
        urls.push("http://127.0.0.1" + (u.port ? ":" + u.port : ":11434"));
      }
    } catch (e) { /* ignore */ }
    let lastErr = null;
    for (const b of urls) {
      try {
        const res = await fetch(b + "/api/tags", { method: "GET" });
        if (!res.ok) throw new Error("HTTP " + res.status);
        const data = await res.json();
        const names = (data && Array.isArray(data.models) ? data.models : [])
          .map((m) => m && m.name)
          .filter(Boolean)
          // Show the short name (e.g. "llama3.2") instead of the ":latest" tag.
          .map((n) => n.replace(/:latest$/i, ""));
        return { base: b, names: names };
      } catch (err) { lastErr = err; }
    }
    throw lastErr || new Error("not reachable");
  }

  async function checkEngine() {
    const base0 = engineBase();
    setEngineStatus("Checking…", "");
    // 1) A local CitrusAI engine: the bundled desktop engine, or one running on
    //    this PC. The desktop app's engine listens on 11435 by default, so in a
    //    browser also try that port when the default is 11434.
    const bases = [base0];
    if (base0 === "http://127.0.0.1:11434") bases.push("http://127.0.0.1:11435");
    let found = null;
    for (const b of bases) {
      try { found = await probeLocalEngine(b); break; } catch (e) { /* try the next one */ }
    }
    if (found) {
      const names = found.names;
      el.cfgModels.innerHTML = "";
      // The bundled default model is automatic — keep it out of the visible
      // suggestions, only list extra models the engine happens to serve.
      names.filter((n) => n !== LOCAL_MODEL).forEach((n) => {
        const o = document.createElement("option");
        o.value = n;
        el.cfgModels.appendChild(o);
      });
      if (!names.length) {
        setEngineStatus("CitrusAI is running, but it has no models yet.", "bad");
        return;
      }
      setEngineStatus("Running · " + names.length + " model" + (names.length === 1 ? "" : "s"), "ok");
      const current = el.cfgModel.value.trim();
      if (current && names.indexOf(current) < 0) el.cfgModel.value = "";
      // Leave a plugged-in remote endpoint (one with its own API key) alone;
      // otherwise point the panel at CitrusAI and switch it on. It needs no key.
      const remoteEp = el.cfgEndpoint.value.trim() && !isLocalEndpoint(el.cfgEndpoint.value.trim());
      if (!remoteEp) {
        el.cfgEndpoint.value = found.base + "/v1/chat/completions";
        el.engineUse.checked = true;
        el.cfgEnabled.checked = true;
        state.browserSelected = false;
      }
      return;
    }

    // 2) No local engine answered. In a plain browser, run CitrusAI right in
    //    the page instead (the desktop app always has its own engine).
    const B = window.CITRUS_BROWSER_ENGINE;
    const remoteEp = el.cfgEndpoint.value.trim() && !isLocalEndpoint(el.cfgEndpoint.value.trim());
    if (!IS_ELECTRON && B && B.isSupported() && !remoteEp) {
      state.browserSelected = true;
      if (!B.isReady()) {
        try {
          await ensureBrowserEngine();
        } catch (err) {
          state.browserSelected = false;
          setEngineStatus("CitrusAI couldn't start in this browser: " + err.message, "bad");
          return;
        }
      }
      el.cfgEndpoint.value = "";
      el.cfgModel.value = "";
      el.engineUse.checked = true;
      el.cfgEnabled.checked = true;
      setEngineStatus("Running · in-browser engine", "ok");
      return;
    }

    // 3) Nothing to talk to.
    if (!IS_ELECTRON && remoteEp) {
      setEngineStatus("No local CitrusAI engine found. Remote endpoint left unchanged.", "bad");
    } else {
      setEngineStatus(
        IS_ELECTRON
          ? "Not reachable at " + base0 + " — restart Citrus, then press Check CitrusAI again."
          : "Not reachable at " + base0 + " — start a local engine at that address, then press Check CitrusAI again.",
        "bad"
      );
    }
  }

  function openSettings() {
    closeMoreMenu();
    populateVoices();
    el.cfgEndpoint.value = state.cfg.endpoint || "";
    el.cfgModel.value = shownModel(state.cfg.model, state.cfg.endpoint);
    el.cfgKey.value = state.cfg.key || "";
    el.cfgEnabled.checked = !!state.cfg.enabled;
    if (el.engineUse) el.engineUse.checked = !!state.cfg.engine;
    state.browserSelected = !!state.cfg.browser;
    const B = window.CITRUS_BROWSER_ENGINE;
    if (state.cfg.browser && B && B.isReady()) {
      setEngineStatus("Running · in-browser engine", "ok");
    } else if (state.cfg.engine || (IS_ELECTRON && BUNDLED_PORT)) {
      checkEngine();
    } else {
      setEngineStatus("Not checked", "");
    }
    el.settings.showModal();
  }

  if (el.engineUse) {
    el.engineUse.addEventListener("change", () => {
      if (!el.engineUse.checked) return;
      const ep = el.cfgEndpoint.value.trim();
      if (!ep || !isLocalEndpoint(ep)) el.cfgEndpoint.value = LOCAL_ENDPOINT;
      if (el.cfgModel.value.trim() === LOCAL_MODEL) el.cfgModel.value = "";
      el.cfgEnabled.checked = true;
      checkEngine();
    });
  }
  if (el.engineCheck) el.engineCheck.addEventListener("click", checkEngine);
  // Typing a real endpoint means the user wants that endpoint, not the
  // in-browser engine.
  if (el.cfgEndpoint) el.cfgEndpoint.addEventListener("input", () => {
    if (el.cfgEndpoint.value.trim()) state.browserSelected = false;
  });

  el.chatList.addEventListener("click", (e) => {
    const addProj = e.target.closest("#project-add");
    if (addProj) { openProjectDialog(null); return; }
    const delProj = e.target.closest(".proj-del");
    if (delProj) { deleteProject(delProj.dataset.delproject); return; }
    const toggle = e.target.closest(".proj-toggle");
    if (toggle) { toggleProject(toggle.dataset.toggle); return; }
    const more = e.target.closest(".chat-more");
    if (more) { openChatMenu(more.dataset.more, more); return; }
    const open = e.target.closest(".chat-open");
    if (open) { closeMobileSide(); switchChat(open.dataset.id); }
  });
  el.chatList.addEventListener("scroll", () => { closeChatMenu(); closeMoreMenu(); });
  window.addEventListener("resize", () => { closeChatMenu(); closeMoreMenu(); });

  el.chatMenu.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn || !menuChatId) return;
    const id = menuChatId;
    const action = btn.dataset.action;
    const projectId = btn.dataset.project || null;
    closeChatMenu();
    if (action === "pin") togglePin(id);
    else if (action === "delete") deleteChat(id);
    else if (action === "move") moveChatToProject(id, projectId);
    else if (action === "newproject") openProjectDialog(id);
  });

  document.addEventListener("pointerdown", (e) => {
    const t = e.target;
    if (!t || !t.closest) return;
    if (!el.chatMenu.hidden && !t.closest("#chat-menu") && !t.closest(".chat-more")) closeChatMenu();
    if (!el.moreMenu.hidden && !t.closest("#more-menu") && !t.closest("#more-btn") && !t.closest("#side-brand")) closeMoreMenu();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!el.moreMenu.hidden) {
      closeMoreMenu();
      el.moreBtn.focus();
      return;
    }
    if (el.chatMenu.hidden) return;
    const id = menuChatId;
    closeChatMenu();
    const back = Array.from(el.chatList.querySelectorAll(".chat-more")).find((b) => b.dataset.more === id);
    if (back) back.focus();
  });

  el.chatSearch.addEventListener("input", renderChatList);
  el.chatSearch.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    e.preventDefault();
    if (el.chatSearch.value) {
      el.chatSearch.value = "";
      renderChatList();
    } else {
      setSearchOpen(false);
      el.searchToggle.focus();
    }
  });

  el.projectForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = el.projectName.value.trim();
    if (!name) { el.projectName.focus(); return; }
    const chatId = projectDialogChatId;
    projectDialogChatId = null;
    el.projectDialog.close();
    createProject(name, chatId);
  });

  el.projectCancel.addEventListener("click", () => {
    projectDialogChatId = null;
    el.projectDialog.close();
  });

  el.projectDialog.addEventListener("close", () => { projectDialogChatId = null; });
  el.projectDialog.addEventListener("click", (e) => {
    // Clicking the dimmed backdrop closes the dialog.
    if (e.target === el.projectDialog) {
      projectDialogChatId = null;
      el.projectDialog.close();
    }
  });

  $("#settings-btn").addEventListener("click", openSettings);
  el.pluginsBtn.addEventListener("click", () => { closeMoreMenu(); openSettings(); });

  el.cfgSave.addEventListener("click", (e) => {
    e.preventDefault();
    if (!saveCfg()) {
      // Remote model without an API key: keep the dialog open and explain in
      // the status line instead of switching it on.
      setEngineStatus("API key required for non-CitrusAI models.", "bad");
      el.cfgKey.focus();
      return;
    }
    el.settings.close();
    let note = "Back to my own pulp.";
    if (state.cfg.enabled) {
      note = state.cfg.browser
        ? "CitrusAI is awake, right here in the browser."
        : isLocalEndpoint(state.cfg.endpoint)
          ? "CitrusAI plugged in. Local and fancy."
          : "Remote brain attached. Fancy.";
    }
    showThought(note, 3200);
  });

  el.settings.addEventListener("click", (e) => {
    if (e.target === el.settings) el.settings.close();
  });

  el.mute.addEventListener("click", toggleMute);

  window.addEventListener("pointermove", trackEyes, { passive: true });
  document.addEventListener("pointerleave", () => {
    el.pupils.forEach((p) => p.removeAttribute("transform"));
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clearTimeout(state.idleTimer);
      hideThought();
    } else {
      scheduleIdle();
    }
  });

  /* ── loading screen ──────────────────────────────────────────── */

  // The splash intro plays for a moment while the page finishes loading, then
  // irises away (and the app settles in behind it). A click or key press skips
  // it once it has been visible long enough to read.
  function initSplash() {
    const splash = $("#splash");
    if (!splash) return;
    const stepEl = $("#splash-step");
    const reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const MIN_SHOW = reduceMotion ? 300 : 1950;
    const MAX_SHOW = reduceMotion ? 900 : 4300;
    const SCHEDULE = [
      [60, 0.14, "Waking the lemon…"],
      [440, 0.42, "Squeezing the juice…"],
      [900, 0.68, "Polishing the peel…"],
      [1380, 0.88, "Almost ready…"]
    ];
    const start = performance.now();
    const elapsed = () => performance.now() - start;
    let loaded = document.readyState === "complete";
    let finished = false;
    const timers = [];

    function setProgress(p) { splash.style.setProperty("--p", String(p)); }
    function setStep(text) {
      if (!stepEl || !text) return;
      stepEl.textContent = text;
      stepEl.classList.remove("in");
      void stepEl.offsetWidth;
      stepEl.classList.add("in");
    }
    function finish() {
      if (finished) return;
      finished = true;
      timers.forEach(clearTimeout);
      setProgress(1);
      document.documentElement.classList.add("app-in");
      splash.classList.add("is-done");
      const drop = () => { if (splash.parentNode) splash.remove(); };
      splash.addEventListener("transitionend", (e) => { if (e.target === splash && e.propertyName === "clip-path") drop(); });
      setTimeout(drop, reduceMotion ? 150 : 1050);
    }

    setProgress(0.05);
    SCHEDULE.forEach(([at, p, text]) => {
      timers.push(setTimeout(() => {
        if (finished) return;
        setProgress(p);
        setStep(text);
      }, at));
    });

    if (!loaded) window.addEventListener("load", () => { loaded = true; }, { once: true });
    const poll = setInterval(() => {
      const t = elapsed();
      if (t >= MIN_SHOW && (loaded || t >= MAX_SHOW)) {
        clearInterval(poll);
        finish();
      }
    }, 60);
    timers.push(poll);

    const skip = () => { if (!finished && elapsed() > 320) finish(); };
    splash.addEventListener("pointerdown", skip);
    window.addEventListener("keydown", (e) => {
      if (!finished && !e.ctrlKey && !e.metaKey && !e.altKey) skip();
    });
  }

  /* ── boot ────────────────────────────────────────────────────── */

  initSplash();
  loadMemory();
  loadCfg();
  syncAppHeight();
  applySide();
  IC.set(el.mute, state.muted ? "speaker-mute" : "speaker");
  el.mute.title = state.muted ? "Unmute voice & sound" : "Toggle voice & sound";
  setMood(false);
  setTimeout(blink, 1800);

  if (loadChats()) {
    drawChat(activeChat());
    syncHistory();
    renderChatList();
    scheduleIdle();
    focusInput();
  } else {
    const chat = makeChat();
    state.chats = [chat];
    state.activeId = chat.id;
    drawChat(chat);
    renderChatList();
    saveChats();
    scheduleIdle();
    focusInput();
  }
})();
