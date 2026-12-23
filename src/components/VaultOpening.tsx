"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import styles from "./VaultOpening.module.css";

const FRAME_COUNT = 90;
const FRAME_W = 720;
const FRAME_H = 1280;
const frameSrc = (i: number) => `/images/v11/frame-${String(i).padStart(3, "0")}.webp`;

type Frame = ImageBitmap | HTMLImageElement;

function clamp(value: number) {
  return Math.max(0, Math.min(1, value));
}

function smooth(progress: number, start: number, end: number) {
  const t = clamp((progress - start) / (end - start));
  return t * t * (3 - 2 * t);
}

export default function VaultOpening({ children }: { children: ReactNode }) {
  const runway = useRef<HTMLDivElement>(null);
  const curtain = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const product = useRef<HTMLDivElement>(null);
  const cue = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    const track = runway.current!;
    const scene = curtain.current!;
    const view = canvas.current!;
    const hero = product.current!;
    const button = cue.current!;
    const ctx = view.getContext("2d", { alpha: false })!;

    const frames: (Frame | undefined)[] = new Array(FRAME_COUNT);
    let disposed = false;
    let distance = 1;
    let runwayTop = 0;
    let frame = 0;
    let target = 0; // scroll progress 0..1
    let shown = 0; // damped progress actually painted
    let drawnIndex = -1;
    let lastTime = 0;
    let journey: { from: number; to: number; start: number; duration: number } | undefined;

    // ---------- frame loading ----------
    async function load(i: number) {
      if (frames[i] || disposed) return;
      const img = new Image();
      img.decoding = "async";
      img.src = frameSrc(i);
      try {
        if (typeof createImageBitmap === "function") {
          frames[i] = await createImageBitmap(img);
        } else {
          await img.decode();
          frames[i] = img;
        }
      } catch {
        try {
          await img.decode();
          frames[i] = img;
        } catch {
          return;
        }
      }
      if (!disposed) schedule();
    }

    async function preloadAll() {
      await load(0);
      // Progressive batches, in playback order, a few at a time.
      const batch = 6;
      for (let start = 1; start < FRAME_COUNT && !disposed; start += batch) {
        const jobs: Promise<void>[] = [];
        for (let i = start; i < Math.min(FRAME_COUNT, start + batch); i++) jobs.push(load(i));
        await Promise.all(jobs);
      }
    }

    function nearestLoaded(i: number) {
      if (frames[i]) return i;
      for (let d = 1; d < FRAME_COUNT; d++) {
        if (i - d >= 0 && frames[i - d]) return i - d;
        if (i + d < FRAME_COUNT && frames[i + d]) return i + d;
      }
      return -1;
    }

    // ---------- drawing ----------
    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const w = Math.round(view.clientWidth * dpr);
      const h = Math.round(view.clientHeight * dpr);
      if (view.width !== w || view.height !== h) {
        view.width = w;
        view.height = h;
      }
      drawnIndex = -1;
    }

    function draw(index: number) {
      const pick = nearestLoaded(index);
      if (pick < 0 || pick === drawnIndex) return;
      const src = frames[pick]!;
      const cw = view.width;
      const ch = view.height;
      // object-fit: contain, centered
      const scale = Math.min(cw / FRAME_W, ch / FRAME_H);
      const dw = FRAME_W * scale;
      const dh = FRAME_H * scale;
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, cw, ch);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(src, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
      drawnIndex = pick;
      view.dataset.frame = String(pick);
    }

    function apply(progress: number) {
      const done = progress >= 1;
      if (scene.hidden !== done) scene.hidden = done;
      const covered = progress < 0.94;
      if (hero.inert !== covered) hero.inert = covered;
      if (done) {
        hero.style.transform = "";
        return;
      }
      // The product sits in normal flow under the sticky stage; no scroll compensation needed.
      hero.style.transform = "";
      button.style.opacity = String(1 - smooth(progress, 0, 0.1));
      if (button.inert !== progress >= 0.1) button.inert = progress >= 0.1;
      scene.style.opacity = String(1 - smooth(progress, 0.9, 1));
      draw(Math.round(progress * (FRAME_COUNT - 1)));
    }

    function measureProgress() {
      const y = window.scrollY - runwayTop;
      return y >= distance - 1 ? 1 : clamp(y / distance);
    }

    function paint(now: number) {
      frame = 0;
      if (journey) {
        const t = clamp((now - journey.start) / journey.duration);
        const y = journey.from + (journey.to - journey.from) * smooth(t, 0, 1);
        window.scrollTo({ top: y, behavior: "instant" });
        if (t >= 1) journey = undefined;
      }
      target = measureProgress();
      const dt = lastTime ? Math.min(64, now - lastTime) : 16.7;
      lastTime = now;
      // Exponential damping for silky touch scrolling; snaps when essentially settled.
      const k = 1 - Math.pow(1 - 0.28, dt / 16.7);
      shown += (target - shown) * k;
      if (Math.abs(target - shown) < 0.0008) shown = target;
      apply(shown);
      if (shown !== target || journey) schedule();
      else lastTime = 0;
    }

    function schedule() {
      if (!frame && !disposed) frame = requestAnimationFrame(paint);
    }

    function onScroll() {
      schedule();
    }

    function unlock() {
      journey = { from: window.scrollY, to: runwayTop + distance, start: performance.now(), duration: 2600 };
      schedule();
    }

    function cancelJourney() {
      journey = undefined;
    }

    function measure() {
      runwayTop = track.getBoundingClientRect().top + window.scrollY;
      // Sticky stage: the scrub distance is the runway minus one viewport.
      // The stage is display:none once hidden, so measure the viewport, not the stage.
      distance = Math.max(1, track.offsetHeight - window.innerHeight);
      resize();
      shown = measureProgress();
      schedule();
    }

    measure();
    preloadAll();
    const observer = new ResizeObserver(measure);
    observer.observe(track);
        const events = new AbortController();
    const options = { passive: true, signal: events.signal };
    button.addEventListener("click", unlock, options);
    for (const event of ["wheel", "touchstart", "pointerdown", "keydown"]) {
      window.addEventListener(event, cancelJourney, options);
    }
    window.addEventListener("scroll", onScroll, options);
    window.addEventListener("pageshow", onScroll, options);
    window.addEventListener("resize", measure, options);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      events.abort();
      for (const f of frames) if (f && "close" in f) f.close();
    };
  }, []);

  return (
    <>
      <div id="vault-opening" className={styles.runway} ref={runway}>
        <div className={styles.curtain} ref={curtain} data-testid="vault-curtain">
          <canvas
            ref={canvas}
            className={styles.canvas}
            data-testid="vault-canvas"
            role="img"
            aria-label="Noir Vault door opening as you scroll"
          />
          <button ref={cue} type="button" className={styles.cue}>
            Scroll to unlock
            <svg width="20" height="10" viewBox="0 0 20 10" fill="none" aria-hidden="true">
              <path d="M1 1L10 8L19 1" stroke="currentColor" strokeWidth="1.25" />
            </svg>
          </button>
        </div>
      </div>
      <div id="product">
        <div className={styles.product} ref={product}>
          {children}
        </div>
      </div>
    </>
  );
}
