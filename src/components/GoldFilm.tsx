"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { PRODUCT } from "@/lib/artworks";
import type { FilmSound } from "@/lib/film-sound";
import { createFilm, isPortrait, MARK, UNITS_PER_METRE, type Film, type Screen } from "@/lib/film";
import { createFilmScene, type FilmScene, type LiveState, type RoomPicture } from "@/lib/film-scene";
import { clamp01, mix, smooth } from "@/lib/gold-shape";
import type { SizeId } from "@/lib/sizes";
import styles from "./GoldFilm.module.css";

const FOLDER = "/images/liquid/";
const SIZE_SECONDS = 0.75;
/** After this long with nobody touching anything, the light and the leaves come to rest. */
const REST_AFTER = 3.5;
const REST_FADE = 1.5;
/** When each studio light comes on, and how long it takes: key, top, strip, two rims, front card, warm glow. */
const CUES = [
  [0.5, 0.9],
  [0.9, 1],
  [0.35, 0.8],
  [0, 0.6],
  [0.12, 0.6],
  [0.75, 1.5],
  [1.1, 1.2],
] as const;
const INTRO = 2.4;
const ALL_ON = CUES.map(() => 1);
/** Sharpness and reflections, best first. A device that cannot keep up steps down instead of stuttering. */
const QUALITY = [
  [2, 1],
  [1.5, 1],
  [1.25, 1],
  [1, 1],
  [1, 0],
  [0.8, 0],
  [0.62, 0],
] as const;

async function loadImage(name: string): Promise<TexImageSource> {
  const image = new Image();
  image.src = FOLDER + name;
  await image.decode();
  // Decoding off the main thread keeps the first scroll smooth.
  if (typeof createImageBitmap !== "function") return image;
  return createImageBitmap(image, { premultiplyAlpha: "none", colorSpaceConversion: "none" }).catch(() => image);
}

/** How far a drag can carry the camera round the bar, and how quickly it comes home. */
const SPIN_REACH = 6.5;
const SPIN_HOME = 2.6;

type TiltEvent = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<"granted" | "denied"> };
/** iPhones ask before a page may feel the phone move. Everything else just says. */
const mustAsk = () =>
  typeof DeviceOrientationEvent !== "undefined" && typeof (DeviceOrientationEvent as TiltEvent).requestPermission === "function";

/** The room only shows at the end of the film, so its pictures wait for a sign of life, or five quiet seconds. */
const SIGNS = ["scroll", "pointerdown", "pointermove", "keydown"] as const;
const firstSign = () =>
  new Promise<void>((resolve) => {
    const go = () => {
      window.clearTimeout(timer);
      for (const sign of SIGNS) window.removeEventListener(sign, go);
      resolve();
    };
    const timer = window.setTimeout(go, 5000);
    for (const sign of SIGNS) window.addEventListener(sign, go, { passive: true });
  });

const frames = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));

/**
 * The opening film. The stage is held in place by the browser while the page scrolls, and one canvas
 * draws the whole move. Without WebGL, or with reduced motion, the page shows still pictures instead.
 */
export default function GoldFilm({
  sizeId,
  onHidden,
  still,
  enlarge,
  children,
}: {
  sizeId: SizeId;
  /** Tells the page when the buying controls are out of sight. */
  onHidden: (hidden: boolean) => void;
  /** The room, as a plain picture, for when there is no film. */
  still: ReactNode;
  /** Sits over the print on the wall. */
  enlarge: ReactNode;
  children: ReactNode;
}) {
  const shot = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const screenBox = useRef<HTMLDivElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const hint = useRef<HTMLDivElement>(null);
  const skip = useRef<HTMLAnchorElement>(null);
  const loading = useRef<HTMLSpanElement>(null);
  const tilt = useRef<() => void>(() => {});
  const wantSmall = useRef(sizeId === "a4" ? 1 : 0);
  const wake = useRef<() => void>(() => {});
  const hiddenChanged = useRef(onHidden);
  const [take, setTake] = useState(0);
  const [askTilt, setAskTilt] = useState(false);

  useEffect(() => {
    hiddenChanged.current = onHidden;
  }, [onHidden]);

  useEffect(() => {
    wantSmall.current = sizeId === "a4" ? 1 : 0;
    wake.current();
  }, [sizeId]);

  useEffect(() => {
    const shotEl = shot.current;
    const stageEl = stage.current;
    const screenEl = screenBox.current;
    const slotEl = slot.current;
    const hintEl = hint.current;
    const skipEl = skip.current;
    const loadingEl = loading.current;
    const orderEl = shotEl?.querySelector<HTMLElement>("[data-testid='buy-dock']");
    const dimsEl = orderEl?.querySelector<HTMLElement>("[data-end]");
    if (!shotEl || !stageEl || !screenEl || !slotEl || !hintEl || !skipEl || !loadingEl || !orderEl) return;
    const root = document.documentElement;

    // Without the film the first screen is a still on black, so the header goes white on black over it too.
    const header = document.querySelector<HTMLElement>(".site-header");
    const matchHeader = () => {
      if (screenEl.getBoundingClientRect().bottom > (header?.offsetHeight ?? 60)) root.dataset.shot = "still";
      else delete root.dataset.shot;
    };
    const letGo = () => {
      window.removeEventListener("scroll", matchHeader);
      delete root.dataset.shot;
    };
    const giveUp = () => {
      shotEl.dataset.live = "off";
      delete shotEl.dataset.wall;
      orderEl.style.cssText = "";
      slotEl.style.cssText = "";
      window.addEventListener("scroll", matchHeader, { passive: true });
      matchHeader();
      hiddenChanged.current(false);
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      giveUp();
      return letGo;
    }

    const canvas = document.createElement("canvas");
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", PRODUCT.alt);
    canvas.dataset.testid = "film-canvas";
    let made: FilmScene | null = null;
    try {
      made = createFilmScene(canvas);
    } catch (error) {
      console.warn(error);
    }
    if (!made) {
      giveUp();
      return letGo;
    }
    const scene = made;
    const touch = window.matchMedia("(pointer: coarse)").matches;
    const deviceRatio = Math.min(window.devicePixelRatio || 1, 3);

    let stopped = false;
    let ready = false;
    let queued = 0;
    let last = 0;
    let started = 0;
    let touched = 0;
    let top = 0;
    let travel = 1;
    let leavesAt = 1;
    let progress = 0;
    let film: Film | null = null;
    let size: Screen = { width: 1, height: 1, safeHeight: 1, header: 0, panelTop: 1, shortPanelTop: 1 };
    let quality = QUALITY.findIndex(([ratio]) => ratio <= Math.min(deviceRatio, 2));
    let slow = 0;
    let sharp = false;
    let phase = 0;
    let breeze = 0;
    let pointerX = 0;
    let pointerY = 0;
    let smallFrom = wantSmall.current;
    let smallTo = wantSmall.current;
    let smallSince = -1e4;
    let shownControls = -1;
    let shownHint = -1;
    let shownSkip = false;
    let seen = false;
    let spin = 0;
    let held: { id: number; x: number; from: number } | null = null;
    let sound: FilmSound | null = null;
    let level: { across: number; along: number } | null = null;
    let wasHidden: boolean | null = null;
    let lostTimer = 0;
    const waiting: [RoomPicture, TexImageSource][] = [];
    const lean = { x: 0, y: 0 };
    const live = { lights: ALL_ON as number[], sweep: 0, wobble: 0, small: smallTo };

    const target = () => clamp01((window.scrollY - top) / travel);
    /** The thin gold line under the header: real steps, not a guess. */
    const loaded = (share: number) => {
      loadingEl.style.transform = `scaleX(${share})`;
      if (share === 1) loadingEl.style.opacity = "0";
    };

    const render = (now: number) => {
      queued = 0;
      if (!film) return;
      const gap = now - last;
      last = now;
      const dt = Math.min(0.05, gap / 1000);
      let busy = false;

      const want = target();
      const before = progress;
      progress += (want - progress) * (1 - Math.exp(-dt * (touch ? 18 : 9)));
      sound?.follow(progress, dt ? (progress - before) / dt : 0);
      if (Math.abs(want - progress) < 0.00015) progress = want;
      else busy = true;
      const frame = film.at(progress);

      // The buying controls belong to the first frame and the last one. Never pull them away from a keyboard.
      const inUse = orderEl.querySelector(":focus-visible") !== null;
      const controls = inUse ? 1 : frame.controls;
      if (controls !== shownControls) {
        shownControls = controls;
        orderEl.style.opacity = String(controls);
        orderEl.style.visibility = controls === 0 ? "hidden" : "visible";
      }
      shotEl.dataset.wall = String(frame.onWall);
      const hintShows = 1 - smooth(0.004, 0.03, progress);
      if (hintShows !== shownHint) {
        shownHint = hintShows;
        hintEl.style.opacity = String(hintShows);
        hintEl.style.visibility = hintShows === 0 ? "hidden" : "visible";
      }
      // A way past the film, for as long as it fills the screen.
      const skips = controls === 0 && !frame.room;
      if (skips !== shownSkip) {
        shownSkip = skips;
        skipEl.dataset.on = String(skips);
      }
      if (progress > 0.97 && !seen) {
        seen = true;
        try {
          localStorage.setItem("nv-seen", "1");
        } catch {
          // Private browsing. They get the long film again.
        }
      }
      const hidden = controls < 0.2;
      if (hidden !== wasHidden) {
        wasHidden = hidden;
        hiddenChanged.current(hidden);
      }
      const settled = progress >= MARK.backFrom;
      slotEl.style.visibility = settled ? "visible" : "hidden";

      // The header is white on black, then turns dark once the bright wall is behind it.
      const over = window.scrollY > leavesAt ? "" : frame.room ? "wall" : "dark";
      if (over !== (root.dataset.shot ?? "")) {
        if (over) root.dataset.shot = over;
        else delete root.dataset.shot;
      }

      const inView = window.scrollY < top + travel + size.height;
      if (ready && inView) {
        const seconds = (now - started) / 1000;
        const quiet = (now - touched) / 1000;
        const energy = 1 - clamp01((quiet - REST_AFTER) / REST_FADE);
        if (energy > 0 || seconds < INTRO) busy = true;

        // Scrolling early does not have to wait for the lights.
        const lit = progress > 0.01 ? INTRO : seconds;
        if (progress > 0.01 && seconds < INTRO) started = now - INTRO * 1000;
        live.lights = lit >= INTRO ? ALL_ON : CUES.map(([from, long]) => smooth(from, from + long, lit));

        phase += dt * energy;
        const free = 1 - smooth(MARK.dropFrom, MARK.covered - 0.02, progress);
        const ease = 1 - Math.exp(-dt * 4);
        lean.x += (pointerX - lean.x) * ease;
        lean.y += (pointerY - lean.y) * ease;
        if (Math.abs(pointerX - lean.x) + Math.abs(pointerY - lean.y) > 0.002) busy = true;
        if (!held && spin !== 0) {
          spin *= Math.exp(-dt * SPIN_HOME);
          if (Math.abs(spin) < 0.004) spin = 0;
          busy = true;
        }
        const arrive = 1 - clamp01(lit / INTRO);
        live.sweep = (lean.x * 0.9 + 0.55 * Math.sin(phase * 0.55) - 3.4 * arrive * arrive * arrive) * free;
        live.wobble = 0.16 * Math.sin(phase * 0.4) * free;
        breeze += dt * energy;

        if (wantSmall.current !== smallTo) {
          smallFrom = live.small;
          smallTo = wantSmall.current;
          smallSince = now;
          touched = now;
        }
        const t = clamp01((now - smallSince) / 1000 / SIZE_SECONDS);
        live.small = mix(smallFrom, smallTo, t * t * t * (t * (t * 6 - 15) + 10));
        if (t < 1) busy = true;

        // One picture at a time, so none of them holds up a frame.
        const next = waiting.shift();
        if (next) scene.setPicture(...next);
        if (waiting.length) busy = true;

        // Gold is dear to draw. The room on its own is cheap, so it always gets every pixel.
        const goldOn = frame.poster < 1;
        if (goldOn && gap > 21 && gap < 200) slow += gap > 40 ? 2 : 1;
        else slow = Math.max(0, slow - 0.6);
        if (slow > 7 && quality < QUALITY.length - 1) {
          quality += 1;
          slow = -8;
        }
        const [ratio, detail] = QUALITY[quality];
        // Once everything is still, one last frame at full sharpness.
        sharp = !busy;
        resize(goldOn && !sharp ? Math.min(ratio, deviceRatio) : deviceRatio);
        const state: LiveState = {
          lights: live.lights,
          sweep: live.sweep,
          wobble: live.wobble,
          // Turned far round, the pool would catch a light behind the buttons.
          pool: 1 - smooth(0.5, 1.8, Math.abs(spin) * free),
          lean: [(lean.x * 0.55 + spin) * free, lean.y * 0.3 * free],
          small: live.small,
          lift: isPortrait(size) ? 0.13 : 0,
          shade: [size.shortPanelTop - 26, isPortrait(size) && frame.onWall ? controls : 0],
          breeze: [0.0045, breeze],
        };
        scene.draw(frame, film.last, state, canvas.width / size.width, sharp ? 1 : detail);
        canvas.dataset.progress = progress.toFixed(3);
        canvas.dataset.spin = spin.toFixed(2);
        canvas.dataset.quality = String(quality);
        if (lit >= INTRO) canvas.dataset.lit = "true";
        canvas.dataset.still = String(sharp);
      }
      if (busy) queue();
    };
    const queue = () => {
      if (!queued && !stopped) queued = requestAnimationFrame(render);
    };
    const nudge = () => {
      touched = performance.now();
      if (!queued) last = touched - 16;
      queue();
    };
    wake.current = nudge;

    const resize = (ratio: number) => {
      const [w, h] = [Math.round(size.width * ratio), Math.round(size.height * ratio)];
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
    };

    const measure = () => {
      if (stopped) return;
      const box = shotEl.getBoundingClientRect();
      const header = parseFloat(getComputedStyle(screenEl).paddingTop) || 0;
      size = {
        width: stageEl.clientWidth,
        height: stageEl.clientHeight,
        safeHeight: screenEl.clientHeight,
        header,
        panelTop: orderEl.offsetTop,
        shortPanelTop: orderEl.offsetTop + (dimsEl?.offsetTop ?? 0),
      };
      // Huge text or a tiny window: a normal page beats a film with its buttons cut off.
      if (header + orderEl.offsetHeight > screenEl.clientHeight + 1) {
        stop();
        giveUp();
        return;
      }
      top = box.top + window.scrollY;
      travel = Math.max(1, shotEl.offsetHeight - size.height);
      film = createFilm(size);
      // Once the words reach the header, the header needs a solid background.
      leavesAt = top + travel + (isPortrait(size) ? size.shortPanelTop : size.panelTop) - header - 12;
      const { last: end } = film;
      const perMetre = end.scale * UNITS_PER_METRE;
      slotEl.style.left = `${end.x - 0.27 * perMetre}px`;
      slotEl.style.top = `${end.y - 0.37 * perMetre}px`;
      slotEl.style.width = `${0.54 * perMetre}px`;
      slotEl.style.height = `${0.74 * perMetre}px`;
      nudge();
    };

    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || window.scrollY > top + travel + size.height) return;
      pointerX = (event.clientX / window.innerWidth) * 2 - 1;
      pointerY = 1 - (event.clientY / window.innerHeight) * 2;
      nudge();
    };
    // Dragging sideways walks the camera round the bar. Up and down still scrolls the page.
    const onDown = (event: PointerEvent) => {
      if (event.button !== 0 || progress > 0.3 || (event.target as Element).closest("a, button")) return;
      held = { id: event.pointerId, x: event.clientX, from: spin };
      stageEl.dataset.held = "true";
    };
    const onDrag = (event: PointerEvent) => {
      if (event.pointerId !== held?.id) return;
      const wanted = held.from - ((event.clientX - held.x) / Math.min(size.width, 900)) * 11;
      // Gets heavier towards the end of its reach.
      spin = SPIN_REACH * Math.tanh(wanted / SPIN_REACH);
      nudge();
    };
    const onLetGo = (event: PointerEvent) => {
      if (event.pointerId !== held?.id) return;
      held = null;
      delete stageEl.dataset.held;
      nudge();
    };
    // Tilting the phone moves the light. Where it was first held counts as level.
    const onTilt = ({ gamma, beta }: DeviceOrientationEvent) => {
      if (gamma === null || beta === null || window.scrollY > top + travel) return;
      level ??= { across: gamma, along: beta };
      level.across += (gamma - level.across) * 0.004;
      level.along += (beta - level.along) * 0.004;
      const x = Math.max(-1, Math.min(1, (gamma - level.across) / 22));
      const y = Math.max(-1, Math.min(1, (level.along - beta) / 22));
      // A hand is never quite still. Ignoring the shake lets the film rest and saves the battery.
      if (Math.abs(x - pointerX) + Math.abs(y - pointerY) < 0.07) return;
      pointerX = x;
      pointerY = y;
      nudge();
    };
    const feelTilt = () => window.addEventListener("deviceorientation", onTilt, { passive: true });
    tilt.current = () => {
      (DeviceOrientationEvent as TiltEvent)
        .requestPermission?.()
        .then((answer) => {
          if (answer === "granted" && !stopped) feelTilt();
          setAskTilt(false);
        })
        .catch(() => setAskTilt(false));
    };
    const onSound = (event: Event) => {
      const on = (event as CustomEvent<boolean>).detail;
      sound?.stop();
      sound = null;
      if (!on) return;
      // Fetched on the first tap, so nobody else waits for it.
      void import("@/lib/film-sound").then(({ startFilmSound }) => {
        if (!stopped) sound = startFilmSound();
      });
    };
    // A phone may take the graphics card back while the page is in the background. Start again when it returns.
    const onLost = (event: Event) => {
      event.preventDefault();
      stopped = true;
      cancelAnimationFrame(queued);
      lostTimer = window.setTimeout(giveUp, 5000);
    };
    const onRestored = () => {
      window.clearTimeout(lostTimer);
      setTake((n) => n + 1);
    };

    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);
    window.addEventListener("scroll", nudge, { passive: true });
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("nv-sound", onSound);
    stageEl.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onDrag, { passive: true });
    window.addEventListener("pointerup", onLetGo);
    window.addEventListener("pointercancel", onLetGo);
    if (touch && !mustAsk()) feelTilt();
    orderEl.addEventListener("focusin", nudge);
    orderEl.addEventListener("focusout", nudge);
    const observer = new ResizeObserver(measure);
    for (const el of [stageEl, shotEl, screenEl, orderEl]) observer.observe(el);

    function stop() {
      stopped = true;
      cancelAnimationFrame(queued);
      window.clearTimeout(lostTimer);
      observer.disconnect();
      wake.current = () => {};
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      window.removeEventListener("scroll", nudge);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("nv-sound", onSound);
      stageEl?.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onDrag);
      window.removeEventListener("pointerup", onLetGo);
      window.removeEventListener("pointercancel", onLetGo);
      window.removeEventListener("deviceorientation", onTilt);
      tilt.current = () => {};
      sound?.stop();
      sound = null;
      orderEl?.removeEventListener("focusin", nudge);
      orderEl?.removeEventListener("focusout", nudge);
      scene.dispose();
      canvas.remove();
    }

    async function begin() {
      loaded(0.2);
      const stamp = await loadImage("emboss.webp");
      if (stopped) return;
      loaded(0.6);
      while (!stopped && !scene.ready()) await frames();
      if (stopped) return;
      scene.setStamp(stamp);
      measure();
      progress = target();
      stageEl!.prepend(canvas);
      ready = true;
      started = performance.now();
      // Arriving part-way down the page: the lights are already on.
      if (progress > 0.01) started -= INTRO * 1000;
      shotEl!.dataset.live = "on";
      loaded(1);
      setAskTilt(touch && mustAsk());
      nudge();

      if (progress === 0) await firstSign();
      if (stopped) return;
      const portrait = isPortrait(size);
      const wide = !portrait || size.width / (film!.last.scale * UNITS_PER_METRE) > 1.42;
      scene.setWallShape(wide ? "wide" : "tall");
      const pictures: [RoomPicture, string][] = [
        ["wall", wide ? "wall-wide.webp" : "wall-tall.webp"],
        ["art", portrait ? `${PRODUCT.slug}-1636.avif` : `${PRODUCT.slug}-2454.avif`],
        ["large", "frame-lg.webp"],
        ["sofa", "sofa.webp"],
        ["small", "frame-sm.webp"],
      ];
      await Promise.all(
        pictures.map(async ([name, file]) => {
          const image = await loadImage(file).catch(() => loadImage(file.replace(".avif", ".webp")));
          waiting.push([name, image]);
          queue();
        }),
      );
      canvas.dataset.room = "true";
    }
    begin().catch((error) => {
      if (stopped) return;
      console.warn(error);
      stop();
      giveUp();
    });

    return () => {
      stop();
      delete shotEl.dataset.live;
      letGo();
    };
  }, [take]);

  return (
    <div ref={shot} className={styles.shot} data-testid="film">
      <div ref={stage} className={styles.stage} data-testid="film-stage">
        <span ref={loading} className={styles.loading} aria-hidden="true" />
        <div ref={screenBox} className={styles.screen}>
          {children}
          <div ref={hint} className={styles.hint}>
            <p>Scroll to melt it, drag to turn it</p>
            {askTilt ? (
              <button type="button" data-testid="tilt" onClick={() => tilt.current()}>
                Tilt to move the light
              </button>
            ) : null}
          </div>
          <a ref={skip} className={styles.skip} href="#craft" data-testid="skip-film">
            Skip the film
          </a>
        </div>
        <div className={styles.room}>
          <div className={styles.still}>{still}</div>
          <div ref={slot} className={styles.slot} data-testid="hero-print" data-size={sizeId}>
            {enlarge}
          </div>
        </div>
      </div>
    </div>
  );
}
