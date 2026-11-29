"use client";

import { useSyncExternalStore } from "react";

import { isMac } from "./shortcuts";

const noop = () => () => {};

// "⌘" on macOS, "Ctrl" elsewhere - "Ctrl" during SSR/hydration so the
// server markup always matches the first client render.
export function useModKey(): string {
  return useSyncExternalStore(
    noop,
    () => (isMac() ? "⌘" : "Ctrl"),
    () => "Ctrl",
  );
}
