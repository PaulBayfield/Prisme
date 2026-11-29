// Custom themes, made on prefs.bayfield.dev and shared by every
// *.bayfield.dev app: a built-in theme (its base) with some of its colours
// replaced. lib/prefs.ts is the shared file (same in every app) and speaks
// in the llip/notes colour names; this maps those onto Prisme's shadcn
// tokens (app/globals.css).

import type { CustomTheme, ThemeBase, ThemeColor } from "./prefs";

export type { CustomTheme, ThemeBase } from "./prefs";

// Prisme's own values for the shared colour names, per built-in theme - for
// the theme picker's previews.
export const PRISME_BASE_COLORS: Record<ThemeBase, Record<ThemeColor, string>> = {
  light: {
    bg: "#ffffff",
    "bg-sidebar": "#f8fafc",
    "bg-elevated": "#ffffff",
    "bg-input": "#f1f5f9",
    text: "#0a1628",
    "text-muted": "#64748b",
    "border-strong": "#e2e8f0",
    primary: "#1e40af",
    accent: "#dc2626",
    brand: "#059669",
  },
  dark: {
    bg: "#0a1628",
    "bg-sidebar": "#081220",
    "bg-elevated": "#101d33",
    "bg-input": "#16243d",
    text: "#f1f5f9",
    "text-muted": "#94a3b8",
    "border-strong": "#1f2d44",
    primary: "#3b82f6",
    accent: "#f87171",
    brand: "#34d399",
  },
  rosepine: {
    bg: "#191724",
    "bg-sidebar": "#1f1d2e",
    "bg-elevated": "#1f1d2e",
    "bg-input": "#26233a",
    text: "#e0def4",
    "text-muted": "#908caa",
    "border-strong": "#403d52",
    primary: "#c4a7e7",
    accent: "#eb6f92",
    brand: "#9ccfd8",
  },
  "rosepine-dawn": {
    bg: "#faf4ed",
    "bg-sidebar": "#fffaf3",
    "bg-elevated": "#fffaf3",
    "bg-input": "#f2e9e1",
    text: "#575279",
    "text-muted": "#797593",
    "border-strong": "#dfdad9",
    primary: "#907aa9",
    accent: "#b4637a",
    brand: "#286983",
  },
};

// Which Prisme tokens each shared colour drives.
const TOKENS: Record<ThemeColor, string[]> = {
  bg: ["--background"],
  "bg-sidebar": ["--sidebar"],
  "bg-elevated": ["--card", "--popover"],
  "bg-input": ["--muted", "--secondary", "--accent", "--sidebar-accent"],
  text: [
    "--foreground",
    "--card-foreground",
    "--popover-foreground",
    "--secondary-foreground",
    "--accent-foreground",
    "--sidebar-foreground",
    "--sidebar-accent-foreground",
  ],
  "text-muted": ["--muted-foreground"],
  "border-strong": ["--border", "--input", "--sidebar-border"],
  primary: ["--primary", "--ring", "--sidebar-primary", "--sidebar-ring", "--chart-1"],
  accent: ["--destructive", "--negative"],
  brand: ["--positive", "--chart-2"],
};

// Every token a custom theme can set - so switching themes can clear them.
export const CUSTOM_THEME_TOKENS: string[] = [
  ...new Set([...Object.values(TOKENS).flat(), "--primary-foreground", "--sidebar-primary-foreground"]),
];

// Black or white, whichever reads better on `hex` (same as lib/prefs.ts).
function onColor(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? "#111111" : "#ffffff";
}

const HEX = /^#[0-9a-f]{6}$/i;

// The CSS variables a custom theme sets over its base theme's class.
export function prismeThemeVars(theme: CustomTheme): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const [color, value] of Object.entries(theme.colors) as [ThemeColor, string | undefined][]) {
    if (!value || !HEX.test(value) || !TOKENS[color]) continue;
    for (const token of TOKENS[color]) vars[token] = value;
  }
  if (theme.colors.primary && HEX.test(theme.colors.primary)) {
    vars["--primary-foreground"] = onColor(theme.colors.primary);
    vars["--sidebar-primary-foreground"] = vars["--primary-foreground"];
  }
  return vars;
}

// The custom theme's variables are cached here so the inline script in
// app/layout.tsx can apply them before the first paint (no flash).
export const THEME_VARS_KEY = "prisme.themeVars";

// Runs inline in <head>, before React - keep it tiny and self-contained.
export const THEME_VARS_SCRIPT = `try{var v=JSON.parse(localStorage.getItem(${JSON.stringify(THEME_VARS_KEY)})||"{}");for(var k in v)document.documentElement.style.setProperty(k,v[k])}catch(e){}`;
