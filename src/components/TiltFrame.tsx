"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { artworkSrc } from "@/lib/artworks";
import { getFinish, type FinishId } from "@/lib/finishes";
import { cx } from "@/lib/cx";

type Props = {
  slug: string;
  alt: string;
  finish?: FinishId;
  priority?: boolean;
  className?: string;
  tilt?: boolean;
};

export default function TiltFrame({
  slug,
  alt,
  finish = "matte-black",
  priority = false,
  className,
  tilt = true,
}: Props) {
  const root = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const [gyro, setGyro] = useState(false);
  const gyroAvailable = useSyncExternalStore(
    () => () => undefined,
    () => {
      const touch =
        window.matchMedia("(pointer: coarse)").matches ||
        window.matchMedia("(hover: none)").matches ||
        navigator.maxTouchPoints > 0;
      return touch && "DeviceOrientationEvent" in window;
    },
    () => false,
  );
  const moulding = getFinish(finish);

  useEffect(() => {
    if (!gyro || !tilt) return;
    function onOrient(event: DeviceOrientationEvent) {
      const el = root.current;
      if (!el) return;
      const x = Math.max(-1, Math.min(1, (event.gamma ?? 0) / 28));
      const y = Math.max(-1, Math.min(1, ((event.beta ?? 45) - 45) / 28));
      el.style.setProperty("--rx", `${(-y * 7).toFixed(2)}deg`);
      el.style.setProperty("--ry", `${(x * 9).toFixed(2)}deg`);
      el.style.setProperty("--lit", `${50 + x * 28}%`);
    }
    window.addEventListener("deviceorientation", onOrient);
    return () => window.removeEventListener("deviceorientation", onOrient);
  }, [gyro, tilt]);

  function applyPoint(clientX: number, clientY: number) {
    const el = root.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    const x = ((clientX - box.left) / box.width) * 2 - 1;
    const y = ((clientY - box.top) / box.height) * 2 - 1;
    el.style.setProperty("--rx", `${(-y * 7).toFixed(2)}deg`);
    el.style.setProperty("--ry", `${(x * 9).toFixed(2)}deg`);
    el.style.setProperty("--lit", `${50 + x * 28}%`);
    el.dataset.tilt = "active";
  }

  function reset() {
    const el = root.current;
    if (!el) return;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
    el.style.setProperty("--lit", "50%");
    el.dataset.tilt = "idle";
  }

  async function enableGyro() {
    const request = (
      DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<string>;
      }
    ).requestPermission;
    if (typeof request === "function") {
      try {
        const result = await request();
        if (result !== "granted") return;
      } catch {
        return;
      }
    }
    setGyro(true);
  }

  return (
    <div className={cx("tilt-wrap", className)}>
      <div
        ref={root}
        className={cx("tilt-frame", `finish-${finish}`)}
        data-testid="tilt-frame"
        data-tilt="idle"
        style={{
          ["--moulding" as string]: moulding.swatch,
          ["--moulding-edge" as string]: moulding.edge,
        }}
        onPointerDown={(event) => {
          if (!tilt) return;
          dragging.current = true;
          event.currentTarget.setPointerCapture(event.pointerId);
          applyPoint(event.clientX, event.clientY);
        }}
        onPointerMove={(event) => {
          if (!tilt) return;
          if (event.pointerType === "mouse" || dragging.current) {
            applyPoint(event.clientX, event.clientY);
          }
        }}
        onPointerUp={() => {
          dragging.current = false;
          if (!gyro) reset();
        }}
        onPointerLeave={() => {
          dragging.current = false;
          if (!gyro) reset();
        }}
      >
        <img
          src={artworkSrc(slug, priority ? "full" : "sm")}
          srcSet={`${artworkSrc(slug, "sm")} 540w, ${artworkSrc(slug)} 900w`}
          sizes="(max-width: 760px) 78vw, 38vw"
          alt={alt}
          width={900}
          height={1350}
          fetchPriority={priority ? "high" : "auto"}
          decoding={priority ? "sync" : "async"}
        />
      </div>
      {tilt && (
        <div className="tilt-tools">
          <p className="hint">Drag the frame to tilt</p>
          {gyroAvailable && tilt && (
            <button
              type="button"
              className="text-btn"
              data-testid="gyro-toggle"
              aria-pressed={gyro}
              onClick={() => (gyro ? setGyro(false) : void enableGyro())}
            >
              {gyro ? "Gyroscope on" : "Enable gyroscope"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
