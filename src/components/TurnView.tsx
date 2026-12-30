"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./TurnView.module.css";

/** Pictures of the frame from 60° one way to 60° the other, made by artwork/turn.py. */
const COUNT = 37;
const FRONT = (COUNT - 1) / 2;
const FAR = 60;
const file = (index: number) => `/images/real/turn/${String(index).padStart(2, "0")}.webp`;

/** Turns the framed print round, by finger, mouse or keyboard. */
export default function TurnView() {
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pictures = useRef<(HTMLImageElement | undefined)[]>([]);
  const drag = useRef<{ x: number; from: number } | null>(null);
  const touched = useRef(false);
  const [opened, setOpened] = useState(false);
  const [ready, setReady] = useState(false);
  const [at, setAt] = useState(FRONT);

  useEffect(() => {
    if (!opened || ready) return;
    let left = false;
    // The front first, so there is something to look at while the rest arrive.
    const order = Array.from({ length: COUNT }, (_, i) => i).sort((a, b) => Math.abs(a - FRONT) - Math.abs(b - FRONT));
    void Promise.all(
      order.map(async (index) => {
        const image = new Image();
        image.src = file(index);
        await image.decode().catch(() => {});
        if (left || !image.naturalWidth) return;
        pictures.current[index] = image;
        if (index === FRONT) canvas.current?.getContext("2d")?.drawImage(image, 0, 0);
      }),
    ).then(() => {
      if (!left) setReady(true);
    });
    return () => {
      left = true;
    };
  }, [opened, ready]);

  // One slow look round to show that it moves. The first touch takes over.
  useEffect(() => {
    if (!ready || touched.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 2600);
      if (touched.current) return;
      setAt(FRONT + Math.sin(t * Math.PI * 2) * 11 * (1 - t * 0.35));
      if (t < 1) frame = requestAnimationFrame(step);
      else setAt(FRONT);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [ready]);

  useEffect(() => {
    const picture = pictures.current[Math.round(at)];
    const pen = canvas.current?.getContext("2d");
    if (picture && pen) pen.drawImage(picture, 0, 0);
  }, [at]);

  const turn = (to: number) => {
    touched.current = true;
    setAt(Math.max(0, Math.min(COUNT - 1, to)));
  };
  const degrees = Math.round((at / (COUNT - 1)) * 2 * FAR - FAR);

  return (
    <>
      <button
        type="button"
        className={`text-btn ${styles.open}`}
        data-testid="turn-open"
        aria-haspopup="dialog"
        onClick={() => {
          setOpened(true);
          dialog.current?.showModal();
        }}
      >
        Turn the frame
      </button>
      <dialog ref={dialog} className={`${styles.dialog} night`} aria-label="Turn the frame" data-testid="turn-view">
        <div className={styles.bar}>
          <span>{ready ? "Drag to turn it" : "Loading…"}</span>
          <button type="button" aria-label="Close" onClick={() => dialog.current?.close()}>
            <svg width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path d="m5 5 14 14M19 5 5 19" />
            </svg>
          </button>
        </div>
        <div
          className={styles.stage}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = { x: event.clientX, from: at };
            touched.current = true;
          }}
          onPointerMove={(event) => {
            if (!drag.current) return;
            const across = (event.clientX - drag.current.x) / Math.min(event.currentTarget.clientWidth, 700);
            turn(drag.current.from + across * COUNT * 1.1);
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        >
          <canvas
            ref={canvas}
            width={800}
            height={1000}
            role="img"
            aria-label="The framed Large print, seen from the angle you choose"
          />
        </div>
        <label className={styles.slider}>
          <span>Angle</span>
          <input
            type="range"
            min={0}
            max={COUNT - 1}
            step={1}
            value={Math.round(at)}
            disabled={!ready}
            aria-valuetext={degrees === 0 ? "Front" : `${Math.abs(degrees)} degrees ${degrees < 0 ? "left" : "right"}`}
            onChange={(event) => turn(Number(event.target.value))}
          />
        </label>
      </dialog>
    </>
  );
}
