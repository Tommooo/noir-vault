"use client";
import { useMemo, useState, useSyncExternalStore } from "react";
import { ShoppingBag } from "lucide-react";
import SmoothScrollProvider from "../components/SmoothScrollProvider";
import CinematicPreloader from "../components/CinematicPreloader";
import HeroVault3D from "../components/HeroVault3D";
import PinnedGalleryShowcase from "../components/PinnedGalleryShowcase";
import InteractiveWallStudio from "../components/InteractiveWallStudio";
import LuxuryCartDrawer from "../components/LuxuryCartDrawer";
import { Line, restore } from "../components/catalog";
const key = "nv.bag.v2";

function subscribe(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener("nv-bag", onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener("nv-bag", onStoreChange);
  };
}

function readBag() {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function serverBag() {
  return null;
}

function writeBag(lines: Line[]) {
  try {
    localStorage.setItem(key, JSON.stringify(lines));
  } catch {
    /* the bag stays in memory for this visit */
  }
  window.dispatchEvent(new Event("nv-bag"));
}

export default function Home() {
  const [art, select] = useState(0),
    [open, show] = useState(false);
  const raw = useSyncExternalStore(subscribe, readBag, serverBag);
  const lines = useMemo(() => {
    try {
      return restore(raw);
    } catch {
      return [];
    }
  }, [raw]);
  function set(next: Line[] | ((prev: Line[]) => Line[])) {
    writeBag(typeof next === "function" ? next(lines) : next);
  }
  function add(line: Line) {
    set((prev) => {
      const same = (l: Line) =>
        l.artworkId === line.artworkId && l.size === line.size;
      return prev.some(same)
        ? prev.map((l) =>
            same(l) ? { ...l, quantity: Math.min(99, l.quantity + 1) } : l,
          )
        : [...prev, line];
    });
    show(true);
  }
  return (
    <SmoothScrollProvider>
      <CinematicPreloader />
      <header>
        <a className="brand" href="#top">
          NOIR VAULT
        </a>
        <nav className="label">
          <a href="#editions">Editions</a>
          <a href="#studio">Wall studio</a>
        </nav>
        <button className="label bag" onClick={() => show(true)}>
          <ShoppingBag size={17} /> Bag (
          {lines.reduce((n, l) => n + l.quantity, 0)})
        </button>
      </header>
      <main>
        <HeroVault3D />
        <PinnedGalleryShowcase choose={select} />
        <InteractiveWallStudio index={art} choose={select} add={add} />
      </main>
      <LuxuryCartDrawer
        open={open}
        close={() => show(false)}
        lines={lines}
        update={set}
      />
    </SmoothScrollProvider>
  );
}
