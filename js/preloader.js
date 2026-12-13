/* ==========================================================================
   js/preloader.js — boot sequence
   ========================================================================== */
const DOT_COUNT = 40;

export function runPreloader() {
  return new Promise((resolve) => {
    const root = document.getElementById("boot");
    const active = document.documentElement.classList.contains("preload-on");
    if (!active || !root) { root?.remove(); document.documentElement.classList.add("is-ready"); resolve(); return; }

    const cfg = (window.SITE_CONFIG || {}).preloader || {};
    const textEl = document.getElementById("boot-text");
    const bar = document.getElementById("boot-bar");
    const hello = document.getElementById("boot-hello");
    const skip = document.getElementById("boot-skip");
    const line = String(cfg.line || "");
    const helloText = String(cfg.hello || "Hello!");
    const holdMs = Math.max(900, Number(cfg.holdMs) || 2000);
    const dots = [];
    for (let i = 0; i < DOT_COUNT; i++) { const d = document.createElement("i"); bar.appendChild(d); dots.push(d); }
    let done = false;
    const timers = [];
    const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); return t; };
    function reveal() { document.documentElement.classList.remove("preload-on"); document.documentElement.classList.add("is-ready"); root?.remove(); resolve(); }
    function finish() { if (done) return; done = true; timers.forEach(clearTimeout); window.removeEventListener("keydown", onKey); root.classList.add("is-leaving"); later(reveal, 500); }
    function onKey(e) { if (e.key === "Escape" || e.key === "Enter") finish(); }
    window.addEventListener("keydown", onKey);
    skip.addEventListener("click", finish);

    const step = Math.max(18, Math.min(45, 1000 / Math.max(1, line.length)));
    let i = 0;
    function type() { if (done) return; textEl.textContent = line.slice(0, ++i); if (i < line.length) later(type, step); }
    const started = performance.now();
    let shown = 0;
    function progress() {
      if (done) return;
      const t = Math.min(1, (performance.now() - started) / (holdMs - 600));
      const target = Math.round(t * DOT_COUNT);
      while (shown < target) { dots[shown].classList.add("is-on"); shown++; }
      if (t < 1) requestAnimationFrame(progress);
      else later(showHello, 200);
    }
    function showHello() {
      if (done) return; hello.hidden = false; hello.textContent = "";
      let n = 0; const glyphs = "01▓▒░#*+·";
      const tick = () => {
        if (done) return; n++;
        const settled = Math.floor((n / helloText.length) * 1.4);
        let out = "";
        for (let c = 0; c < helloText.length; c++) out += c < settled ? helloText[c] : glyphs[(Math.random() * glyphs.length) | 0];
        hello.textContent = out;
        if (settled < helloText.length) later(tick, 50);
        else { hello.textContent = helloText; later(finish, 800); }
      };
      tick();
    }
    type(); requestAnimationFrame(progress);
    later(finish, holdMs + 1200);
  });
}
