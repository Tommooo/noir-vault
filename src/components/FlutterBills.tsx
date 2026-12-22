"use client";

import { useEffect, useRef } from "react";
import styles from "./FlutterBills.module.css";

// Each plane moves inside one of the two gutters beside the frame.
const notes = [
  { side: "left", shape: "curled", travel: 36 },
  { side: "left", shape: "flat", travel: -16 },
  { side: "left", shape: "curled", travel: -52 },
  { side: "right", shape: "flat", travel: 20 },
  { side: "right", shape: "curled", travel: 54 },
] as const;

export default function FlutterBills() {
  const field = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scene = field.current;
    if (!scene) return;
    const nativeScroll = CSS.supports("animation-timeline: scroll(root)");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const planes = Array.from(scene.querySelectorAll<HTMLElement>("span"));
    let frame = 0;

    function position() {
      frame = 0;
      const progress = motion.matches ? 0 : Math.min(1, Math.max(0, window.scrollY / window.innerHeight));
      planes.forEach((plane, i) => {
        plane.style.transform = `translate3d(0,${progress * notes[i].travel}px,0)`;
      });
    }

    function queue() {
      if (!frame && !motion.matches) frame = requestAnimationFrame(position);
    }

    const observer = new IntersectionObserver(([entry]) => {
      scene.dataset.visible = String(entry.isIntersecting);
      if (nativeScroll) return;
      if (entry.isIntersecting) {
        queue();
        window.addEventListener("scroll", queue, { passive: true });
      } else {
        window.removeEventListener("scroll", queue);
      }
    });
    observer.observe(scene);
    if (!nativeScroll) motion.addEventListener("change", position);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      motion.removeEventListener("change", position);
    };
  }, []);

  return (
    <div className={styles.field} data-testid="flutter-bills" ref={field} aria-hidden="true">
      {notes.map(({ side, shape, travel }, i) => (
        <span key={i} className={styles[side]} style={{ ["--travel" as string]: `${travel}px` }}>
          <img
            alt=""
            src={`/images/v5/bill-${shape}.webp`}
            width="560"
            height={shape === "flat" ? 235 : 321}
            decoding="async"
            fetchPriority="low"
          />
        </span>
      ))}
    </div>
  );
}
