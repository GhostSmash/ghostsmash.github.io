/* ==========================================================================
   js/activity.js — Lanyard + Abacus
   ========================================================================== */
import { toast } from "./motion.js";

const CFG = window.SITE_CONFIG || {};
const $ = (id) => document.getElementById(id);
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function formatCount(n) { n = Math.max(0, Math.floor(Number(n) || 0)); if (n < 1000) return String(n); const u = [[1e6, "M"], [1e3, "k"]]; for (const [v, s] of u) if (n >= v) return String(Math.floor(n / (v / 10)) / 10) + s; return String(n); }

async function counterReq(mode, c) {
  const url = c.host.replace(/\/+$/, "") + "/" + mode + "/" + encodeURIComponent(c.namespace) + "/" + encodeURIComponent(c.key) + "?t=" + Date.now();
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 7000);
  try { const res = await fetch(url, { signal: ctrl.signal }); if (!res.ok) { const e = new Error("HTTP " + res.status); e.status = res.status; throw e; } const json = await res.json(); const n = Number(json.value ?? json.count); if (!isFinite(n)) throw new Error("bad response"); return n; } finally { clearTimeout(timer); }
}

const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };

function countUp(el, from, to) { if (reduce || from === to) { el.textContent = formatCount(to); return; } const t0 = performance.now(); (function s(now) { const t = Math.min(1, (now - t0) / 700); el.textContent = formatCount(Math.round(from + (to - from) * (1 - Math.pow(1 - t, 3)))); if (t < 1) requestAnimationFrame(s); })(t0); }

export function initCounters() {
  const v = CFG.views || {};
  const h = Object.assign({}, v, CFG.hearts || {});

  /* views */
  const viewsPill = $("views"), viewsOut = $("views-count");
  if (viewsPill && viewsOut && v.enabled !== false) {
    const ID = v.namespace + "/" + v.key, CACHE = "smashh:views:" + ID, LAST = "smashh:lastHit:" + ID;
    let shown = null;
    const cached = parseInt(store.get(CACHE), 10); if (isFinite(cached)) { shown = cached; viewsOut.textContent = formatCount(cached); }
    const isLocal = location.protocol === "file:" || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
    const BOT = /bot|crawl|spider|slurp|headless|preview/i.test(navigator.userAgent);
    const due = Date.now() - Number(store.get(LAST) || 0) > (v.countEveryHours || 24) * 36e5;
    const mode = (!BOT && due && (!isLocal || v.countLocalPreview)) ? "hit" : "get";
    (async () => { try { let n; try { n = await counterReq(mode, v); if (mode === "hit") store.set(LAST, String(Date.now())); } catch (e) { if (mode === "get" && e.status === 404) n = 0; else if (mode === "hit") n = await counterReq("get", v); else throw e; } store.set(CACHE, String(n)); countUp(viewsOut, shown ?? 0, n); shown = n; } catch { if (shown === null) viewsOut.textContent = "\u2014"; } })();
  }

  /* hearts */
  const btn = $("heart"), out = $("heart-count"), burstBox = $("heart-burst");
  if (!btn || !out || h.enabled === false) return { like: async () => "error" };
  const ID = h.namespace + "/" + h.key, CACHE = "smashh:hearts:" + ID, LIKED = "smashh:liked:" + ID;
  let count = null, liked = store.get(LIKED) === "1", busy = false;
  const cached = parseInt(store.get(CACHE), 10); if (isFinite(cached)) count = cached;

  function paint() {
    out.textContent = count === null ? "\u2014" : formatCount(count);
    btn.classList.toggle("is-liked", liked);
    btn.setAttribute("aria-pressed", liked ? "true" : "false");
  }
  paint();
  (async () => { try { let n; try { n = await counterReq("get", h); } catch (e) { if (e.status === 404) n = 0; else throw e; } count = n; store.set(CACHE, String(n)); paint(); } catch {} })();

  function pop() {
    btn.classList.remove("is-pop"); void btn.offsetWidth; btn.classList.add("is-pop");
    if (reduce || !burstBox) return;
    for (let i = 0; i < 10; i++) { const d = document.createElement("i"); const a = (Math.PI * 2 * i) / 10 + Math.random() * .4; const dist = 22 + Math.random() * 30; d.style.setProperty("--bx", `${Math.cos(a) * dist}px`); d.style.setProperty("--by", `${Math.sin(a) * dist}px`); burstBox.appendChild(d); setTimeout(() => d.remove(), 750); }
  }

  async function like(force) {
    if (busy) return "busy"; if (liked && !force) return "already";
    busy = true;
    try { const n = await counterReq("hit", h); count = n; liked = true; store.set(LIKED, "1"); store.set(CACHE, String(n)); paint(); pop(); return "sent"; } catch { return "error"; } finally { busy = false; }
  }

  btn.addEventListener("click", () => { like(false).then((r) => { const msg = { sent: "heart sent ❤", already: "already sent ❤", error: "could not send" }; toast(msg[r] || "done"); }); });
  return { like };
}

/* ============================================================ LANYARD */
export function initLanyard(opts = {}) {
  const root = $("activity"), cfg = CFG.activity || {};
  if (!root || cfg.enabled === false || !cfg.userId) return;
  const uid = String(cfg.userId).replace(/\D/g, ""); if (!uid) return;

  const E = { avatar: $("act-avatar"), led: $("act-led"), name: $("act-name"), state: $("act-state"), custom: $("act-custom"), main: $("act-main"), artImg: $("act-art-img"), artFb: $("act-art-fb"), kind: $("act-kind"), title: $("act-title"), sub: $("act-sub"), time: $("act-time"), bar: $("act-bar"), fill: $("act-bar-fill") };
  let presence = null, ws = null, hb = null, poll = null, wsFails = 0, stopped = false, lastSig = "";

  function elapsed(ms) { const s = Math.max(0, Math.floor(ms / 1000)); const hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60; return hh ? `${hh}:${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}` : `${mm}:${String(ss).padStart(2, "0")}`; }
  function tick() { if (!presence) return; const sp = presence.spotify; const act = (presence.activities || []).find(a => a.type !== 4); const ts = act?.timestamps || sp?.timestamps; if (ts?.start && E.time && !E.time.hidden) E.time.textContent = "for " + elapsed(Date.now() - ts.start); if (ts?.start && ts?.end && E.fill && !E.bar.hidden) E.fill.style.width = Math.min(100, (Date.now() - ts.start) / (ts.end - ts.start) * 100).toFixed(1) + "%"; }
  setInterval(tick, 1000);

  function render() {
    const d = presence; if (!d?.discord_user) return;
    const u = d.discord_user, status = d.discord_status || "offline";
    if (E.avatar) { E.avatar.src = u.avatar ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=128` : `https://cdn.discordapp.com/embed/avatars/${(Number(u.id) >> 22) % 6}.png`; }
    if (E.led) E.led.dataset.status = status;
    if (E.name) E.name.textContent = u.global_name || u.username || "Discord";
    if (E.state) E.state.textContent = status;
    const custom = (d.activities || []).find(a => a.type === 4);
    if (E.custom) { if (custom?.state) { E.custom.textContent = custom.state; E.custom.hidden = false; } else E.custom.hidden = true; }
    const act = (d.activities || []).find(a => a.type !== 4); const sp = d.spotify;
    if (act) {
      const kinds = { 0: "PLAYING", 2: "WATCHING", 3: "LISTENING", 5: "COMPETING" };
      E.kind.textContent = kinds[act.type] || "PLAYING";
      E.title.textContent = act.name || ""; const sub = [act.details, act.state].filter(Boolean).join(" · "); E.sub.textContent = sub; E.sub.hidden = !sub; E.main.hidden = false;
      if (act.assets?.large_image) { E.artImg.src = act.assets.large_image; E.artImg.hidden = false; E.artFb.hidden = true; } else { E.artImg.hidden = true; E.artFb.hidden = false; }
      const ts = act.timestamps; E.time.hidden = !(ts?.start); E.bar.hidden = !(ts?.start && ts?.end); tick();
    } else if (sp?.track) {
      E.kind.textContent = "SPOTIFY"; E.title.textContent = sp.track; const sub = [sp.artist, sp.album].filter(Boolean).join(" · "); E.sub.textContent = sub; E.sub.hidden = !sub; E.main.hidden = false;
      if (sp.album_art_url) { E.artImg.src = sp.album_art_url; E.artImg.hidden = false; E.artFb.hidden = true; } else { E.artImg.hidden = true; E.artFb.hidden = false; }
      E.time.hidden = !(sp.timestamps?.start); E.bar.hidden = !(sp.timestamps?.start && sp.timestamps?.end); tick();
    } else E.main.hidden = true;
    root.hidden = cfg.hideWhenOffline === true && status === "offline";
    const sig = status + "|" + (E.title.textContent || ""); if (lastSig && sig !== lastSig && opts.onEvent) opts.onEvent(); lastSig = sig;
  }

  function setPresence(d) { if (!d?.discord_user) { presence = null; root.hidden = true; return; } presence = d; render(); }
  async function fetchOnce() { const res = await fetch("https://api.lanyard.rest/v1/users/" + uid); if (res.status === 404) return null; const json = await res.json(); return json?.success ? json.data : null; }
  function startPolling() { if (poll || stopped) return; poll = setInterval(() => { if (document.hidden) return; fetchOnce().then(d => { if (d) setPresence(d); }, () => {}); }, 30000); }
  function connect() {
    if (stopped) return;
    try { ws = new WebSocket("wss://api.lanyard.rest/socket"); } catch { startPolling(); return; }
    ws.onmessage = (ev) => { let m; try { m = JSON.parse(ev.data); } catch { return; } if (m.op === 1) { const iv = m.d?.heartbeat_interval || 30000; ws.send(JSON.stringify({ op: 2, d: { subscribe_to_id: uid } })); clearInterval(hb); hb = setInterval(() => { if (ws?.readyState === 1) ws.send(JSON.stringify({ op: 3 })); }, iv); } else if (m.op === 0 && (m.t === "INIT_STATE" || m.t === "PRESENCE_UPDATE")) { wsFails = 0; setPresence(m.d); } };
    ws.onclose = () => { clearInterval(hb); wsFails++; if (wsFails >= 3) startPolling(); else setTimeout(connect, Math.min(30000, 2000 * wsFails)); };
    ws.onerror = () => { try { ws.close(); } catch {} };
  }
  (async () => { try { const d = await fetchOnce(); if (!d) { setPresence(null); stopped = true; return; } setPresence(d); } catch {} connect(); })();
}
