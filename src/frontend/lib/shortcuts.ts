// Single source of truth for Prisme's keyboard shortcuts - the global
// handler (components/keyboard-shortcuts.tsx) matches against this list and
// Settings -> Shortcuts renders it, so the two can't drift apart. The shared
// keys follow every other *.bayfield.dev app: Ctrl+K or / search, Ctrl+B or
// \ sidebar, Ctrl+, settings, Esc close; plus Prisme's own one-key actions.

export type ShortcutId =
  | "search"
  | "toggleSidebar"
  | "settings"
  | "shortcuts"
  | "toggleAmounts"
  | "goToPage"
  | "close";

// One way of pressing a shortcut. "mod" is Ctrl, or Cmd on macOS.
export interface KeyCombo {
  key: string;
  mod?: boolean;
}

export interface Shortcut {
  id: ShortcutId;
  // Alternatives - any of them triggers the shortcut.
  combos: KeyCombo[];
  // Only shown in the list; handled elsewhere (Ctrl+B by the shadcn
  // sidebar itself, Esc by every dialog/sheet, 1-9 by a range check).
  displayOnly?: boolean;
}

export const SHORTCUTS: Shortcut[] = [
  { id: "search", combos: [{ key: "k", mod: true }, { key: "/" }] },
  { id: "toggleSidebar", combos: [{ key: "b", mod: true }, { key: "\\" }] },
  { id: "settings", combos: [{ key: ",", mod: true }] },
  { id: "shortcuts", combos: [{ key: "?" }] },
  { id: "toggleAmounts", combos: [{ key: "h" }] },
  { id: "goToPage", combos: [{ key: "1" }, { key: "9" }], displayOnly: true },
  { id: "close", combos: [{ key: "Escape" }], displayOnly: true },
];

export function isMac(): boolean {
  return typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
}

export function comboLabel(combo: KeyCombo, mac: boolean): string[] {
  const key = combo.key === "Escape" ? "Esc" : combo.key.length === 1 ? combo.key.toUpperCase() : combo.key;
  return combo.mod ? [mac ? "⌘" : "Ctrl", key] : [key];
}

export function matchesCombo(event: KeyboardEvent, combo: KeyCombo): boolean {
  const mod = event.ctrlKey || event.metaKey;
  if (Boolean(combo.mod) !== mod || event.altKey) return false;
  return event.key.toLowerCase() === combo.key.toLowerCase();
}

export function matchShortcut(event: KeyboardEvent): ShortcutId | null {
  for (const shortcut of SHORTCUTS) {
    if (shortcut.displayOnly) continue;
    if (shortcut.combos.some((combo) => matchesCombo(event, combo))) return shortcut.id;
  }
  return null;
}

// Plain-key shortcuts must not fire while the user is typing.
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}
