import { useLayoutEffect, useRef, type ReactNode } from "react";
import styles from "./VaultOpening.module.css";

// Centers (% of the viewport), width (% of the composition), rotation and curl.
// Keep the silhouettes staggered and the most legible portraits in the foreground.
type Note = [x: number, y: number, width: number, angle: number, curled?: boolean];

const portrait: Note[] = [
  [17, 3, 74, 12], [81, 5, 72, 159], [16, 18, 68, -34], [73, 16, 74, 22],
  [24, 30, 76, 165], [83, 29, 73, -17], [20, 42, 69, 36], [72, 41, 78, -5],
  [17, 55, 74, -9], [77, 55, 71, 202], [26, 67, 74, -27], [85, 70, 69, 20],
  [18, 81, 78, 11], [78, 82, 76, -34], [23, 96, 75, 162], [86, 96, 81, 17],
  [48, 9, 65, -58], [7, 24, 72, 69, true], [86, 17, 67, 119],
  [43, 32, 60, 145], [98, 42, 66, 83, true], [7, 45, 76, -54], [46, 52, 65, 201],
  [62, 59, 63, 33], [16, 68, 62, 148, true], [74, 79, 74, 62],
  [30, 88, 78, 37], [60, 99, 70, -10, true],
  [4, 6, 66, 29], [46, 20, 71, 44, true], [87, 31, 64, -31],
  [18, 37, 67, 113], [87, 58, 72, 137], [16, 62, 64, 48, true],
  [43, 75, 72, -32], [97, 91, 72, 36], [51, 47, 77, -3, true],
];

const landscape: Note[] = [
  [9, 6, 37, 18], [35, 9, 38, -34], [62, 6, 37, 14], [92, 5, 39, 164],
  [8, 27, 39, 150], [36, 30, 37, 10], [63, 28, 38, -21], [92, 29, 35, 14],
  [8, 52, 36, 19], [37, 52, 40, 164], [63, 50, 37, 26], [93, 50, 39, -36],
  [10, 72, 36, -18], [38, 74, 38, 16], [65, 72, 37, 156], [92, 72, 37, -14],
  [9, 96, 38, 16], [38, 94, 39, 145], [67, 92, 39, 24], [96, 96, 35, 160],
  [14, 18, 36, 49, true], [41, 10, 32, 179], [72, 24, 34, -41],
  [92, 31, 33, 82, true], [6, 53, 35, -54], [27, 71, 35, 123],
  [76, 42, 34, 116], [85, 59, 36, 146], [52, 67, 34, 63], [48, 84, 37, 28, true], [70, 94, 34, 161],
  [12, 90, 36, 24], [94, 85, 36, -40], [52, 23, 37, 38, true],
  [26, 40, 35, -11], [69, 57, 35, 41], [47, 51, 38, -6, true],
];

function Pile({ notes, className }: { notes: Note[]; className: string }) {
  return (
    <div className={className} aria-hidden="true">
      {notes.map(([x, y, width, angle, curled], i) => (
        <span
          key={i}
          className={styles.note}
          data-curled={curled}
          style={{
            left: x + "%",
            top: y + "%",
            width: `max(${width}%, 30svh)`,
            transform: pose(0, 0, angle, 1),
          }}
        >
          <img
            src={`/images/v5/bill-${curled ? "curled" : "flat"}.webp`}
            width={curled ? 825 : 960}
            height={curled ? 473 : 403}
            decoding="async"
            alt=""
          />
        </span>
      ))}
    </div>
  );
}

function pose(dx: number, dy: number, angle: number, scale: number) {
  return `translate3d(${dx}vw, ${dy}svh, 0) rotate(${angle}deg) scale(${scale})`;
}

function clamp(value: number) {
  return Math.max(0, Math.min(1, value));
}

function prepareFall(container: Element, notes: Note[]) {
  const sprites = container.querySelectorAll<HTMLElement>("span");
  return notes.map(([x, y, , angle], index) => {
    const side = x < 50 ? -1 : 1;
    const variation = ((index * 17) % 29) / 29;
    const distance = 48 - Math.abs(x - 50);
    const spin = (index % 3 ? side : -side) * (84 + 178 * variation);
    const style = sprites[index].style;

    return (progress: number) => {
      // Loosen the top first. The central notes peel outwards, then accelerate down.
      const t = clamp(progress * (1.26 - 0.35 * variation) - y * 0.0012);
      const drift = Math.sin(t * Math.PI * 2) * (4 + 6 * variation);
      const dx = side * (distance * (1 - (1 - t) ** 3) + drift);
      const dy = t * (12 + 10 * variation) + t * t * (110 - y * 0.65);
      const scale = 1 - t * (0.68 + variation * 0.25);
      style.transform = pose(dx, dy, angle + t * spin, scale);
      style.opacity = String(clamp((1 - progress) * 3.5 - variation * 0.65));
    };
  });
}

export default function VaultOpening({ children }: { children: ReactNode }) {
  const runway = useRef<HTMLDivElement>(null);
  const curtain = useRef<HTMLDivElement>(null);
  const product = useRef<HTMLDivElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const vignette = useRef<HTMLDivElement>(null);
  const cue = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    const track = runway.current!;
    const scene = curtain.current!;
    const hero = product.current!;
    const backdrop = shade.current!;
    const edges = vignette.current!;
    const button = cue.current!;
    const narrow = matchMedia("(max-aspect-ratio: 4/5)");
    let fall: ReturnType<typeof prepareFall>;
    let distance = 1;
    let frame = 0;
    let previous = -1;

    function paint() {
      frame = 0;
      const progress = clamp(window.scrollY / distance);
      if (progress === previous) return;
      previous = progress;

      const done = progress === 1;
      if (scene.hidden !== done) scene.hidden = done;
      // Let the shopper use the controls as soon as the last bills clear them.
      const covered = progress < 0.85;
      if (hero.inert !== covered) hero.inert = covered;
      if (done) {
        // Release the entire effect. Nothing in the shopping flow stays promoted.
        hero.style.transform = "";
        return;
      }

      hero.style.transform = `translate3d(0, ${(progress - 1) * distance * 0.9}px, 0)`;
      backdrop.style.opacity = String(clamp(1 - progress * 2));
      edges.style.opacity = String(clamp(1.15 - progress * 1.6));
      button.style.opacity = String(clamp(1 - progress * 5));
      if (button.inert !== (progress >= 0.2)) button.inert = progress >= 0.2;
      for (const move of fall) move(progress);
    }

    function onScroll() {
      if (!frame && (previous !== 1 || window.scrollY < distance)) {
        frame = requestAnimationFrame(paint);
      }
    }

    function measure() {
      // Allow for fractional scroll positions at an anchor on high-DPI screens.
      distance = Math.max(1, track.offsetHeight - 1);
      fall = narrow.matches
        ? prepareFall(scene.querySelector(`.${styles.portrait}`)!, portrait)
        : prepareFall(scene.querySelector(`.${styles.landscape}`)!, landscape);
      previous = -1;
      cancelAnimationFrame(frame);
      paint();
    }

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    narrow.addEventListener("change", measure);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pageshow", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      narrow.removeEventListener("change", measure);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pageshow", onScroll);
    };
  }, []);

  return (
    <>
      <div id="vault-opening" className={styles.runway} ref={runway}>
        <div className={styles.curtain} ref={curtain} data-testid="vault-curtain">
          <div className={styles.shade} ref={shade} />
          <Pile className={styles.portrait} notes={portrait} />
          <Pile className={styles.landscape} notes={landscape} />
          <div ref={vignette} className={styles.vignette} />
          <button
            ref={cue}
            type="button"
            className={styles.cue}
            onClick={() => window.scrollTo({ top: runway.current!.offsetHeight, behavior: "smooth" })}
          >
            Scroll to reveal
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
