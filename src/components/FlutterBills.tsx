"use client";

import { useEffect, useRef } from "react";

const SPRITE_SRC = "/images/v5/bill-100.webp";

type Plane = 0 | 1 | 2;

type Bill = {
  plane: Plane;
  side: -1 | 1;
  lane: number;
  phase: number;
  spin: number;
  rot: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  scale: number;
  alpha: number;
};

type KeepOut = { x: number; y: number; w: number; h: number };

declare global {
  interface Window {
    __NOIR_VAULT__?: {
      bills: Array<{ x: number; y: number; w: number; h: number }>;
      frameMs: number;
      progress: number;
    };
  }
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(src));
    image.src = src;
  });
}

function overlaps(bill: KeepOut, box: KeepOut, pad: number) {
  return !(
    bill.x + bill.w / 2 < box.x - pad ||
    bill.x - bill.w / 2 > box.x + box.w + pad ||
    bill.y + bill.h / 2 < box.y - pad ||
    bill.y - bill.h / 2 > box.y + box.h + pad
  );
}

export default function FlutterBills() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvasEl = canvasRef.current;
    if (!canvasEl) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = canvasEl.getContext("2d", { alpha: true, desynchronized: true });
    if (!ctx) return;
    const canvas = canvasEl;
    const context = ctx;

    let running = true;
    let frame = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let lastScroll = window.scrollY;
    let scroll = lastScroll;
    let velocity = 0;
    let smoothVelocity = 0;
    let lastTime = performance.now();
    let sprite: HTMLCanvasElement | null = null;
    let spriteRatio = 512 / 1200;
    const bills: Bill[] = [];
    const keepOuts: KeepOut[] = [];
    const stage = document.querySelector<HTMLElement>("[data-cinema-stage]");
    const track = document.querySelector<HTMLElement>("[data-cinema-track]");
    let trackTop = 0;
    let trackTravel = 1;

    const debug = {
      bills: [] as Array<{ x: number; y: number; w: number; h: number }>,
      frameMs: 0,
      progress: 0,
    };
    window.__NOIR_VAULT__ = debug;

    function viewportSize() {
      const view = window.visualViewport;
      return {
        width: Math.round(view?.width ?? window.innerWidth),
        height: Math.round(view?.height ?? window.innerHeight),
      };
    }

    function cacheTrack() {
      if (!track) {
        trackTop = 0;
        trackTravel = Math.max(1, document.documentElement.scrollHeight - height);
        return;
      }
      trackTop = track.offsetTop;
      trackTravel = Math.max(1, track.offsetHeight - height);
    }

    function cacheKeepOuts() {
      keepOuts.length = 0;
      const nodes = document.querySelectorAll<HTMLElement>("[data-keepout]");
      for (const node of nodes) {
        const rect = node.getBoundingClientRect();
        if (rect.width < 2 || rect.height < 2) continue;
        if (rect.bottom < -20 || rect.top > height + 20) continue;
        keepOuts.push({ x: rect.left, y: rect.top, w: rect.width, h: rect.height });
      }
    }

    function resize() {
      const view = viewportSize();
      dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      width = view.width;
      height = view.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = "high";
      cacheTrack();
      cacheKeepOuts();
    }

    function spawn() {
      bills.length = 0;
      const mobile = width < 760;
      const count = mobile ? 12 : 18;
      for (let i = 0; i < count; i += 1) {
        const plane = (i % 3) as Plane;
        const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
        bills.push({
          plane,
          side,
          lane: i % 4,
          phase: i * 0.73,
          spin: (i % 2 === 0 ? 1 : -1) * (0.0018 + (i % 5) * 0.00045),
          rot: (i * 0.41) % (Math.PI * 2),
          x: side < 0 ? width * 0.1 : width * 0.9,
          y: ((i * 97) % (height + 180)) - 90,
          vx: 0,
          vy: 0,
          scale: plane === 0 ? 0.62 : plane === 1 ? 0.86 : 1.08,
          alpha: plane === 0 ? 0.78 : plane === 1 ? 0.94 : 1,
        });
      }
    }

    function onScroll() {
      const next = window.scrollY;
      velocity += next - lastScroll;
      lastScroll = next;
      scroll = next;
    }

    function progressNow() {
      if (!track) return clamp(scroll / trackTravel, 0, 1);
      return clamp((scroll - trackTop) / trackTravel, 0, 1);
    }

    function applyStage(progress: number, gust: number) {
      if (!stage) return;
      const lift = Math.sin(progress * Math.PI);
      const scale = 1 - lift * 0.06 + gust * 0.01;
      const rx = (progress - 0.5) * -7;
      const ry = Math.sin(progress * Math.PI * 2) * 5;
      const py = lift * -10;
      const sheen = 0.22 + lift * 0.38;
      const sheenX = (progress - 0.5) * 46;
      const dock = 1 - smoothstep(0.86, 0.98, progress);
      stage.style.setProperty("--ps", scale.toFixed(4));
      stage.style.setProperty("--rx", rx.toFixed(3));
      stage.style.setProperty("--ry", ry.toFixed(3));
      stage.style.setProperty("--py", py.toFixed(2));
      stage.style.setProperty("--sheen", sheen.toFixed(3));
      stage.style.setProperty("--sheen-x", sheenX.toFixed(2));
      stage.style.setProperty("--dock", dock.toFixed(3));
    }

    function applyPhase() {
      const nodes = document.querySelectorAll<HTMLElement>("[data-phase]");
      for (const node of nodes) {
        const rect = node.getBoundingClientRect();
        const start = height * 0.92;
        const end = height * 0.58;
        const raw = clamp((start - rect.top) / Math.max(1, start - end), 0, 1);
        node.style.setProperty("--in", raw.toFixed(3));
      }
    }

    function targetFor(bill: Bill, progress: number, gust: number, time: number) {
      const mobile = width < 760;
      const gutter = mobile ? 22 + bill.lane * 3 : Math.min(168, width * 0.12);
      const burst = smoothstep(0.18, 0.46, progress) * (1 - smoothstep(0.7, 0.94, progress));
      const settle = smoothstep(0.78, 1, progress);
      const orbit = Math.sin(progress * Math.PI * 2 + bill.phase);
      const flutter = Math.sin(time * 0.0021 + bill.phase) * (6 + bill.lane * 2);
      const outward = burst * (mobile ? 8 : 36) + gust * (mobile ? 8 : 22);
      const xBase = bill.side < 0 ? gutter : width - gutter;
      const x =
        xBase +
        bill.side * (outward + orbit * (mobile ? 4 : 10 + bill.plane * 6) * (1 - settle * 0.55)) +
        flutter * 0.28;
      const travel = height + 160;
      const y =
        ((bill.phase * 90 + progress * travel * (0.55 + bill.plane * 0.18) + time * 0.018) % travel) -
        80 +
        Math.cos(time * 0.0016 + bill.phase) * 10;
      return { x, y };
    }

    function pushOut(bill: Bill, w: number, h: number) {
      const box = { x: bill.x, y: bill.y, w, h };
      for (const keep of keepOuts) {
        if (!overlaps(box, keep, 22)) continue;
        const keepCx = keep.x + keep.w / 2;
        const keepCy = keep.y + keep.h / 2;
        const dx = bill.x - keepCx;
        const dy = bill.y - keepCy;
        if (Math.abs(dx) * keep.h > Math.abs(dy) * keep.w) {
          bill.x = dx < 0 ? keep.x - w / 2 - 16 : keep.x + keep.w + w / 2 + 16;
        } else if (bill.y < keepCy) {
          bill.y = keep.y - h / 2 - 16;
        } else {
          bill.y = keep.y + keep.h + h / 2 + 16;
        }
        bill.x = clamp(bill.x, w / 2 + 4, width - w / 2 - 4);
        bill.y = clamp(bill.y, -h, height + h);
      }
    }

    function drawBill(bill: Bill, time: number, gust: number) {
      if (!sprite) return;
      const mobile = width < 760;
      const base = (mobile ? 44 : 132) * bill.scale;
      const w = base;
      const h = w * spriteRatio;
      const flip = Math.cos(time * 0.0026 + bill.phase + gust * 1.4);
      const sx = Math.max(0.22, Math.abs(flip)) * (flip < 0 ? -1 : 1);
      const rot = bill.rot;
      const c = Math.cos(rot);
      const s = Math.sin(rot);
      context.setTransform(dpr * c * sx, dpr * s * sx, -dpr * s, dpr * c, bill.x * dpr, bill.y * dpr);
      context.globalAlpha = bill.alpha;
      context.drawImage(sprite, -w / 2, -h / 2, w, h);
      debug.bills.push({ x: bill.x, y: bill.y, w: w * Math.abs(sx), h });
    }

    function tick(now: number) {
      if (!running) return;
      if (document.hidden) {
        frame = requestAnimationFrame(tick);
        return;
      }
      const started = performance.now();
      const dt = Math.min(32, now - lastTime);
      lastTime = now;
      smoothVelocity += (velocity - smoothVelocity) * 0.12;
      velocity *= 0.84;
      const gust = Math.min(1.8, Math.abs(smoothVelocity) / 26);
      const progress = progressNow();
      debug.progress = progress;
      debug.bills.length = 0;
      applyStage(progress, gust);
      applyPhase();
      cacheKeepOuts();

      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.globalAlpha = 1;
      context.clearRect(0, 0, width, height);

      const impulse = clamp(smoothVelocity / 42, -1.6, 1.6);
      for (const bill of bills) {
        const target = targetFor(bill, progress, gust, now);
        bill.vx += (target.x - bill.x) * 0.045;
        bill.vy += (target.y - bill.y) * 0.03 + 0.012 * dt;
        bill.vy += impulse * (bill.plane === 2 ? 0.55 : 0.28);
        bill.vx *= 0.78;
        bill.vy *= 0.8;
        bill.x += bill.vx;
        bill.y += bill.vy;
        bill.rot += bill.spin * dt * (1 + gust * 2.2) + impulse * 0.01;
        const mobile = width < 760;
        const base = (mobile ? 44 : 132) * bill.scale;
        const w = base;
        const h = w * spriteRatio;
        pushOut(bill, w, h);
        pushOut(bill, w, h);
        drawBill(bill, now, gust);
      }

      debug.frameMs = performance.now() - started;
      frame = requestAnimationFrame(tick);
    }

    function onResize() {
      resize();
      spawn();
    }

    resize();
    spawn();
    window.addEventListener("resize", onResize);
    window.visualViewport?.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScroll, { passive: true });

    void loadImage(SPRITE_SRC)
      .then((image) => {
        if (!running) return;
        const offscreen = document.createElement("canvas");
        offscreen.width = image.naturalWidth;
        offscreen.height = image.naturalHeight;
        const offscreenCtx = offscreen.getContext("2d");
        if (!offscreenCtx) return;
        offscreenCtx.drawImage(image, 0, 0);
        sprite = offscreen;
        spriteRatio = image.naturalHeight / image.naturalWidth;
        cacheKeepOuts();
        frame = requestAnimationFrame(tick);
      })
      .catch(() => {
        /* bills stay off if the sprite fails */
      });

    const keepOutTimer = window.setInterval(cacheKeepOuts, 240);

    return () => {
      running = false;
      cancelAnimationFrame(frame);
      window.clearInterval(keepOutTimer);
      window.removeEventListener("resize", onResize);
      window.visualViewport?.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll);
      delete window.__NOIR_VAULT__;
    };
  }, []);

  return <canvas ref={canvasRef} className="flutter-bills" data-testid="flutter-bills" aria-hidden="true" />;
}
