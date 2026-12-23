import type { Ref } from "react";
import styles from "./VaultBurst.module.css";

// Pose at the crest of the burst. Offsets from the doorway are in viewport
// percentages. Paint from the smallest notes in the vault to the nearest.
type Note = [x: number, y: number, width: number, roll: number, curled?: boolean];
const notes: Note[] = [
  [2, 0, 6, -52], [-7, -1, 8, 32, true], [5, -4, 9, 15],
  [-9, -6, 10, -25], [10, 6, 12, 44, true], [5, -13, 13, 24],
  [-30, -1, 15, -52, true], [25, -7, 16, 163], [-17, -15, 17, 19],
  [6, 16, 19, -8, true], [27, 4, 21, 39], [-22, 24, 23, -31],
  [-3, -29, 23, -24, true], [-44, 12, 24, 35, true], [48, -14, 27, 62],
  [28, -23, 29, -18], [-37, -21, 32, 54, true], [17, 36, 35, 26],
  [-39, 41, 39, 160], [41, 15, 42, -13, true], [-13, 8, 45, 8, true],
];

function Sprite({ curled = false }: { curled?: boolean }) {
  return (
    <img
      src={`/images/v5/bill-${curled ? "curled" : "flat"}.webp`}
      width={curled ? 825 : 960}
      height={curled ? 473 : 403}
      decoding="async"
      fetchPriority="low"
      alt=""
    />
  );
}

export default function VaultBurst({ ref }: { ref?: Ref<HTMLDivElement> }) {
  return (
    <div className={styles.burst} ref={ref} data-testid="vault-burst" aria-hidden="true">
      <div className={styles.rain}>
        {[6, 84, 34, 93, 17, 71, 49, 23, 63, 95].map((left, index) => (
          <span key={left} style={{ left: left + "%", animationDelay: `${-index * 0.68}s` }}>
            <Sprite curled={index % 3 !== 0} />
          </span>
        ))}
      </div>
      {notes.map(([, , width, , curled], index) => (
        <span
          key={index}
          data-note={index}
          data-curled={curled}
          style={{ width: `min(${width}vw, ${width * 0.85}svh)` }}
        >
          <Sprite curled={curled} />
        </span>
      ))}
    </div>
  );
}

function clamp(n: number) {
  return Math.min(1, Math.max(0, n));
}

export function prepareBurst(root: HTMLElement) {
  const rain = root.querySelector<HTMLElement>(`.${styles.rain}`)!;
  const sprites = root.querySelectorAll<HTMLElement>("[data-note]");
  const flights = notes.map(([x, y, width, roll], index) => {
    const style = sprites[index].style;
    const side = Math.sign(x);
    const spin = (index % 2 ? -1 : 1) * (160 + (index % 5) * 90);
    const launch = 0.54 + (45 - width) * 0.0025 + (index % 3) * 0.008;

    return (progress: number, fall: number, part: number) => {
      const t = clamp((progress - launch) / (0.7 - launch));
      const spread = 1 - (1 - t) ** 2;
      const time = progress - 0.7;
      const flutter = Math.sin(time * (16 + (index % 4) * 6));
      // A short outward impulse gives way to gravity. The closest bills
      // travel fastest. Guide the last few to the sides as the print appears.
      const dx = (x + side * 4 * flutter) * spread + side * (55 - Math.abs(x)) * part;
      const dy = y * spread + width * 5 * time * t + 48 * fall ** 2;
      const scale = 0.12 + spread * 0.88 + fall * 0.2;
      const tilt = (index % 5 - 2) * 15 + side * flutter * 36;
      style.opacity = String(clamp(t * 5));
      style.transform = `translate3d(${dx}vw, ${dy}svh, 0) perspective(600px) rotate(${roll + spin * time}deg) rotateX(${tilt}deg) scale(${scale})`;
    };
  });

  return (progress: number) => {
    // Only run the additional rain while it can actually be seen.
    const intensity = clamp(Math.min(progress - 0.61, 0.91 - progress) / 0.1);
    rain.toggleAttribute("data-active", intensity > 0);
    if (progress <= 0.54 || progress >= 0.94) {
      // Drop the moving layers at both ends, including on a quick rewind.
      if (root.style.opacity) {
        root.style.opacity = "";
        rain.style.opacity = "";
        for (const sprite of sprites) sprite.style.transform = "";
      }
      return;
    }

    root.style.opacity = String(clamp((0.94 - progress) / 0.1));
    // Hand off to the storefront's edge rain before the controls are exposed.
    rain.style.opacity = String(intensity);
    const fall = clamp((progress - 0.7) / 0.27);
    const t = clamp((progress - 0.8) / 0.14);
    const part = t ** 2 * (3 - 2 * t);
    for (const fly of flights) fly(progress, fall, part);
  };
}
