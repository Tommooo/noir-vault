"use client";

import { useEffect, useRef, useState } from "react";
import Picture from "@/components/Picture";
import { PRODUCT } from "@/lib/artworks";
import styles from "./ArtworkViewer.module.css";

const MIN_SCALE = 1;
const MAX_SCALE = 3.2;

export default function ArtworkViewer() {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ distance: number; scale: number } | null>(null);
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const [open, setOpen] = useState(false);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const zoomed = scale > 1.04;

  function resetView() {
    setScale(1);
    setOffset({ x: 0, y: 0 });
    pointers.current.clear();
    pinch.current = null;
    drag.current = null;
  }

  function openViewer() {
    resetView();
    dialog.current?.showModal();
    setOpen(true);
  }

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    const onClose = () => {
      setOpen(false);
      resetView();
      trigger.current?.focus();
    };
    node.addEventListener("close", onClose);
    return () => node.removeEventListener("close", onClose);
  }, []);

  function pinchDistance() {
    const pts = [...pointers.current.values()];
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-label="Enlarge artwork"
        aria-haspopup="dialog"
        className={styles.expand}
        onClick={openViewer}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6" />
        </svg>
      </button>
      <dialog
        ref={dialog}
        className={styles.viewer}
        aria-label={PRODUCT.name}
        data-open={open ? "true" : "false"}
      >
        <div className={styles.toolbar}>
          {PRODUCT.name}
          <button type="button" onClick={() => dialog.current?.close()} aria-label="Close artwork">
            <svg width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path d="m5 5 14 14M19 5 5 19" />
            </svg>
          </button>
        </div>
        <div
          className={styles.pan}
          onPointerDown={(event) => {
            pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
            if (pointers.current.size === 2) {
              pinch.current = { distance: pinchDistance(), scale };
              drag.current = null;
            } else if (zoomed) {
              drag.current = { x: event.clientX, y: event.clientY, ox: offset.x, oy: offset.y };
            }
          }}
          onPointerMove={(event) => {
            if (!pointers.current.has(event.pointerId)) return;
            pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
            if (pinch.current && pointers.current.size >= 2) {
              const next = Math.min(
                MAX_SCALE,
                Math.max(MIN_SCALE, pinch.current.scale * (pinchDistance() / pinch.current.distance)),
              );
              setScale(next);
              return;
            }
            if (drag.current) {
              setOffset({
                x: drag.current.ox + (event.clientX - drag.current.x),
                y: drag.current.oy + (event.clientY - drag.current.y),
              });
            }
          }}
          onPointerUp={(event) => {
            pointers.current.delete(event.pointerId);
            if (pointers.current.size < 2) pinch.current = null;
            if (pointers.current.size === 0) drag.current = null;
          }}
          onPointerCancel={(event) => {
            pointers.current.delete(event.pointerId);
            pinch.current = null;
            drag.current = null;
          }}
        >
          <button
            type="button"
            className={styles.detail}
            aria-label={zoomed ? "Zoom out" : "Zoom in"}
            aria-pressed={zoomed}
            style={{
              transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`,
            }}
            onClick={(event) => {
              if (event.detail === 0) {
                setScale(zoomed ? 1 : 2.15);
                setOffset({ x: 0, y: 0 });
                return;
              }
              if (zoomed) {
                setScale(1);
                setOffset({ x: 0, y: 0 });
                return;
              }
              const box = event.currentTarget.getBoundingClientRect();
              const x = (event.clientX - box.left) / box.width - 0.5;
              const y = (event.clientY - box.top) / box.height - 0.5;
              setScale(2.15);
              setOffset({ x: -x * box.width * 0.7, y: -y * box.height * 0.7 });
            }}
          >
            <Picture sizes={zoomed ? "min(220vw, 1600px)" : "min(100vw, 78vh)"} />
          </button>
        </div>
      </dialog>
    </>
  );
}
