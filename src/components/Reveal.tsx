"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { prefersReducedMotion } from "@/lib/motion";

gsap.registerPlugin(ScrollTrigger);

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

    if (prefersReducedMotion() || performance.now() > 2500) {
      node.dataset.reveal = "in";
      gsap.set(node, { opacity: 1, y: 0 });
      return;
    }

    node.dataset.reveal = "wait";
    const tween = gsap.fromTo(
      node,
      { opacity: 0, y: 28 },
      {
        opacity: 1,
        y: 0,
        duration: 0.78,
        delay,
        ease: "power2.out",
        scrollTrigger: {
          trigger: node,
          start: "top 88%",
          once: true,
        },
        onComplete: () => {
          node.dataset.reveal = "in";
        },
      },
    );

    return () => {
      tween.scrollTrigger?.kill();
      tween.kill();
    };
  }, [delay]);

  return (
    <div ref={ref} className={className} data-reveal="wait" data-phase="">
      {children}
    </div>
  );
}
