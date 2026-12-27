/* Citrus — custom icon set.
   Hand-drawn SVG icons in the lemon's own style (rounded ink outlines, warm
   yellow/green accents) so the interface doesn't lean on system emoji.

   Markup hook: <span class="ic" data-icon="pen"></span> — hydrate() fills it.
   In scripts: CITRUS_ICONS.make("dots") → a ready <span class="ic"> element;
   CITRUS_ICONS.set(el, "speaker-mute") swaps the icon inside a button. */
window.CITRUS_ICONS = (function () {
  "use strict";

  const ICONS = {
    // ── sidebar / navigation ──────────────────────────────────────
    // Yellow pencil — New chat
    pen: {
      color: true,
      body:
        '<path d="M 4.2 19.8 L 5.4 15.6 L 16.6 4.4 A 2.12 2.12 0 0 1 19.6 7.4 L 8.4 18.6 Z" fill="#ffe066" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>' +
        '<path d="M 5.4 15.6 L 8.4 18.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' +
        '<circle cx="6.05" cy="18" r="0.85" fill="currentColor"/>'
    },
    // Open book with a green bookmark — Library
    book: {
      color: true,
      body:
        '<path d="M 12 6.6 C 10.1 5 7 4.8 4.2 5.6 V 17.6 C 7 16.8 10.1 17 12 18.6 C 13.9 17 17 16.8 19.8 17.6 V 5.6 C 17 4.8 13.9 5 12 6.6 Z" fill="#fff1a8" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>' +
        '<path d="M 12 6.6 V 18.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' +
        '<path d="M 7.2 9.9 C 8.1 9.8 9 9.9 9.7 10.3 M 7.2 12.8 C 8.1 12.7 9 12.8 9.7 13.2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>' +
        '<path d="M 14.3 10.3 C 15 9.9 15.9 9.8 16.8 9.9 M 14.3 13.2 C 15 12.8 15.9 12.7 16.8 12.8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>' +
        '<path d="M 13.9 4.1 H 16.6 V 10.1 L 15.25 8.9 L 13.9 10.1 Z" fill="#7fd46a" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>'
    },
    // Yellow puzzle piece — Plugins
    puzzle: {
      color: true,
      body:
        '<path d="M 5 10.4 V 8.6 A 1.6 1.6 0 0 1 6.6 7 H 8.2 A 2.8 2.8 0 0 1 13.8 7 H 15.4 A 1.6 1.6 0 0 1 17 8.6 V 11.2 A 2.8 2.8 0 0 1 17 16.8 V 18.4 A 1.6 1.6 0 0 1 15.4 20 H 6.6 A 1.6 1.6 0 0 1 5 18.4 Z" fill="#ffe066" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>' +
        '<circle cx="11" cy="13.5" r="1.25" fill="currentColor"/>'
    },
    // Three rounded dots — More / chat options
    dots: {
      body:
        '<circle cx="5.6" cy="12" r="1.85" fill="currentColor" stroke="none"/>' +
        '<circle cx="12" cy="12" r="1.85" fill="currentColor" stroke="none"/>' +
        '<circle cx="18.4" cy="12" r="1.85" fill="currentColor" stroke="none"/>'
    },
    // Mini lemon with a face — Citrus avatar
    lemon: {
      color: true,
      body:
        '<path d="M 12 5.7 C 15.5 5.7 18.3 7.8 19.7 9.7 C 20.3 10.6 21.1 11.3 21.8 11.6 C 21.1 11.9 20.3 12.6 19.7 13.5 C 18.3 15.4 15.5 17.5 12 17.5 C 8.5 17.5 5.7 15.4 4.3 13.5 C 3.7 12.6 2.9 11.9 2.2 11.6 C 2.9 11.3 3.7 10.6 4.3 9.7 C 5.7 7.8 8.5 5.7 12 5.7 Z" fill="#ffd927" stroke="#8f6200" stroke-width="1.4" stroke-linejoin="round"/>' +
        '<path d="M 6.9 9.2 C 7.9 8.1 9.2 7.5 10.5 7.3" fill="none" stroke="#fff7c2" stroke-width="1.3" stroke-linecap="round"/>' +
        '<path d="M 12.1 5.9 C 13.6 3.4 17.2 2.6 19.6 3.7 C 18.9 6.3 15.3 7.3 12.1 5.9 Z" fill="#6cc75b" stroke="#2f7d34" stroke-width="1.1" stroke-linejoin="round"/>' +
        '<path d="M 12.6 5.5 C 14.4 4.4 16.6 3.9 18.5 3.8" fill="none" stroke="#2f7d34" stroke-width="0.8" stroke-linecap="round" opacity="0.55"/>' +
        '<ellipse cx="9.4" cy="11.4" rx="1.05" ry="1.25" fill="#3d2c05"/>' +
        '<ellipse cx="14.6" cy="11.4" rx="1.05" ry="1.25" fill="#3d2c05"/>' +
        '<circle cx="9.05" cy="10.95" r="0.35" fill="#fff"/>' +
        '<circle cx="14.25" cy="10.95" r="0.35" fill="#fff"/>' +
        '<path d="M 10.2 13.9 Q 12 15.4 13.8 13.9" fill="none" stroke="#3d2c05" stroke-width="1.15" stroke-linecap="round"/>'
    },
    // Chevron pointing down — brand caret / project collapse
    chevron: { body: '<path d="M 6.5 9.5 L 12 15 L 17.5 9.5"/>' },
    // Chevron pointing left — hide sidebar
    "chevron-left": { body: '<path d="M 14.5 6.5 L 9 12 L 14.5 17.5"/>' },
    // Sidebar panel — show sidebar when collapsed
    panel: {
      body:
        '<rect x="3.4" y="4.6" width="17.2" height="14.8" rx="3.4"/>' +
        '<path d="M 9.4 4.9 V 19.1"/>' +
        '<circle cx="6.4" cy="9.1" r="0.9" fill="currentColor" stroke="none"/>' +
        '<circle cx="6.4" cy="12.1" r="0.9" fill="currentColor" stroke="none"/>'
    },

    // ── buttons ───────────────────────────────────────────────────
    search: {
      body: '<circle cx="10.8" cy="10.8" r="6.4"/><path d="M 15.6 15.6 L 20 20"/>'
    },
    speaker: {
      body:
        '<path d="M 4.2 9.6 H 7.2 L 11.6 5.9 V 18.1 L 7.2 14.4 H 4.2 A 1.2 1.2 0 0 1 3 13.2 V 10.8 A 1.2 1.2 0 0 1 4.2 9.6 Z"/>' +
        '<path d="M 14.7 9.3 A 3.8 3.8 0 0 1 14.7 14.7"/>' +
        '<path d="M 17.3 6.9 A 7.2 7.2 0 0 1 17.3 17.1"/>'
    },
    "speaker-mute": {
      body:
        '<path d="M 4.2 9.6 H 7.2 L 11.6 5.9 V 18.1 L 7.2 14.4 H 4.2 A 1.2 1.2 0 0 1 3 13.2 V 10.8 A 1.2 1.2 0 0 1 4.2 9.6 Z"/>' +
        '<path d="M 15.4 9.7 L 20.2 14.5 M 20.2 9.7 L 15.4 14.5"/>'
    },
    close: { body: '<path d="M 6.6 6.6 L 17.4 17.4 M 17.4 6.6 L 6.6 17.4"/>' },
    // Three sliders — Plugins & models / settings
    settings: {
      body:
        '<path d="M 3.8 7.4 H 14.6"/><circle cx="17.4" cy="7.4" r="2.3"/>' +
        '<circle cx="6.6" cy="12" r="2.3"/><path d="M 8.9 12 H 20.2"/>' +
        '<path d="M 3.8 16.6 H 12.6"/><circle cx="15.4" cy="16.6" r="2.3"/>'
    },
    // Paper plane — Send
    send: {
      body:
        '<path d="M 20.6 3.4 L 13.6 20.6 L 10.2 13.8 L 3.4 10.4 Z"/>' +
        '<path d="M 10.2 13.8 L 20.6 3.4"/>'
    },
    // Arrow into a tray — Export chats
    download: {
      body:
        '<path d="M 12 3.8 V 14.2"/><path d="M 7.4 9.8 L 12 14.4 L 16.6 9.8"/>' +
        '<path d="M 4.2 15.6 V 18.2 A 1.8 1.8 0 0 0 6 20 H 18 A 1.8 1.8 0 0 0 19.8 18.2 V 15.6"/>'
    },
    trash: {
      body:
        '<path d="M 4.2 7.2 H 19.8"/>' +
        '<path d="M 9.2 7.2 V 5.4 A 1.4 1.4 0 0 1 10.6 4 H 13.4 A 1.4 1.4 0 0 1 14.8 5.4 V 7.2"/>' +
        '<path d="M 6.2 7.2 L 7 18.4 A 1.9 1.9 0 0 0 8.9 20.2 H 15.1 A 1.9 1.9 0 0 0 17 18.4 L 17.8 7.2"/>' +
        '<path d="M 10.2 10.8 V 16.4 M 13.8 10.8 V 16.4"/>'
    },
    // Yellow folder — Projects
    folder: {
      color: true,
      body:
        '<path d="M 3.6 7.6 A 2.1 2.1 0 0 1 5.7 5.5 H 9.1 A 1.6 1.6 0 0 1 10.4 6.1 L 11.5 7.8 H 18.3 A 2.1 2.1 0 0 1 20.4 9.9 V 16.8 A 2.1 2.1 0 0 1 18.3 18.9 H 5.7 A 2.1 2.1 0 0 1 3.6 16.8 Z" fill="#ffe066" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>' +
        '<path d="M 3.8 10.6 H 20.2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>'
    },
    plus: { body: '<path d="M 12 5.2 V 18.8 M 5.2 12 H 18.8"/>' },
    check: { body: '<path d="M 5 12.8 L 10 17.6 L 19.2 7.4"/>' },
    // Two overlapping sheets — Copy code
    copy: {
      body:
        '<rect x="8.4" y="8.4" width="11.4" height="11.4" rx="2.4"/>' +
        '<path d="M 15.6 8.4 V 6.6 A 2.2 2.2 0 0 0 13.4 4.4 H 6.6 A 2.2 2.2 0 0 0 4.4 6.6 V 13.4 A 2.2 2.2 0 0 0 6.6 15.6 H 8.4"/>'
    }
  };

  function svg(name) {
    const icon = ICONS[name];
    if (!icon) return "";
    const color = icon.color === true;
    const body = color ? icon.body : (typeof icon === "string" ? icon : icon.body);
    const root = color
      ? 'fill="none" stroke-linecap="round" stroke-linejoin="round"'
      : 'fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" class="ic-svg" aria-hidden="true" focusable="false" ' +
      root + ">" + body + "</svg>";
  }

  // A ready-to-append <span class="ic"> wrapping the icon.
  function make(name, cls) {
    const span = document.createElement("span");
    span.className = "ic" + (cls ? " " + cls : "");
    span.setAttribute("aria-hidden", "true");
    span.dataset.icon = name;
    span.dataset.iconReady = "1";
    span.innerHTML = svg(name);
    return span;
  }

  function targetOf(node) {
    if (!node || node.nodeType !== 1) return null;
    if (node.classList.contains("ic") || node.hasAttribute("data-icon")) return node;
    return node.querySelector(".ic, [data-icon]");
  }

  // Swap the icon inside a button or icon span.
  function set(node, name) {
    const t = targetOf(node);
    if (!t || !ICONS[name]) return;
    t.dataset.icon = name;
    t.dataset.iconReady = "1";
    t.innerHTML = svg(name);
  }

  // Fill every <... data-icon="name"> placeholder in the document (or root).
  function hydrate(root) {
    const scope = root && root.querySelectorAll ? root : document;
    const nodes = scope.querySelectorAll("[data-icon]");
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (n.dataset.iconReady === "1") continue;
      const name = n.dataset.icon;
      if (!ICONS[name]) continue;
      n.dataset.iconReady = "1";
      n.innerHTML = svg(name);
    }
  }

  return {
    svg: svg,
    make: make,
    set: set,
    hydrate: hydrate,
    has: function (name) { return !!ICONS[name]; }
  };
})();
