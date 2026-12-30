"use client";

import { useState } from "react";
import { FRAME_FACE_MM, getSize, overallMm } from "@/lib/sizes";
import styles from "./SofaScale.module.css";

const LARGE = overallMm(getSize("50x70"));
const FRAME = { wide: LARGE.widthMm / 10, high: LARGE.heightMm / 10 };
const GAP = 6;
const ABOVE = 22;
const BACK = 82;

const across = (count: number) => count * FRAME.wide + (count - 1) * GAP;
/** How many Large prints come closest to two thirds of the sofa. */
export const printsFor = (sofa: number) =>
  [1, 2, 3].reduce((best, count) => (Math.abs(across(count) - sofa * 0.667) < Math.abs(across(best) - sofa * 0.667) ? count : best), 1);

const COUNT = ["One", "Two", "Three"];

/** A sofa and the Large print, drawn to the same scale. Everything is in centimetres. */
export default function SofaScale() {
  const [sofa, setSofa] = useState(200);
  const [count, setCount] = useState(1);
  const best = printsFor(sofa);
  const room = 300;
  const left = (room - across(count)) / 2;
  const top = 220 - BACK - ABOVE - FRAME.high;
  const share = Math.round((across(count) / sofa) * 100);

  return (
    <div className={styles.scale}>
      <svg viewBox={`0 0 ${room} 226`} role="img" aria-label={`${COUNT[count - 1]} Large above a ${sofa} centimetre sofa, drawn to scale`}>
        {Array.from({ length: count }, (_, i) => (
          <g key={i} transform={`translate(${left + i * (FRAME.wide + GAP)} ${top})`}>
            <rect width={FRAME.wide} height={FRAME.high} fill="#07080a" />
            <image
              href="/images/stack/millionaire-loading-640.webp"
              x={FRAME_FACE_MM / 10}
              y={FRAME_FACE_MM / 10}
              width={FRAME.wide - FRAME_FACE_MM / 5}
              height={FRAME.high - FRAME_FACE_MM / 5}
            />
          </g>
        ))}
        <g transform={`translate(${(room - sofa) / 2} ${220 - BACK})`} fill="#16181d">
          <rect x="6" width={sofa - 12} height="52" rx="9" />
          <rect y="22" width="20" height="50" rx="8" fill="#111317" />
          <rect x={sofa - 20} y="22" width="20" height="50" rx="8" fill="#111317" />
          <rect x="16" y="40" width={sofa - 32} height="30" rx="6" fill="#1f2229" />
          <path d={`M14 72h5v10h-4zM${sofa - 19} 72h5l-1 10h-4z`} fill="#0a0b0d" />
        </g>
        <path d={`M0 220.5h${room}`} stroke="currentColor" strokeOpacity=".25" />
      </svg>
      <label>
        <span>
          Your sofa is <strong>{sofa} cm</strong> wide
        </span>
        <input type="range" min={120} max={280} step={5} value={sofa} onChange={(event) => setSofa(Number(event.target.value))} />
      </label>
      <div className={styles.counts} role="group" aria-label="How many prints">
        {COUNT.map((name, i) => (
          <button key={name} type="button" aria-pressed={count === i + 1} onClick={() => setCount(i + 1)}>
            {name} Large
          </button>
        ))}
      </div>
      <p role="status">
        {COUNT[count - 1]} {count === 1 ? "fills" : "fill"} {share}% of the sofa’s width.{" "}
        {count === best
          ? "That’s the closest fit to the two-thirds rule."
          : `${COUNT[best - 1]} would sit closest to two thirds.`}
      </p>
    </div>
  );
}
