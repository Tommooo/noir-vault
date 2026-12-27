"use client";

import { useEffect, useState } from "react";
import { PRELOADER_SESSION_KEY, prefersReducedMotion } from "@/lib/motion";
import styles from "./CurtainPreloader.module.css";

const MIN_MS = 280;
const MAX_MS = 820;

function alreadySeen() {
  try {
    return sessionStorage.getItem(PRELOADER_SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

function markSeen() {
  try {
    sessionStorage.setItem(PRELOADER_SESSION_KEY, "1");
  } catch {
    /* private mode can block storage */
  }
}

export default function CurtainPreloader() {
  const [phase, setPhase] = useState<"hold" | "lift" | "gone">("hold");

  useEffect(() => {
    if (prefersReducedMotion() || alreadySeen()) {
      markSeen();
      document.documentElement.dataset.ready = "true";
      const skip = window.setTimeout(() => setPhase("gone"), 0);
      return () => window.clearTimeout(skip);
    }

    const started = performance.now();
    let cancelled = false;
    let liftTimer = 0;
    let goneTimer = 0;

    const finish = () => {
      if (cancelled) return;
      const wait = Math.max(0, MIN_MS - (performance.now() - started));
      liftTimer = window.setTimeout(() => {
        if (cancelled) return;
        setPhase("lift");
        markSeen();
        document.documentElement.dataset.ready = "true";
        goneTimer = window.setTimeout(() => {
          if (!cancelled) setPhase("gone");
        }, 640);
      }, wait);
    };

    const hero = document.querySelector<HTMLImageElement>("[data-testid='opening-print'] img, [data-testid='hero-print'] img");
    const ready = Promise.race([
      Promise.all([
        document.fonts?.ready ?? Promise.resolve(),
        hero?.decode?.().catch(() => undefined) ?? Promise.resolve(),
      ]),
      new Promise((resolve) => window.setTimeout(resolve, MAX_MS)),
    ]);

    void ready.then(finish);
    const cap = window.setTimeout(finish, MAX_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(cap);
      window.clearTimeout(liftTimer);
      window.clearTimeout(goneTimer);
    };
  }, []);

  if (phase === "gone") return null;

  return (
    <div
      className={styles.curtain}
      data-testid="curtain-preloader"
      data-phase={phase}
      aria-hidden="true"
    >
      <div className={styles.panel} data-side="top" />
      <div className={styles.panel} data-side="bottom" />
      <div className={styles.mark}>
        <p>Noir Vault</p>
        <span />
      </div>
    </div>
  );
}
