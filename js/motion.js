/* ==========================================================================
   js/motion.js — background, spotlight, trails, tilt, reveal, avatar halftone,
   mini-player sync and terminal burst fx
   ========================================================================== */
const RED_RGB = "215,25,33";
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const fine = window.matchMedia("(hover:hover) and (pointer:fine)").matches;

let toastTimer = 0;
let miniPlayerApi = null;

export function toast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("is-on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("is-on"), 2600);
}

export function flash() {
  const el = document.getElementById("edges");
  if (!el || reduce) return;
  el.classList.remove("is-flash");
  void el.offsetWidth;
  el.classList.add("is-flash");
  setTimeout(() => el.classList.remove("is-flash"), 1100);
}

export function registerMiniPlayer(api) {
  miniPlayerApi = api;
}

export function updateMiniPlayer(title, pct, time, playing) {
  const mp = document.getElementById("mini-player");
  if (!mp) return;
  const t = document.getElementById("mini-title");
  const b = document.getElementById("mini-bar-fill");
  const tm = document.getElementById("mini-time");
  if (t) t.textContent = title || "—";
  if (b) b.style.width = Math.max(0, Math.min(100, pct || 0)) + "%";
  if (tm) tm.textContent = time || "0:00";
  mp.classList.toggle("is-playing", !!playing);
  mp.hidden = !(miniPlayerApi && miniPlayerApi.hasTrack && miniPlayerApi.hasTrack());
  if (!mp.hidden) mp.classList.toggle("is-on", window.scrollY > 520);
}

/* ------------------------------------------------------------- dot grid */
function initGrid() {
  const cvs = document.getElementById("grid");
  if (!cvs) return;
  const ctx = cvs.getContext("2d");
  let w = 0, h = 0, cells = [], dirty = true;
  const p = { x: -9999, y: -9999 };
  let scrollY = 0;
  const STEP = 30;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    w = window.innerWidth;
    h = window.innerHeight;
    cvs.width = Math.round(w * dpr);
    cvs.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cells = [];
    for (let y = -STEP; y <= h + STEP; y += STEP) {
      for (let x = -STEP; x <= w + STEP; x += STEP) cells.push([x, y]);
    }
    dirty = true;
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    const off = (((scrollY * 0.12) % STEP) + STEP) % STEP;
    const near = !reduce && p.x > -9000;
    for (let i = 0; i < cells.length; i++) {
      const x = cells[i][0];
      const y = cells[i][1] - off;
      let a = 0.05, s = 1.25;
      if (near) {
        const dx = x - p.x, dy = y - p.y;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < 180) {
          const t = 1 - d / 180;
          a += t * 0.42;
          s += t * 1.8;
        }
      }
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      ctx.fillRect(x - s / 2, y - s / 2, s, s);
    }
    dirty = false;
  }

  window.addEventListener("resize", resize, { passive: true });
  window.addEventListener("scroll", () => { scrollY = window.scrollY; dirty = true; }, { passive: true });
  window.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    p.x = e.clientX; p.y = e.clientY; dirty = true;
  }, { passive: true });
  window.addEventListener("pointerleave", () => { p.x = -9999; dirty = true; });
  resize();
  draw();
  if (!reduce) {
    (function loop() {
      if (dirty) draw();
      requestAnimationFrame(loop);
    })();
  }
}

/* ------------------------------------------------------------- spotlight */
function initSpot() {
  const el = document.getElementById("spot");
  if (!el || !fine || reduce) return;
  let tx = window.innerWidth / 2, ty = window.innerHeight / 2, x = tx, y = ty, on = false;
  window.addEventListener("pointermove", (e) => {
    tx = e.clientX; ty = e.clientY;
    if (!on) { on = true; el.classList.add("is-on"); x = tx; y = ty; }
  }, { passive: true });
  (function loop() {
    x += (tx - x) * 0.12;
    y += (ty - y) * 0.12;
    el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    requestAnimationFrame(loop);
  })();
}

/* ------------------------------------------------------------- cursor trail */
function initTrail() {
  if (!fine || reduce) return;
  const layer = document.createElement("div");
  layer.style.cssText = "position:fixed;inset:0;z-index:9999;pointer-events:none";
  document.body.appendChild(layer);
  const dots = [];
  const COUNT = 10;
  for (let i = 0; i < COUNT; i++) {
    const el = document.createElement("div");
    el.style.cssText = "position:absolute;width:4px;height:4px;background:var(--red);border-radius:50%;opacity:0;box-shadow:0 0 10px rgba(215,25,33,.35)";
    layer.appendChild(el);
    dots.push({ el, x: -20, y: -20 });
  }
  let mx = -20, my = -20;
  window.addEventListener("pointermove", (e) => { mx = e.clientX; my = e.clientY; }, { passive: true });
  (function loop() {
    dots.forEach((d, i) => {
      const prev = i === 0 ? { x: mx, y: my } : dots[i - 1];
      d.x += (prev.x - d.x) * 0.34;
      d.y += (prev.y - d.y) * 0.34;
      d.el.style.transform = `translate3d(${d.x - 2}px,${d.y - 2}px,0) scale(${1 - i / COUNT})`;
      d.el.style.opacity = mx < 0 ? "0" : String((1 - i / COUNT) * 0.6);
    });
    requestAnimationFrame(loop);
  })();
}

/* ------------------------------------------------------------- reveal */
function decode(el) {
  const final = el.dataset.final || (el.dataset.final = el.textContent);
  if (reduce) { el.textContent = final; return; }
  const glyphs = "01▓▒░#*+·";
  let frame = 0;
  const id = setInterval(() => {
    frame++;
    const settled = Math.floor((frame / 20) * final.length * 1.3);
    let out = "";
    for (let i = 0; i < final.length; i++) {
      out += (i < settled || final[i] === " ") ? final[i] : glyphs[(Math.random() * glyphs.length) | 0];
    }
    el.textContent = out;
    if (settled >= final.length) {
      clearInterval(id);
      el.textContent = final;
    }
  }, 40);
}

function initReveal() {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add("is-in");
      if (e.target.matches("[data-decode]")) decode(e.target);
      e.target.querySelectorAll?.("[data-decode]").forEach(decode);
      io.unobserve(e.target);
    });
  }, { threshold: 0.1, rootMargin: "0px 0px -8% 0px" });
  document.querySelectorAll("[data-reveal]").forEach((el) => io.observe(el));
}

/* ------------------------------------------------------------- tilt */
function initTilt() {
  if (!fine || reduce) return;
  document.querySelectorAll(".glass-card, .avatar").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      const rx = (y / r.height - 0.5) * -9;
      const ry = (x / r.width - 0.5) * 9;
      card.style.transform = `perspective(1000px) rotateX(${rx}deg) rotateY(${ry}deg) scale3d(1.015,1.015,1.015)`;
    });
    card.addEventListener("pointerleave", () => { card.style.transform = ""; });
  });
}

/* ------------------------------------------------------------- avatar halftone */
function initAvatar() {
  const wrap = document.getElementById("avatar");
  const img = document.getElementById("avatar-img");
  const cvs = document.getElementById("avatar-dots");
  if (!wrap || !img || !cvs) return;
  const COLS = 44;
  const ctx = cvs.getContext("2d");
  let lum = null, size = 0, cell = 0;
  const p = { x: -9999, y: -9999 };

  function measure() {
    size = wrap.clientWidth;
    if (!size) return false;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cvs.width = Math.round(size * dpr);
    cvs.height = Math.round(size * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cell = size / COLS;
    return true;
  }

  function draw() {
    if (!lum || !size) return;
    ctx.clearRect(0, 0, size, size);
    for (let j = 0; j < COLS; j++) {
      for (let i = 0; i < COLS; i++) {
        const cx = (i + 0.5) * cell;
        const cy = (j + 0.5) * cell;
        const v = lum[j * COLS + i];
        let r = cell * 0.5 * Math.pow(v, 0.75);
        let ox = 0, oy = 0, red = false;
        if (p.x > -9000) {
          const dx = cx - p.x, dy = cy - p.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 5200) {
            const t = 1 - Math.sqrt(d2) / 72;
            r *= 1 + t * 0.85;
            const d = Math.sqrt(d2) || 1;
            ox = (-dx / d) * t * 2.5;
            oy = (-dy / d) * t * 2.5;
            red = t > 0.55;
          }
        }
        if (r < 0.3) continue;
        ctx.fillStyle = red ? `rgba(${RED_RGB},${0.5 + v * 0.5})` : `rgba(255,255,255,${0.3 + v * 0.7})`;
        ctx.beginPath();
        ctx.arc(cx + ox, cy + oy, r, 0, 6.2832);
        ctx.fill();
      }
    }
  }

  async function build() {
    try {
      if (img.decode) await img.decode();
      if (!img.naturalWidth || !measure()) throw new Error("no image");
      const off = document.createElement("canvas");
      off.width = COLS; off.height = COLS;
      const o = off.getContext("2d", { willReadFrequently: true });
      const s = Math.min(img.naturalWidth, img.naturalHeight);
      o.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, COLS, COLS);
      const data = o.getImageData(0, 0, COLS, COLS).data;
      lum = new Float32Array(COLS * COLS);
      for (let i = 0, k = 0; i < lum.length; i++, k += 4) {
        lum[i] = (0.299 * data[k] + 0.587 * data[k + 1] + 0.114 * data[k + 2]) / 255;
      }
      wrap.classList.add("is-halftone");
      draw();
    } catch (e) {
      /* canvas fallback: plain image stays */
    }
  }

  if (fine && !reduce) {
    wrap.addEventListener("pointermove", (e) => {
      const r = wrap.getBoundingClientRect();
      p.x = e.clientX - r.left;
      p.y = e.clientY - r.top;
      draw();
    }, { passive: true });
    wrap.addEventListener("pointerleave", () => { p.x = -9999; draw(); });
  }
  window.addEventListener("resize", () => { if (lum && measure()) draw(); }, { passive: true });
  build();
}

/* ------------------------------------------------------------- chrome sync */
function initChrome() {
  const rail = document.getElementById("rail");
  const mp = document.getElementById("mini-player");
  const onScroll = () => {
    if (rail) rail.classList.toggle("is-on", window.scrollY > 120);
    if (mp && !mp.hidden) mp.classList.toggle("is-on", window.scrollY > 520);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

/* ------------------------------------------------------------- terminal fx */
export function dotBurst(canvas, text) {
  return new Promise((resolve) => {
    if (!canvas || reduce) { resolve(); return; }
    const ctx = canvas.getContext("2d");
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const off = document.createElement("canvas");
    off.width = Math.max(1, Math.round(w));
    off.height = Math.max(1, Math.round(h));
    const o = off.getContext("2d", { willReadFrequently: true });
    let size = Math.min(140, Math.round(w * 0.2));
    o.font = `700 ${size}px Doto, monospace`;
    while (o.measureText(text).width > w * 0.86 && size > 14) {
      size -= 4;
      o.font = `700 ${size}px Doto, monospace`;
    }
    o.textAlign = "center";
    o.textBaseline = "middle";
    o.fillStyle = "#fff";
    o.fillText(text, w / 2, h / 2);

    let img;
    try { img = o.getImageData(0, 0, off.width, off.height).data; }
    catch (e) { resolve(); return; }

    const dots = [];
    const step = 5;
    for (let y = 0; y < off.height; y += step) {
      for (let x = 0; x < off.width; x += step) {
        if (img[(y * off.width + x) * 4 + 3] > 110) {
          const dx = x - w / 2;
          const dy = y - h / 2;
          const d = Math.hypot(dx, dy) || 1;
          dots.push({
            x, y,
            vx: (dx / d) * (0.5 + Math.random() * 2.2),
            vy: (dy / d) * (0.5 + Math.random() * 2.2),
            red: Math.random() < 0.16
          });
        }
      }
    }

    canvas.classList.add("is-on");
    const t0 = performance.now();
    const DUR = 1450;
    (function frame(now) {
      const p = Math.min(1, (now - t0) / DUR);
      const e = 1 - Math.pow(1 - p, 3);
      ctx.clearRect(0, 0, w, h);
      for (const d of dots) {
        const x = d.x + d.vx * e * 125;
        const y = d.y + d.vy * e * 125 + e * e * 36;
        ctx.fillStyle = d.red ? `rgba(${RED_RGB},${1 - p})` : `rgba(255,255,255,${(1 - p) * 0.85})`;
        ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
      }
      if (p < 1) requestAnimationFrame(frame);
      else {
        ctx.clearRect(0, 0, w, h);
        canvas.classList.remove("is-on");
        resolve();
      }
    })(t0);
  });
}

/* ------------------------------------------------------------- snow (subtle, background only) */
function initSnow() {
  const cvs = document.getElementById("snow");
  if (!cvs) return;
  const ctx = cvs.getContext("2d");
  let w = 0, h = 0, flakes = [];

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    w = window.innerWidth; h = window.innerHeight;
    cvs.width = Math.round(w * dpr); cvs.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // fewer, smaller, more transparent flakes
    flakes = Array.from({ length: 38 }, (_, i) => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 0.7 + Math.random() * 1.6,       // max 2.3px — no big blobs
      v: 0.22 + Math.random() * 0.42,      // slow
      o: 0.07 + Math.random() * 0.18,      // barely visible
      drift: (Math.random() - 0.5) * 0.18
    }));
  }

  let t = 0;
  function draw() {
    t += 0.004;
    ctx.clearRect(0, 0, w, h);
    for (const f of flakes) {
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${f.o})`;
      ctx.fill();
      f.y += f.v;
      f.x += f.drift + Math.sin(t + f.y * 0.012) * 0.18;
      if (f.y > h + 8) { f.y = -8; f.x = Math.random() * w; }
      if (f.x < -8) f.x = w + 8;
      if (f.x > w + 8) f.x = -8;
    }
    requestAnimationFrame(draw);
  }
  window.addEventListener("resize", resize, { passive: true });
  resize();
  if (!reduce) draw();
}

/* ------------------------------------------------------------- fir tree (fixed: no glow bleed, proper triangle) */
function initTree() {
  const cvs = document.getElementById("fir-canvas");
  if (!cvs) return;
  const ctx = cvs.getContext("2d");
  let points = [];
  let starPower = 0;
  let igniteBusy = false;
  let holdTimer = 0;
  let rafId = 0;

  /* Build a proper triangle grid: row i spans from apex to base */
  function buildPoints(sw, sh) {
    points = [];
    const ROWS = 14;
    const TOP_Y  = 28;              // y of apex
    const BOT_Y  = sh - 30;         // y of base
    const APEX_X = sw / 2;
    const BASE_HALF = sw * 0.44;    // half-width at the bottom row

    for (let i = 0; i < ROWS; i++) {
      const t = i / (ROWS - 1);     // 0 at top, 1 at bottom
      const y = TOP_Y + t * (BOT_Y - TOP_Y);
      const halfW = t * BASE_HALF;  // 0 at top → BASE_HALF at bottom
      const count = Math.max(1, Math.round(1 + t * 18)); // 1 → 19 dots
      for (let j = 0; j < count; j++) {
        const x = count === 1
          ? APEX_X
          : APEX_X - halfW + (j / (count - 1)) * halfW * 2;
        points.push({ x, y,
          lit: false,
          glow: 0,
          // alternate red / white bulbs
          col: (j + i) % 3 === 0 ? "#d71921" : "#ffffff"
        });
      }
    }
  }

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const sw = Math.max(1, cvs.offsetWidth);
    const sh = Math.max(1, cvs.offsetHeight);
    cvs.width  = Math.round(sw * dpr);
    cvs.height = Math.round(sh * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildPoints(sw, sh);
  }

  async function igniteSequence() {
    if (igniteBusy) return;
    igniteBusy = true;
    starPower = 0;
    // extinguish first
    points.forEach(p => { p.lit = false; p.glow = 0; });
    // top-to-bottom, row by row with delay
    const sorted = [...points].sort((a, b) => a.y - b.y);
    for (const p of sorted) {
      p.lit = true;
      await new Promise(r => setTimeout(r, reduce ? 4 : 18));
    }
    igniteBusy = false;
  }

  function decay() {
    let litCount = 0;
    for (const p of points) {
      const target = p.lit ? 1 : 0;
      p.glow += (target - p.glow) * 0.09;
      if (!p.lit && p.glow < 0.015) p.glow = 0;
      if (p.lit) litCount++;
    }
    const full = litCount > points.length * 0.7;
    starPower += ((full ? 1 : 0) - starPower) * 0.04;
  }

  function draw() {
    const sw = cvs.offsetWidth;
    const sh = cvs.offsetHeight;
    if (!sw || !sh) { rafId = requestAnimationFrame(draw); return; }
    ctx.clearRect(0, 0, sw, sh);
    decay();

    // ---- green body (triangle shape, dim) ----
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(sw / 2, 20);
    ctx.lineTo(sw * 0.06, sh - 28);
    ctx.lineTo(sw * 0.94, sh - 28);
    ctx.closePath();
    ctx.fillStyle = "rgba(30,55,30,0.55)";
    ctx.fill();
    ctx.restore();

    // ---- dot lights ----
    // Batch: draw dim dots first without shadow
    for (const p of points) {
      if (p.glow > 0.01) continue; // lit dots drawn separately
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.5, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,0.14)";
      ctx.fill();
    }

    // Lit dots — with shadow. Reset once per batch not per dot
    // We use a single offscreen pass per color to avoid per-dot shadow cost
    const litRed   = points.filter(p => p.glow > 0.01 && p.col === "#d71921");
    const litWhite = points.filter(p => p.glow > 0.01 && p.col !== "#d71921");

    function drawLitGroup(list, color) {
      if (!list.length) return;
      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur  = 8;
      ctx.fillStyle   = color;
      for (const p of list) {
        const r = 1.4 + p.glow * 1.6;
        ctx.globalAlpha = 0.35 + p.glow * 0.65;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    drawLitGroup(litRed,   "#d71921");
    drawLitGroup(litWhite, "#ffffff");

    // ---- trunk ----
    ctx.fillStyle = "rgba(100,60,30,0.6)";
    ctx.fillRect(sw / 2 - 5, sh - 29, 10, 20);

    // ---- star (only if starPower > 0.1) ----
    if (starPower > 0.1) {
      const alpha = Math.min(1, starPower * 1.4);
      const s = (4 + starPower * 5) * alpha;
      ctx.save();
      ctx.translate(sw / 2, 16);
      ctx.rotate(performance.now() * 0.0006);
      ctx.shadowColor = "#d71921";
      ctx.shadowBlur  = 20 * alpha;
      ctx.globalAlpha = alpha;
      ctx.fillStyle   = "#ffcc44";
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const ang = (Math.PI / 5) * i - Math.PI / 2;
        const rad = i % 2 === 0 ? s : s * 0.42;
        const x = Math.cos(ang) * rad;
        const y = Math.sin(ang) * rad;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    rafId = requestAnimationFrame(draw);
  }

  function randomSpark() {
    if (igniteBusy) return;
    const off = points.filter(p => !p.lit);
    const count = Math.min(8, Math.max(4, Math.floor(off.length * 0.12)));
    off.sort(() => Math.random() - 0.5).slice(0, count)
       .forEach((p, i) => setTimeout(() => { p.lit = true; }, i * 35));
  }

  /* ---- events ---- */
  cvs.addEventListener("click", randomSpark);

  cvs.addEventListener("pointerdown", () => {
    clearTimeout(holdTimer);
    holdTimer = setTimeout(async () => {
      await igniteSequence();
      starPower = 1;
      toast("Merry Christmas! 🎄");
    }, 650);
  });
  ["pointerup","pointercancel","pointerleave"].forEach(ev =>
    cvs.addEventListener(ev, () => clearTimeout(holdTimer)));

  document.getElementById("tree-toggle")?.addEventListener("click", igniteSequence);

  window.addEventListener("resize", () => {
    resize();
  }, { passive: true });

  resize();
  if (!reduce) draw();
}

export function initMotion() {
  initGrid();
  initSnow();
  initTree();
  initSpot();
  initTrail();
  initTilt();
  initReveal();
  initAvatar();
  initChrome();
  window.__READY__ = true;
}
