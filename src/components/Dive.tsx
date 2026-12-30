"use client";

import { useEffect, useRef, type ReactNode } from "react";
import ArtworkViewer from "@/components/ArtworkViewer";
import Picture from "@/components/Picture";
import { cameraAt, CROPS, lengthOf, RATIO, route, type Crop, type Leg } from "@/lib/dive";
import styles from "./Dive.module.css";

/** How much wall each plate shows, in metres. The print hangs dead centre and its picture is half a metre wide. */
const PLATE = { wide: { w: 3.4, h: 2.1 }, tall: { w: 1.2, h: 2.1 } };
const PRINT = 0.5;

const CAPTIONS = [
  { title: "Stuck at 63%", text: "The bar on this print never fills. That’s the point of it.", still: "millionaire-loading-1280", width: 1280, height: 1805 },
  { title: "What it’s loading", text: "Banded cash, a car key, a gold bar and a gun, laid out on black honeycomb.", still: "still-shelf", width: 1400, height: 868 },
  { title: "240 notes, all ours", text: "We designed our own hundred, front and back, then buried half the poster in it.", still: "zoom-wide-1", width: 2000, height: 1143 },
  { title: "Read the small print", text: "It admits the money’s worth nothing. On the Large, you can read it off the wall.", still: "zoom-wide-2", width: 2000, height: 1143 },
] as const;

type Layer = { image: HTMLImageElement; x: number; y: number; w: number; h: number };

async function fetchPicture(src: string) {
  for (const format of ["avif", "webp"]) {
    const image = new Image();
    image.src = `${src}.${format}`;
    try {
      await image.decode();
      return image;
    } catch {
      // Try the next format.
    }
  }
  return null;
}

/**
 * The print on its wall, and the scroll that flies through the glass into the money.
 * The first screen is ordinary pictures and text. A canvas takes over the moment the page moves, starting from the exact same view.
 */
export default function Dive({ children, onHidden }: { children: ReactNode; onHidden: (hidden: boolean) => void }) {
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  const print = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const order = useRef<HTMLDivElement>(null);
  const captions = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const [root, box, wall, hung, sheet, panel, list] = [track, stage, scene, print, canvas, order, captions].map((ref) => ref.current);
    const pen = (sheet as HTMLCanvasElement | null)?.getContext("2d", { alpha: false });
    if (!root || !box || !wall || !hung || !sheet || !panel || !list || !pen) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const surface = sheet as HTMLCanvasElement;
    const page = document.documentElement;
    const [plate, art] = [wall.querySelector("img"), hung.querySelector("img")];
    let layers: Layer[] = [];
    let legs: Leg[] = [];
    let [width, height, dpr, top, travel, total] = [0, 0, 1, 0, 1, 1];
    let [want, now, last, frame, asked] = [0, 0, 0, 0, false];
    let [hidden, caption, past] = [false, -1, false];

    function measure() {
      if (legs.length && width === box!.clientWidth && height === box!.clientHeight) return;
      width = box!.clientWidth;
      height = box!.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      surface.width = Math.round(width * dpr);
      surface.height = Math.round(height * dpr);
      const [outer, inner] = [box!.getBoundingClientRect(), hung!.getBoundingClientRect()];
      const centre = { x: inner.left - outer.left + inner.width / 2, y: inner.top - outer.top + inner.height / 2 };
      legs = route(
        { x: 0.5 + (width / 2 - centre.x) / inner.width, y: 0.5 + (height / 2 - centre.y) / inner.height, w: width / inner.width },
        height / width,
      );
      total = lengthOf(legs);
      top = root!.getBoundingClientRect().top + window.scrollY;
      travel = Math.max(1, root!.offsetHeight - height);
      read();
      now = want;
      show();
    }

    function read() {
      const gone = window.scrollY - top;
      want = Math.min(1, Math.max(0, gone / travel)) * total;
      const beyond = gone > travel + height - 90;
      if (beyond !== past) {
        past = beyond;
        if (past) page.dataset.past = "";
        else delete page.dataset.past;
      }
    }

    function paint() {
      const { view, caption: next } = cameraAt(legs, now);
      const across = width / view.w;
      const down = across * RATIO;
      const [x, y] = [width / 2 - view.x * across, height / 2 - view.y * down];
      pen!.setTransform(dpr, 0, 0, dpr, 0, 0);
      pen!.fillStyle = "#000";
      pen!.fillRect(0, 0, width, height);
      if ((x > 0 || y > 0 || x + across < width || y + down < height) && plate?.naturalWidth) {
        const shown = plate.naturalWidth > plate.naturalHeight ? PLATE.wide : PLATE.tall;
        const metre = across / PRINT;
        pen!.drawImage(plate, x + across / 2 - (shown.w * metre) / 2, y + down / 2 - (shown.h * metre) / 2, shown.w * metre, shown.h * metre);
      }
      if (!layers.length && art?.naturalWidth) pen!.drawImage(art, x, y, across, down);
      for (const layer of layers) {
        // A close-up joins in once it fills a fair part of the screen.
        if (layer.w < 1 && layer.w / view.w < 0.34) continue;
        pen!.drawImage(layer.image, x + layer.x * across, y + layer.y * down, layer.w * across, layer.h * down);
      }
      if (next !== caption) {
        caption = next;
        for (const [index, item] of [...list!.children].entries()) (item as HTMLElement).dataset.on = String(index === caption);
      }
    }

    function show() {
      const scrolled = (now / total) * travel;
      const moving = scrolled > 0.5;
      surface.style.visibility = moving ? "visible" : "hidden";
      if (scrolled < height) {
        panel!.style.transform = moving ? `translate3d(0, ${-scrolled.toFixed(1)}px, 0)` : "";
        panel!.style.opacity = moving ? String(Math.max(0, 1 - scrolled / (height * 0.34)).toFixed(3)) : "";
      }
      const away = scrolled > height * 0.3;
      if (away !== hidden) {
        hidden = away;
        panel!.inert = away;
        wall!.inert = away;
        panel!.style.visibility = away ? "hidden" : "";
        onHidden(away);
      }
      if (moving) paint();
      else if (caption !== -1) paint();
    }

    function tick(time: number) {
      // Cleared first, so nothing that goes wrong below can leave the flight frozen.
      frame = 0;
      const step = Math.min(64, time - last || 16);
      last = time;
      // Catches up within a few frames, which rounds off a mouse wheel's jumps.
      now += (want - now) * (1 - Math.exp(-step / 55));
      if (Math.abs(want - now) < 0.0006) now = want;
      show();
      if (now === want) last = 0;
      else frame = requestAnimationFrame(tick);
    }

    /** The sharp pictures, fetched only once somebody starts to look. */
    async function sharpen() {
      if (asked) return;
      asked = true;
      const wide = width * dpr > 1300 ? 2454 : 1636;
      const crops: Crop[] = [{ src: `/images/ml/millionaire-loading-${wide}`, x: 0, y: 0, w: 1, h: 1 }, ...CROPS[height > width ? "tall" : "wide"]];
      const found = await Promise.all(crops.map(async (crop) => ({ ...crop, image: await fetchPicture(crop.src) })));
      if (!surface.isConnected || !found[0].image) return;
      layers = found.filter((layer): layer is typeof layer & { image: HTMLImageElement } => Boolean(layer.image));
      // Drawing it now, out of sight, saves a stutter later.
      paint();
      show();
    }

    function onScroll() {
      read();
      void sharpen();
      // A jump, like a link or a tap on the iPhone clock, lands at once. Only real scrolling glides.
      if (Math.abs(want - now) > 1) {
        now = want;
        show();
      }
      if (!frame && want !== now) frame = requestAnimationFrame(tick);
    }

    // Before anything else: people do scroll in the first split second.
    measure();
    const sizer = new ResizeObserver(measure);
    sizer.observe(box);
    window.addEventListener("scroll", onScroll, { passive: true });
    // Fetched early while things are quiet, unless the phone is set to save data.
    const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    const idle = saving ? 0 : window.setTimeout(sharpen, 3500);
    root.dataset.live = "true";
    return () => {
      sizer.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(idle);
      cancelAnimationFrame(frame);
      delete page.dataset.past;
    };
  }, [onHidden]);

  return (
    <div className={`${styles.track} night`} ref={track} data-testid="dive">
      <div className={styles.stage} ref={stage}>
        <div className={styles.scene} ref={scene}>
          <div className={styles.hang}>
            <picture className={styles.wall}>
              <source media="(max-width: 899px) and (orientation: portrait)" type="image/avif" srcSet="/images/ml/wall-tall.avif" width={1000} height={1751} />
              <source media="(max-width: 899px) and (orientation: portrait)" type="image/webp" srcSet="/images/ml/wall-tall.webp" width={1000} height={1751} />
              <source type="image/avif" srcSet="/images/ml/wall-1600.avif 1600w, /images/ml/wall-2800.avif 2800w" sizes="180vw" />
              <img
                src="/images/ml/wall-1600.webp"
                srcSet="/images/ml/wall-1600.webp 1600w, /images/ml/wall-2800.webp 2800w"
                sizes="180vw"
                width={2800}
                height={1729}
                alt=""
                fetchPriority="high"
              />
            </picture>
            <div className={styles.print} ref={print}>
              <Picture priority sizes="(max-width: 899px) and (orientation: portrait) 62vw, 34vw" />
              <picture className={styles.empty}>
                <source type="image/avif" srcSet="/images/ml/bar-empty.avif" />
                <img src="/images/ml/bar-empty.webp" width={900} height={113} alt="" />
              </picture>
              <ArtworkViewer />
            </div>
          </div>
        </div>
        <canvas className={styles.canvas} ref={canvas} aria-hidden="true" />
        <div className={styles.dark} aria-hidden="true" />
        <div className={styles.first}>
          <div className={styles.order} ref={order}>
            {children}
          </div>
        </div>
        <ol className={styles.captions} ref={captions} data-testid="dive-captions">
          {CAPTIONS.map(({ title, text, still, width, height }) => (
            <li key={title}>
              {/* Shown instead of the flight when someone has asked for less movement. */}
              <picture>
                <source type="image/avif" srcSet={`/images/ml/${still}.avif`} />
                <img src={`/images/ml/${still}.webp`} width={width} height={height} alt="" loading="lazy" decoding="async" />
              </picture>
              <h2>{title}</h2>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
