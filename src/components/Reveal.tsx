"use client";

import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { prefersReducedMotion } from "@/lib/motion";

export default function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;

    const show = () => {
      node.dataset.reveal = "in";
    };

    if (prefersReducedMotion() || typeof IntersectionObserver === "undefined") {
      show();
      return;
    }

    node.dataset.reveal = "wait";

    const revealIfNeeded = () => {
      const box = node.getBoundingClientRect();
      if (box.bottom > 0 && box.top < window.innerHeight * 0.92) show();
    };

    revealIfNeeded();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top < window.innerHeight) {
            show();
            observer.disconnect();
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.01 },
    );
    observer.observe(node);
    window.addEventListener("scroll", revealIfNeeded, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", revealIfNeeded);
    };
  }, []);

  return (
    <div
      ref={ref}
      className={className}
      style={delay ? ({ ["--reveal-delay" as string]: `${delay}s` } as CSSProperties) : undefined}
    >
      {children}
    </div>
  );
}
