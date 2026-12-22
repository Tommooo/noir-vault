"use client";

import { useEffect, useRef } from "react";
import styles from "./FlutterBills.module.css";

const BILL_FLAT = { width: 1400, height: 624 };
const BILL_CURLED = { width: 1400, height: 829 };

// Each plane moves inside one of the two gutters beside the frame.
const notes = [
  { side: "left", shape: "curled", travel: 42 },
  { side: "left", shape: "flat", travel: -18 },
  { side: "left", shape: "curled", travel: -58 },
  { side: "right", shape: "flat", travel: 24 },
  { side: "right", shape: "curled", travel: 60 },
] as const;

const driftNotes = [
  { side: "left", shape: "curled", y: "16%", travel: 36 },
  { side: "right", shape: "flat", y: "38%", travel: -28 },
  { side: "left", shape: "flat", y: "58%", travel: 22 },
] as const;

function spriteSize(shape: "flat" | "curled") {
  return shape === "flat" ? BILL_FLAT : BILL_CURLED;
}

function overlaps(a: DOMRect, b: DOMRect, pad = 10) {
  return a.left < b.right + pad && a.right > b.left - pad && a.top < b.bottom + pad && a.bottom > b.top - pad;
}

export default function FlutterBills({ variant = "hero" }: { variant?: "hero" | "drift" }) {
  const field = useRef<HTMLDivElement>(null);
  const planes = variant === "hero" ? notes : driftNotes;

  useEffect(() => {
    const scene = field.current;
    if (!scene) return;
    const root = scene;
    const nativeScroll = CSS.supports("animation-timeline: scroll(root)");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const sprites = Array.from(root.querySelectorAll<HTMLElement>("span"));
    let frame = 0;
    let watch = 0;

    function keepDriftClear() {
      if (variant !== "drift") return;
      const blockers = Array.from(
        document.querySelectorAll<HTMLElement>(
          "h1, h2, h3, p, button, a, dt, dd, small, strong, .site-header, .site-footer, [data-testid='buy-dock'], [data-testid='hero-print'], [data-testid='size-drawing'], [data-testid='details-macro'], [data-testid='details-specs'], [data-testid='closing-cta']",
        ),
      );
      sprites.forEach((plane) => {
        const img = plane.querySelector("img");
        if (!img) return;
        const box = img.getBoundingClientRect();
        const blocked = blockers.some((node) => {
          if (
            node.closest("[aria-hidden='true']") &&
            node.dataset.testid !== "size-drawing" &&
            node.dataset.testid !== "details-macro"
          ) {
            return false;
          }
          const area = node.getBoundingClientRect();
          if (area.width < 2 || area.height < 2) return false;
          return overlaps(box, area);
        });
        const next = blocked ? "true" : "false";
        if (plane.dataset.blocked !== next) plane.dataset.blocked = next;
      });
    }

    function position() {
      frame = 0;
      if (variant === "hero") {
        const progress = motion.matches ? 0 : Math.min(1, Math.max(0, window.scrollY / window.innerHeight));
        sprites.forEach((plane, i) => {
          plane.style.transform = `translate3d(0,${progress * notes[i].travel}px,0)`;
        });
        return;
      }

      const hero = document.querySelector<HTMLElement>("[data-testid='buy-dock']");
      const footer = document.querySelector<HTMLElement>(".site-footer");
      const pastHero = window.scrollY > window.innerHeight * 0.42;
      const footerTop = footer?.getBoundingClientRect().top ?? Infinity;
      const heroBottom = hero?.getBoundingClientRect().bottom ?? 0;
      const active = pastHero && heroBottom < 48 && footerTop > window.innerHeight * 0.78;
      root.dataset.active = String(active && !motion.matches);
      if (!active) return;

      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const progress = Math.min(1, Math.max(0, window.scrollY / max));
      sprites.forEach((plane, i) => {
        plane.style.transform = `translate3d(0,${(progress - 0.35) * driftNotes[i].travel}px,0)`;
      });
      keepDriftClear();
    }

    function queue() {
      if (!frame && !motion.matches) frame = requestAnimationFrame(position);
    }

    function watchDrift() {
      if (variant !== "drift" || motion.matches) return;
      if (root.dataset.active === "true") keepDriftClear();
      watch = requestAnimationFrame(watchDrift);
    }

    const observer = new IntersectionObserver(([entry]) => {
      root.dataset.visible = String(entry.isIntersecting || variant === "drift");
      if (variant === "drift") {
        queue();
        return;
      }
      if (nativeScroll) return;
      if (entry.isIntersecting) {
        queue();
        window.addEventListener("scroll", queue, { passive: true });
      } else {
        window.removeEventListener("scroll", queue);
      }
    });
    observer.observe(variant === "drift" ? document.documentElement : root);
    if (variant === "drift" || !nativeScroll) {
      window.addEventListener("scroll", queue, { passive: true });
      window.addEventListener("resize", queue, { passive: true });
      motion.addEventListener("change", position);
      queue();
      if (variant === "drift") watch = requestAnimationFrame(watchDrift);
    } else {
      motion.addEventListener("change", position);
    }
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(watch);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      motion.removeEventListener("change", position);
    };
  }, [variant]);

  return (
    <div
      className={variant === "drift" ? styles.drift : styles.field}
      data-testid={variant === "drift" ? "drift-bills" : "flutter-bills"}
      ref={field}
      aria-hidden="true"
    >
      {planes.map(({ side, shape, travel, ...rest }, i) => {
        const size = spriteSize(shape);
        return (
          <span
            key={`${variant}-${i}`}
            className={styles[side]}
            style={{
              ["--travel" as string]: `${travel}px`,
              ...("y" in rest ? { ["--y" as string]: rest.y } : {}),
            }}
          >
            <img
              alt=""
              src={`/images/v5/bill-${shape}.webp`}
              width={size.width}
              height={size.height}
              decoding="async"
              loading={variant === "hero" ? "eager" : "lazy"}
              fetchPriority={variant === "hero" ? "high" : "low"}
            />
          </span>
        );
      })}
    </div>
  );
}
