"use client";

import { useState } from "react";
import { PRODUCT } from "@/lib/artworks";

/** Opens the phone's own share sheet, or copies the link where there isn't one. */
export default function ShareButton({ path = "/", label = "Send it to someone" }: { path?: string; label?: string }) {
  const [said, setSaid] = useState("");

  async function share() {
    const url = `${window.location.origin}${path}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${PRODUCT.name} by Noir Vault`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setSaid("Link copied");
    } catch (error) {
      // Closing the share sheet isn't a problem to report.
      if ((error as Error).name !== "AbortError") setSaid(url);
    }
  }

  return (
    <span className="share">
      <button type="button" className="text-btn" data-testid="share" onClick={share}>
        {label}
      </button>
      <span role="status">{said}</span>
    </span>
  );
}
