"use client";

import dynamic from "next/dynamic";
import { useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import {
  VAULT_DAMP_LAMBDA,
  damp,
  supportsWebGL,
  vaultCopyReveal,
  vaultCurtainOpacity,
  vaultPhase,
  vaultDoorAngle,
  vaultPrintReveal,
  vaultProgress,
  vaultWheelAngle,
} from "@/lib/vault";
import styles from "./VaultOpening.module.css";

const VaultScene = dynamic(() => import("@/components/VaultScene"), { ssr: false });

function subscribeMotion(onStoreChange: () => void) {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", onStoreChange);
  return () => media.removeEventListener("change", onStoreChange);
}

function reducedMotionSnapshot() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function clientSnapshot() {
  return true;
}

function serverSnapshot() {
  return false;
}

export default function VaultOpening({ children }: { children: ReactNode }) {
  const runway = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const product = useRef<HTMLDivElement>(null);
  const cue = useRef<HTMLButtonElement>(null);
  const progressRef = useRef(0);
  const mounted = useSyncExternalStore(subscribeMotion, clientSnapshot, serverSnapshot);
  const reducedMotion = useSyncExternalStore(subscribeMotion, reducedMotionSnapshot, serverSnapshot);
  const live = mounted && !reducedMotion && supportsWebGL();
  const skipped = mounted && !live;

  useLayoutEffect(() => {
    const track = runway.current;
    const curtain = stage.current;
    const hero = product.current;
    const button = cue.current;
    const root = document.documentElement;

    if (!live) {
      if (skipped) {
        root.dataset.vault = "done";
        root.style.setProperty("--vault-copy", "1");
        if (hero) {
          hero.inert = false;
          hero.style.transform = "";
          hero.style.opacity = "";
        }
      }
      return () => {
        delete root.dataset.vault;
        root.style.removeProperty("--vault-copy");
      };
    }

    if (!track || !curtain || !hero || !button) return;

    const stageEl = track;
    const curtainEl = curtain;
    const productEl = hero;
    const cueEl = button;

    let disposed = false;
    let frame = 0;
    let lastWidth = 0;
    let distance = 1;
    let runwayTop = 0;
    let target = 0;
    let smoothed = 0;
    let lastTime = performance.now();
    let lastApplied = Number.NaN;

    const events = new AbortController();
    const { signal } = events;

    function apply(progress: number) {
      progressRef.current = progress;
      if (progress === lastApplied) return;
      lastApplied = progress;
      const done = progress >= 0.999;
      root.dataset.vault = done ? "done" : "scrub";
      const reveal = vaultPrintReveal(progress);
      curtainEl.style.visibility = done ? "hidden" : "visible";
      curtainEl.style.opacity = String(vaultCurtainOpacity(progress));
      curtainEl.style.display = done ? "none" : "";
      curtainEl.dataset.phase = vaultPhase(progress);
      root.style.setProperty("--vault-copy", vaultCopyReveal(progress).toFixed(4));
      const covered = progress < 0.9;
      if (productEl.inert !== covered) productEl.inert = covered;
      if (done) {
        productEl.style.transform = "";
        productEl.style.opacity = "";
      } else {
        productEl.style.transform = `translate3d(0, ${reveal.lift.toFixed(2)}px, 0) scale(${reveal.scale.toFixed(4)})`;
        productEl.style.opacity = String(reveal.opacity);
      }
      cueEl.style.opacity = String(1 - Math.min(1, progress / 0.08));
      cueEl.inert = progress >= 0.08;
      const canvas = curtainEl.querySelector("canvas");
      if (canvas) {
        canvas.dataset.progress = progress.toFixed(4);
        canvas.dataset.phase = vaultPhase(progress);
        canvas.dataset.door = vaultDoorAngle(progress).toFixed(4);
        canvas.dataset.wheel = vaultWheelAngle(progress).toFixed(4);
      }
    }

    function measureProgress() {
      return vaultProgress(window.scrollY, runwayTop, distance);
    }

    function tick(now: number) {
      frame = 0;
      if (disposed) return;
      const dt = Math.min(0.25, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      target = measureProgress();
      smoothed = target >= 0.999 ? 1 : damp(smoothed, target, VAULT_DAMP_LAMBDA, dt);
      if (Math.abs(target - smoothed) < 0.0004) smoothed = target;
      apply(smoothed);
      if (Math.abs(target - smoothed) >= 0.0004) {
        frame = requestAnimationFrame(tick);
      }
    }

    function schedule() {
      if (!frame && !disposed) {
        lastTime = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }

    function measure(force = false) {
      const w = window.innerWidth;
      if (!force && lastWidth > 0 && Math.abs(w - lastWidth) <= 1) return;
      lastWidth = w;
      runwayTop = stageEl.getBoundingClientRect().top + window.scrollY;
      distance = Math.max(1, stageEl.offsetHeight - window.innerHeight);
      schedule();
    }

    function skipToHero() {
      window.scrollTo({ top: runwayTop + distance, behavior: "instant" });
      target = 1;
      schedule();
    }

    measure(true);
    apply(0);
    schedule();

    const options = { passive: true, signal };
    cueEl.addEventListener("click", skipToHero, options);
    window.addEventListener("scroll", schedule, options);
    window.addEventListener("pageshow", schedule, options);
    window.addEventListener("resize", () => measure(false), options);
    window.addEventListener("orientationchange", () => measure(true), options);

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      events.abort();
      delete root.dataset.vault;
      root.style.removeProperty("--vault-copy");
    };
  }, [live, skipped]);

  return (
    <>
      <div
        id="vault-opening"
        className={styles.runway}
        ref={runway}
        data-testid="vault-opening"
        data-act="1"
        hidden={skipped}
      >
        <div className={styles.stage} ref={stage} data-testid="vault-curtain" data-phase="unlock">
          <div className={styles.fallback} aria-hidden="true" />
          {live ? (
            <div className={styles.canvasHost}>
              <VaultScene
                progressRef={progressRef}
                onReady={() => {
                  const canvas = stage.current?.querySelector("canvas");
                  if (!canvas) return;
                  canvas.dataset.testid = "vault-canvas";
                  canvas.dataset.ready = "true";
                  canvas.dataset.progress = progressRef.current.toFixed(4);
                  canvas.setAttribute("role", "img");
                  canvas.setAttribute("aria-label", "Noir Vault door opening as you scroll");
                }}
              />
            </div>
          ) : null}
          <button ref={cue} type="button" className={styles.cue} data-testid="vault-cue">
            Scroll to unlock
            <svg width="20" height="10" viewBox="0 0 20 10" fill="none" aria-hidden="true">
              <path d="M1 1L10 8L19 1" stroke="currentColor" strokeWidth="1.25" />
            </svg>
          </button>
        </div>
      </div>
      <div
        className={styles.product}
        ref={product}
        data-testid="vault-product"
        data-skip={skipped ? "true" : "false"}
      >
        {children}
      </div>
    </>
  );
}
