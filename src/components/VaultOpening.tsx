"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import {
  VAULT_DISSOLVE_MS,
  VAULT_DURATION_MS,
  VAULT_FRAME_H,
  VAULT_FRAME_W,
  VAULT_PLAYBACK_WATCHDOG_MS,
  VAULT_POSTER_AVIF,
  VAULT_POSTER_SRC,
  VAULT_SKIP_ARM_MS,
  VAULT_VIDEO_SRC,
  isDownwardSwipe,
  isTap,
  shouldSkipPlayback,
} from "@/lib/vault";
import styles from "./VaultOpening.module.css";

type Phase = "idle" | "playing" | "revealing" | "done";

export default function VaultOpening({ children }: { children: ReactNode }) {
  const overlay = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const product = useRef<HTMLDivElement>(null);
  const cue = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    const curtain = overlay.current;
    const media = video.current;
    const hero = product.current;
    const button = cue.current;
    if (!curtain || !media || !hero || !button) return;

    const curtainEl = curtain;
    const videoEl = media;
    const productEl = hero;
    const cueEl = button;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const root = document.documentElement;
    const skipStored = (() => {
      try {
        return sessionStorage.getItem("nv.vault") === "1" || sessionStorage.getItem("nv.curtain") === "1";
      } catch {
        return false;
      }
    })();

    if (reducedMotion || skipStored) {
      root.dataset.vault = "done";
      curtainEl.hidden = true;
      productEl.inert = false;
      productEl.style.opacity = "";
      productEl.style.transform = "";
      videoEl.pause();
      videoEl.removeAttribute("src");
      videoEl.querySelector("source")?.remove();
      return () => {
        delete root.dataset.vault;
      };
    }

    videoEl.preload = "auto";
    videoEl.load();

    const events = new AbortController();
    const { signal } = events;
    let phase: Phase = "idle";
    let skipArmed = false;
    let pointerId: number | null = null;
    let startX = 0;
    let startY = 0;
    let tracking = false;
    let fallbackFrame = 0;
    let watchdog = 0;
    let armTimer = 0;
    let dissolveTimer = 0;
    let disposed = false;

    root.dataset.vault = "locked";
    productEl.inert = true;
    productEl.style.opacity = "0";
    videoEl.muted = true;
    videoEl.defaultMuted = true;
    videoEl.playsInline = true;
    videoEl.setAttribute("playsinline", "");
    videoEl.setAttribute("webkit-playsinline", "");

    function unlockScroll() {
      root.dataset.vault = "done";
      productEl.inert = false;
      productEl.style.opacity = "";
      productEl.style.transform = "";
      try {
        sessionStorage.setItem("nv.vault", "1");
      } catch {
        /* ignore */
      }
    }

    function hideCurtain() {
      curtainEl.hidden = true;
      curtainEl.style.opacity = "0";
      curtainEl.style.visibility = "hidden";
    }

    function completeReveal() {
      if (disposed || phase === "done") return;
      phase = "done";
      skipArmed = false;
      window.clearTimeout(watchdog);
      window.clearTimeout(armTimer);
      window.clearTimeout(dissolveTimer);
      cancelAnimationFrame(fallbackFrame);
      try {
        videoEl.pause();
      } catch {
        /* ignore */
      }
      hideCurtain();
      unlockScroll();
    }

    function beginReveal(immediate = false) {
      if (disposed || phase === "done") return;
      if (immediate) {
        completeReveal();
        return;
      }
      if (phase === "revealing") return;
      phase = "revealing";
      skipArmed = true;
      curtainEl.dataset.phase = "revealing";
      productEl.style.opacity = "1";
      dissolveTimer = window.setTimeout(completeReveal, VAULT_DISSOLVE_MS);
    }

    function startSeekFallback() {
      if (disposed || phase !== "playing") return;
      const started = performance.now();
      const tick = (now: number) => {
        if (disposed || phase !== "playing") return;
        const elapsed = Math.min(VAULT_DURATION_MS, now - started);
        const nextTime = elapsed / 1000;
        try {
          if (Number.isFinite(videoEl.duration) && videoEl.duration > 0) {
            videoEl.currentTime = Math.min(nextTime, Math.max(0, videoEl.duration - 0.001));
          }
        } catch {
          /* ignore seek errors */
        }
        if (elapsed >= VAULT_DURATION_MS - 40) {
          beginReveal();
          return;
        }
        fallbackFrame = requestAnimationFrame(tick);
      };
      fallbackFrame = requestAnimationFrame(tick);
      window.setTimeout(() => {
        if (!disposed && phase === "playing" && videoEl.readyState < 2) completeReveal();
      }, 700);
    }

    function armSkip() {
      window.clearTimeout(armTimer);
      armTimer = window.setTimeout(() => {
        if (phase === "playing" || phase === "revealing") skipArmed = true;
      }, VAULT_SKIP_ARM_MS);
    }

    function startPlayback() {
      if (disposed || phase !== "idle") return;
      phase = "playing";
      skipArmed = false;
      curtainEl.dataset.phase = "playing";
      cueEl.style.opacity = "0";
      cueEl.inert = true;
      videoEl.dataset.ready = "true";

      try {
        videoEl.currentTime = 0;
      } catch {
        /* ignore */
      }

      const playAttempt = videoEl.play();
      if (playAttempt && typeof playAttempt.then === "function") {
        playAttempt.catch(() => {
          startSeekFallback();
        });
      }

      watchdog = window.setTimeout(() => {
        if (disposed || phase !== "playing") return;
        if (videoEl.currentTime < 0.05) startSeekFallback();
      }, VAULT_PLAYBACK_WATCHDOG_MS);

      armSkip();
    }

    function skipOrStart() {
      if (phase === "idle") {
        startPlayback();
        return;
      }
      if (shouldSkipPlayback(phase, skipArmed)) completeReveal();
    }

    function onPointerDown(event: PointerEvent) {
      if (phase === "done") return;
      pointerId = event.pointerId;
      startX = event.clientX;
      startY = event.clientY;
      tracking = true;
      if (shouldSkipPlayback(phase, skipArmed)) {
        event.preventDefault();
        completeReveal();
      }
    }

    function onPointerMove(event: PointerEvent) {
      if (!tracking || pointerId !== event.pointerId || phase !== "idle") return;
      if (isDownwardSwipe(startY, event.clientY)) {
        event.preventDefault();
        tracking = false;
        startPlayback();
      }
    }

    function onPointerUp(event: PointerEvent) {
      if (!tracking || (pointerId !== null && event.pointerId !== pointerId)) return;
      tracking = false;
      pointerId = null;
      if (phase === "idle" && isTap(startX, startY, event.clientX, event.clientY)) {
        startPlayback();
      }
    }

    function onWheel(event: WheelEvent) {
      if (phase === "done") return;
      if (phase === "idle" && event.deltaY > 2) {
        event.preventDefault();
        startPlayback();
        return;
      }
      if (shouldSkipPlayback(phase, skipArmed) && Math.abs(event.deltaY) > 2) {
        event.preventDefault();
        completeReveal();
      }
    }

    function onKey(event: KeyboardEvent) {
      if (phase === "done") return;
      if (event.key !== "Enter" && event.key !== " " && event.key !== "ArrowDown") return;
      event.preventDefault();
      skipOrStart();
    }

    const onTimeUpdate = () => {
      if (phase === "playing" && videoEl.currentTime >= VAULT_DURATION_MS / 1000 - VAULT_DISSOLVE_MS / 1000) {
        beginReveal();
      }
    };
    const onEnded = () => beginReveal();
    const onVideoError = () => {
      if (phase === "idle") return;
      completeReveal();
    };

    const passive = { passive: true, signal };
    const blocking = { passive: false, signal };
    curtainEl.addEventListener("pointerdown", onPointerDown, blocking);
    curtainEl.addEventListener("pointermove", onPointerMove, blocking);
    curtainEl.addEventListener("pointerup", onPointerUp, passive);
    curtainEl.addEventListener("pointercancel", () => {
      tracking = false;
      pointerId = null;
    }, passive);
    cueEl.addEventListener("click", (event) => {
      event.preventDefault();
      skipOrStart();
    }, blocking);
    curtainEl.addEventListener("click", (event) => {
      if (event.target === cueEl || cueEl.contains(event.target as Node)) return;
      skipOrStart();
    }, passive);
    window.addEventListener("wheel", onWheel, blocking);
    window.addEventListener("keydown", onKey, blocking);
    videoEl.addEventListener("timeupdate", onTimeUpdate, passive);
    videoEl.addEventListener("ended", onEnded, passive);
    videoEl.addEventListener("error", onVideoError, passive);

    return () => {
      disposed = true;
      events.abort();
      window.clearTimeout(watchdog);
      window.clearTimeout(armTimer);
      window.clearTimeout(dissolveTimer);
      cancelAnimationFrame(fallbackFrame);
      delete root.dataset.vault;
    };
  }, []);

  return (
    <>
      <link rel="preload" as="image" href={VAULT_POSTER_SRC} fetchPriority="high" />
      <div
        id="vault-opening"
        className={styles.overlay}
        ref={overlay}
        data-testid="vault-opening"
        data-phase="idle"
      >
        <picture>
          <source srcSet={VAULT_POSTER_AVIF} type="image/avif" />
          <img
            className={styles.poster}
            src={VAULT_POSTER_SRC}
            alt=""
            width={VAULT_FRAME_W}
            height={VAULT_FRAME_H}
            fetchPriority="high"
            decoding="sync"
            data-testid="vault-poster"
          />
        </picture>
        <video
          ref={video}
          className={styles.video}
          data-testid="vault-video"
          poster={VAULT_POSTER_SRC}
          width={VAULT_FRAME_W}
          height={VAULT_FRAME_H}
          playsInline
          muted
          preload="none"
          disablePictureInPicture
          aria-label="Noir Vault door opening"
        >
          <source src={VAULT_VIDEO_SRC} type="video/mp4" />
        </video>
        <button ref={cue} type="button" className={styles.cue} data-testid="vault-cue">
          Scroll or tap to open
          <svg width="20" height="10" viewBox="0 0 20 10" fill="none" aria-hidden="true">
            <path d="M1 1L10 8L19 1" stroke="currentColor" strokeWidth="1.25" />
          </svg>
        </button>
      </div>
      <div className={styles.product} ref={product} data-testid="vault-product">
        {children}
      </div>
    </>
  );
}
