"use client";
import { useEffect, useRef } from "react";
import gsap from "gsap";
export default function CinematicPreloader() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.style.visibility = "hidden";
      return;
    }
    const counter = el.querySelector("output")!;
    const value = { n: 0 };
    const tl = gsap.timeline({
      onComplete: () => {
        el.style.visibility = "hidden";
      },
    });
    tl.set(el, { visibility: "visible" })
      .to(value, {
        n: 100,
        duration: 0.8,
        ease: "power2.inOut",
        onUpdate: () => {
          counter.textContent = String(Math.round(value.n)).padStart(3, "0");
        },
      })
      .fromTo(
        el.querySelector("i"),
        { scaleX: 0 },
        { scaleX: 1, duration: 0.8, ease: "power2.inOut" },
        0,
      )
      .to(el, { yPercent: -100, duration: 0.4, ease: "power3.inOut" });
    return () => {
      tl.revert();
    };
  }, []);
  return (
    <div className="curtain label" ref={root} aria-hidden="true">
      Noir Vault <output>000</output>
      <i />
    </div>
  );
}
