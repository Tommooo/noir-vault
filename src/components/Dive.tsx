"use client";

import { useEffect, useRef, type ReactNode } from "react";
import ArtworkViewer from "@/components/ArtworkViewer";
import { PRODUCT } from "@/lib/artworks";
import { openFilm, type Film } from "@/lib/film";
import { captionAt, END, restAt, type Cut } from "@/lib/flight";
import styles from "./Dive.module.css";

const CAPTIONS = [
  { title: "Stuck at 63%", text: "The bar on this print never fills. That’s the point of it." },
  { title: "Three straps of ten", text: "Each band says $10,000. None of it spends." },
  { title: "A key and a bar", text: "One car key, one 100 g gold bar, both stamped with our mark." },
  { title: "And the gun", text: "Black steel, with our name down the slide." },
  { title: "271 loose notes", text: "We designed our own hundred, front and back, then buried half the poster in it." },
  { title: "Read the small print", text: "It admits the money’s worth nothing." },
] as const;

const UPRIGHT = "(max-aspect-ratio: 1/1)";
const heroSet = (cut: Cut, format: string, widths: readonly number[]) => widths.map((width) => `/images/real/hero-${cut}-${width}.${format} ${width}w`).join(", ");
const TALL = [860, 1200];
const WIDE = [1400, 2000, 2800];

/**
 * The print on its wall, and the scroll that flies through the glass into the money.
 * The first screen is one ordinary picture. The film takes over from the exact same view as soon as the page or the mouse moves.
 */
export default function Dive({ children, onHidden }: { children: ReactNode; onHidden: (hidden: boolean) => void }) {
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const order = useRef<HTMLDivElement>(null);
  const captions = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const [root, box, view, wall, panel, list] = [track, stage, screen, frame, order, captions].map((ref) => ref.current);
    const surface = canvas.current;
    if (!root || !box || !view || !wall || !surface || !panel || !list) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const page = document.documentElement;
    const upright = window.matchMedia(UPRIGHT);
    const saving = Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
    let film: Film | null = null;
    let cut: Cut | null = null;
    let [asked, flying] = [false, false];
    let [width, height, top, travel] = [0, 0, 0, 1];
    let [want, goal, now, last, ticking, resting] = [0, 0, 0, 0, 0, 0];
    const lean = { want: [0, 0], now: [0, 0] };
    let [hidden, caption, past] = [false, -1, false];

    function measure() {
      const next: Cut = upright.matches ? "tall" : "wide";
      if (film && cut === next && width === view!.clientWidth && height === view!.clientHeight) return;
      [width, height] = [view!.clientWidth, view!.clientHeight];
      if (!film || cut !== next) {
        film?.close();
        cut = next;
        film = openFilm(surface!, cut, wake);
        if (asked) film?.load(saving, flying);
      }
      film?.resize(width, height, window.devicePixelRatio || 1);
      top = root!.getBoundingClientRect().top + window.scrollY;
      travel = Math.max(1, root!.offsetHeight - height);
      read();
      now = goal = want;
      show();
    }

    function read() {
      const gone = window.scrollY - top;
      want = Math.min(1, Math.max(0, gone / travel)) * END;
      const beyond = gone > travel + height - 90;
      if (beyond === past) return;
      past = beyond;
      if (past) page.dataset.past = "";
      else delete page.dataset.past;
    }

    function show() {
      const scrolled = (now / END) * travel;
      const moving = scrolled > 0.5;
      const leaning = Math.abs(lean.now[0]) + Math.abs(lean.now[1]) > 0.0004;
      const drawn = (moving || leaning) && !past && film?.draw(now, lean.now as [number, number], Math.abs(goal - now) < 0.04);
      if (!past) surface!.style.visibility = drawn ? "visible" : "hidden";
      if (scrolled < height) {
        panel!.style.transform = moving ? `translate3d(0, ${-scrolled.toFixed(1)}px, 0)` : "";
        panel!.style.opacity = moving ? String(Math.max(0, 1 - scrolled / (height * 0.34)).toFixed(3)) : "";
      }
      const away = scrolled > height * 0.3;
      if (away !== hidden) {
        hidden = away;
        box!.dataset.away = String(away);
        panel!.inert = away;
        wall!.inert = away;
        panel!.style.visibility = away ? "hidden" : "";
        onHidden(away);
      }
      const next = captionAt(now);
      if (next !== caption) {
        caption = next;
        for (const [index, item] of [...list!.children].entries()) (item as HTMLElement).dataset.on = String(index === caption);
      }
    }

    function tick(time: number) {
      // Cleared first, so nothing that goes wrong below can leave the flight frozen.
      ticking = 0;
      const step = Math.min(64, time - last || 16);
      last = time;
      // Catches up within a few frames, which rounds off a mouse wheel's jumps. Coming to rest is slower, like a camera settling.
      now += (goal - now) * (1 - Math.exp(-step / (goal === want ? 70 : 220)));
      if (Math.abs(goal - now) < 0.0003) now = goal;
      const ease = 1 - Math.exp(-step / 180);
      for (const side of [0, 1]) {
        lean.now[side] += (lean.want[side] - lean.now[side]) * ease;
        if (Math.abs(lean.want[side] - lean.now[side]) < 0.0001) lean.now[side] = lean.want[side];
      }
      show();
      if (now !== goal || lean.now[0] !== lean.want[0] || lean.now[1] !== lean.want[1]) wake();
      else last = 0;
    }

    function wake() {
      if (!ticking) ticking = requestAnimationFrame(tick);
    }

    /** A few pictures once somebody looks around or the page has gone quiet. The rest only for people who scroll. */
    function load(go = false) {
      if (asked && (flying || !go)) return;
      [asked, flying] = [true, go];
      film?.load(saving, go);
    }

    function rest() {
      goal = restAt(cut!, want);
      wake();
    }

    function onScroll() {
      read();
      goal = want;
      window.clearTimeout(resting);
      resting = window.setTimeout(rest, 220);
      if (want > 0 && !past) load(true);
      // A jump, like a link or a tap on the iPhone clock, lands at once. Only real scrolling glides.
      if (Math.abs(want - now) > 1.2) {
        now = want;
        show();
      }
      if (want !== now) wake();
    }

    // With a mouse, the view leans with it: the glass, the notes and the wall slide past each other.
    function onPointer(event: PointerEvent) {
      if (event.pointerType !== "mouse") return;
      load();
      if (past) return;
      lean.want = [(event.clientX / window.innerWidth - 0.5) * 0.07, (0.5 - event.clientY / window.innerHeight) * 0.045];
      wake();
    }
    function onLeave() {
      lean.want = [0, 0];
      wake();
    }

    // Before anything else: people do scroll in the first split second.
    measure();
    const sizer = new ResizeObserver(measure);
    sizer.observe(view);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", onPointer, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    // Fetched early while things are quiet, unless the phone is set to save data.
    const idle = saving ? 0 : window.setTimeout(load, 1200, false);
    root.dataset.live = "true";
    return () => {
      sizer.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("pointerleave", onLeave);
      window.clearTimeout(idle);
      window.clearTimeout(resting);
      cancelAnimationFrame(ticking);
      film?.close();
      delete page.dataset.past;
    };
  }, [onHidden]);

  return (
    <div className={`${styles.track} night`} ref={track} data-testid="dive">
      <div className={styles.stage} ref={stage}>
        <div className={styles.screen} ref={screen}>
          <div className={styles.frame} ref={frame}>
            <picture>
              <source media={UPRIGHT} type="image/avif" srcSet={heroSet("tall", "avif", TALL)} sizes="max(100vw, 57.5lvh)" width={1200} height={2400} />
              <source media={UPRIGHT} type="image/webp" srcSet={heroSet("tall", "webp", TALL)} sizes="max(100vw, 57.5lvh)" width={1200} height={2400} />
              <source type="image/avif" srcSet={heroSet("wide", "avif", WIDE)} sizes="max(100vw, 200lvh)" />
              <img src="/images/real/hero-wide-1400.webp" srcSet={heroSet("wide", "webp", WIDE)} sizes="max(100vw, 200lvh)" width={2800} height={1400} alt={`${PRODUCT.alt}. Framed in black wood on a concrete wall`} fetchPriority="high" />
            </picture>
            <picture className={styles.empty}>
              <source media={UPRIGHT} srcSet="/images/real/bar-empty-tall.webp" />
              <img src="/images/real/bar-empty-wide.webp" width={900} height={260} alt="" />
            </picture>
            <div className={styles.print}>
              <ArtworkViewer />
            </div>
          </div>
          <canvas className={styles.canvas} ref={canvas} aria-hidden="true" />
        </div>
        <div className={styles.dark} aria-hidden="true" />
        <div className={styles.first}>
          <div className={styles.order} ref={order}>
            {children}
          </div>
        </div>
        <ol className={styles.captions} ref={captions} data-testid="dive-captions">
          {CAPTIONS.map(({ title, text }, index) => (
            <li key={title}>
              {/* Shown instead of the flight when someone has asked for less movement. */}
              <picture>
                <source type="image/avif" srcSet={`/images/real/still-${index + 1}.avif`} />
                <img src={`/images/real/still-${index + 1}.webp`} width={1600} height={800} alt="" loading="lazy" decoding="async" />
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
