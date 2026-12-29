"use client";

import dynamic from "next/dynamic";
import { useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { subscribeScrollDrive, wakeScrollDrive } from "@/lib/scroll-drive";
import {
  damp,
  supportsWebGL,
  vaultCopyReveal,
  vaultCurtainOpacity,
  vaultDampLambda,
  vaultPhase,
  vaultDoorAngle,
  vaultFitDistance,
  vaultPrintReveal,
  vaultPrintSettle,
  vaultProgress,
  vaultStageHidden,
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
  const vaultLiveRef = useRef(true);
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
    void import("@/components/VaultScene");

    const stageEl = track;
    const curtainEl = curtain;
    const productEl = hero;
    const cueEl = button;

    let disposed = false;
    let lastWidth = 0;
    let lastHeight = 0;
    let resizeTimer = 0;
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const dampLambda = vaultDampLambda(coarse);
    let distance = 1;
    let runwayTop = 0;
    let maxScroll = 0;
    let target = 0;
    let smoothed = 0;
    let lastApplied = Number.NaN;
    let canvas: HTMLCanvasElement | null = null;
    let canvasHost: HTMLElement | null = null;
    let heroDecoded = false;
    let lastCurtain = "";
    let lastCopy = "";
    let lastCue = "";
    let lastProductOpacity = "";
    let lastProductTransform = "";
    let shopLeft = 0;
    let shopDocTop = 0;
    let shopWidth = 0;
    let shopHeight = 0;
    let lastHidden: boolean | null = null;
    let stageHidden = false;
    let hideTimer = 0;
    const reveal = { opacity: 0, scale: 0.985, lift: 16 };

    const events = new AbortController();
    const { signal } = events;

    function decodeHero() {
      if (heroDecoded) return;
      heroDecoded = true;
      const images = document.querySelectorAll<HTMLImageElement>("img");
      for (let i = 0; i < images.length; i += 1) {
        const image = images[i];
        if (image && typeof image.decode === "function") void image.decode().catch(() => {});
      }
      const poster = new Image();
      poster.src = "/images/v5/millionaire-loading-v5-640.webp";
      if (typeof poster.decode === "function") void poster.decode().catch(() => {});
      if (document.fonts?.ready) void document.fonts.ready;
    }

    function setStageHidden(next: boolean) {
      if (stageHidden === next) return;
      stageHidden = next;
      vaultLiveRef.current = !next;
      root.dataset.vault = next ? "done" : "scrub";
      if (!canvas) canvas = curtainEl.querySelector("canvas");
      if (!canvasHost) canvasHost = curtainEl.querySelector("[data-painted]");
      if (next) {
        curtainEl.style.visibility = "hidden";
        if (canvasHost) canvasHost.dataset.paused = "true";
        return;
      }
      if (canvas) canvas.style.visibility = "visible";
      if (canvasHost) canvasHost.dataset.paused = "false";
      curtainEl.style.visibility = "visible";
    }

    function cacheShopRect() {
      const print = productEl.querySelector<HTMLElement>("[data-testid='hero-print']");
      if (!print) return;
      const previous = print.style.transform;
      print.style.transform = "none";
      const rect = print.getBoundingClientRect();
      shopLeft = rect.left;
      shopDocTop = rect.top + window.scrollY;
      shopWidth = rect.width;
      shopHeight = rect.height;
      print.style.transform = previous;
    }

    function placePrint(progress: number, opacity: number) {
      const print = productEl.querySelector<HTMLElement>("[data-testid='hero-print']");
      if (!print || shopWidth < 2) return;
      const settle = vaultPrintSettle(progress);
      if (opacity <= 0.001 || settle >= 0.999) {
        if (print.style.transform) print.style.transform = "";
        return;
      }
      const width = window.innerWidth;
      const height = window.innerHeight;
      const distanceZ = vaultFitDistance(width, height);
      const aperture = (2.05 / distanceZ) * (height / 2) / Math.tan((14 * Math.PI) / 180);
      const ratio = shopWidth / shopHeight;
      const printHeight = (0.8 * aperture) / Math.sqrt(1 + ratio * ratio);
      const printWidth = ratio * printHeight;
      const naturalTop = shopDocTop - window.scrollY;
      const fromLeft = width / 2 - printWidth / 2;
      const fromTop = height / 2 - printHeight / 2;
      const left = fromLeft + (shopLeft - fromLeft) * settle;
      const top = fromTop + (naturalTop - fromTop) * settle;
      const scale = printWidth / shopWidth;
      const currentScale = scale + (1 - scale) * settle;
      print.style.transformOrigin = "top left";
      print.style.transform = `translate3d(${(left - shopLeft).toFixed(2)}px, ${(top - naturalTop).toFixed(2)}px, 0) scale(${currentScale.toFixed(4)})`;
    }

    function apply(progress: number) {
      progressRef.current = progress;
      const curtainOpacity = vaultCurtainOpacity(progress);
      const hidden = vaultStageHidden(progress, curtainOpacity, target);
      if (progress === lastApplied && lastHidden === hidden) return;
      lastApplied = progress;
      lastHidden = hidden;
      vaultPrintReveal(progress, reveal);
      const curtainText = curtainOpacity.toFixed(4);
      if (curtainText !== lastCurtain) {
        lastCurtain = curtainText;
        curtainEl.style.opacity = curtainText;
      }
      curtainEl.style.pointerEvents = "none";
      if (!canvasHost) canvasHost = curtainEl.querySelector("[data-painted]");
      if (canvasHost) canvasHost.style.pointerEvents = "none";
      cueEl.style.pointerEvents = progress <= 0.04 ? "auto" : "none";
      if (hidden) {
        if (!stageHidden && !hideTimer) {
          hideTimer = 1;
          const finishHide = () => {
            hideTimer = 0;
            if (disposed) return;
            if (!vaultStageHidden(progressRef.current, vaultCurtainOpacity(progressRef.current), target)) {
              if (target >= 0.995) hideTimer = window.setTimeout(finishHide, 40);
              return;
            }
            if (Number(curtainEl.style.opacity || "1") > 0.005) {
              hideTimer = window.setTimeout(finishHide, 40);
              return;
            }
            setStageHidden(true);
          };
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              if (disposed || !hideTimer) return;
              hideTimer = window.setTimeout(finishHide, 0);
            });
          });
          window.setTimeout(() => {
            if (disposed || !hideTimer) return;
            finishHide();
          }, 180);
        }
      } else {
        if (hideTimer) {
          window.clearTimeout(hideTimer);
          hideTimer = 0;
        }
        setStageHidden(false);
        root.dataset.vault = "scrub";
      }
      if (progress >= 0.45) decodeHero();
      curtainEl.dataset.phase = vaultPhase(progress);
      const copyText = vaultCopyReveal(progress).toFixed(4);
      if (copyText !== lastCopy) {
        lastCopy = copyText;
        root.style.setProperty("--vault-copy", copyText);
      }
      const vaultGone = curtainOpacity <= 0.005;
      productEl.style.zIndex = vaultGone ? "16" : "1";
      productEl.style.pointerEvents = vaultGone ? "auto" : "none";
      const covered = progress < 0.98;
      if (productEl.inert !== covered) productEl.inert = covered;
      placePrint(progress, reveal.opacity);
      const productTransform = "none";
      const productOpacity = reveal.opacity >= 0.999 ? "1" : reveal.opacity.toFixed(4);
      if (productTransform !== lastProductTransform) {
        lastProductTransform = productTransform;
        productEl.style.transform = productTransform;
      }
      if (productOpacity !== lastProductOpacity) {
        lastProductOpacity = productOpacity;
        productEl.style.opacity = productOpacity;
      }
      const cueText = progress <= 0.04 ? (1 - progress / 0.04).toFixed(4) : "0";
      if (cueText !== lastCue) {
        lastCue = cueText;
        cueEl.style.opacity = cueText;
      }
      cueEl.inert = progress >= 0.08;
      if (!canvas) canvas = curtainEl.querySelector("canvas");
      if (canvas) {
        canvas.dataset.progress = progress.toFixed(4);
        canvas.dataset.phase = vaultPhase(progress);
        canvas.dataset.door = vaultDoorAngle(progress).toFixed(4);
        canvas.dataset.wheel = vaultWheelAngle(progress).toFixed(4);
      }
    }

    function tick(_now: number, dt: number, scrollY: number) {
      if (disposed) return false;
      target = vaultProgress(scrollY, runwayTop, distance, maxScroll);
      if (target < 1) vaultLiveRef.current = true;
      const error = Math.abs(target - smoothed);
      const lambda = error > 0.14 ? dampLambda + 3 : dampLambda;
      smoothed = damp(smoothed, target, lambda, dt);
      if (Math.abs(target - smoothed) < 0.0004) smoothed = target;
      apply(smoothed);
      return Math.abs(target - smoothed) >= 0.0004 || (target >= 0.995 && root.dataset.vault !== "done");
    }

    function schedule() {
      if (!disposed) wakeScrollDrive();
    }

    function measure(force = false) {
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (!force && lastWidth > 0 && Math.abs(w - lastWidth) <= 1 && Math.abs(h - lastHeight) <= 1) return;
      lastWidth = w;
      lastHeight = h;
      runwayTop = stageEl.getBoundingClientRect().top + window.scrollY;
      distance = Math.max(1, stageEl.offsetHeight - h);
      maxScroll = Math.max(0, document.documentElement.scrollHeight - h);
      cacheShopRect();
      schedule();
    }

    function skipToHero() {
      window.scrollTo({ top: runwayTop + distance, behavior: "instant" });
      target = 1;
      schedule();
    }

    const stampCanvas = () => {
      const canvas = curtainEl.querySelector("canvas");
      if (canvas) canvas.dataset.testid = "vault-canvas";
    };
    stampCanvas();
    const canvasObserver = new MutationObserver(stampCanvas);
    canvasObserver.observe(curtainEl, { childList: true, subtree: true });

    const options = { passive: true, signal };
    cueEl.addEventListener("click", skipToHero, options);
    const stopDrive = subscribeScrollDrive((scrollY, dt, now) => tick(now, dt, scrollY));
    window.addEventListener("pageshow", schedule, options);
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => measure(true), 90);
    };
    window.addEventListener("resize", onResize, options);
    window.addEventListener("orientationchange", onResize, options);
    document.addEventListener(
      "visibilitychange",
      () => {
        vaultLiveRef.current = !document.hidden && !stageHidden;
        if (!document.hidden) schedule();
      },
      options,
    );

    root.dataset.vault = "scrub";
    measure(true);
    decodeHero();
    apply(0);
    schedule();
    const runwayObserver = new ResizeObserver(() => measure(true));
    runwayObserver.observe(stageEl);

    return () => {
      disposed = true;
      if (hideTimer) window.clearTimeout(hideTimer);
      hideTimer = 0;
      if (resizeTimer) window.clearTimeout(resizeTimer);
      stopDrive();
      runwayObserver.disconnect();
      canvasObserver.disconnect();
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
          <div className={styles.fallbackStill} data-vault-still="" aria-hidden="true" />
          <div className={styles.loader} data-vault-loader="" data-done="false" aria-hidden="true" />
          {live ? (
            <div className={styles.canvasHost} data-painted="false">
              <VaultScene
                progressRef={progressRef}
                vaultLiveRef={vaultLiveRef}
                onReady={() => {
                  const host = stage.current?.querySelector<HTMLElement>("[data-painted]");
                  const canvas = stage.current?.querySelector("canvas");
                  const still = stage.current?.querySelector<HTMLElement>("[data-vault-still]");
                  if (canvas) {
                    canvas.dataset.testid = "vault-canvas";
                    canvas.dataset.ready = "true";
                    canvas.dataset.progress = progressRef.current.toFixed(4);
                    canvas.setAttribute("role", "img");
                    canvas.setAttribute("aria-label", "Noir Vault door opening as you scroll");
                    const syncStill = () => {
                      if (!still) return;
                      if (canvas.dataset.context === "lost") {
                        still.dataset.visible = "true";
                        return;
                      }
                      still.dataset.visible = "false";
                    };
                    canvas.addEventListener("webglcontextlost", syncStill);
                    canvas.addEventListener("webglcontextrestored", syncStill);
                    window.setTimeout(syncStill, 0);
                  }
                  requestAnimationFrame(() => {
                    requestAnimationFrame(() => {
                      if (host) host.dataset.painted = "true";
                      const loader = stage.current?.querySelector<HTMLElement>("[data-vault-loader]");
                      if (loader) loader.dataset.done = "true";
                    });
                  });
                }}
              />
            </div>
          ) : null}
          <button ref={cue} type="button" className={styles.cue} data-testid="vault-cue">
            Scroll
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
