"use client";

import { useEffect, useRef } from "react";

const SPRITES = [
  { webp: "/images/v5/bill-flat.webp", png: "/images/v5/bill-flat.png" },
  { webp: "/images/v5/bill-curled.webp", png: "/images/v5/bill-curled.png" },
] as const;

type Plane = 0 | 1 | 2;

type Sprite = {
  image: CanvasImageSource;
  ratio: number;
};

type Bill = {
  plane: Plane;
  sprite: 0 | 1;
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
      keepOuts: KeepOut[];
      hits: KeepOut[];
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

async function loadSprite(webp: string, png: string) {
  try {
    return await loadImage(webp);
  } catch {
    return await loadImage(png);
  }
}

async function toDrawable(image: HTMLImageElement): Promise<CanvasImageSource> {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(image);
    } catch {
      /* HTMLImageElement is a safe fallback */
    }
  }
  return image;
}

function bakePlane(source: CanvasImageSource, width: number, height: number, shade: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.drawImage(source, 0, 0, width, height);
  if (shade > 0) {
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = `rgba(7, 7, 9, ${shade})`;
    ctx.fillRect(0, 0, width, height);
  }
  return canvas;
}

function overlaps(bill: KeepOut, box: KeepOut, pad: number) {
  return !(
    bill.x + bill.w / 2 < box.x - pad ||
    bill.x - bill.w / 2 > box.x + box.w + pad ||
    bill.y + bill.h / 2 < box.y - pad ||
    bill.y - bill.h / 2 > box.y + box.h + pad
  );
}

function flutterScale(angle: number) {
  const cosine = Math.cos(angle);
  const magnitude = Math.max(0.2, Math.abs(cosine));
  return cosine < 0 ? -magnitude : magnitude;
}

function rotatedAabb(w: number, h: number, rot: number, scaleX: number) {
  const width = w * Math.abs(scaleX);
  const c = Math.abs(Math.cos(rot));
  const s = Math.abs(Math.sin(rot));
  return {
    w: width * c + h * s,
    h: width * s + h * c,
  };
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
    const sprites: Array<Sprite[] | null> = [null, null];
    const bills: Bill[] = [];
    const keepOuts: KeepOut[] = [];
    const stage = document.querySelector<HTMLElement>("[data-cinema-stage]");
    const track = document.querySelector<HTMLElement>("[data-cinema-track]");
    let trackTop = 0;
    let trackTravel = 1;

    const debug = {
      bills: [] as Array<{ x: number; y: number; w: number; h: number }>,
      keepOuts: [] as KeepOut[],
      hits: [] as KeepOut[],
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
      dpr = Math.min(window.devicePixelRatio || 1, 3);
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
          sprite: (i % 2) as 0 | 1,
          side,
          lane: i % 4,
          phase: i * 0.73,
          spin: (i % 2 === 0 ? 1 : -1) * (0.0018 + (i % 5) * 0.00045),
          rot: (i * 0.41) % (Math.PI * 2),
          x: side < 0 ? width * 0.08 : width * 0.92,
          y: ((i * 97) % (height + 180)) - 90,
          vx: 0,
          vy: 0,
          scale: plane === 0 ? 0.7 : plane === 1 ? 0.9 : 1.08,
          alpha: plane === 0 ? 0.74 : plane === 1 ? 0.9 : 1,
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

    function billSize(bill: Bill) {
      const mobile = width < 760;
      const sprite = sprites[bill.sprite]?.[bill.plane];
      const ratio = sprite?.ratio ?? (bill.sprite === 0 ? 403 / 960 : 473 / 825);
      const body = (mobile ? 92 : 162) * bill.scale * (bill.sprite === 1 ? 1.12 : 1);
      return { w: body, h: body * ratio, sprite };
    }

    function targetFor(bill: Bill, progress: number, gust: number, time: number) {
      const mobile = width < 760;
      const gutter = mobile ? 18 + bill.lane * 4 : Math.min(176, width * 0.12);
      const burst = smoothstep(0.18, 0.46, progress) * (1 - smoothstep(0.7, 0.94, progress));
      const settle = smoothstep(0.78, 1, progress);
      const orbit = Math.sin(progress * Math.PI * 2 + bill.phase);
      const flutter = Math.sin(time * 0.0021 + bill.phase) * (6 + bill.lane * 2);
      const outward = burst * (mobile ? 10 : 36) + gust * (mobile ? 10 : 22);
      const xBase = bill.side < 0 ? gutter : width - gutter;
      const x =
        xBase +
        bill.side * (outward + orbit * (mobile ? 6 : 10 + bill.plane * 6) * (1 - settle * 0.55)) +
        flutter * 0.28;
      const travel = height + 160;
      const y =
        ((bill.phase * 90 + progress * travel * (0.55 + bill.plane * 0.18) + time * 0.018) % travel) -
        80 +
        Math.cos(time * 0.0016 + bill.phase) * 10;
      return { x, y };
    }

    function separate(bill: Bill, w: number, h: number) {
      const pad = 16;
      bill.x = clamp(bill.x, -w * 0.35, width + w * 0.35);
      bill.y = clamp(bill.y, -h * 0.55, height + h * 0.55);
      for (let iter = 0; iter < 14; iter += 1) {
        let moved = false;
        const box = { x: bill.x, y: bill.y, w, h };
        for (const keep of keepOuts) {
          if (!overlaps(box, keep, pad)) continue;
          const fullWidth = keep.w > width * 0.86;
          const left = bill.x + w / 2 + pad - keep.x;
          const right = keep.x + keep.w + pad - (bill.x - w / 2);
          const up = bill.y + h / 2 + pad - keep.y;
          const down = keep.y + keep.h + pad - (bill.y - h / 2);
          if (fullWidth) {
            if (keep.y < height * 0.2) bill.y += down;
            else if (bill.y < keep.y + keep.h / 2) bill.y -= up;
            else bill.y += down;
          } else {
            const min = Math.min(left, right, up, down);
            if (min === left) bill.x -= left;
            else if (min === right) bill.x += right;
            else if (min === up) bill.y -= up;
            else bill.y += down;
          }
          moved = true;
        }
        if (!moved) return true;
      }
      const box = { x: bill.x, y: bill.y, w, h };
      if (keepOuts.some((keep) => overlaps(box, keep, 0))) {
        bill.y = -h;
        bill.x = bill.side < 0 ? -w * 0.2 : width + w * 0.2;
      }
      return true;
    }

    function drawBill(bill: Bill, time: number, gust: number) {
      const sized = billSize(bill);
      if (!sized.sprite) return;
      const { w, h, sprite } = sized;
      const flip = time * 0.0026 + bill.phase + gust * 1.4;
      const sx = flutterScale(flip);
      context.save();
      context.translate(bill.x, bill.y);
      context.rotate(bill.rot);
      context.scale(sx, 1);
      context.globalAlpha = bill.alpha;
      context.drawImage(sprite.image, -w / 2, -h / 2, w, h);
      context.restore();
      const box = rotatedAabb(w, h, bill.rot, sx);
      debug.bills.push({ x: bill.x, y: bill.y, w: box.w, h: box.h });
    }

    function collectHits() {
      debug.keepOuts = keepOuts.map((box) => ({ ...box }));
      debug.hits = [];
      for (const bill of debug.bills) {
        for (const keep of keepOuts) {
          if (overlaps(bill, keep, 0)) {
            debug.hits.push(bill);
            break;
          }
        }
      }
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
        const sized = billSize(bill);
        const flip = now * 0.0026 + bill.phase + gust * 1.4;
        const box = rotatedAabb(sized.w, sized.h, bill.rot, flutterScale(flip));
        separate(bill, box.w, box.h);
        separate(bill, box.w, box.h);
        drawBill(bill, now, gust);
      }

      collectHits();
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

    void Promise.all(SPRITES.map((sprite) => loadSprite(sprite.webp, sprite.png)))
      .then(async (images) => {
        if (!running) return;
        const shades = [0.22, 0.1, 0];
        for (let i = 0; i < images.length; i += 1) {
          const image = images[i];
          const drawable = await toDrawable(image);
          const planes: Sprite[] = [];
          for (let plane = 0; plane < 3; plane += 1) {
            planes.push({
              image: bakePlane(drawable, image.naturalWidth, image.naturalHeight, shades[plane]),
              ratio: image.naturalHeight / image.naturalWidth,
            });
          }
          sprites[i] = planes;
        }
        cacheKeepOuts();
        frame = requestAnimationFrame(tick);
      })
      .catch(() => {
        /* bills stay off if the sprites fail */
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
