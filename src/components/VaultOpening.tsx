import { useLayoutEffect, useRef, type ReactNode } from "react";
import VaultBurst, { prepareBurst } from "./VaultBurst";
import styles from "./VaultOpening.module.css";

function clamp(value: number) {
  return Math.max(0, Math.min(1, value));
}

function phase(progress: number, start: number, end: number) {
  const t = clamp((progress - start) / (end - start));
  return t * t * (3 - 2 * t);
}

// The two sockets at 150° and 210° carry the hinges.
const sockets = [0, 30, 60, 90, 120, 180, 240, 270, 300, 330];

function Vault() {
  return (
    <div className={styles.vault} aria-hidden="true">
      <div className={styles.wall} />
      <div className={styles.portal}>
        <div className={styles.chamber}>
          <img src="/images/v10/chamber.webp" alt="" />
          <div className={styles.shadow} />
        </div>
        <img className={styles.frame} src="/images/v10/frame.webp" fetchPriority="high" alt="" />
        {Array.from({ length: 18 }, (_, i) => (
          <div key={i} className={styles.rim} />
        ))}
        <div className={styles.door} data-testid="vault-door">
          <div className={styles.face}>
            <img src="/images/v10/face.webp" fetchPriority="high" alt="" />
            {sockets.map((angle) => (
              <div key={angle} className={styles.guide} style={{ transform: `rotate(${angle}deg)` }}>
                <img className={styles.bolt} data-bolt="" src="/images/v10/pin.webp" alt="" />
              </div>
            ))}
            <div className={styles.shading} />
          </div>
          <div className={styles.spindle}>
            <div className={styles.wheel} data-testid="vault-wheel">
              <img src="/images/v10/wheel.webp" fetchPriority="high" alt="" />
              <img className={styles.gleam} src="/images/v10/gleam.webp" alt="" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function prepareVault(scene: HTMLElement) {
  const layer = (name: string) => scene.querySelector<HTMLElement>(`.${name}`)!.style;
  const vault = layer(styles.vault);
  const portal = layer(styles.portal);
  const shadow = layer(styles.shadow);
  const wheel = layer(styles.wheel);
  const gleam = layer(styles.gleam);
  const door = layer(styles.door);
  const shading = layer(styles.shading);
  const bolts = scene.querySelectorAll<HTMLElement>("[data-bolt]");
  // Keep the rim and face on the same plane in the DOM. Some WebKit
  // renderers flatten nested 3D transforms, losing the exposed steel edge.
  const rim = Array.from(scene.querySelectorAll<HTMLElement>(`.${styles.rim}`), (panel, i) => ({
    style: panel.style,
    pose: `translateX(calc(var(--diameter) * 0.5625)) rotateZ(${i * 10 - 85}deg) translateX(calc(var(--diameter) * 0.496)) rotateY(90deg)`,
  }));
  let lastTurn = -1;
  let lastSwing = -1;

  return (progress: number) => {
    const turn = 270 * phase(progress, 0, 0.2);
    const unlock = phase(progress, 0.07, 0.2);
    const swing = phase(progress, 0.21, 0.56);
    const approach = phase(progress, 0.47, 0.95);
    const reveal = phase(progress, 0.85, 1);

    if (turn !== lastTurn) {
      lastTurn = turn;
      wheel.transform = `rotate(${turn}deg)`;
      // Blend two matching studio-light passes, half a spoke apart.
      gleam.opacity = String(Math.sin(turn * Math.PI / 60) ** 2);
      for (const bolt of bolts) bolt.style.transform = `translate3d(${-43 * unlock}%, 0, 0)`;
    }

    if (swing !== lastSwing) {
      lastSwing = swing;
      const hinge = `rotateY(${-76 * swing}deg)`;
      door.transform = hinge;
      for (const panel of rim) panel.style.transform = hinge + " " + panel.pose;
      shading.opacity = String(swing);
      shadow.opacity = String(1 - phase(progress, 0.23, 0.54));
    }

    portal.transform = `scale(${1 + 0.18 * swing + 0.48 * approach + 0.62 * reveal})`;
    portal.opacity = String(1 - phase(progress, 0.82, 0.935));
    vault.opacity = String(1 - reveal);
  };
}

export default function VaultOpening({ children }: { children: ReactNode }) {
  const runway = useRef<HTMLDivElement>(null);
  const curtain = useRef<HTMLDivElement>(null);
  const product = useRef<HTMLDivElement>(null);
  const burst = useRef<HTMLDivElement>(null);
  const cue = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    const track = runway.current!;
    const scene = curtain.current!;
    const hero = product.current!;
    const button = cue.current!;
    const open = prepareVault(scene);
    const pour = prepareBurst(burst.current!);
    let distance = 1;
    let frame = 0;
    let previous = -1;
    let journey: { from: number; start: number } | undefined;

    function paint(now: number) {
      frame = 0;
      let y = window.scrollY;
      if (journey) {
        const t = clamp((now - journey.start) / 2200);
        y = journey.from + (distance - journey.from) * phase(t, 0, 1);
        window.scrollTo({ top: y, behavior: "instant" });
        if (t === 1) journey = undefined;
        else schedule();
      }
      // Allow for fractional scroll positions at an anchor on high-DPI screens.
      const progress = y >= distance - 1 ? 1 : clamp(y / distance);
      if (progress === previous) return;
      previous = progress;

      const done = progress === 1;
      if (scene.hidden !== done) scene.hidden = done;
      const covered = progress < 0.94;
      if (hero.inert !== covered) hero.inert = covered;
      pour(progress);
      if (done) {
        // Leave the entire shopping flow in its own ordinary paint layer.
        hero.style.transform = "";
        return;
      }

      // Only compensate for scroll during the short crossfade to the product.
      hero.style.transform = progress < 0.83 ? "" : `translate3d(0, ${(y - distance) * 0.88}px, 0)`;
      button.style.opacity = String(1 - phase(progress, 0, 0.1));
      if (button.inert !== (progress >= 0.1)) button.inert = progress >= 0.1;
      open(progress);
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(paint);
    }

    function onScroll() {
      if (previous !== 1 || window.scrollY < distance) schedule();
    }

    function unlock() {
      journey = { from: window.scrollY, start: performance.now() };
      schedule();
    }

    function cancelJourney() {
      journey = undefined;
    }

    function measure() {
      distance = Math.max(1, track.offsetHeight);
      previous = -1;
      cancelAnimationFrame(frame);
      paint(performance.now());
    }

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    const events = new AbortController();
    const options = { passive: true, signal: events.signal };
    button.addEventListener("click", unlock, options);
    for (const event of ["wheel", "touchstart", "pointerdown", "keydown"]) {
      window.addEventListener(event, cancelJourney, options);
    }
    window.addEventListener("scroll", onScroll, options);
    window.addEventListener("pageshow", onScroll, options);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      events.abort();
    };
  }, []);

  return (
    <>
      <div id="vault-opening" className={styles.runway} ref={runway}>
        <div className={styles.curtain} ref={curtain} data-testid="vault-curtain">
          <Vault />
          <VaultBurst ref={burst} />
          <button ref={cue} type="button" className={styles.cue}>
            Scroll to unlock
            <svg width="20" height="10" viewBox="0 0 20 10" fill="none" aria-hidden="true">
              <path d="M1 1L10 8L19 1" stroke="currentColor" strokeWidth="1.25" />
            </svg>
          </button>
        </div>
      </div>
      <div id="product">
        <div className={styles.product} ref={product}>
          {children}
        </div>
      </div>
    </>
  );
}
