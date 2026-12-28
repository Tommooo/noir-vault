"use client";

import { useEffect, useRef } from "react";

export default function ScrollProgress() {
  const fill = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const node = fill.current;
    if (!node) return;

    const update = () => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const progress = Math.max(0, Math.min(1, window.scrollY / max));
      node.style.transform = `scaleY(${progress.toFixed(4)})`;
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <div className="scroll-thread" aria-hidden="true" data-testid="scroll-thread">
      <span ref={fill} />
    </div>
  );
}
