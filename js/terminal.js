/* ==========================================================================
   js/terminal.js — fullscreen terminal
   ========================================================================== */
import { dotBurst, toast } from "./motion.js";

const CFG = window.SITE_CONFIG || {};
const $ = (id) => document.getElementById(id);
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function initTerminal(api = {}) {
  const trigger = $("term-open"), tfs = $("tfs"), frame = $("tfs-frame");
  if (!trigger || !tfs || !frame) return;
  const T = CFG.terminal || {};
  if (T.enabled === false) { trigger.hidden = true; return; }

  const out = $("term-out"), form = $("term-form"), input = $("term-input");
  const promptEl = $("term-prompt"), chipsEl = $("term-chips"), closeBtn = $("tfs-close"), fx = $("tfs-fx");
  const page = $("page"), body = $("tfs-body");
  const PROMPT = `[${T.user || "smashh"}@${T.host || "localhost"} ~]$`;
  const MAX_ROWS = 140;
  let isOpen = false, welcomed = false, history = [], hIdx = 0, fxRunning = false;

  trigger.setAttribute("aria-expanded", "false");
  promptEl.textContent = PROMPT;
  $("tfs-title").textContent = `${T.user}@${T.host}: ~`;
  $("trigger-prompt").textContent = PROMPT;
  $("trigger-cmd").textContent = T.trigger || "whoami";

  function add(el) { out.appendChild(el); while (out.childNodes.length > MAX_ROWS) out.removeChild(out.firstChild); body.scrollTop = body.scrollHeight; return el; }
  function row(cls, text) { const d = document.createElement("div"); d.className = "term__row" + (cls ? " " + cls : ""); if (text !== undefined) d.textContent = text; return d; }
  function print(text, cls) { return add(row("term__res" + (cls ? " " + cls : ""), text)); }
  function echo(text) { const d = row(); const p = document.createElement("span"); p.className = "term__prompt"; p.textContent = PROMPT; const c = document.createElement("span"); c.className = "term__cmd"; c.textContent = " " + text; d.appendChild(p); d.appendChild(c); return add(d); }
  function rule() { return add(row("term__rule", "────────────────────────────────────")); }
  function safeUrl(u) { return /^https?:\/\//i.test(u || "") ? String(u) : ""; }
  function table(rows) { rows.forEach((r) => { const url = safeUrl(r[2]); const el = document.createElement(url ? "a" : "div"); el.className = "term__row term__kv" + (url ? " term__link" : ""); if (url) { el.href = url; el.target = "_blank"; el.rel = "noopener noreferrer"; } const k = document.createElement("span"); k.className = "term__key"; k.textContent = r[0]; const v = document.createElement("span"); v.textContent = r[1]; el.appendChild(k); el.appendChild(v); add(el); }); }

  const commands = {
    help() { rule(); table([["help", "list commands"], ["whoami", "about me"], ["links", "where to find me"], ["sysinfo", "browser report"], ["time", "my local time"], ["heart", "send a heart"], ["play", "play music"], ["pause", "pause music"], ["clear", "clean screen"], ["exit", "back to site"]]); rule(); print("hidden: secret"); },
    whoami() { const l = T.whoami || []; (l.length ? l : [T.user]).forEach(x => print(x)); },
    links() { const list = T.links || []; if (!list.length) { print("nothing yet"); return; } rule(); table(list.map(l => [l.name === "4pda" ? "4PDA" : (l.name || ""), l.name === "4pda" ? "Ghost_Smash" : (l.label || l.url || ""), l.url])); rule(); const ic = document.createElement("div"); ic.className = "term__icons"; list.forEach(() => { const led = document.createElement("i"); led.className = "led led--blink"; ic.appendChild(led); }); add(ic); },
    time() { const off = Number(CFG.time?.utcOffsetHours); const safe = Number.isFinite(off) ? off : -new Date().getTimezoneOffset() / 60; const now = new Date(); const local = new Date(now.getTime() + now.getTimezoneOffset() * 60000 + safe * 3600000); const hm = String(local.getHours()).padStart(2, "0") + ":" + String(local.getMinutes()).padStart(2, "0"); const sign = safe >= 0 ? "+" : "-"; const abs = Math.abs(safe); const tz = `UTC${sign}${Math.floor(abs)}${abs % 1 ? ":" + String(Math.round((abs % 1) * 60)).padStart(2, "0") : ""}`; print(`${hm} (${tz})`); },
    heart() { if (!api.counters?.like) { print("hearts off", "term__err"); return; } return api.counters.like(true).then((r) => print({ sent: "heart sent ❤", already: "already sent", error: "could not send" }[r] || "done", r === "error" ? "term__err" : "")); },
    play() { if (!api.player) { print("no music loaded", "term__err"); return; } return api.player.play().then((t) => print("playing: " + (t || "track")), () => print("browser blocked playback", "term__err")); },
    pause() { if (!api.player) { print("no music", "term__err"); return; } api.player.pause(); print("paused"); },
    clear() { out.textContent = ""; },
    sysinfo() { const nav = navigator; const conn = nav.connection || nav.mozConnection; rule(); table([["os", (nav.platform || "?") + " · " + ((nav.userAgent.match(/\(([^)]+)\)/) || ["", "?"])[1]).slice(0, 48)], ["browser", (nav.userAgent.match(/(Chrome|Firefox|Safari|Edg)\/[\d.]+/) || ["?"])[0]], ["screen", `${screen.width}×${screen.height}@${devicePixelRatio}x`], ["cpu", (nav.hardwareConcurrency || "?") + " cores"], ["memory", nav.deviceMemory ? nav.deviceMemory + " GB" : "n/a"], ["net", conn ? `${conn.effectiveType || "?"}` : "n/a"], ["motion", reduce ? "reduced" : "full"]]); rule(); },
    secret() { if (fxRunning) return; fxRunning = true; print("▓ decrypting…"); return dotBurst(fx, "GHOST").then(() => { fxRunning = false; print("» you found it. nothing to see here."); }); },
    sudo() { print(`${T.user} is not in the sudoers file.`, "term__err"); }
  };
  commands.about = commands.whoami; commands.socials = commands.links; commands.close = commands.exit = () => close();

  function exec(name) { if (Object.prototype.hasOwnProperty.call(commands, name)) return commands[name](); print(`bash: ${name.slice(0, 40)}: command not found`, "term__err"); }
  function run(raw) { if (fxRunning) return; const text = String(raw), clean = text.trim(); echo(text); if (!clean) return; if (history[history.length - 1] !== clean) history.push(clean); hIdx = history.length; return exec(clean.split(/\s+/)[0].toLowerCase()); }

  function welcome() { if (welcomed) return; welcomed = true; rule(); print(`${T.user}@${T.host} — nothing os shell`); print('"help" for commands, "exit" to go back'); rule(); }

  function open() {
    if (isOpen) return; isOpen = true; trigger.setAttribute("aria-expanded", "true");
    tfs.hidden = false; page?.classList.add("is-gone"); document.body.style.overflow = "hidden";
    if (!reduce) { frame.style.transition = "none"; frame.style.opacity = "0"; frame.style.transform = "scale(.97)"; }
    requestAnimationFrame(() => requestAnimationFrame(() => { frame.style.transition = reduce ? "none" : "transform 500ms cubic-bezier(.16,1,.3,1),opacity 300ms linear"; frame.style.transform = "none"; frame.style.opacity = "1"; tfs.classList.add("is-solid"); }));
    welcome(); setTimeout(() => { try { input.focus({ preventScroll: true }); } catch { input.focus(); } }, reduce ? 0 : 400);
  }

  function close() {
    if (!isOpen) return; isOpen = false; trigger.setAttribute("aria-expanded", "false"); document.body.style.overflow = "";
    const finish = () => { tfs.hidden = true; tfs.classList.remove("is-solid"); frame.style.cssText = ""; page?.classList.remove("is-gone"); try { trigger.focus({ preventScroll: true }); } catch { trigger.focus(); } };
    if (reduce) { finish(); return; }
    tfs.classList.remove("is-solid"); frame.style.transition = "transform 440ms cubic-bezier(.16,1,.3,1),opacity 350ms linear 90ms"; frame.style.transform = "scale(.97)"; frame.style.opacity = "0"; page?.classList.remove("is-gone"); setTimeout(finish, 480);
  }

  (T.chips || []).forEach((c) => { const b = document.createElement("button"); b.type = "button"; b.textContent = c; b.addEventListener("click", () => { run(c); input.focus({ preventScroll: true }); }); chipsEl.appendChild(b); });

  form.addEventListener("submit", (e) => { e.preventDefault(); if (fxRunning) return; const v = input.value; input.value = ""; run(v); });
  input.addEventListener("keydown", (e) => { if (e.key === "ArrowUp") { if (!history.length) return; e.preventDefault(); hIdx = Math.max(0, hIdx - 1); input.value = history[hIdx]; } else if (e.key === "ArrowDown") { e.preventDefault(); hIdx = Math.min(history.length, hIdx + 1); input.value = hIdx < history.length ? history[hIdx] : ""; } else if (e.ctrlKey && e.key.toLowerCase() === "l") { e.preventDefault(); commands.clear(); } });
  document.addEventListener("keydown", (e) => { if (isOpen && e.key === "Escape" && !fxRunning) close(); });
  body.addEventListener("click", (e) => { if (e.target.closest("a,button")) return; const sel = window.getSelection?.(); if (sel && String(sel).length) return; input.focus({ preventScroll: true }); });
  trigger.addEventListener("click", open);
  closeBtn.addEventListener("click", close);
}
