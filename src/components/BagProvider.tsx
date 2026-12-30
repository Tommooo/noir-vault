"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { addBagLine, readStoredBag, restoreBag, writeStoredBag, type BagLine } from "@/lib/bag";

type BagContextValue = {
  lines: BagLine[];
  /** Which opening of the bag is showing. 0 is closed. */
  opening: number;
  count: number;
  setOpen: (open: boolean) => void;
  add: (line: BagLine) => void;
  update: (lines: BagLine[]) => void;
};

const BagContext = createContext<BagContextValue | null>(null);

function subscribe(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener("nv-bag", onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener("nv-bag", onStoreChange);
  };
}

function serverBag() {
  return null;
}

export function BagProvider({ children }: { children: ReactNode }) {
  const raw = useSyncExternalStore(subscribe, readStoredBag, serverBag);
  const lines = useMemo(() => restoreBag(raw), [raw]);
  const [opening, setOpening] = useState(0);
  const openings = useRef(0);

  // Every opening gets its own number, so opening again while the last one is closing always wins.
  const setOpen = useCallback((open: boolean) => {
    setOpening(open ? (openings.current += 1) : 0);
  }, []);

  const update = useCallback((next: BagLine[]) => {
    writeStoredBag(next);
  }, []);

  const add = useCallback(
    (line: BagLine) => {
      update(addBagLine(restoreBag(readStoredBag()), line));
      setOpen(true);
    },
    [update, setOpen],
  );

  const value = useMemo(
    () => ({
      lines,
      opening,
      count: lines.reduce((sum, line) => sum + line.quantity, 0),
      setOpen,
      add,
      update,
    }),
    [lines, opening, setOpen, add, update],
  );

  return <BagContext.Provider value={value}>{children}</BagContext.Provider>;
}

export function useBag() {
  const value = useContext(BagContext);
  if (!value) throw new Error("useBag must be used within BagProvider");
  return value;
}
