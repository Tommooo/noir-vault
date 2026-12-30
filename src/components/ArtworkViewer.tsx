"use client";

import { useEffect, useRef, useState } from "react";
import Picture from "@/components/Picture";
import { PRODUCT } from "@/lib/artworks";
import styles from "./ArtworkViewer.module.css";

const MIN_SCALE = 1;
const MAX_SCALE = 5;
const TAP_SCALE = 2.6;

export default function ArtworkViewer() {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ distance: number; scale: number } | null>(null);
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const view = useRef({ scale: 1, offset: { x: 0, y: 0 } });
  const [open, setOpen] = useState(false);
  const [mouse, setMouse] = useState(false);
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
    setMouse(window.matchMedia("(pointer: fine)").matches);
    dialog.current?.showModal();
    setOpen(true);
  }

  useEffect(() => {
    view.current = { scale, offset };
  }, [scale, offset]);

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

  // Turning the wheel zooms about the pointer. It has to be a plain listener, or the page may scroll too.
  useEffect(() => {
    const node = dialog.current?.querySelector<HTMLElement>("[data-pan]");
    if (!node) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const box = node.getBoundingClientRect();
      const [px, py] = [event.clientX - box.left - box.width / 2, event.clientY - box.top - box.height / 2];
      const next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, view.current.scale * Math.exp(-event.deltaY * 0.0022)));
      const grow = next / view.current.scale;
      setScale(next);
      setOffset(
        next === MIN_SCALE
          ? { x: 0, y: 0 }
          : { x: px - (px - view.current.offset.x) * grow, y: py - (py - view.current.offset.y) * grow },
      );
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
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
        aria-haspopup="dialog"
        className="quiet-btn"
        onClick={openViewer}
      >
        Zoom in
      </button>
      <dialog
        ref={dialog}
        className={styles.viewer}
        aria-label={PRODUCT.name}
        data-open={open ? "true" : "false"}
      >
        <div className={styles.toolbar}>
          {PRODUCT.name}
          <span>{zoomed ? "Drag to move" : mouse ? "Click or scroll to zoom" : "Tap or pinch to zoom"}</span>
          <button type="button" onClick={() => dialog.current?.close()} aria-label="Close artwork">
            <svg width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path d="m5 5 14 14M19 5 5 19" />
            </svg>
          </button>
        </div>
        <div
          className={styles.pan}
          data-pan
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
                setScale(zoomed ? 1 : TAP_SCALE);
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
              setScale(TAP_SCALE);
              setOffset({ x: -x * box.width * (TAP_SCALE - 1), y: -y * box.height * (TAP_SCALE - 1) });
            }}
          >
            <Picture sizes={zoomed ? "min(220vw, 1600px)" : "min(100vw, 78vh)"} />
          </button>
        </div>
      </dialog>
    </>
  );
}
