"use client";

import { ViewTransition } from "react";
import FramedPrint from "@/components/FramedPrint";
import type { Artwork } from "@/lib/artworks";
import { formatDimensions, FRAME_FACE_MM, getSize, orientedSize, scaleAgainst, type SizeId } from "@/lib/sizes";

export default function WallStage({
  artwork,
  sizeId,
  largestSizeId,
}: {
  artwork: Artwork;
  sizeId: SizeId;
  largestSizeId: SizeId;
}) {
  const size = getSize(sizeId);
  const scale = scaleAgainst(sizeId, largestSizeId);
  const caption = `${size.label} · ${formatDimensions(size, artwork.orientation)}`;
  const largest = orientedSize(getSize(largestSizeId), artwork.orientation);
  const overallH = largest.heightMm + FRAME_FACE_MM * 2;
  const overallW = largest.widthMm + FRAME_FACE_MM * 2;

  return (
    <div
      className="wall-stage"
      data-testid="wall-stage"
      data-orientation={artwork.orientation}
      style={{
        ["--largest-h-mm" as string]: String(overallH),
        ["--largest-w-mm" as string]: String(overallW),
      }}
    >
      <div className="wall-plaster" aria-hidden="true" />
      <div
        className="wall-print"
        data-testid="wall-print"
        data-size={sizeId}
        data-scale={scale.toFixed(3)}
        style={{ ["--s" as string]: String(scale) }}
      >
        <ViewTransition name={`art-${artwork.slug}`}>
          <FramedPrint
            artwork={artwork}
            sizeId={largestSizeId}
            sizes="(max-width: 899px) 86vw, 42vw"
            priority
          />
        </ViewTransition>
      </div>
      <div className="scale-ref" aria-hidden="true">
        <svg viewBox="0 0 40 220" className="scale-figure">
          <circle cx="20" cy="16" r="8" fill="none" stroke="currentColor" strokeWidth="1.2" />
          <path
            d="M20 26v78M8 52h24M20 104l-12 48M20 104l12 48"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
          />
        </svg>
        <span>175 cm</span>
      </div>
      <p className="scale-caption" aria-live="polite" data-testid="scale-caption">
        {caption}
      </p>
    </div>
  );
}
