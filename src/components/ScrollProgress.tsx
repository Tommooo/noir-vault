"use client";

import { useEffect, useRef } from "react";
import { subscribeScrollDrive } from "@/lib/scroll-drive";

export default function ScrollProgress() {
  const fill = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const node = fill.current;
    if (!node) return;

    let max = 1;
    const cache = () => {
      max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    };
    const update = (scrollY = window.scrollY) => {
      const progress = Math.max(0, Math.min(1, scrollY / max));
      node.style.transform = `scaleY(${progress.toFixed(4)})`;
    };

    const onResize = () => {
      cache();
      update();
    };

    cache();
    update();
    const stopDrive = subscribeScrollDrive((scrollY) => {
      update(scrollY);
    });
    window.addEventListener("resize", onResize);
    return () => {
      stopDrive();
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <div className="scroll-thread" aria-hidden="true" data-testid="scroll-thread">
      <span ref={fill} />
    </div>
  );
}
