"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import {
  VAULT_FRAME_COUNT,
  VAULT_FRAME_H,
  VAULT_FRAME_W,
  VAULT_FRAMES_PER_SHEET,
  VAULT_POSTER_SRC,
  VAULT_SHEET_COLS,
  VAULT_SHEET_COUNT,
  smoothstep,
  vaultApertureScale,
  vaultCopyReveal,
  vaultCurtainOpacity,
  vaultFrameIndex,
  vaultPrintReveal,
  vaultProgress,
  vaultSheetIndex,
  vaultSheetSrc,
} from "@/lib/vault";
import styles from "./VaultOpening.module.css";

type DecodedImage = ImageBitmap | HTMLImageElement;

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

function closeDecoded(image: DecodedImage | undefined) {
  if (image && "close" in image) image.close();
}

export default function VaultOpening({ children }: { children: ReactNode }) {
  const runway = useRef<HTMLDivElement>(null);
  const curtain = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const product = useRef<HTMLDivElement>(null);
  const cue = useRef<HTMLButtonElement>(null);
  const vignette = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const track = runway.current;
    const scene = curtain.current;
    const view = canvas.current;
    const hero = product.current;
    const button = cue.current;
    const veil = vignette.current;
    if (!track || !scene || !view || !hero || !button || !veil) return;

    const stage = track;
    const curtainEl = scene;
    const canvasEl = view;
    const productEl = hero;
    const cueEl = button;
    const veilEl = veil;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const root = document.documentElement;
    if (reducedMotion) {
      root.dataset.vault = "done";
      root.style.setProperty("--vault-copy", "1");
      curtainEl.hidden = true;
      productEl.inert = false;
      productEl.style.transform = "";
      productEl.style.opacity = "";
      return () => {
        delete root.dataset.vault;
        root.style.removeProperty("--vault-copy");
      };
    }

    const context = canvasEl.getContext("2d", { alpha: true });
    if (!context) return;
    const ctx = context;

    const sheets: (DecodedImage | undefined)[] = new Array(VAULT_SHEET_COUNT);
    const pending = new Set<number>();
    let poster: DecodedImage | undefined;
    let disposed = false;
    let lastWidth = 0;
    let distance = 1;
    let runwayTop = 0;
    let frame = 0;
    let drawnKey = "";

    const events = new AbortController();
    const { signal } = events;

    {
      const img = new Image();
      img.decoding = "async";
      img.src = VAULT_POSTER_SRC;
      void img.decode().then(() => {
        if (disposed) return;
        poster = img;
        schedule();
      }).catch(() => {});
    }

    function keepSheets(center: number) {
      const wanted = new Set([center - 1, center, center + 1].filter((s) => s >= 0 && s < VAULT_SHEET_COUNT));
      for (const sheet of wanted) loadSheet(sheet);
      for (let s = 0; s < VAULT_SHEET_COUNT; s += 1) {
        if (!wanted.has(s) && sheets[s]) {
          closeDecoded(sheets[s]);
          sheets[s] = undefined;
        }
      }
    }

    function loadSheet(sheet: number) {
      if (sheets[sheet] || pending.has(sheet) || disposed) return;
      pending.add(sheet);
      void decodeUrl(vaultSheetSrc(sheet), signal).then((decoded) => {
        pending.delete(sheet);
        if (disposed || !decoded) return;
        sheets[sheet] = decoded;
        schedule();
      });
    }

    function nearestLoadedFrame(index: number): { sheet: DecodedImage; cell: number; frameIndex: number } | null {
      const targetSheet = vaultSheetIndex(index);
      if (sheets[targetSheet]) {
        return { sheet: sheets[targetSheet]!, cell: index % VAULT_FRAMES_PER_SHEET, frameIndex: index };
      }
      for (let d = 1; d < VAULT_SHEET_COUNT; d += 1) {
        if (targetSheet - d >= 0 && sheets[targetSheet - d]) {
          const s = targetSheet - d;
          return {
            sheet: sheets[s]!,
            cell: VAULT_FRAMES_PER_SHEET - 1,
            frameIndex: s * VAULT_FRAMES_PER_SHEET + VAULT_FRAMES_PER_SHEET - 1,
          };
        }
        if (targetSheet + d < VAULT_SHEET_COUNT && sheets[targetSheet + d]) {
          const s = targetSheet + d;
          return { sheet: sheets[s]!, cell: 0, frameIndex: s * VAULT_FRAMES_PER_SHEET };
        }
      }
      return null;
    }

    function resizeBackingStore() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(canvasEl.clientWidth * dpr));
      const h = Math.max(1, Math.round(canvasEl.clientHeight * dpr));
      if (canvasEl.width !== w || canvasEl.height !== h) {
        canvasEl.width = w;
        canvasEl.height = h;
      }
      drawnKey = "";
    }

    function draw(index: number) {
      const cw = canvasEl.width;
      const ch = canvasEl.height;
      if (cw <= 0 || ch <= 0) return;

      const landscape = cw > ch;
      const cover = !landscape && cw / ch > VAULT_FRAME_W / VAULT_FRAME_H;
      const scale = cover
        ? Math.max(cw / VAULT_FRAME_W, ch / VAULT_FRAME_H)
        : Math.min(cw / VAULT_FRAME_W, ch / VAULT_FRAME_H);
      const dw = VAULT_FRAME_W * scale;
      const dh = VAULT_FRAME_H * scale;
      const dx = (cw - dw) / 2;
      const dy = (ch - dh) / 2;

      const featherContainEdges = () => {
        if (!landscape || dw >= cw - 1) return;
        const feather = Math.max(28, Math.round(dw * 0.08));
        const left = ctx.createLinearGradient(dx, 0, dx + feather, 0);
        left.addColorStop(0, "#0B0B0C");
        left.addColorStop(1, "rgb(11 11 12 / 0)");
        ctx.fillStyle = left;
        ctx.fillRect(dx, dy, feather, dh);
        const right = ctx.createLinearGradient(dx + dw - feather, 0, dx + dw, 0);
        right.addColorStop(0, "rgb(11 11 12 / 0)");
        right.addColorStop(1, "#0B0B0C");
        ctx.fillStyle = right;
        ctx.fillRect(dx + dw - feather, dy, feather, dh);
      };

      const hit = nearestLoadedFrame(index);
      if (hit) {
        const key = `s:${hit.frameIndex}:${cw}x${ch}`;
        if (key === drawnKey) return;
        const col = hit.cell % VAULT_SHEET_COLS;
        const row = Math.floor(hit.cell / VAULT_SHEET_COLS);
        ctx.fillStyle = "#0B0B0C";
        ctx.fillRect(0, 0, cw, ch);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(hit.sheet, col * VAULT_FRAME_W, row * VAULT_FRAME_H, VAULT_FRAME_W, VAULT_FRAME_H, dx, dy, dw, dh);
        featherContainEdges();
        drawnKey = key;
        canvasEl.dataset.frame = String(hit.frameIndex);
        canvasEl.dataset.ready = "true";
        return;
      }

      if (poster && drawnKey !== `poster:${cw}x${ch}`) {
        ctx.fillStyle = "#0B0B0C";
        ctx.fillRect(0, 0, cw, ch);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(poster, 0, 0, VAULT_FRAME_W, VAULT_FRAME_H, dx, dy, dw, dh);
        featherContainEdges();
        drawnKey = `poster:${cw}x${ch}`;
        canvasEl.dataset.frame = "0";
        canvasEl.dataset.ready = "true";
      }
    }

    function apply(progress: number) {
      const done = progress >= 1;
      root.dataset.vault = done ? "done" : "scrub";
      const aperture = vaultApertureScale(progress);
      const reveal = vaultPrintReveal(progress);
      curtainEl.style.visibility = done ? "hidden" : "visible";
      curtainEl.style.opacity = String(vaultCurtainOpacity(progress));
      root.style.setProperty("--vault-copy", vaultCopyReveal(progress).toFixed(4));
      canvasEl.style.transform = `scale(${aperture.toFixed(4)})`;
      veilEl.style.opacity = String(smoothstep(progress, 0.7, 0.96));
      const covered = progress < 0.9;
      if (productEl.inert !== covered) productEl.inert = covered;
      if (done) {
        productEl.style.transform = "";
        productEl.style.opacity = "";
      } else {
        productEl.style.transform = `translate3d(0, ${reveal.lift.toFixed(2)}px, 0) scale(${reveal.scale.toFixed(4)})`;
        productEl.style.opacity = String(reveal.opacity);
      }
      cueEl.style.opacity = String(1 - smoothstep(progress, 0, 0.08));
      if (cueEl.inert !== progress >= 0.08) cueEl.inert = progress >= 0.08;
      const index = vaultFrameIndex(progress, VAULT_FRAME_COUNT);
      keepSheets(vaultSheetIndex(index));
      draw(index);
    }

    function measureProgress() {
      return vaultProgress(window.scrollY, runwayTop, distance);
    }

    function paint() {
      frame = 0;
      apply(measureProgress());
    }

    function schedule() {
      if (!frame && !disposed) frame = requestAnimationFrame(paint);
    }

    function measure(force = false) {
      const w = window.innerWidth;
      if (!force && lastWidth > 0 && Math.abs(w - lastWidth) <= 1) return;
      lastWidth = w;
      runwayTop = stage.getBoundingClientRect().top + window.scrollY;
      const stageHeight = curtainEl.offsetHeight || window.innerHeight;
      distance = Math.max(1, stage.offsetHeight - stageHeight);
      resizeBackingStore();
      schedule();
    }

    function skipToHero() {
      window.scrollTo({ top: runwayTop + distance, behavior: "instant" });
      schedule();
    }

    function preloadRest() {
      for (let s = 1; s < VAULT_SHEET_COUNT; s += 1) {
        void fetch(vaultSheetSrc(s), { signal }).catch(() => {});
      }
    }

    measure(true);
    keepSheets(0);
    const idle = window.setTimeout(preloadRest, 280);
    const onResize = () => measure(false);
    const options = { passive: true, signal };
    cueEl.addEventListener("click", skipToHero, options);
    window.addEventListener("scroll", schedule, options);
    window.addEventListener("pageshow", schedule, options);
    window.addEventListener("resize", onResize, options);
    window.addEventListener("orientationchange", () => measure(true), options);
    return () => {
      disposed = true;
      window.clearTimeout(idle);
      cancelAnimationFrame(frame);
      events.abort();
      closeDecoded(poster);
      for (const sheet of sheets) closeDecoded(sheet);
      delete root.dataset.vault;
      root.style.removeProperty("--vault-copy");
    };
  }, []);

  return (
    <>
      <link rel="preload" as="image" href={VAULT_POSTER_SRC} fetchPriority="high" />
      <div id="vault-opening" className={styles.runway} ref={runway} data-testid="vault-opening" data-act="1">
        <div className={styles.curtain} ref={curtain} data-testid="vault-curtain">
          <img
            className={styles.poster}
            src={VAULT_POSTER_SRC}
            alt=""
            width={VAULT_FRAME_W}
            height={VAULT_FRAME_H}
            fetchPriority="high"
            decoding="sync"
            data-testid="vault-poster"
          />
          <canvas
            ref={canvas}
            className={styles.canvas}
            data-testid="vault-canvas"
            data-frame="0"
            role="img"
            aria-label="Noir Vault door opening as you scroll"
          />
          <div className={styles.vignette} ref={vignette} aria-hidden="true" />
          <button ref={cue} type="button" className={styles.cue} data-testid="vault-cue">
            Scroll
            <svg width="20" height="10" viewBox="0 0 20 10" fill="none" aria-hidden="true">
              <path d="M1 1L10 8L19 1" stroke="currentColor" strokeWidth="1.25" />
            </svg>
          </button>
        </div>
      </div>
      <div className={styles.product} ref={product} data-testid="vault-product">
        {children}
      </div>
    </>
  );
}
