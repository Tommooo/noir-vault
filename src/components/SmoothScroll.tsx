"use client";

import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { shouldUseLenis } from "@/lib/motion";

gsap.registerPlugin(ScrollTrigger);

function dialogOpen() {
  return Boolean(document.querySelector("dialog[open]"));
}

function vaultLocked() {
  return document.documentElement.dataset.vault === "locked";
}

export default function SmoothScroll() {
  useEffect(() => {
    ScrollTrigger.config({ ignoreMobileResize: true });

    const root = document.documentElement;
    root.dataset.scroll = shouldUseLenis() ? "lenis" : "native";

    if (!shouldUseLenis()) {
      const refresh = () => ScrollTrigger.refresh();
      window.addEventListener("orientationchange", refresh);
      ScrollTrigger.refresh();
      return () => {
        window.removeEventListener("orientationchange", refresh);
        delete root.dataset.scroll;
      };
    }

    const lenis = new Lenis({
      autoRaf: false,
      lerp: 0.12,
      smoothWheel: true,
      syncTouch: false,
      wheelMultiplier: 0.92,
      touchMultiplier: 1,
    });

    lenis.on("scroll", ScrollTrigger.update);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const syncLock = () => {
      if (dialogOpen() || vaultLocked()) lenis.stop();
      else lenis.start();
    };
    const observer = new MutationObserver(syncLock);
    observer.observe(document.documentElement, {
      subtree: true,
      attributes: true,
      attributeFilter: ["open", "data-vault"],
    });
    syncLock();

    const onResize = () => {
      lenis.resize();
      ScrollTrigger.refresh();
    };
    window.addEventListener("orientationchange", onResize);

    return () => {
      observer.disconnect();
      window.removeEventListener("orientationchange", onResize);
      gsap.ticker.remove(tick);
      lenis.destroy();
      delete root.dataset.scroll;
    };
  }, []);

  return null;
}
