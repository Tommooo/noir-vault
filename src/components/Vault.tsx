"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { between, follow, ITEMS, lookAt, stops, type ItemId, type Shot } from "@/lib/vault/journey";
import styles from "./Vault.module.css";

/** Frames slower than this many milliseconds make the picture draw a little smaller. */
const SLOW = 21;

/**
 * The X-ray itself. It is drawn live, so it turns with the pointer and opens as the page scrolls.
 * The still picture underneath shows first, and stays if the browser cannot draw the live one.
 */
export default function Vault({ first, closer }: { first: ReactNode; closer: ReactNode }) {
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const wood = useRef<HTMLDivElement>(null);
  const dark = useRef<HTMLDivElement>(null);
  const light = useRef<HTMLDivElement>(null);
  const choose = useRef<(item: ItemId | null) => void>(() => {});
  const [live, setLive] = useState(false);
  const [picked, setPicked] = useState<ItemId | null>(null);

  useEffect(() => {
    const [section, box, screen, frame] = [root.current!, stage.current!, canvas.current!, wood.current!];
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const beats = [...section.querySelectorAll<HTMLElement>("[data-beat]")];
    let engine: import("@/lib/vault/xray").Xray | null = null;
    let gone = false;
    let raf = 0;
    let before = 0;
    let onScreen = true;
    let item: ItemId | null = null;
    let [mx, my, tx, ty] = [0, 0, 0, 0];
    let [w, h, wide] = [0, 0, true];
    let marks: number[] = [];
    let tops: number[] = [];
    let list: Shot[] = [];
    let now: Shot | null = null;
    let speed: Shot | null = null;
    let hold = { w: 0, h: 0, x: 0, y: 0 };
    let sharp = 1;
    let slow = 0;
    let time = 0;
    let born = 0;
    let last = 0;
    const words = beats.map((beat, i) => beat.querySelector<HTMLElement>(i ? ":scope > div" : "h1")!);

    const measure = () => {
      w = box.clientWidth;
      h = box.clientHeight;
      wide = w / h > 1;
      // The print at the end of the ride, in pixels: five wide to seven tall, like the real one.
      const tall = wide ? h * 0.72 : Math.min(h * 0.4, (w * 0.7 * 7) / 5);
      hold = { h: tall, w: (tall * 5) / 7, x: wide ? w * 0.68 : w * 0.5, y: wide ? h * 0.49 : h * 0.3 };
      list = stops(wide, { zoom: hold.w / (wide ? h : w), right: (hold.x / w) * 2 - 1, up: 1 - (hold.y / h) * 2 });
      const top = section.getBoundingClientRect().top + window.scrollY;
      marks = beats.map((beat) => top + beat.offsetTop + beat.offsetHeight / 2 - h / 2);
      marks[0] = top;
      // The last stop is where the picture lets go, so the print and its words leave together.
      marks[marks.length - 1] = top + section.offsetHeight - h;
      tops = words.map((word) => word.getBoundingClientRect().top + window.scrollY);
      frame.style.cssText = `width:${hold.w}px;height:${hold.h}px;left:${hold.x - hold.w / 2}px;top:${hold.y - hold.h / 2}px;--wood:${hold.w * 0.036}px`;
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
      const to = item && Math.round(at) === 3 ? { ...lookAt(item, wide) } : between(list, calm ? Math.round(at) : at);
      const loose = 1 - to.frame;
      mx += (tx - mx) * (1 - Math.exp(-dt * 6));
      my += (ty - my) * (1 - Math.exp(-dt * 6));
      if (!now || !speed || calm) {
        now = { ...to };
        speed = Object.fromEntries(Object.keys(to).map((key) => [key, 0])) as Shot;
      }
      const moving = !calm && follow(now, speed, { ...to, time: 0 }, item ? 5 : 9, dt);
      const lean = calm ? 0 : loose;
      // Words show while the camera holds, and are gone before they reach the top of the screen.
      words.forEach((word, i) => {
        const near = (0.46 - Math.abs(at - i)) / 0.12;
        // Where these words start to go: before they cross the money on a phone, just under the header elsewhere,
        // and never while they rest. The list waits for the header, as people stop to use it.
        const edge = Math.min(wide || i === 3 ? 92 : h * 0.42, tops[i] - marks[i] - 8);
        const clear = i + 1 === words.length ? 1 : (tops[i] - window.scrollY - edge + 40) / 40;
        word.style.opacity = String(Math.min(1, Math.max(0, Math.min(near, clear))));
      });
      dark.current!.style.opacity = String((1 - now.paper) * loose);
      light.current!.style.opacity = String(now.paper * loose);

      const k = now.frame;
      const cut = (edge: number) => `${Math.max(0, edge * Math.min(1, k * 1.02)).toFixed(1)}px`;
      box.style.clipPath = k > 0.001 ? `inset(${cut(hold.y - hold.h / 2)} ${cut(w - hold.x - hold.w / 2)} ${cut(h - hold.y - hold.h / 2)} ${cut(hold.x - hold.w / 2)})` : "";
      const done = Math.max(0, Math.min(1, (k - 0.93) / 0.07));
      frame.style.opacity = String(done);
      frame.style.pointerEvents = done > 0.9 ? "auto" : "none";
      frame.style.transform = `scale(${1.05 - done * 0.05})`;

      if (engine) {
        // Phones draw at most twice their layout size; a slow graphics chip gets fewer dots, never fewer frames.
        born ||= stamp;
        // One swing as it comes alive, so it is plainly not a flat picture.
        const age = (stamp - born) / 2800;
        const swing = age < 1 && lean ? Math.sin(age * Math.PI * 2) * (1 - age) ** 1.5 * 0.42 * Math.max(0, 1 - at * 3) : 0;
        if (age < 1) wake();
        const dots = Math.min(window.devicePixelRatio || 1, 2) * sharp;
        engine.resize(Math.round(w * dots), Math.round(h * dots));
        engine.draw({ ...now, yaw: now.yaw + swing + mx * 0.2 * lean, pitch: now.pitch + my * 0.13 * lean, time: Math.floor(time * 4) / 4 });
        if (box.dataset.live !== "true") {
          box.dataset.live = "true";
          setLive(true);
        }
        if (moving && gap < 100) {
          slow = slow * 0.9 + gap * 0.1;
          if (slow > SLOW && sharp > 0.45) {
            sharp *= 0.84;
            slow = 12;
          }
        }
      }
      if (onScreen && (moving || Math.abs(tx - mx) + Math.abs(ty - my) > 0.002)) wake();
      else before = 0;
    };
    function wake() {
      if (!raf && !gone) raf = requestAnimationFrame(draw);
    }

    const point = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      tx = (event.clientX / window.innerWidth) * 2 - 1;
      ty = (event.clientY / window.innerHeight) * 2 - 1;
      wake();
    };
    // A finger sliding sideways turns it, and letting go lets it settle back. Up and down is always the page.
    let start: number | null = null;
    const press = (event: PointerEvent) => { if (event.pointerType === "touch") start = event.clientX; };
    const slide = (event: PointerEvent) => {
      if (start === null) return;
      tx = Math.max(-2.4, Math.min(2.4, ((event.clientX - start) / w) * 4));
      wake();
    };
    const release = () => {
      if (start === null) return;
      start = null;
      tx = ty = 0;
      wake();
    };
    const clock = window.setInterval(() => {
      if (!onScreen || still.matches || document.hidden || !engine) return;
      time += 0.25;
      wake();
    }, 250);

    choose.current = (next) => { item = next; wake(); };
    const leaving = () => {
      wake();
      document.body.toggleAttribute("data-past", window.scrollY > marks[marks.length - 1]);
      if (item && Math.abs(where() - 3) > 0.42) { item = null; setPicked(null); }
    };
    const seen = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; if (onScreen) wake(); });
    const sized = new ResizeObserver(measure);
    seen.observe(box);
    sized.observe(box);
    sized.observe(section);
    measure();
    window.addEventListener("scroll", leaving, { passive: true });
    window.addEventListener("pointermove", point, { passive: true });
    section.addEventListener("pointerdown", press, { passive: true });
    section.addEventListener("pointermove", slide, { passive: true });
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    const lost = (event: Event) => { event.preventDefault(); engine = null; delete box.dataset.live; setLive(false); };
    screen.addEventListener("webglcontextlost", lost);

    let worker: Worker | null = null;
    // Words and the still picture come first; the live one is worked out once the page has settled.
    const later = window.setTimeout(() => {
      worker = new Worker(new URL("../lib/vault/worker.ts", import.meta.url), { type: "module" });
      worker.onmessage = async ({ data }) => {
        worker?.terminate();
        const { createXray } = await import("@/lib/vault/xray");
        if (gone) return;
        engine = createXray(screen, data);
        measure();
      };
    }, 250);

    return () => {
      gone = true;
      document.body.removeAttribute("data-past");
      cancelAnimationFrame(raf);
      window.clearTimeout(later);
      window.clearInterval(clock);
      worker?.terminate();
      seen.disconnect();
      sized.disconnect();
      window.removeEventListener("scroll", leaving);
      window.removeEventListener("pointermove", point);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      section.removeEventListener("pointerdown", press);
      section.removeEventListener("pointermove", slide);
      screen.removeEventListener("webglcontextlost", lost);
      engine?.drop();
    };
  }, []);

  return (
    <section className={styles.journey} ref={root} aria-label="The print, X-rayed">
      <div className={styles.hold}>
        <div className={styles.stage} ref={stage}>
          <picture className={styles.still}>
            <source type="image/avif" srcSet="/images/xray/front-1000.avif 1000w, /images/xray/front-2000.avif 2000w" sizes="240vmin" />
            <img src="/images/xray/front-1000.webp" srcSet="/images/xray/front-1000.webp 1000w, /images/xray/front-2000.webp 2000w" sizes="240vmin" alt="" width={2000} height={2000} fetchPriority="high" decoding="async" />
          </picture>
          <canvas ref={canvas} data-live={live} aria-hidden="true" />
        </div>
        {/* A shortcut for a finger or mouse. The button beside it does the same for everyone. */}
        {/* A little shade behind the words, black over the film and white over the screen. */}
        <div className={styles.dark} ref={dark} />
        <div className={styles.light} ref={light} />
        <div className={styles.wood} ref={wood} aria-hidden="true" onClick={() => root.current?.querySelector<HTMLElement>("[aria-haspopup=dialog]")?.click()} />
      </div>
      <div className={styles.beats}>
        <div className={styles.first} data-beat>
          {first}
        </div>
        <div className={styles.beat} data-beat>
          <div>
            <h2>Locked</h2>
            <p>Sixteen bolts, four combination wheels and three clocks. Not one of them can keep a secret.</p>
          </div>
        </div>
        <div className={styles.beat} data-beat>
          <div>
            <h2>Loaded</h2>
            <p>Airport scanners colour paper orange and metal blue. So the money glows.</p>
          </div>
        </div>
        <div className={`${styles.beat} ${styles.list}`} data-beat>
          <div>
            <h2>Declared</h2>
            <ul>
              {ITEMS.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-pressed={picked === item.id}
                    onClick={() => {
                      const next = picked === item.id ? null : item.id;
                      setPicked(next);
                      choose.current(next);
                    }}
                  >
                    <span>{item.count}</span> {item.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className={`${styles.beat} ${styles.last}`} data-beat>
          <div>
            <h2>Framed</h2>
            <p>That view, printed on fine-art paper and framed in matte black.</p>
            {closer}
          </div>
        </div>
      </div>
    </section>
  );
}
