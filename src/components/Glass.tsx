"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { haptic } from "@/lib/haptics";
import { IMPACT, SETTLE, WORDS, type Glass as Engine, type Hit } from "@/lib/glass/engine";
import { between, cover, follow, NEW_GLASS, placeOf, REPLIES, stops, type Stop } from "@/lib/glass/journey";
import { WALL } from "@/lib/glass/wall";
import styles from "./Glass.module.css";

/** Frames slower than this many milliseconds make the picture draw a little smaller. */
const SLOW = 21;
/** The words on the poster: letter height against poster width, and how far down their baseline is. */
const LETTERS = { size: 0.15, base: 1.3342 };
/** `stop` is where on the ride it landed. */
type Crack = Hit & { stop?: number };
const SHOT: Crack = { ...IMPACT, turn: 0, size: 1, at: -99 };

/**
 * The page opens on the glass itself, drawn live: it takes a bullet as you arrive, the light follows you,
 * and it cracks wherever it is hit. The still picture underneath shows first, and stays if it cannot be drawn.
 */
export default function Glass({ first, closer }: { first: ReactNode; closer: ReactNode }) {
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const wall = useRef<HTMLDivElement>(null);
  const dark = useRef<HTMLDivElement>(null);
  const strike = useRef<(x?: number, y?: number) => number>(() => 0);
  const [state, setState] = useState<"wait" | "live" | "still">("wait");
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    const [section, box, screen, plate, room] = [root.current!, stage.current!, canvas.current!, sheet.current!, wall.current!];
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const beats = [...section.querySelectorAll<HTMLElement>("[data-beat]")];
    const words = beats.map((beat, i) => beat.querySelector<HTMLElement>(i ? ":scope > div" : "[data-title]")!);
    const base = section.querySelector<HTMLElement>("[data-base]")!;
    const order = section.querySelector<HTMLElement>("[data-order]")!;
    let engine: Engine | null = null;
    let gone = false;
    let raf = 0;
    let before = 0;
    let onScreen = true;
    let [mx, my, tx, ty] = [0, 0, 0, 0];
    let [w, h] = [0, 0];
    let marks: number[] = [];
    let tops: number[] = [];
    let orderTop = 0;
    let list: Stop[] = [];
    let now: Stop | null = null;
    let speed: Stop | null = null;
    let print = { x: 0, y: 0, unit: 1 };
    let hits: Crack[] = [SHOT];
    let sharp = 1;
    let slow = 0;
    let last = 0;
    let stirred = 0;
    const clock = () => performance.now() / 1000;

    const measure = () => {
      w = box.clientWidth;
      h = box.clientHeight;
      const top = section.getBoundingClientRect().top + window.scrollY;
      const inside = (rect: DOMRect) => ({ x: rect.left, y: rect.top + window.scrollY - top });
      // The stylesheet places the picture and the words. Reading them back keeps the live glass on top of both.
      const spot = plate.getBoundingClientRect();
      const hero = { x: spot.left, y: spot.top - box.getBoundingClientRect().top, unit: spot.width };
      const title = words[0].getBoundingClientRect();
      const letter = parseFloat(getComputedStyle(words[0]).fontSize) / LETTERS.size;
      const line = inside(base.getBoundingClientRect());
      const written = {
        wx: ((title.left + title.right) / 2 + (WORDS.x - 0.5) * letter - hero.x) / hero.unit,
        wy: (line.y + (WORDS.y - LETTERS.base) * letter - hero.y) / hero.unit,
        ww: (WORDS.width * letter) / hero.unit,
      };
      const view = cover(w, h, WALL[w > h ? "wide" : "tall"], WALL[w > h ? "wide" : "tall"].focus);
      print = view.print;
      room.style.cssText = `left:${view.left}px;top:${view.top}px;width:${view.width}px;height:${view.height}px;transform-origin:${print.x - view.left}px ${print.y - view.top}px`;
      list = stops(w, h, hero, written, print);
      marks = beats.map((beat) => top + beat.offsetTop + beat.offsetHeight / 2 - h / 2);
      marks[0] = top;
      // The last stop is where the picture lets go, so the print and its words leave together.
      marks[marks.length - 1] = top + section.offsetHeight - h;
      orderTop = order.getBoundingClientRect().top + window.scrollY;
      tops = words.map((word) => word.getBoundingClientRect().top + window.scrollY);
      now = null;
      wake();
    };

    const where = () => {
      const y = window.scrollY;
      const i = marks.findIndex((mark, k) => k + 1 === marks.length || y < marks[k + 1]);
      if (i < 0 || i + 1 === marks.length) return marks.length - 1;
      return Math.max(0, i + (y - marks[i]) / (marks[i + 1] - marks[i]));
    };

    const draw = (stamp: number) => {
      raf = 0;
      const gap = Math.min(100, stamp - before || 16);
      before = stamp;
      const dt = Math.min(0.05, gap / 1000);
      const at = where();
      const calm = still.matches;
      // A jump down the page, from a menu link for instance, lands straight on the right view.
      if (Math.abs(at - last) > 1.2) now = null;
      last = at;
      const to = between(list, calm ? Math.round(at) : at);
      const quiet = Math.max(0, 1 - Math.max(0, clock() - stirred - 9) / 4);
      const drift = calm || !engine ? 0 : quiet * Math.min(1, (clock() - stirred) / 2);
      mx += (tx - mx) * (1 - Math.exp(-dt * 7));
      my += (ty - my) * (1 - Math.exp(-dt * 7));
      if (!now || !speed || calm) {
        now = { ...to };
        speed = Object.fromEntries(Object.keys(to).map((key) => [key, 0])) as Stop;
      }
      const moving = !calm && follow(now, speed, to, 10, dt);
      // Words show while the camera holds, and are gone before they reach the top of the screen.
      words.forEach((word, i) => {
        const near = (0.46 - Math.abs(at - i)) / 0.12;
        const edge = Math.min(w > h ? 92 : h * 0.42, tops[i] - marks[i] - 8);
        const clear = i + 1 === words.length || !i ? 1 : (tops[i] - window.scrollY - edge + 40) / 40;
        if (i) word.style.opacity = String(Math.min(1, Math.max(0, Math.min(near, clear))));
      });
      // The order fades before it slides under the see-through header.
      order.style.opacity = w > h ? String(Math.min(1, Math.max(0, (orderTop - window.scrollY + 60) / (Math.min(90, orderTop) + 60)))) : "";
      const seat = placeOf(now, w, h);
      const leaving = Math.min(1, Math.max(0, at - 2) * 12);
      const settled = leaving && print.unit / seat.unit > 0.97 ? Math.min(1, (print.unit / seat.unit - 0.97) / 0.025) : 0;
      // The wall is dark already, so the print hanging on it needs less shade over it.
      dark.current!.style.opacity = String(Math.min(1, at * 2.4) - Math.min(1, Math.max(0, at - 2)) * 0.45);
      room.style.visibility = leaving ? "visible" : "hidden";
      if (leaving) {
        room.style.transform = `translate(${(seat.x - print.x).toFixed(2)}px, ${(seat.y - print.y).toFixed(2)}px) scale(${(seat.unit / print.unit).toFixed(4)})`;
        const side = (v: number) => `${Math.max(0, v).toFixed(1)}px`;
        box.style.clipPath = `inset(${side(seat.y)} ${side(w - seat.x - seat.unit)} ${side(h - seat.y - seat.unit * 1.4)} ${side(seat.x)})`;
      } else box.style.clipPath = "";
      box.style.opacity = String(1 - settled);
      section.toggleAttribute("data-hung", settled > 0.9);

      const time = clock();
      // The visitor's own cracks belong to the view they were made in. Only the printed shot goes with you.
      for (const crack of hits) if (crack.stop !== undefined) crack.show = Math.min(1, Math.max(0, 1.6 - Math.abs(at - crack.stop) * 3));
      const fresh = hits.length ? time - hits.at(-1)!.at : 99;
      if (engine && settled < 1) {
        // Phones draw at most twice their layout size; a slow graphics chip gets fewer dots, never fewer frames.
        const dots = Math.min(window.devicePixelRatio || 1, 2) * sharp;
        engine.resize(Math.round(w * dots), Math.round(h * dots));
        const swing = Math.min(1, now.tall) * (1 - now.frame);
        const [ax, ay] = [mx + Math.sin(time * 0.62) * 0.55 * drift, my + Math.sin(time * 0.43 + 1) * 0.35 * drift];
        engine.draw({ ...now, lx: now.lx + ax * 0.5 * swing, ly: now.ly + ay * 0.38 * swing }, calm ? { x: 0, y: 0 } : { x: ax * (1 - now.frame), y: ay * (1 - now.frame) }, hits, time);
        if ((moving || drift > 0 || fresh < SETTLE) && gap < 100) {
          slow = slow * 0.9 + gap * 0.1;
          if (slow > SLOW && sharp > 0.45) {
            sharp *= 0.84;
            slow = 12;
          }
        }
      }
      if (onScreen && (moving || fresh < SETTLE || (drift > 0 && settled < 1) || Math.abs(tx - mx) + Math.abs(ty - my) > 0.002)) wake();
      else before = 0;
    };
    function wake() {
      if (!raf && !gone && list.length !== 0) raf = requestAnimationFrame(draw);
    }

    const point = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      tx = (event.clientX / window.innerWidth) * 2 - 1;
      ty = (event.clientY / window.innerHeight) * 2 - 1;
      stirred = clock();
      wake();
    };
    // A finger on the glass brings the light with it. Up and down is always the page.
    const touch = (event: PointerEvent) => {
      if (event.pointerType !== "touch") return;
      tx = (event.clientX / window.innerWidth) * 2 - 1;
      wake();
    };
    const release = (event: PointerEvent) => {
      if (event.pointerType !== "touch") return;
      tx = ty = 0;
      wake();
    };
    const scrolled = () => {
      stirred = clock();
      document.body.toggleAttribute("data-past", window.scrollY > marks[marks.length - 1]);
      wake();
    };

    strike.current = (px, py) => {
      if (!engine || !now) return -1;
      const seat = placeOf(now, w, h);
      const [gx, gy] = [px ?? w * (0.2 + Math.random() * 0.6), py ?? h * (0.18 + Math.random() * 0.3)];
      if (hits.length > REPLIES.length) hits = [SHOT];
      else hits = [...hits, { x: (gx - seat.x) / seat.unit, y: (gy - seat.y) / seat.unit, turn: 0.6 + Math.random() * 5, size: 0.4 + Math.random() * 0.16, at: still.matches ? -99 : clock(), stop: last }];
      stirred = clock();
      haptic("select", true);
      wake();
      return hits.length - 1;
    };

    const seen = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; if (onScreen) wake(); });
    const sized = new ResizeObserver(measure);
    seen.observe(box);
    sized.observe(box);
    sized.observe(section);
    measure();
    void document.fonts.ready.then(() => { if (!gone) measure(); });
    window.addEventListener("scroll", scrolled, { passive: true });
    window.addEventListener("pointermove", point, { passive: true });
    section.addEventListener("pointermove", touch, { passive: true });
    section.addEventListener("pointerdown", touch, { passive: true });
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    const lost = (event: Event) => { event.preventDefault(); engine = null; setState("still"); };
    screen.addEventListener("webglcontextlost", lost);

    // Words and the still picture come first; the glass is fetched once the page has settled.
    const later = window.setTimeout(async () => {
      try {
        const { createGlass, loadGlass } = await import("@/lib/glass/engine");
        const art = await loadGlass(box.clientHeight > box.clientWidth, plate.querySelector("img")!.currentSrc.endsWith(".avif"));
        if (gone) return;
        engine = createGlass(screen, art);
      } catch {
        if (!gone) setState("still");
        return;
      }
      stirred = clock();
      // The shot lands while you are looking at the whole picture, or it landed before you got there.
      if (!still.matches && where() < 0.3 && !document.hidden) {
        hits = [];
        window.setTimeout(() => {
          hits = [{ ...SHOT, at: clock() }];
          wake();
        }, 620);
      }
      now = null;
      draw(performance.now());
      setState("live");
    }, 60);

    return () => {
      gone = true;
      document.body.removeAttribute("data-past");
      cancelAnimationFrame(raf);
      window.clearTimeout(later);
      seen.disconnect();
      sized.disconnect();
      window.removeEventListener("scroll", scrolled);
      window.removeEventListener("pointermove", point);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      section.removeEventListener("pointermove", touch);
      section.removeEventListener("pointerdown", touch);
      screen.removeEventListener("webglcontextlost", lost);
      engine?.drop();
    };
  }, []);

  const hit = (x?: number, y?: number) => {
    const landed = strike.current(x, y);
    if (landed >= 0) setCount(landed);
  };

  return (
    <section className={styles.journey} ref={root} data-state={state} aria-label="The print, up close">
      {/* A shortcut for a finger or mouse. The button does the same for everyone. */}
      <div
        className={styles.hold}
        onClick={(event) => {
          if (root.current?.hasAttribute("data-hung")) root.current.querySelector<HTMLElement>("[aria-haspopup=dialog]")?.click();
          else hit(event.clientX, event.clientY - event.currentTarget.getBoundingClientRect().top);
        }}
      >
        <div className={styles.wall} ref={wall} aria-hidden="true">
          {/* Fetched once the glass is up, so it never slows the first screen. */}
          {state === "wait" ? null : (
            <picture>
              <source media="(orientation: portrait)" type="image/avif" srcSet="/images/nice/wall-tall.avif" />
              <source media="(orientation: portrait)" type="image/webp" srcSet="/images/nice/wall-tall.webp" />
              <source type="image/avif" srcSet="/images/nice/wall-1440.avif 1440w, /images/nice/wall-2880.avif 2880w" sizes="100vw" />
              <img src="/images/nice/wall-1440.webp" srcSet="/images/nice/wall-1440.webp 1440w, /images/nice/wall-2880.webp 2880w" sizes="100vw" alt="" loading="lazy" decoding="async" />
            </picture>
          )}
        </div>
        <div className={styles.stage} ref={stage}>
          <div className={styles.sheet} ref={sheet}>
            <picture>
              <source media="(orientation: portrait)" type="image/avif" srcSet={`/images/nice/${state === "still" ? "shot" : "whole"}-tall.avif`} />
              <source media="(orientation: portrait)" type="image/webp" srcSet={`/images/nice/${state === "still" ? "shot" : "whole"}-tall.webp`} />
              <source type="image/avif" srcSet={`/images/nice/${state === "still" ? "shot" : "whole"}.avif`} />
              <img src={`/images/nice/${state === "still" ? "shot" : "whole"}.webp`} alt="" fetchPriority="high" decoding="async" />
            </picture>
          </div>
          <canvas ref={canvas} aria-hidden="true" />
        </div>
        <div className={styles.dark} ref={dark} />
      </div>
      <div className={styles.beats}>
        <div className={styles.first} data-beat>
          <p className={styles.dare}>
            <button type="button" onClick={() => hit()}>
              Hit the glass
            </button>
            <span role="status">{count === null ? "" : count ? REPLIES[count - 1] : NEW_GLASS}</span>
          </p>
          {first}
        </div>
        <div className={styles.beat} data-beat>
          <div>
            <h2 className="cut">It’s flat</h2>
            <p>The bullet, the cracks and the dust are all ink on paper. The real front is clear acrylic, and there’s nothing wrong with it.</p>
          </div>
        </div>
        <div className={styles.beat} data-beat>
          <div>
            <h2 className="cut">Not a blink</h2>
            <p>His face is built from lines, the way a banknote does it. Across the room he’s watching you. Up close he’s all pattern.</p>
          </div>
        </div>
        <div className={`${styles.beat} ${styles.last}`} data-beat>
          <div>
            <h2 className="cut">Hang him up</h2>
            <p>Framed in matte black wood, and ready for the wall when he lands.</p>
            {closer}
          </div>
        </div>
      </div>
    </section>
  );
}
