/* ==========================================================================
   js/main.js — entry point
   ========================================================================== */
import { initMotion, toast, flash } from "./motion.js";
import { runPreloader } from "./preloader.js";
import { initCounters, initLanyard } from "./activity.js";
import { initPlayer } from "./player.js";
import { initTerminal } from "./terminal.js";
import { initGames } from "./games.js";

const CFG = window.SITE_CONFIG || {};
const $ = (id) => document.getElementById(id);

/* ---- status + clock ---- */
function initStatus() {
  const s = CFG.status || {};
  const text = $("status-text");
  if (text && s.enabled !== false) text.textContent = s.text || text.textContent;

  const t = CFG.time || {};
  const timeEl = $("local-time"), tzEl = $("local-tz");
  if (!timeEl || t.enabled === false) return;
  const offset = Number.isFinite(Number(t.utcOffsetHours)) ? Number(t.utcOffsetHours) : -new Date().getTimezoneOffset() / 60;

  function tick() {
    const now = new Date();
    const local = new Date(now.getTime() + now.getTimezoneOffset() * 60000 + offset * 3600000);
    const hh = String(local.getHours()).padStart(2, "0"), mm = String(local.getMinutes()).padStart(2, "0");
    timeEl.textContent = `${hh}:${mm}`;
    if (tzEl) {
      const sign = offset >= 0 ? "+" : "-", abs = Math.abs(offset), h = Math.floor(abs), m = Math.round((abs - h) * 60);
      tzEl.textContent = `UTC${sign}${h}${m ? ":" + String(m).padStart(2, "0") : ""}`;
    }
  }
  tick(); setInterval(tick, 10000);
}

/* ---- whoami ---- */
function initWhoami() {
  const box = $("whoami-body"); if (!box) return;
  const lines = CFG.terminal?.whoami || [];
  box.textContent = "";
  (lines.length ? lines : ["smashh"]).forEach((line) => { const p = document.createElement("p"); p.textContent = line; box.appendChild(p); });
}

/* ---- discord button ---- */
function initDiscord() {
  const btn = $("discord"); if (!btn) return;
  const d = CFG.discord || {};
  const user = d.username || btn.dataset.copy || "";
  const id = String(d.userId || "").replace(/\D/g, "");
  btn.setAttribute("aria-label", id ? "Discord profile" : `Discord: ${user} (tap to copy)`);
  btn.addEventListener("click", async () => {
    if (id) { window.open("https://discord.com/users/" + id, "_blank", "noopener,noreferrer"); return; }
    let ok = false;
    try { await navigator.clipboard.writeText(user); ok = true; } catch { try { const ta = document.createElement("textarea"); ta.value = user; ta.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(ta); ta.select(); ok = document.execCommand("copy"); ta.remove(); } catch { ok = false; } }
    toast(ok ? `Discord copied: ${user}` : `Discord: ${user}`);
  });
}

/* ---- boot ---- */
function boot() {
  initStatus();
  initWhoami();
  initDiscord();
  const counters = initCounters();
  initLanyard({ onEvent: flash });
  const player = initPlayer({ onPlay: flash, toast });
  initGames();

  // both trigger buttons open the same terminal
  initTerminal({ player, counters, toast });
  $("term-open-2")?.addEventListener("click", () => $("term-open")?.click());

  runPreloader().then(() => initMotion()).catch(() => initMotion());
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();
