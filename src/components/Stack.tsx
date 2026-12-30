"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import art from "./stack-art.json";
import styles from "./Stack.module.css";

/** The bar from the poster, made by artwork/stack/poster.py. Its cash drops in once, the first time it is scrolled to. */
export default function Stack() {
  const drawing = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const node = drawing.current;
    // Already on screen or above it: leave it full, so nothing blinks out in front of anyone.
    if (!node || window.matchMedia("(prefers-reduced-motion: reduce)").matches || node.getBoundingClientRect().top < window.innerHeight) return;
    node.dataset.state = "empty";
    const seen = new IntersectionObserver(
      (entries) => {
        if (!entries.at(-1)!.isIntersecting) return;
        node.dataset.state = "filling";
        seen.disconnect();
      },
      { threshold: 0.45 },
    );
    seen.observe(node);
    return () => {
      seen.disconnect();
      delete node.dataset.state;
    };
  }, []);

  const { bar, straps, last, line } = art;
  return (
    <svg
      ref={drawing}
      className={styles.stack}
      data-testid="stack"
      viewBox={`${bar.x - bar.strokeWidth / 2} ${bar.y - bar.strokeWidth / 2} ${bar.width + bar.strokeWidth} ${bar.height + bar.strokeWidth}`}
      role="img"
      aria-label="The loading bar from the poster, filled to 63% with banded cash"
    >
      <clipPath id="bar">
        <rect {...bar} strokeWidth={undefined} />
      </clipPath>
      <g clipPath="url(#bar)" stroke="#0b0b0b" strokeWidth={line} strokeLinejoin="round" strokeLinecap="round">
        {straps.map((strap, i) => (
          <g key={i} className={styles.strap} style={{ "--i": i } as CSSProperties} dangerouslySetInnerHTML={{ __html: strap }} />
        ))}
        <g className={styles.last} style={{ "--i": straps.length } as CSSProperties} dangerouslySetInnerHTML={{ __html: last }} />
      </g>
      <rect {...bar} fill="none" stroke="#0b0b0b" />
    </svg>
  );
}
