"use client";
import { useEffect } from "react";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
export default function SmoothScrollProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia();
    mm.add(
      "(prefers-reduced-motion: no-preference) and (pointer: fine)",
      () => {
        const lenis = new Lenis({ lerp: 0.095, anchors: true, autoRaf: false });
        const tick = (seconds: number) => lenis.raf(seconds * 1000);
        lenis.on("scroll", ScrollTrigger.update);
        gsap.ticker.add(tick);
        const lock = () =>
          document.querySelector("dialog[open]") ? lenis.stop() : lenis.start();
        const observer = new MutationObserver(lock);
        observer.observe(document.body, {
          subtree: true,
          attributes: true,
          attributeFilter: ["open"],
          childList: true,
        });
        lock();
        return () => {
          observer.disconnect();
          gsap.ticker.remove(tick);
          lenis.destroy();
        };
      },
    );
    return () => mm.revert();
  }, []);
  return children;
}
