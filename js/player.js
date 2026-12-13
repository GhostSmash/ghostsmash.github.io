/* ==========================================================================
   js/player.js
   WHAT ACTUALLY WORKS AND HOW:

   [1] drawWave — called on rAF loop, not once; canvas is sized on first frame
       when clientWidth is finally available. Resizes on window resize.
   [2] seek slider — works for single track (disabled=false after loadedmetadata).
       input event sets audio.currentTime directly, no "second lap" needed.
   [3] vis canvas click/drag — tapping the wave seeks, same as the slider.
   [4] mini-play button — correctly toggles play/pause (bug was both branches = click).
   [5] analyser — created on first play() call after user gesture (required by browsers).
       Falls back to pseudo-animation if CORS blocks or AudioContext unavailable.
   [6] tracks.json loaded from build.py output; fallback hint shown if missing.
   [7] API exposed: play(), pause(), toggle(), hasTrack() — used by terminal + mini player.
   ========================================================================== */
import { updateMiniPlayer, registerMiniPlayer } from "./motion.js";

const $ = (id) => document.getElementById(id);
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function fmt(secs) {
  if (!isFinite(secs) || secs < 0) return "--:--";
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function initPlayer(opts = {}) {
  const root      = $("player");       if (!root)    return null;
  const titleBox  = $("track-title");
  const titleIn   = $("track-title-inner");
  const nav       = $("track-nav");
  const prevBtn   = $("prev");
  const nextBtn   = $("next");
  const curEl     = $("t-cur");
  const durEl     = $("t-dur");
  const seekEl    = $("seek");
  const playBtn   = $("play");
  const hintEl    = $("player-hint");
  const visCanvas = $("eq-canvas");

  const audio = new Audio();
  audio.preload = "metadata";
  /* crossOrigin needed for AudioContext; will silently fail if server
     doesn't send CORS headers — we catch that in ensureAnalyser()       */
  audio.crossOrigin = "anonymous";

  let tracks      = [];
  let idx         = 0;
  let isDragging  = false;
  let analyser    = null;
  let freqData    = null;
  let audioCtx    = null;
  let waveW       = 0;   // cached so we don't resize canvas every frame
  let waveH       = 0;

  /* ------------------------------------------------------------------ title marquee */
  function fitTitle() {
    if (!titleBox || !titleIn) return;
    titleBox.classList.remove("is-marquee");
    titleIn.style.transform = "";
    // getBoundingClientRect() is 0 when hidden — guard
    const boxW = titleBox.clientWidth;
    if (!boxW) return;
    const overflow = Math.ceil(titleIn.getBoundingClientRect().width) - boxW;
    if (overflow > 2 && !reduce) {
      titleBox.style.setProperty("--shift", -(overflow + 28) + "px");
      titleBox.style.setProperty("--dur",   Math.max(9, overflow / 15) + "s");
      titleBox.classList.add("is-marquee");
    }
  }

  /* ------------------------------------------------------------------ progress */
  function pct() {
    return audio.duration ? Math.max(0, Math.min(100, (audio.currentTime / audio.duration) * 100)) : 0;
  }

  /* ------------------------------------------------------------------ mini-player */
  function syncMini() {
    updateMiniPlayer(tracks[idx]?.title || "—", pct(), fmt(audio.currentTime), !audio.paused);
  }

  /* ------------------------------------------------------------------ seek UI */
  function syncSeek() {
    const p = pct();
    if (seekEl && !isDragging) {
      seekEl.value = Math.round(p * 10);
      seekEl.style.setProperty("--p", String(p));
    }
    if (curEl) curEl.textContent = fmt(audio.currentTime);
    if (durEl) durEl.textContent = fmt(audio.duration);
  }

  /* ------------------------------------------------------------------ dot-wave canvas
     Resizes canvas lazily when dimensions change.
     Uses real FFT data when AudioContext is available, otherwise pseudo-sine.       */
  let waveRaf = 0;

  function drawWave(ts) {
    if (!visCanvas) return;

    // [1] Resize canvas if dimensions changed (or on first frame when w==0)
    const newW = visCanvas.clientWidth;
    const newH = visCanvas.clientHeight;
    if (newW !== waveW || newH !== waveH) {
      waveW = newW; waveH = newH;
      if (waveW < 2 || waveH < 2) { waveRaf = requestAnimationFrame(drawWave); return; }
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      visCanvas.width  = Math.round(waveW * dpr);
      visCanvas.height = Math.round(waveH * dpr);
      visCanvas.getContext("2d").setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    if (!waveW || !waveH) { waveRaf = requestAnimationFrame(drawWave); return; }

    const ctx    = visCanvas.getContext("2d");
    const W      = waveW, H = waveH;
    const time   = ts * 0.0022;
    const playing = !audio.paused;

    // read frequency data if we have an analyser
    if (analyser && freqData && playing) analyser.getByteFrequencyData(freqData);

    const COUNT = Math.max(40, Math.floor(W / 7));
    const gap   = W / COUNT;
    const prog  = pct() / 100;

    ctx.clearRect(0, 0, W, H);

    for (let i = 0; i < COUNT; i++) {
      const x       = i * gap + gap / 2;
      const frac    = i / (COUNT - 1);
      const active  = frac <= prog;

      // amplitude: real FFT bin or pseudo-sine
      let amp;
      if (analyser && freqData && playing) {
        const bin = Math.min(freqData.length - 1, Math.floor(frac * freqData.length));
        amp = 3 + (freqData[bin] / 255) * (H * 0.38);
      } else if (playing) {
        amp = H * 0.08 + H * 0.22 * Math.abs(
          Math.sin(time * 2.4 + i * 0.37) * Math.sin(time * 1.1 + i * 0.13)
        );
      } else {
        amp = H * 0.06;
      }

      const y = H / 2 + Math.sin(time + i * 0.34) * amp * 0.42;
      const r = active ? 2.4 : 1.4;

      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle   = active ? "#d71921" : "rgba(255,255,255,0.18)";
      ctx.shadowBlur  = active ? 14 : 0;
      ctx.shadowColor = active ? "#d71921" : "transparent";
      ctx.fill();
    }
    ctx.shadowBlur = 0; // reset so it doesn't bleed

    waveRaf = requestAnimationFrame(drawWave);
  }

  /* ------------------------------------------------------------------ seek from canvas tap */
  function seekFromX(clientX) {
    if (!visCanvas || !isFinite(audio.duration)) return;
    const r = visCanvas.getBoundingClientRect();
    if (!r.width) return;
    const ratio = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
    audio.currentTime = ratio * audio.duration;
    syncSeek();
    syncMini();
  }

  /* ------------------------------------------------------------------ AudioContext (needs user gesture) */
  async function ensureAnalyser() {
    if (audioCtx || reduce) return;
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const src = audioCtx.createMediaElementSource(audio);
      analyser  = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      src.connect(analyser);
      analyser.connect(audioCtx.destination);
      freqData = new Uint8Array(analyser.frequencyBinCount);
    } catch (e) {
      // CORS blocked or unsupported — pseudo-animation stays
      analyser = null; freqData = null;
    }
  }

  /* ------------------------------------------------------------------ media session */
  function mediaSession() {
    if (!("mediaSession" in navigator) || typeof MediaMetadata === "undefined") return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: tracks[idx]?.title || "" });
      navigator.mediaSession.setActionHandler("play",          () => audio.play());
      navigator.mediaSession.setActionHandler("pause",         () => audio.pause());
      navigator.mediaSession.setActionHandler("previoustrack", tracks.length > 1 ? () => load(idx - 1, true) : null);
      navigator.mediaSession.setActionHandler("nexttrack",     tracks.length > 1 ? () => load(idx + 1, true) : null);
    } catch (e) { /* noop */ }
  }

  /* ------------------------------------------------------------------ load track */
  function load(i, autoplay) {
    if (!tracks.length) return;
    idx = (i + tracks.length) % tracks.length;
    const t = tracks[idx];

    audio.src = t.src;
    audio.load();   // reset + pre-buffer

    if (titleIn) titleIn.textContent = t.title || `Track ${idx + 1}`;
    fitTitle();
    if (curEl)  curEl.textContent  = "0:00";
    if (durEl)  durEl.textContent  = "--:--";
    if (seekEl) {
      seekEl.disabled = true;   // re-enabled on loadedmetadata
      seekEl.value    = 0;
      seekEl.style.setProperty("--p", "0");
    }
    if (playBtn) playBtn.disabled = true;

    mediaSession();
    syncMini();

    if (autoplay) {
      const p = audio.play();
      if (p && p.catch) p.catch(() => {});
    }
  }

  /* ================================================================== EVENTS */

  audio.addEventListener("loadedmetadata", () => {
    if (seekEl)  seekEl.disabled  = false;
    if (playBtn) playBtn.disabled = false;
    syncSeek();
    syncMini();
  });

  audio.addEventListener("durationchange", () => {
    syncSeek();
  });

  audio.addEventListener("timeupdate", () => {
    if (!isDragging) {
      syncSeek();
      syncMini();
    }
  });

  audio.addEventListener("play", async () => {
    root.classList.add("is-playing");
    if (playBtn) playBtn.setAttribute("aria-label", "Pause");
    await ensureAnalyser();
    // un-suspend AudioContext if browser auto-suspended it
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    if (typeof opts.onPlay === "function") opts.onPlay();
    syncMini();
  });

  audio.addEventListener("pause", () => {
    root.classList.remove("is-playing");
    if (playBtn) playBtn.setAttribute("aria-label", "Play");
    syncMini();
  });

  audio.addEventListener("ended", () => {
    if (tracks.length > 1) {
      load(idx + 1, true);
    } else {
      audio.currentTime = 0;
      syncSeek();
      syncMini();
    }
  });

  audio.addEventListener("error", () => {
    opts.toast?.("Can't play this file");
    if (playBtn) playBtn.disabled = true;
    if (seekEl)  seekEl.disabled  = true;
  });

  /* ---- play button ---- */
  if (playBtn) {
    playBtn.addEventListener("click", () => {
      if (audio.paused) {
        const p = audio.play();
        if (p && p.catch) p.catch(() => opts.toast?.("Can't start playback"));
      } else {
        audio.pause();
      }
    });
  }

  /* ---- seek slider ---- */
  if (seekEl) {
    seekEl.addEventListener("pointerdown",   () => { isDragging = true; });
    seekEl.addEventListener("pointerup",     () => { isDragging = false; });
    seekEl.addEventListener("pointercancel", () => { isDragging = false; });
    seekEl.addEventListener("blur",          () => { isDragging = false; });
    seekEl.addEventListener("input", () => {
      isDragging = true; // keep true while sliding
      const p = Number(seekEl.value) / 10; // 0–100
      seekEl.style.setProperty("--p", String(p));
      if (isFinite(audio.duration)) {
        const target = (Number(seekEl.value) / 1000) * audio.duration;
        if (curEl) curEl.textContent = fmt(target);
        audio.currentTime = target;
      }
      syncMini();
    });
    seekEl.addEventListener("change", () => {
      isDragging = false;
      syncSeek();
    });
  }

  /* ---- wave canvas seek (tap / drag) ---- */
  if (visCanvas) {
    let pointerDown = false;
    visCanvas.addEventListener("pointerdown", (e) => {
      pointerDown = true;
      try { visCanvas.setPointerCapture(e.pointerId); } catch (_) {}
      seekFromX(e.clientX);
    });
    visCanvas.addEventListener("pointermove", (e) => {
      if (pointerDown) seekFromX(e.clientX);
    });
    visCanvas.addEventListener("pointerup",     () => { pointerDown = false; });
    visCanvas.addEventListener("pointercancel", () => { pointerDown = false; });
  }

  /* ---- prev / next ---- */
  if (prevBtn) prevBtn.addEventListener("click", () => load(idx - 1, !audio.paused));
  if (nextBtn) nextBtn.addEventListener("click", () => load(idx + 1, !audio.paused));

  /* ---- [FIX] mini-play: was `if (paused) click(); else click();` — both same! ---- */
  const miniPlayBtn = $("mini-play");
  if (miniPlayBtn) {
    miniPlayBtn.addEventListener("click", () => {
      if (audio.paused) {
        const p = audio.play();
        if (p && p.catch) p.catch(() => {});
      } else {
        audio.pause();
      }
    });
  }

  /* ================================================================== LOAD TRACKS */
  fetch("./assets/music/tracks.json", { cache: "no-cache" })
    .then((r) => r.ok ? r.json() : Promise.reject(new Error("HTTP " + r.status)))
    .then((data) => {
      tracks = Array.isArray(data.tracks) ? data.tracks : [];
      if (!tracks.length) throw new Error("empty");
      if (tracks.length > 1 && nav) nav.hidden = false;
      load(0, false);
      document.fonts?.ready?.then(fitTitle);
    })
    .catch(() => {
      if (titleIn) titleIn.textContent = "No music yet";
      if (hintEl) {
        hintEl.textContent = "Run python build.py after adding files to assets/music/";
        hintEl.hidden = false;
      }
      if (playBtn) playBtn.disabled = true;
      if (seekEl)  seekEl.disabled  = true;
      fitTitle();
    });

  /* ---- start wave loop ---- */
  if (!reduce) requestAnimationFrame(drawWave);

  window.addEventListener("resize", fitTitle, { passive: true });

  /* ================================================================== PUBLIC API */
  const api = {
    play() {
      const p     = audio.play();
      const title = tracks[idx]?.title || "";
      return p && p.then
        ? p.then(() => title, () => Promise.reject(new Error("blocked")))
        : Promise.resolve(title);
    },
    pause()    { audio.pause(); },
    toggle()   { if (audio.paused) audio.play().catch(() => {}); else audio.pause(); },
    hasTrack() { return tracks.length > 0; }
  };

  registerMiniPlayer(api);
  return api;
}
