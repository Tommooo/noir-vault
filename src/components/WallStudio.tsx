"use client";

import { useState } from "react";
import { artworkSrc } from "@/lib/artworks";
import { getFinish, type FinishId } from "@/lib/finishes";
import { getSize, type SizeId } from "@/lib/sizes";
import { cx } from "@/lib/cx";

const VIEWS = [
  { id: "daylight", label: "Daylight Room" },
  { id: "dusk", label: "Gallery Dusk" },
  { id: "craft", label: "20mm Frame Craft" },
] as const;

type ViewId = (typeof VIEWS)[number]["id"];

export default function WallStudio({
  slug,
  alt,
  sizeId,
  finishId,
}: {
  slug: string;
  alt: string;
  sizeId: SizeId;
  finishId: FinishId;
}) {
  const [view, setView] = useState<ViewId>("daylight");
  const [led, setLed] = useState(false);
  const size = getSize(sizeId);
  const finish = getFinish(finishId);
  const scale = Math.min(1.15, size.widthCm / 50);

  return (
    <section className="studio" id="studio" data-testid="wall-studio">
      <div className="section-head">
        <div>
          <p className="kicker">Wall studio</p>
          <h2>See it on the wall</h2>
        </div>
        <p className="muted">Daylight, gallery dusk, and the 20 mm frame. Lighting here is visual only.</p>
      </div>
      <div className="studio-toolbar">
        <div className="seg" role="tablist" aria-label="Room view">
          {VIEWS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={view === item.id}
              data-testid={`room-view-${item.id}`}
              onClick={() => setView(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className={cx("led-toggle", led && "on")}
          data-testid="led-toggle"
          aria-pressed={led}
          onClick={() => setLed((value) => !value)}
        >
          LED Wall Lighting {led ? "On" : "Off"}
        </button>
      </div>
      <div
        className={cx("studio-stage", `view-${view}`, led && "led-on")}
        data-testid="studio-stage"
        data-view={view}
        data-led={led ? "on" : "off"}
      >
        {view === "craft" ? (
          <div className="craft-close">
            <img src="/images/craft/frame-macro.webp" alt="20 mm matte-black wood frame and gold seam detail" />
            <div
              className={cx("hung craft-hung", `finish-${finishId}`)}
              style={{ ["--moulding" as string]: finish.swatch, ["--moulding-edge" as string]: finish.edge }}
            >
              <img src={artworkSrc(slug)} alt={alt} />
            </div>
          </div>
        ) : (
          <>
            <img
              className="room-plate"
              src={view === "daylight" ? "/images/rooms/daylight-london.webp" : "/images/rooms/gallery-dusk.webp"}
              alt={view === "daylight" ? "Daylight London apartment wall" : "Gallery dusk room with a dark sofa"}
            />
            <div
              className={cx("hung", `finish-${finishId}`, view === "daylight" ? "hung-daylight" : "hung-dusk")}
              style={{
                width: `${10 + scale * 6}%`,
                ["--moulding" as string]: finish.swatch,
                ["--moulding-edge" as string]: finish.edge,
              }}
            >
              <img src={artworkSrc(slug)} alt={alt} />
            </div>
            {led && <div className="led-wash" aria-hidden="true" />}
          </>
        )}
      </div>
      <p className="scale-note">
        Approximate scale · {size.label} shown at {size.widthCm} × {size.heightCm} cm · {finish.label} 20 mm frame
      </p>
    </section>
  );
}
