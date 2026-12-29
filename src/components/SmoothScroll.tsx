"use client";

import { useEffect } from "react";

export default function SmoothScroll() {
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.scroll = "native";
    if (document.fonts?.ready) void document.fonts.ready;
    const images = document.querySelectorAll<HTMLImageElement>("img[src*='millionaire-loading'], img[srcset*='millionaire-loading']");
    for (let i = 0; i < images.length; i += 1) {
      const image = images[i];
      if (image && typeof image.decode === "function") void image.decode().catch(() => {});
    }
    return () => {
      delete root.dataset.scroll;
    };
  }, []);

  return null;
}
