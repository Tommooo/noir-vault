"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { PRODUCT } from "@/lib/artworks";
import { formatGBP } from "@/lib/pricing";
import { noteStep } from "@/lib/steps";
import { formatDimensions, getSize, type SizeId } from "@/lib/sizes";
import styles from "./ProductShowcase.module.css";

/** True-size models, made by artwork/wall_view.py. */
const MODEL: Record<SizeId, string> = { a4: "/wall/millionaire-loading-small", "50x70": "/wall/millionaire-loading-large" };

/** Which camera viewer this device has. Browsers inside other iPhone apps say yes and then do nothing. */
function cameraViewer(): "apple" | "android" | null {
  const agent = navigator.userAgent;
  if (document.createElement("a").relList.supports?.("ar")) {
    const insideAnApp = Boolean((window as { webkit?: { messageHandlers?: unknown } }).webkit?.messageHandlers);
    return !insideAnApp || /CriOS|EdgiOS|FxiOS|GSA|DuckDuckGo/.test(agent) ? "apple" : null;
  }
  // Android's viewer fetches the model itself, so it needs a public https address.
  return /android/i.test(agent) && !/firefox/i.test(agent) && location.protocol === "https:" ? "android" : null;
}

const never = () => () => {};

/** Hangs the chosen print on the visitor's own wall, through their camera, at true size. */
export default function WallView({ sizeId, name, onBuy }: { sizeId: SizeId; name: string; onBuy: () => void }) {
  const viewer = useSyncExternalStore(never, cameraViewer, () => null);
  const link = useRef<HTMLAnchorElement>(null);
  const size = getSize(sizeId);

  useEffect(() => {
    const node = link.current;
    if (!node) return;
    // Sent when someone taps "Buy now" inside the iPhone's camera view.
    const tapped = (event: Event) => {
      if ((event as MessageEvent).data === "_apple_ar_quicklook_button_tapped") onBuy();
    };
    node.addEventListener("message", tapped);
    return () => node.removeEventListener("message", tapped);
  }, [viewer, onBuy]);

  if (!viewer) return null;

  function address() {
    const file = `${window.location.origin}${MODEL[sizeId]}`;
    const query = (values: Record<string, string>) =>
      Object.entries(values)
        .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
        .join("&");
    if (viewer === "apple") {
      return `${file}.usdz#${query({
        allowsContentScaling: "0",
        callToAction: "Buy now",
        checkoutTitle: PRODUCT.name,
        checkoutSubtitle: `${name}, ${formatDimensions(size, PRODUCT.orientation)}, framed`,
        price: formatGBP(size.pricePence),
      })}`;
    }
    return `intent://arvr.google.com/scene-viewer/1.2?${query({
      mode: "ar_preferred",
      resizable: "false",
      enable_vertical_placement: "true",
      title: PRODUCT.name,
      file: `${file}.glb`,
    })}#Intent;scheme=https;package=com.google.android.googlequicksearchbox;action=android.intent.action.VIEW;S.browser_fallback_url=${encodeURIComponent(
      `${window.location.origin}/#size-guide`,
    )};end;`;
  }

  return (
    <div className={styles.wallView}>
      <button
        type="button"
        className="quiet-btn"
        data-testid="wall-view"
        onClick={() => {
          if (!link.current) return;
          noteStep("wall", sizeId);
          link.current.href = address();
          link.current.click();
        }}
      >
        See it on your wall
      </button>
      <p>Opens your camera and shows the {name} at true size.</p>
      {/* iPhones only open the camera view from a link with a picture in it. */}
      <a ref={link} rel="ar" href="#size-guide" hidden aria-hidden="true" tabIndex={-1}>
        <img alt="" />
      </a>
    </div>
  );
}
