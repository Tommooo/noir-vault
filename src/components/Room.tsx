"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Camera, Room as Engine } from "@/lib/room/engine";
import { between, follow, stops } from "@/lib/room/ride";
import styles from "./Room.module.css";

/** Frames slower than this many milliseconds make the moving picture draw a little smaller. */
const SLOW = 21;
const STILL = "/images/franklin/room/still";

/**
 * The page opens on the framed print on its wall, drawn live. Scrolling walks the camera round it, one view for each
 * set of words. The still picture underneath shows first, and stays if it cannot be drawn.
 */
export default function Room({ first, closer }: { first: ReactNode; closer: ReactNode }) {
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const seat = useRef<HTMLDivElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"wait" | "live" | "still">("wait");

  useEffect(() => {
    const [section, box, screen, place] = [root.current!, stage.current!, canvas.current!, seat.current!];
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const beats = [...section.querySelectorAll<HTMLElement>("[data-beat]")];
    const words = beats.map((beat) => beat.querySelector<HTMLElement>("[data-words]")!);
    let engine: Engine | null = null;
    let gone = false;
    let onScreen = true;
    let raf = 0;
    let before = 0;
    let [w, h, top] = [0, 0, 0];
    let marks: number[] = [];
    let list: Camera[] = [];
    let now: Camera | null = null;
    let speed: Camera | null = null;
    let last = 0;
    let [mx, my, tx, ty] = [0, 0, 0, 0];
    let [born, stirred, scrolledAt] = [0, 0, 0];
    let [sharp, slow] = [1, 0];
    const clock = () => performance.now() / 1000;

    const measure = () => {
      [w, h] = [box.clientWidth, box.clientHeight];
      top = section.getBoundingClientRect().top + window.scrollY;
      // The stylesheet says where the print hangs on the first screen. Reading it back keeps the live one on top of the still one.
      const [at, from] = [place.getBoundingClientRect(), box.getBoundingClientRect()];
      list = stops({ x: at.left + at.width / 2, y: at.top - from.top + at.height / 2, width: at.width }, w, h);
      marks = beats.map((beat) => top + beat.offsetTop + beat.offsetHeight / 2 - h / 2);
      marks[0] = top;
      // The last stop is where the picture lets go of the screen.
      marks[marks.length - 1] = top + section.offsetHeight - h;
      now = null;
      wake();
    };

    const where = () => {
      const y = window.scrollY;
      const i = marks.findIndex((mark, k) => k + 1 === marks.length || y < marks[k + 1]);
      return i + 1 === marks.length ? i : Math.max(0, i + (y - marks[i]) / (marks[i + 1] - marks[i]));
    };

    const draw = (stamp: number) => {
      raf = 0;
      const gap = Math.min(100, stamp - before || 16);
      before = stamp;
      const dt = Math.min(0.05, gap / 1000);
      const time = clock();
      const at = where();
      const still = calm.matches;
      // A jump down the page, from a menu link for instance, lands straight on the right view.
      if (Math.abs(at - last) > 1.2) now = null;
      last = at;
      const to = between(list, still ? Math.round(at) : at);
      if (!now || !speed || still) {
        now = { ...to };
        speed = Object.fromEntries(Object.keys(to).map((key) => [key, 0])) as Camera;
      }
      const moving = !still && follow(now, speed, to, 7.5, dt);

      // Words are up while the camera rests, and gone while it moves. The first set goes once it has been scrolled past.
      const passed = window.scrollY - top;
      const opening = Math.min(1, Math.max(0, 1 - (passed - (w > h ? 0 : 96)) / (h * 0.3)));
      let up = w > h ? 0 : opening;
      words.forEach((word, i) => {
        const seen = i ? Math.min(1, Math.max(0, (0.44 - Math.abs(at - i)) / 0.14)) : opening;
        word.style.opacity = seen.toFixed(3);
        if (i) up = Math.max(up, Math.min(1, Math.max(0, (0.52 - Math.abs(at - i)) / 0.2)));
      });
      shade.current!.style.opacity = up.toFixed(3);

      // The room leans a little with the mouse. With no mouse it sways, and settles once nobody is touching it.
      const quiet = still ? 0 : Math.max(0, 1 - Math.max(0, time - stirred - 10) / 4) * Math.min(1, (time - born) / 3);
      mx += (tx - mx) * (1 - Math.exp(-dt * 4));
      my += (ty - my) * (1 - Math.exp(-dt * 4));
      const busy = moving || time - scrolledAt < 0.2;
      if (engine) {
        // On the move, a slow graphics chip gets fewer dots, never fewer frames. Held still, everyone gets a sharp picture.
        const dots = busy || quiet ? Math.min(window.devicePixelRatio || 1, 2) * sharp : Math.min(window.devicePixelRatio || 1, 2.5);
        engine.resize(Math.round(w * dots), Math.round(h * dots));
        const sway = quiet * 0.035;
        engine.draw({ ...now, yaw: now.yaw + mx * 0.05 + Math.sin((time - born) * 0.5) * sway, pitch: now.pitch - my * 0.03 + (1 - Math.cos((time - born) * 0.36)) * sway * 0.3 }, now.dist);
        if (gap < 100) slow = slow * 0.9 + gap * 0.1;
        if (slow > SLOW) {
          slow = 12;
          sharp = Math.max(0.5, sharp * 0.84);
        }
      }
      if (onScreen && (busy || (engine && quiet > 0) || Math.abs(tx - mx) + Math.abs(ty - my) > 0.002)) wake();
      else before = 0;
    };
    function wake() {
      if (!raf && !gone && list.length) raf = requestAnimationFrame(draw);
    }

    const point = (event: PointerEvent) => {
      if (event.pointerType === "touch" || calm.matches) return;
      tx = (event.clientX / window.innerWidth) * 2 - 1;
      ty = (event.clientY / window.innerHeight) * 2 - 1;
      wake();
    };
    const scrolled = () => {
      stirred = scrolledAt = clock();
      document.body.toggleAttribute("data-past", window.scrollY > marks[marks.length - 1] + h - 90);
      wake();
    };
    const seen = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      if (onScreen) wake();
    });
    const sized = new ResizeObserver(measure);
    seen.observe(box);
    sized.observe(box);
    sized.observe(section);
    measure();
    window.addEventListener("scroll", scrolled, { passive: true });
    window.addEventListener("pointermove", point, { passive: true });
    const lost = (event: Event) => {
      event.preventDefault();
      engine = null;
      setState("still");
    };
    screen.addEventListener("webglcontextlost", lost);

    // The words and the still picture come first. The room is fetched once the page has settled.
    const later = window.setTimeout(async () => {
      try {
        const { createRoom, loadArt } = await import("@/lib/room/engine");
        const art = await loadArt(box.clientHeight > box.clientWidth, place.querySelector("img")!.currentSrc.endsWith(".avif"));
        if (gone) return;
        const made = await createRoom(screen, art);
        if (gone) return made.drop();
        engine = made;
      } catch {
        if (!gone) setState("still");
        return;
      }
      born = stirred = clock();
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
      screen.removeEventListener("webglcontextlost", lost);
      engine?.drop();
    };
  }, []);

  return (
    <section className={styles.ride} ref={root} data-state={state} aria-label="The print, up close">
      <div className={styles.hold} ref={stage}>
        <div className={styles.seat} ref={seat}>
          <picture>
            <source media="(orientation: portrait)" type="image/avif" srcSet={`${STILL}-tall.avif`} />
            <source media="(orientation: portrait)" type="image/webp" srcSet={`${STILL}-tall.webp`} />
            <source type="image/avif" srcSet={`${STILL}-wide.avif`} />
            <img src={`${STILL}-wide.webp`} alt="" fetchPriority="high" decoding="async" />
          </picture>
        </div>
        <canvas ref={canvas} aria-hidden="true" />
        <div className={styles.shade} ref={shade} data-testid="shade" />
      </div>
      <div className={styles.beats}>
        <div className={styles.first} data-beat>
          {first}
        </div>
        <div className={styles.beat} data-beat>
          <div data-words>
            <h2>The bullet</h2>
            <p>It’s printed. So are the cracks.</p>
          </div>
        </div>
        <div className={styles.beat} data-beat>
          <div data-words>
            <h2>The front</h2>
            <p>One clear sheet of acrylic, with no cracks in it.</p>
          </div>
        </div>
        <div className={`${styles.beat} ${styles.last}`} data-beat>
          <div data-words>
            <h2>The frame</h2>
            <p>Satin black wood, ready to hang.</p>
            {closer}
          </div>
        </div>
      </div>
    </section>
  );
}
