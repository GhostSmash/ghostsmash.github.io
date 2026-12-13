/* ==========================================================================
   Site settings — plain script (not a module) on purpose:
   the preloader decision runs in <head> before the first paint, and with no
   bundler an ES module would only execute after the document is parsed.
   All behaviour code lives in js/*.js as ES modules.
   Text content (nick, tags, links markup) lives in index.html.
   ========================================================================== */
window.SITE_CONFIG = {

  /* ---- Shared view counter -------------------------------------------------
     Free, key-less Abacus API (https://abacus.jasoncameron.dev).
     `namespace` + `key` identify YOUR counter; keep the random suffix. */
  views: {
    enabled: true,
    host: "https://abacus.jasoncameron.dev",
    namespace: "smashh-bio",
    key: "views-k7q2m9xv",
    countEveryHours: 24,     // a browser counts as one new view per this many hours
    countLocalPreview: false // localhost / file:// only READS the counter
  },

  /* ---- Heart button (same service, own counter) ----------------------------
     One-way: hearts can be added, never taken back. */
  hearts: {
    enabled: true,
    key: "hearts-r5w8n3ty"
  },

  /* ---- Status line in the hero ------------------------------------------- */
  status: {
    enabled: true,
    text: "just vibecoding >_<"
  },

  /* ---- Owner's local time on the right of the status line ----------------- */
  time: {
    enabled: true,
    utcOffsetHours: 3 // 3 = UTC+3, 5.5 = UTC+5:30, -5 = UTC-5
  },

  /* ---- Boot / preloader ---------------------------------------------------
     "session" = once per tab · "once" = first visit ever · "always" = every load */
  preloader: {
    enabled: true,
    mode: "session",
    line: "[system]: Initializing bio...",
    hello: "Hello!",
    holdMs: 2000
  },

  /* ---- Live Discord presence (Lanyard) -----------------------------------
     One-time setup: join discord.gg/lanyard with the account whose ID is below,
     otherwise the widget stays hidden. Privacy: presence becomes public. */
  activity: {
    enabled: true,
    userId: "1063432384697090108",
    hideWhenOffline: false
  },

  /* ---- Fullscreen terminal ------------------------------------------------ */
  terminal: {
    enabled: true,
    user: "smashh",
    host: "localhost",
    trigger: "whoami",   // text after the prompt on the site
    showHint: true,
    whoami: [
      "Smashh, aka GhostSmash",
      "vibecoder: python + web (HTML/CSS/JS)",
      "into AI prompt engineering and LLM workflows"
    ],
    links: [
      { name: "telegram", label: "t.me/xssmash", url: "https://t.me/xssmash" },
      { name: "github",   label: "github.com/GhostSmash", url: "https://github.com/GhostSmash" },
      { name: "4pda",     label: "Ghost_Smash", url: "https://4pda.to/forum/index.php?showuser=10297314" },
      { name: "discord",  label: "xssmash", url: "https://discord.com/users/1063432384697090108" }
    ],
    chips: ["help", "whoami", "links", "clear", "exit"]
  },

  /* ---- Discord button -----------------------------------------------------
     userId set → opens discord.com/users/<id>; empty → copies `username`. */
  discord: {
    username: "xssmash",
    userId: "1063432384697090108"
  }
};
