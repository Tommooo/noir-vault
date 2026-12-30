"use client";

import { useReportWebVitals } from "next/web-vitals";
import { useEffect } from "react";
import { noteSpeed, noteStep } from "@/lib/steps";

/** Anonymous counts only: see src/lib/steps.ts. */
export default function Counters() {
  useReportWebVitals(noteSpeed);
  useEffect(() => noteStep("view"), []);
  return null;
}
