"use client";

import { useSyncExternalStore } from "react";
import { arrivalLabel } from "@/lib/arrival";
import { DELIVERY_TIME } from "@/lib/site";

const never = () => () => {};

/** "by Thu 7 Jan" once the page knows what day it is, and the working days until then. */
export default function ArrivalDate() {
  // Pages are built once and served for weeks, so the date has to come from the visitor's own clock.
  const by = useSyncExternalStore(never, () => arrivalLabel(new Date()), () => "");
  return <span data-testid="arrival" style={{ whiteSpace: "nowrap" }}>{by ? `by ${by}` : `in ${DELIVERY_TIME}`}</span>;
}
