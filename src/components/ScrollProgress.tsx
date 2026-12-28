"use client";

import { useEffect, useRef } from "react";

export default function ScrollProgress() {
  const fill = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const node = fill.current;
    if (!node) return;

    let max = 1;
    const cache = () => {
      max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    };
    const update = () => {
      const progress = Math.max(0, Math.min(1, window.scrollY / max));
      node.style.transform = `scaleY(${progress.toFixed(4)})`;
    };

    const onResize = () => {
      cache();
      update();
    };

    cache();
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <div className="scroll-thread" aria-hidden="true" data-testid="scroll-thread">
      <span ref={fill} />
    </div>
  );
}
