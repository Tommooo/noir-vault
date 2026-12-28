"use client";

import { useEffect } from "react";

export default function SmoothScroll() {
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.scroll = "native";
    return () => {
      delete root.dataset.scroll;
    };
  }, []);

  return null;
}
