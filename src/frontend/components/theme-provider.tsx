"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes";

import type { LocalePreference } from "@/i18n/request";
import { setLocaleCookie } from "@/lib/actions";
import { CUSTOM_THEME_TOKENS, prismeThemeVars, THEME_VARS_KEY, type CustomTheme } from "@/lib/custom-themes";
import { activeCustomTheme, usePrefsSync, type SharedPrefs } from "@/lib/prefs";

// The five built-in themes every *.bayfield.dev app offers (same ids as
// prefs.bayfield.dev). "system" resolves to light/dark. Each theme is a
// class on <html> (see app/globals.css); next-themes' inline bootstrap
// script applies it before paint so there's no flash of the wrong theme.
export const THEMES = ["system", "light", "dark", "rosepine", "rosepine-dawn"] as const;
export type Theme = (typeof THEMES)[number];
export const DARK_THEMES: ReadonlySet<string> = new Set(["dark", "rosepine"]);

const APPEARANCE_KEY = "prisme.appearance";

interface StoredAppearance {
  customThemes: CustomTheme[];
  customTheme: string;
}

function loadAppearance(): StoredAppearance {
  try {
    const stored = JSON.parse(localStorage.getItem(APPEARANCE_KEY) ?? "{}") as Partial<StoredAppearance>;
    return {
      customThemes: Array.isArray(stored.customThemes) ? stored.customThemes : [],
      customTheme: typeof stored.customTheme === "string" ? stored.customTheme : "",
    };
  } catch {
    return { customThemes: [], customTheme: "" };
  }
}

function saveAppearance(value: StoredAppearance) {
  try {
    localStorage.setItem(APPEARANCE_KEY, JSON.stringify(value));
  } catch {
    // Not critical - the choice just won't survive a reload.
  }
}

interface AppearanceValue {
  // The built-in theme in use (or the custom theme's base).
  theme: Theme;
  customThemes: CustomTheme[];
  // The custom theme in effect, if any.
  activeCustom: CustomTheme | null;
  chooseTheme: (theme: Theme) => void;
  chooseCustomTheme: (theme: CustomTheme) => void;
}

const AppearanceContext = React.createContext<AppearanceValue | null>(null);

export function useAppearance(): AppearanceValue {
  const context = React.useContext(AppearanceContext);
  if (!context) throw new Error("useAppearance must be used within ThemeProvider");
  return context;
}

export function ThemeProvider({
  children,
  localePreference,
  ...props
}: React.ComponentProps<typeof NextThemesProvider> & { localePreference: LocalePreference }) {
  return (
    <NextThemesProvider themes={THEMES.filter((theme) => theme !== "system")} {...props}>
      <AppearanceProvider localePreference={localePreference}>{children}</AppearanceProvider>
    </NextThemesProvider>
  );
}

function AppearanceProvider({
  children,
  localePreference,
}: {
  children: React.ReactNode;
  localePreference: LocalePreference;
}) {
  const router = useRouter();
  const { theme: rawTheme, setTheme, resolvedTheme } = useTheme();
  const theme = (THEMES as readonly string[]).includes(rawTheme ?? "") ? (rawTheme as Theme) : "system";
  const [stored, setStored] = React.useState<StoredAppearance>({ customThemes: [], customTheme: "" });
  const [loaded, setLoaded] = React.useState(false);

  React.useEffect(() => {
    // localStorage only exists after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStored(loadAppearance());
    setLoaded(true);
  }, []);

  const updateStored = React.useCallback((patch: Partial<StoredAppearance>) => {
    setStored((current) => {
      const next = { ...current, ...patch };
      saveAppearance(next);
      return next;
    });
  }, []);

  // As on every *.bayfield.dev app, a custom theme is in use only while
  // `theme` is still its base - picking any other theme takes it off.
  const activeCustom = activeCustomTheme({ theme, ...stored });

  const chooseTheme = React.useCallback(
    (next: Theme) => {
      setTheme(next);
      updateStored({ customTheme: "" });
    },
    [setTheme, updateStored],
  );
  const chooseCustomTheme = React.useCallback(
    (custom: CustomTheme) => {
      setTheme(custom.base);
      updateStored({ customTheme: custom.id });
    },
    [setTheme, updateStored],
  );

  // Lay the custom theme's colours over its base theme's class, and cache
  // them for the no-flash script in app/layout.tsx.
  const varsKey = JSON.stringify(activeCustom ? prismeThemeVars(activeCustom) : {});
  React.useEffect(() => {
    if (!loaded) return;
    const vars = JSON.parse(varsKey) as Record<string, string>;
    const root = document.documentElement.style;
    for (const token of CUSTOM_THEME_TOKENS) if (!(token in vars)) root.removeProperty(token);
    for (const [token, value] of Object.entries(vars)) root.setProperty(token, value);
    try {
      if (Object.keys(vars).length) localStorage.setItem(THEME_VARS_KEY, varsKey);
      else localStorage.removeItem(THEME_VARS_KEY);
    } catch {
      // Only the first paint uses it.
    }
  }, [varsKey, loaded]);

  // The browser/OS chrome around the PWA follows the theme's background
  // (app/layout.tsx only has static per-scheme defaults).
  React.useEffect(() => {
    if (!resolvedTheme) return;
    const color = getComputedStyle(document.documentElement).getPropertyValue("--background").trim();
    if (!color) return;
    document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
      meta.content = color;
    });
  }, [resolvedTheme, varsKey]);

  // Theme, custom themes and language shared with the other bayfield.dev
  // apps through prefs.bayfield.dev (lib/prefs.ts). Only once the stored
  // values are loaded, so the first sync doesn't push empty defaults.
  const shared: Partial<SharedPrefs> = loaded
    ? { theme, customThemes: stored.customThemes, customTheme: stored.customTheme, language: localePreference }
    : {};
  usePrefsSync(shared, (patch) => {
    if (patch.theme && (THEMES as readonly string[]).includes(patch.theme)) setTheme(patch.theme);
    if (patch.customThemes || patch.customTheme !== undefined) {
      updateStored({
        ...(patch.customThemes ? { customThemes: patch.customThemes } : {}),
        ...(patch.customTheme !== undefined ? { customTheme: patch.customTheme } : {}),
      });
    }
    if (patch.language && patch.language !== localePreference) {
      void setLocaleCookie(patch.language).then(() => router.refresh(), () => {});
    }
  });

  const value = React.useMemo<AppearanceValue>(
    () => ({ theme, customThemes: stored.customThemes, activeCustom, chooseTheme, chooseCustomTheme }),
    [theme, stored.customThemes, activeCustom, chooseTheme, chooseCustomTheme],
  );

  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>;
}
