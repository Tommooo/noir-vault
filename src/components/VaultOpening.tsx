"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import styles from "./VaultOpening.module.css";

const FRAME_COUNT = 81;
const FRAME_W = 576;
const FRAME_H = 1024;
const SHEET_COLS = 3;
const SHEET_ROWS = 3;
const FRAMES_PER_SHEET = SHEET_COLS * SHEET_ROWS;
const SHEET_COUNT = 9;
const POSTER_SRC = "/images/v13/frame-000.webp";
const sheetSrc = (s: number) => `/images/v13/sheet-${s}.webp`;

type DecodedImage = ImageBitmap | HTMLImageElement;

function clamp(value: number) {
  return Math.max(0, Math.min(1, value));
}

function smooth(progress: number, start: number, end: number) {
  const t = clamp((progress - start) / (end - start));
  return t * t * (3 - 2 * t);
}

async function decodeUrl(url: string, signal: AbortSignal): Promise<DecodedImage | undefined> {
  if (typeof createImageBitmap === "function") {
    try {
      const res = await fetch(url, { signal });
      if (!res.ok) return undefined;
      const blob = await res.blob();
      if (signal.aborted) return undefined;
      return await createImageBitmap(blob);
    } catch {
      if (signal.aborted) return undefined;
    }
  }
  const img = new Image();
  img.decoding = "async";
  img.src = url;
  try {
    await img.decode();
    return signal.aborted ? undefined : img;
  } catch {
    return undefined;
  }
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

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      scene.hidden = true;
      hero.inert = false;
      hero.style.transform = "";
      hero.style.opacity = "";
      return;
    }

    const sheets: (DecodedImage | undefined)[] = new Array(SHEET_COUNT);
    let poster: DecodedImage | undefined;
    let disposed = false;
    let isTouch = window.matchMedia("(pointer: coarse)").matches;
    let lastWidth = 0;
    let distance = 1;
    let runwayTop = 0;
    let frame = 0;
    let target = 0;
    let shown = 0;
    let drawnKey = "";
    let lastTime = 0;
    let journey: { from: number; to: number; start: number; duration: number } | undefined;

    const events = new AbortController();
    const { signal } = events;

    // Consume <link rel="preload" as="image"> for frame-000 with zero duplicate HTTP request.
    {
      const img = new Image();
      img.decoding = "async";
      img.src = POSTER_SRC;
      void img.decode().then(() => {
        if (disposed) return;
        poster = img;
        schedule();
      }).catch(() => {});
    }

    for (let s = 0; s < SHEET_COUNT; s++) {
      void decodeUrl(sheetSrc(s), signal).then((decoded) => {
        if (disposed || !decoded) return;
        sheets[s] = decoded;
        schedule();
      });
    }

    function nearestLoadedFrame(index: number): { sheet: DecodedImage; cell: number; frameIndex: number } | null {
      const targetSheet = Math.floor(index / FRAMES_PER_SHEET);
      if (sheets[targetSheet]) {
        return { sheet: sheets[targetSheet]!, cell: index % FRAMES_PER_SHEET, frameIndex: index };
      }
      for (let d = 1; d < SHEET_COUNT; d++) {
        if (targetSheet - d >= 0 && sheets[targetSheet - d]) {
          const s = targetSheet - d;
          return { sheet: sheets[s]!, cell: FRAMES_PER_SHEET - 1, frameIndex: s * FRAMES_PER_SHEET + FRAMES_PER_SHEET - 1 };
        }
        if (targetSheet + d < SHEET_COUNT && sheets[targetSheet + d]) {
          const s = targetSheet + d;
          return { sheet: sheets[s]!, cell: 0, frameIndex: s * FRAMES_PER_SHEET };
        }
      }
      return null;
    }

    function resizeBackingStore() {
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const w = Math.max(1, Math.round(view.clientWidth * dpr));
      const h = Math.max(1, Math.round(view.clientHeight * dpr));
      if (view.width !== w || view.height !== h) {
        view.width = w;
        view.height = h;
      }
      drawnKey = "";
    }

    function draw(index: number) {
      const cw = view.width;
      const ch = view.height;
      if (cw <= 0 || ch <= 0) return;

      const scale = Math.min(cw / FRAME_W, ch / FRAME_H);
      const dw = FRAME_W * scale;
      const dh = FRAME_H * scale;
      const dx = (cw - dw) / 2;
      const dy = (ch - dh) / 2;

      const hit = nearestLoadedFrame(index);
      if (hit) {
        const key = `s:${hit.frameIndex}`;
        if (key === drawnKey) return;
        const col = hit.cell % SHEET_COLS;
        const row = Math.floor(hit.cell / SHEET_COLS);
        ctx.fillStyle = "#000000";
        ctx.fillRect(0, 0, cw, ch);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(hit.sheet, col * FRAME_W, row * FRAME_H, FRAME_W, FRAME_H, dx, dy, dw, dh);
        drawnKey = key;
        view.dataset.frame = String(hit.frameIndex);
        return;
      }

      if (poster && drawnKey !== "poster") {
        ctx.fillStyle = "#000000";
        ctx.fillRect(0, 0, cw, ch);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(poster, 0, 0, FRAME_W, FRAME_H, dx, dy, dw, dh);
        drawnKey = "poster";
        view.dataset.frame = "0";
      }
    }

    function apply(progress: number) {
      const done = progress >= 1;
      if (scene.hidden !== done) scene.hidden = done;
      const covered = progress < 0.9;
      if (hero.inert !== covered) hero.inert = covered;
      if (done) {
        hero.style.transform = "";
        hero.style.opacity = "";
        scene.style.opacity = "0";
        return;
      }
      // Seamless zero-jump cross-dissolve: vault fades 0.76..0.96 while framed poster rises 0.76..0.98.
      const unveil = smooth(progress, 0.76, 0.98);
      if (progress < 0.76) {
        hero.style.transform = "translate3d(0, 28px, 0) scale(0.95)";
        hero.style.opacity = "0";
      } else {
        const lift = (1 - unveil) * 28;
        const sc = 0.95 + 0.05 * unveil;
        hero.style.transform = `translate3d(0, ${lift.toFixed(2)}px, 0) scale(${sc.toFixed(4)})`;
        hero.style.opacity = String(unveil);
      }
      button.style.opacity = String(1 - smooth(progress, 0, 0.1));
      if (button.inert !== progress >= 0.1) button.inert = progress >= 0.1;
      scene.style.opacity = String(1 - smooth(progress, 0.76, 0.96));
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

      if (isTouch && !journey) {
        // 1:1 mechanically locked to the user's thumb on iPhone / touch devices — zero input lag.
        shown = target;
      } else {
        // Snappy 0.38 damping on desktop mouse wheel.
        const k = 1 - Math.pow(1 - 0.38, dt / 16.7);
        shown += (target - shown) * k;
        if (Math.abs(target - shown) < 0.0006) shown = target;
      }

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

    function onTouchStart() {
      isTouch = true;
      journey = undefined;
    }

    function unlock() {
      journey = { from: window.scrollY, to: runwayTop + distance, start: performance.now(), duration: 1800 };
      schedule();
    }

    function cancelJourney() {
      journey = undefined;
    }

    function measure(force = false) {
      const w = window.innerWidth;
      // Ignore minor innerHeight changes from iOS Safari's collapsible URL bar so the canvas never clears or jumps mid-scroll.
      if (!force && lastWidth > 0 && Math.abs(w - lastWidth) <= 1) return;
      lastWidth = w;
      runwayTop = track.getBoundingClientRect().top + window.scrollY;
      const stageHeight = scene.offsetHeight || window.innerHeight;
      distance = Math.max(1, track.offsetHeight - stageHeight);
      resizeBackingStore();
      shown = measureProgress();
      schedule();
    }

    measure(true);
    const onResize = () => measure(false);
    const options = { passive: true, signal };
    button.addEventListener("click", unlock, options);
    window.addEventListener("touchstart", onTouchStart, options);
    for (const event of ["wheel", "pointerdown", "keydown"]) {
      window.addEventListener(event, cancelJourney, options);
    }
    window.addEventListener("scroll", onScroll, options);
    window.addEventListener("pageshow", onScroll, options);
    window.addEventListener("resize", onResize, options);
    window.addEventListener("orientationchange", () => measure(true), options);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      events.abort();
      if (poster && "close" in poster) poster.close();
      for (const s of sheets) if (s && "close" in s) s.close();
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
