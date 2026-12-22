"use client";

import { useRef, useState } from "react";
import Picture from "@/components/Picture";
import { PRODUCT } from "@/lib/artworks";
import styles from "./ArtworkViewer.module.css";

export default function ArtworkViewer() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [zoomed, setZoomed] = useState(false);

  return (
    <>
      <button
        type="button"
        aria-label="Enlarge artwork"
        aria-haspopup="dialog"
        className={styles.expand}
        onClick={() => dialog.current?.showModal()}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6" />
        </svg>
      </button>
      <dialog
        ref={dialog}
        className={styles.viewer}
        aria-label={PRODUCT.name}
        onClose={() => setZoomed(false)}
      >
        <div className={styles.toolbar}>
          {PRODUCT.name}
          <button type="button" onClick={() => dialog.current?.close()} aria-label="Close artwork">
            <svg width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path d="m5 5 14 14M19 5 5 19" />
            </svg>
          </button>
        </div>
        <div className={styles.pan}>
          <button
            type="button"
            className={styles.detail}
            aria-label={zoomed ? "Zoom out" : "Zoom in"}
            aria-pressed={zoomed}
            onClick={(event) => {
              const box = event.currentTarget.getBoundingClientRect();
              const pan = event.currentTarget.parentElement!;
              const x = event.detail ? (event.clientX - box.left) / box.width : 0.5;
              const y = event.detail ? (event.clientY - box.top) / box.height : 0.5;
              setZoomed(!zoomed);
              if (!zoomed) {
                requestAnimationFrame(() => {
                  pan.scrollLeft = x * pan.scrollWidth - pan.clientWidth / 2;
                  pan.scrollTop = y * pan.scrollHeight - pan.clientHeight / 2;
                });
              }
            }}
          >
            <Picture sizes={zoomed ? "min(200vw, 1400px)" : "min(100vw, 74vh)"} />
          </button>
        </div>
      </dialog>
    </>
  );
}
