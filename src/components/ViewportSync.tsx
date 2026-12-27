"use client";

import { useEffect } from "react";

function setViewportVars() {
  const viewport = window.visualViewport;
  const height = viewport?.height ?? window.innerHeight;
  const offsetTop = viewport?.offsetTop ?? 0;
  const root = document.documentElement;
  root.style.setProperty("--vvh", `${Math.round(height)}px`);
  root.style.setProperty("--vv-offset", `${Math.round(offsetTop)}px`);
}

export default function ViewportSync() {
  useEffect(() => {
    setViewportVars();
    const viewport = window.visualViewport;
    const onChange = () => setViewportVars();
    viewport?.addEventListener("resize", onChange);
    viewport?.addEventListener("scroll", onChange);
    window.addEventListener("orientationchange", onChange);
    return () => {
      viewport?.removeEventListener("resize", onChange);
      viewport?.removeEventListener("scroll", onChange);
      window.removeEventListener("orientationchange", onChange);
    };
  }, []);

  return (
    <>
      <div className="safari-edge" data-edge="top" aria-hidden="true" />
      <div className="safari-edge" data-edge="bottom" aria-hidden="true" />
    </>
  );
}
