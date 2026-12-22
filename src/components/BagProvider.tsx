"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { addBagLine, readStoredBag, restoreBag, writeStoredBag, type BagLine } from "@/lib/bag";

type BagContextValue = {
  lines: BagLine[];
  open: boolean;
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
  const [open, setOpen] = useState(false);

  const update = useCallback((next: BagLine[]) => {
    writeStoredBag(next);
  }, []);

  const add = useCallback(
    (line: BagLine) => {
      update(addBagLine(restoreBag(readStoredBag()), line));
      setOpen(true);
    },
    [update],
  );

  const value = useMemo(
    () => ({
      lines,
      open,
      count: lines.reduce((sum, line) => sum + line.quantity, 0),
      setOpen,
      add,
      update,
    }),
    [lines, open, add, update],
  );

  return <BagContext.Provider value={value}>{children}</BagContext.Provider>;
}

export function useBag() {
  const value = useContext(BagContext);
  if (!value) throw new Error("useBag must be used within BagProvider");
  return value;
}
