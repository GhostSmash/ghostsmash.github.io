/* ==========================================================================
   js/games.js — footer phrase + secret S pixel animation
   ========================================================================== */
import { toast } from "./motion.js";

const $ = (id) => document.getElementById(id);
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ------------------------------------------------------------------ S pixel map
   7-row × 5-col bitmap of the letter S */
const S_MAP = [
  [0,1,1,1,0],
  [1,0,0,0,1],
  [1,0,0,0,0],
  [0,1,1,1,0],
  [0,0,0,0,1],
  [1,0,0,0,1],
  [0,1,1,1,0],
];

/* ------------------------------------------------------------------ S animation */
function runSAnimation(canvas) {
  return new Promise(resolve => {
    if (!canvas || reduce) {
      resolve();
      return;
    }

    const ctx = canvas.getContext("2d");
    const W = canvas.width  = window.innerWidth;
    const H = canvas.height = window.innerHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width  = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    canvas.classList.add("is-on");

    // pixel size scales to screen
    const CELL = Math.round(Math.min(W, H) * 0.072);
    const COLS = S_MAP[0].length;
    const ROWS = S_MAP.length;
    const gridW = COLS * CELL;
    const gridH = ROWS * CELL;
    const startX = (W - gridW) / 2;
    const startY = (H - gridH) / 2;

    // Collect active pixel positions
    const pixels = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (S_MAP[r][c]) {
          pixels.push({
            tx: startX + c * CELL,   // target x
            ty: startY + r * CELL,   // target y
            x: W * Math.random(),    // start scattered
            y: H * Math.random(),
            alpha: 0,
            delay: (r * COLS + c) * 28  // stagger top-to-bottom
          });
        }
      }
    }

    const t0 = performance.now();
    const ASSEMBLE_DUR = 900;    // ms to fly into place
    const HOLD_DUR     = 1100;   // ms to hold
    const SHATTER_DUR  = 700;    // ms to explode
    const TOTAL        = ASSEMBLE_DUR + HOLD_DUR + SHATTER_DUR;

    // scatter velocity for shatter phase
    pixels.forEach(p => {
      p.vx = (Math.random() - 0.5) * W * 1.2;
      p.vy = (Math.random() - 0.4) * H * 1.0;
    });

    function easeOut(t) { return 1 - Math.pow(1 - t, 3); }

    function frame(now) {
      const elapsed = now - t0;
      const phase = elapsed < ASSEMBLE_DUR ? "assemble"
                  : elapsed < ASSEMBLE_DUR + HOLD_DUR ? "hold"
                  : "shatter";

      // Dark overlay
      const overlayAlpha = phase === "shatter"
        ? Math.max(0, 1 - (elapsed - ASSEMBLE_DUR - HOLD_DUR) / SHATTER_DUR) * 0.92
        : Math.min(0.92, elapsed / 300);
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = `rgba(0,0,0,${overlayAlpha})`;
      ctx.fillRect(0, 0, W, H);

      for (const p of pixels) {
        const localT = Math.max(0, elapsed - p.delay) / ASSEMBLE_DUR;

        let x, y, alpha;
        if (phase === "assemble" || phase === "hold") {
          const t = Math.min(1, easeOut(localT));
          x = p.x + (p.tx - p.x) * t;
          y = p.y + (p.ty - p.y) * t;
          alpha = t;
        } else {
          const t = (elapsed - ASSEMBLE_DUR - HOLD_DUR) / SHATTER_DUR;
          const te = easeOut(Math.min(1, t));
          x = p.tx + p.vx * te;
          y = p.ty + p.vy * te;
          alpha = 1 - te;
        }

        if (alpha <= 0) continue;
        const glow = phase === "hold" ? 1 : alpha;

        // Red glow
        ctx.save();
        ctx.shadowBlur  = 18 * glow;
        ctx.shadowColor = "#d71921";
        ctx.fillStyle   = `rgba(215,25,33,${alpha * 0.9})`;
        ctx.fillRect(Math.round(x), Math.round(y), CELL - 2, CELL - 2);
        // bright inner
        ctx.shadowBlur = 0;
        ctx.fillStyle  = `rgba(255,200,200,${alpha * 0.5})`;
        const pad = Math.round(CELL * 0.18);
        ctx.fillRect(Math.round(x) + pad, Math.round(y) + pad, CELL - 2 - pad*2, CELL - 2 - pad*2);
        ctx.restore();
      }

      if (elapsed < TOTAL) {
        requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, W, H);
        canvas.classList.remove("is-on");
        resolve();
      }
    }

    requestAnimationFrame(frame);
  });
}

/* ------------------------------------------------------------------ scroll to top with fade */
function scrollToTopFancy() {
  const page = document.getElementById("page");
  if (!page || reduce) {
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }
  // Fade page out
  page.style.transition = "opacity 480ms ease, transform 480ms ease";
  page.style.opacity    = "0";
  page.style.transform  = "translateY(-20px)";

  setTimeout(() => {
    window.scrollTo({ top: 0 });
    setTimeout(() => {
      page.style.opacity   = "1";
      page.style.transform = "translateY(0)";
      setTimeout(() => {
        page.style.transition = "";
        page.style.opacity    = "";
        page.style.transform  = "";
      }, 500);
    }, 60);
  }, 440);
}

/* ------------------------------------------------------------------ init */
export function initGames() {
  const btn = $("foot-phrase");
  const canvas = $("s-canvas");
  if (!btn) return;

  let running = false;
  btn.addEventListener("click", async () => {
    if (running) return;
    running = true;
    await runSAnimation(canvas);
    scrollToTopFancy();
    running = false;
  });
}
