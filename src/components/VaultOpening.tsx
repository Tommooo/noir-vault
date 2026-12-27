"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import FramedPrint from "@/components/FramedPrint";
import { prefersReducedMotion } from "@/lib/motion";
import styles from "./VaultOpening.module.css";

gsap.registerPlugin(ScrollTrigger);

const OPENING_SIZES = "(max-width: 899px) min(62vw, 280px), min(28vw, 420px)";

export default function VaultOpening({ children }: { children: ReactNode }) {
  const runway = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const left = useRef<HTMLDivElement>(null);
  const right = useRef<HTMLDivElement>(null);
  const aperture = useRef<HTMLDivElement>(null);
  const cue = useRef<HTMLParagraphElement>(null);
  const gallery = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const track = runway.current;
    const pin = stage.current;
    const doorL = left.current;
    const doorR = right.current;
    const portal = aperture.current;
    const hint = cue.current;
    const next = gallery.current;
    if (!track || !pin || !doorL || !doorR || !portal || !hint || !next) return;

    if (prefersReducedMotion()) {
      track.dataset.reduced = "true";
      gsap.set([doorL, doorR], { xPercent: (index) => (index === 0 ? -102 : 102) });
      gsap.set(portal, { clipPath: "inset(0% 0% 0% 0%)", scale: 1, opacity: 1 });
      gsap.set(hint, { opacity: 0 });
      gsap.set(next, { opacity: 1, y: 0 });
      return;
    }

    const ctx = gsap.context(() => {
      gsap.set(portal, { clipPath: "inset(4% 18% 4% 18%)", scale: 0.96, opacity: 1 });
      gsap.set(next, { opacity: 0.28, y: 36 });

      const timeline = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: track,
          start: "top top",
          end: "bottom bottom",
          pin,
          scrub: 0.45,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          fastScrollEnd: true,
        },
      });

      timeline
        .to(hint, { opacity: 0, duration: 0.12 }, 0)
        .to(doorL, { xPercent: -102, duration: 0.72 }, 0.08)
        .to(doorR, { xPercent: 102, duration: 0.72 }, 0.08)
        .to(portal, { clipPath: "inset(0% 0% 0% 0%)", scale: 1, duration: 0.78 }, 0.1)
        .to(next, { opacity: 1, y: 0, duration: 0.28 }, 0.72);
    }, track);

    return () => ctx.revert();
  }, []);

  return (
    <>
      <section
        id="vault-opening"
        className={styles.runway}
        ref={runway}
        data-testid="vault-opening"
        aria-label="Enter the gallery"
      >
        <div className={styles.stage} ref={stage} data-testid="vault-stage">
          <div className={styles.aperture} ref={aperture} data-testid="vault-aperture">
            <div className={styles.print} data-testid="opening-print">
              <FramedPrint sizes={OPENING_SIZES} priority sizeId="50x70" />
            </div>
          </div>
          <div className={styles.door} data-side="left" ref={left} data-testid="vault-door-left" />
          <div className={styles.door} data-side="right" ref={right} data-testid="vault-door-right" />
          <p className={styles.cue} ref={cue}>
            Scroll to enter
          </p>
        </div>
      </section>
      <div id="product" className={styles.gallery} ref={gallery}>
        {children}
      </div>
    </>
  );
}
