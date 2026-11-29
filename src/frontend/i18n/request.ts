import "server-only";

import { getRequestConfig } from "next-intl/server";
import { cookies, headers } from "next/headers";

export const LOCALE_COOKIE = "prisme-locale";
export const LOCALES = ["fr", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "fr";
// What the user picked in Settings -> Preferences: a fixed language, or
// "auto" to follow the browser's Accept-Language (the default when no
// cookie has been set, same as every other *.bayfield.dev app).
export const LOCALE_PREFERENCES = ["auto", ...LOCALES] as const;
export type LocalePreference = (typeof LOCALE_PREFERENCES)[number];

export function isLocalePreference(value: string): value is LocalePreference {
  return (LOCALE_PREFERENCES as readonly string[]).includes(value);
}

// First supported language in Accept-Language order (q-values honoured),
// falling back to French.
export function negotiateLocale(acceptLanguage: string | null): Locale {
  if (!acceptLanguage) return DEFAULT_LOCALE;
  const ranked = acceptLanguage
    .split(",")
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      return { lang: tag.trim().toLowerCase().split("-")[0], q: q ? Number(q.slice(2)) || 0 : 1, index };
    })
    .filter((entry) => entry.lang && entry.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index);
  const match = ranked.find((entry) => (LOCALES as readonly string[]).includes(entry.lang));
  return (match?.lang as Locale | undefined) ?? DEFAULT_LOCALE;
}

export async function getLocalePreference(): Promise<LocalePreference> {
  const store = await cookies();
  const value = store.get(LOCALE_COOKIE)?.value ?? "auto";
  return isLocalePreference(value) ? value : "auto";
}

// No URL-based locale routing (no [locale] segment, no next-intl middleware) -
// this app is entirely behind auth with no public/SEO-relevant pages, and
// composing next-intl's routing middleware with next-auth's withAuth (see
// proxy.tsx) is a well-known source of redirect/locale-loss bugs for little
// benefit here. The locale is just a cookie, same pattern as
// lib/display-currency.ts.
export async function getLocaleCookie(): Promise<Locale> {
  const preference = await getLocalePreference();
  if (preference !== "auto") return preference;
  return negotiateLocale((await headers()).get("accept-language"));
}

export default getRequestConfig(async () => {
  const locale = await getLocaleCookie();
  return {
    locale,
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
