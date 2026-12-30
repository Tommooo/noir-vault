"use client";

import { useState } from "react";

/** Turns the film's sound on and off. Only there while the film is behind the header. */
export default function SoundButton() {
  const [on, setOn] = useState(false);
  return (
    <button
      type="button"
      className="sound-btn"
      data-testid="sound"
      onClick={() => {
        setOn(!on);
        window.dispatchEvent(new CustomEvent("nv-sound", { detail: !on }));
      }}
    >
      {on ? "Mute" : "Play sound"}
    </button>
  );
}
