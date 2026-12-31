"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useBag } from "@/components/BagProvider";
import { PRODUCT } from "@/lib/artworks";
import { DEFAULT_FINISH_ID } from "@/lib/finishes";
import { formatGBP } from "@/lib/pricing";
import { noteStep } from "@/lib/steps";
import { DEFAULT_SIZE_ID, formatDimensions, getSize, overallMm, SIZES, type SizeId } from "@/lib/sizes";
import styles from "./WallTry.module.css";

const NAMES: Record<SizeId, string> = { a4: "Small A4", "50x70": "Large" };
const PAINTS = [
  { name: "Charcoal", colour: "#4a4c50" },
  { name: "Chalk", colour: "#f1eee7" },
  { name: "Stone", colour: "#c3b9a8" },
  { name: "Sage", colour: "#97a38c" },
  { name: "Clay", colour: "#bd7a5f" },
  { name: "Ink blue", colour: "#33445e" },
] as const;
/** Where the print hangs on the painted wall, as a share of the picture, and how much wall the picture shows. */
const HUNG = { x: 0.5, y: 0.315 };
const PAINTED_WIDTH = 2.3;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** Tries the print on six paint colours, or on a photo of the visitor's own wall. Nothing leaves the device. */
export default function WallTry() {
  const { add } = useBag();
  const [sizeId, setSizeId] = useState<SizeId>(DEFAULT_SIZE_ID);
  const [paint, setPaint] = useState<(typeof PAINTS)[number]>(PAINTS[0]);
  const [photo, setPhoto] = useState<{ url: string; ratio: number } | null>(null);
  const [error, setError] = useState("");
  const [metres, setMetres] = useState(3);
  const [spot, setSpot] = useState({ x: 0.5, y: 0.4 });
  const input = useRef<HTMLInputElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; from: typeof spot } | null>(null);
  const size = getSize(sizeId);
  const frame = overallMm(size);
  const wide = photo ? metres : PAINTED_WIDTH;
  const at = photo ? spot : HUNG;

  useEffect(() => {
    if (!photo) return;
    return () => URL.revokeObjectURL(photo.url);
  }, [photo]);

  async function open(file: File | undefined) {
    if (!file) return;
    setError("");
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
      setPhoto({ url, ratio: image.naturalWidth / image.naturalHeight });
      setSpot({ x: 0.5, y: 0.4 });
      noteStep("wall", sizeId);
    } catch {
      URL.revokeObjectURL(url);
      setError("That file won’t open as a picture. Try a JPG or PNG.");
    }
  }

  const move = (x: number, y: number) => setSpot({ x: clamp(x, 0, 1), y: clamp(y, 0, 1) });

  return (
    <div className={styles.try}>
      <div
        ref={stage}
        className={styles.stage}
        data-testid="wall-stage"
        data-photo={photo ? "true" : "false"}
        style={{ "--paint": paint.colour, "--ratio": photo ? photo.ratio : undefined } as CSSProperties}
      >
        {photo ? (
          <img className={styles.photo} src={photo.url} alt="Your wall" />
        ) : (
          <>
            <img className={styles.light} src="/images/liquid/plain-wall.webp" alt="" />
            <img className={styles.sofa} src="/images/liquid/sofa.webp" alt="" />
          </>
        )}
        <div
          className={styles.print}
          data-testid="wall-print"
          role={photo ? "group" : undefined}
          aria-label={photo ? "The print. Drag it, or use the arrow keys, to move it." : undefined}
          tabIndex={photo ? 0 : undefined}
          style={{ left: `${at.x * 100}%`, top: `${at.y * 100}%`, width: `${(frame.widthMm / 10 / wide).toFixed(3)}%` }}
          onPointerDown={(event) => {
            if (!photo) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = { x: event.clientX, y: event.clientY, from: spot };
          }}
          onPointerMove={(event) => {
            const box = stage.current?.getBoundingClientRect();
            if (!drag.current || !box) return;
            const { x, y, from } = drag.current;
            move(from.x + (event.clientX - x) / box.width, from.y + (event.clientY - y) / box.height);
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          onKeyDown={(event) => {
            const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
            if (!photo || !step) return;
            event.preventDefault();
            move(spot.x + step[0] * 0.01, spot.y + step[1] * 0.01);
          }}
        >
          <img src={`/images/franklin/front-${sizeId === "a4" ? "sm" : "lg"}.webp`} alt={PRODUCT.alt} draggable={false} />
        </div>
      </div>

      <div className={styles.controls}>
        <fieldset className={styles.paints}>
          <legend>Wall colour</legend>
          {PAINTS.map((option) => (
            <button
              key={option.name}
              type="button"
              aria-pressed={!photo && paint === option}
              style={{ "--swatch": option.colour } as CSSProperties}
              onClick={() => {
                setPhoto(null);
                setPaint(option);
              }}
            >
              {option.name}
            </button>
          ))}
        </fieldset>

        <div className={styles.own}>
          <button type="button" className="quiet-btn" onClick={() => input.current?.click()}>
            {photo ? "Choose another photo" : "Use a photo of your wall"}
          </button>
          <input
            ref={input}
            type="file"
            accept="image/*"
            hidden
            data-testid="wall-photo"
            onChange={(event) => {
              void open(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
          <p>{photo ? "Drag the print to move it." : "Your photo stays on your device. We never see it."}</p>
          {error ? (
            <p role="alert" className="alert">
              {error}
            </p>
          ) : null}
        </div>

        {photo ? (
          <label className={styles.metres}>
            <span>
              Your photo shows about <strong>{metres.toFixed(1)} m</strong> of wall, side to side
            </span>
            <input
              type="range"
              min={1}
              max={7}
              step={0.1}
              value={metres}
              aria-valuetext={`${metres.toFixed(1)} metres`}
              onChange={(event) => setMetres(Number(event.target.value))}
            />
          </label>
        ) : null}

        <div className={styles.sizes} role="group" aria-label="Print size">
          {SIZES.map((option) => (
            <button key={option.id} type="button" aria-pressed={sizeId === option.id} onClick={() => setSizeId(option.id)}>
              {NAMES[option.id]}, {formatDimensions(option, PRODUCT.orientation)}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="cta"
          data-testid="wall-add"
          onClick={() => add({ artworkId: PRODUCT.slug, size: sizeId, finish: DEFAULT_FINISH_ID, quantity: 1 })}
        >
          Add to bag, {formatGBP(size.pricePence)}
        </button>
      </div>
    </div>
  );
}
