import type { CSSProperties } from "react";

/** The bar from the poster. Decoration, so it stays out of screen readers. `value` runs from 0 to 1. */
export default function LoadBar({ value, className = "" }: { value?: number; className?: string }) {
  return (
    <span className={`loadbar ${className}`} style={value === undefined ? undefined : ({ "--load": value } as CSSProperties)} aria-hidden="true">
      <i />
    </span>
  );
}
