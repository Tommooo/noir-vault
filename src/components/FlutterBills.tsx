"use client";

import { useEffect, useRef } from "react";

const SPRITES = [
  "/images/v5/bill-100-stack.webp",
  "/images/v5/bill-100-face.webp",
  "/images/v5/bill-100-pile.webp",
] as const;

type Layer = 0 | 1 | 2;

type Bill = {
  x: number;
  y: number;
  layer: Layer;
  rot: number;
  spin: number;
  phase: number;
  drift: number;
  sprite: number;
  flip: number;
};

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(src));
    image.src = src;
  });
}

function edgeX(width: number, lane: number) {
  const gutter = width < 760 ? width * 0.14 : Math.min(150, width * 0.11);
  const inset = 18 + (lane % 3) * (gutter / 4);
  return lane % 2 === 0 ? inset : width - inset;
}

function clampToGutter(x: number, width: number, halfBill: number) {
  const gutter = width < 760 ? Math.max(18, halfBill + 2) : Math.min(168, width * 0.12);
  if (x < width / 2) return Math.min(Math.max(halfBill + 4, x), gutter);
  return Math.max(Math.min(width - halfBill - 4, x), width - gutter);
}

export default function FlutterBills() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvasEl = canvasRef.current;
    if (!canvasEl) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = canvasEl.getContext("2d", { alpha: true });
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
    const bills: Bill[] = [];
    const images: HTMLImageElement[] = [];

    const count = window.innerWidth < 760 ? 12 : 18;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 760 ? 1.5 : 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function spawn() {
      bills.length = 0;
      for (let i = 0; i < count; i += 1) {
        const layer = (i % 3) as Layer;
        bills.push({
          x: edgeX(width, i),
          y: ((i * 97) % (height + 160)) - 80,
          layer,
          rot: (i * 0.7) % (Math.PI * 2),
          spin: (i % 2 === 0 ? 1 : -1) * (0.004 + (i % 5) * 0.0015),
          phase: i * 0.85,
          drift: 10 + (i % 6) * 4,
          sprite: i % SPRITES.length,
          flip: 0.55 + (i % 4) * 0.12,
        });
      }
    }

    function onScroll() {
      const next = window.scrollY;
      velocity += next - lastScroll;
      lastScroll = next;
      scroll = next;
    }

    function drawBill(bill: Bill, time: number, gust: number) {
      const image = images[bill.sprite];
      if (!image) return;
      const depth = bill.layer === 0 ? 0.42 : bill.layer === 1 ? 0.78 : 1.12;
      const base = (bill.layer === 0 ? 46 : bill.layer === 1 ? 72 : 104) * (width < 760 ? 0.34 : 1);
      const w = base * depth;
      const h = w * (image.height / image.width);
      const flutter = Math.sin(time * 0.0016 + bill.phase) * bill.drift;
      const tumble = Math.cos(time * 0.0011 + bill.phase) * (0.18 + gust * 0.35);
      const x = clampToGutter(
        bill.x + flutter * 0.35 + gust * (bill.layer === 2 ? 10 : 4) * (bill.x < width / 2 ? -1 : 1),
        width,
        w / 2,
      );
      const y = bill.y;
      if (width < 760 && y > height * 0.46) return;
      if (width < 760 && (x - w / 2 > width * 0.08 && x + w / 2 < width * 0.92)) return;
      context.save();
      context.translate(x, y);
      context.rotate(bill.rot + tumble);
      context.scale(Math.cos(time * 0.002 + bill.phase) * bill.flip || 0.2, 1);
      context.globalAlpha = bill.layer === 0 ? 0.28 : bill.layer === 1 ? 0.72 : 0.5;
      if (bill.layer === 2) context.filter = "blur(1.6px)";
      if (bill.layer === 0) context.filter = "blur(0.4px) brightness(0.82)";
      context.drawImage(image, -w / 2, -h / 2, w, h);
      context.restore();
    }

    function tick(now: number) {
      if (!running) return;
      const dt = Math.min(32, now - lastTime);
      lastTime = now;
      smoothVelocity += (velocity - smoothVelocity) * 0.08;
      velocity *= 0.86;
      const gust = Math.min(1.8, Math.abs(smoothVelocity) / 28);
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - height);
      const progress = Math.min(1, scroll / maxScroll);

      context.clearRect(0, 0, width, height);
      for (const bill of bills) {
        const fall = (0.018 + progress * 0.03 + gust * 0.22) * (bill.layer === 2 ? 1.25 : bill.layer === 0 ? 0.55 : 1);
        bill.y += fall * dt;
        bill.rot += bill.spin * dt * (1 + gust * 2.4);
        if (bill.y > height + 90) {
          bill.y = -90;
          bill.x = edgeX(width, Math.floor(bill.x + bill.y) % 6);
        }
        drawBill(bill, now, gust);
      }
      frame = requestAnimationFrame(tick);
    }

    resize();
    spawn();
    window.addEventListener("resize", resize);
    window.addEventListener("scroll", onScroll, { passive: true });

    void Promise.all(SPRITES.map(loadImage))
      .then((loaded) => {
        if (!running) return;
        images.push(...loaded);
        frame = requestAnimationFrame(tick);
      })
      .catch(() => {
        /* bills stay off if a sprite fails */
      });

    return () => {
      running = false;
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return <canvas ref={canvasRef} className="flutter-bills" data-testid="flutter-bills" aria-hidden="true" />;
}
