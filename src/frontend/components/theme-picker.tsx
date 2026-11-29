"use client";

import { Check, ExternalLink } from "lucide-react";
import { useTranslations } from "next-intl";

import { THEMES, useAppearance, type Theme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import { PRISME_BASE_COLORS, type ThemeBase } from "@/lib/custom-themes";
import { connectPrefs, disconnectPrefs, PREFS_URL, usePrefsStatus } from "@/lib/prefs";
import { cn } from "@/lib/utils";

interface PreviewColors {
  bg: string;
  sidebar: string;
  primary: string;
  brand: string;
  border: string;
}

function previewOf(base: ThemeBase, colors: Partial<Record<string, string>> = {}): PreviewColors {
  const c = { ...PRISME_BASE_COLORS[base], ...colors };
  return { bg: c.bg, sidebar: c["bg-sidebar"], primary: c.primary, brand: c.brand, border: c["border-strong"] };
}

// A miniature of the app: sidebar on the left, two accent blocks on the
// right - the theme cards of every *.bayfield.dev Settings page.
function Preview({ colors, system }: { colors: PreviewColors; system?: PreviewColors }) {
  return (
    <span
      className="relative grid aspect-[4/3] w-full grid-cols-[1fr_2fr] grid-rows-2 gap-[3px] overflow-hidden rounded-md border p-[5px]"
      style={{
        background: system ? `linear-gradient(135deg, ${colors.bg} 50%, ${system.bg} 50%)` : colors.bg,
        borderColor: colors.border,
      }}
    >
      <span className="row-span-2 rounded-[3px]" style={{ background: system ? "rgba(128,128,128,.35)" : colors.sidebar }} />
      <span className="rounded-[3px]" style={{ background: system ? "rgba(128,128,128,.35)" : colors.brand }} />
      <span className="rounded-[3px]" style={{ background: system ? "rgba(128,128,128,.35)" : colors.primary }} />
    </span>
  );
}

function ThemeCard({
  name,
  active,
  onClick,
  children,
}: {
  name: string;
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      title={name}
      className={cn(
        "relative flex min-w-0 flex-col items-center gap-1.5 rounded-lg border p-1.5 text-xs transition-colors hover:bg-muted",
        active ? "border-primary ring-1 ring-primary" : "border-border",
      )}
    >
      {children}
      <span className="line-clamp-2 max-w-full text-center break-words">{name}</span>
      {active ? (
        <span className="absolute top-1 right-1 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Check className="size-3" />
        </span>
      ) : null}
    </button>
  );
}

export function ThemePicker() {
  const t = useTranslations("theme");
  const { theme, customThemes, activeCustom, chooseTheme, chooseCustomTheme } = useAppearance();

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
        {THEMES.map((id: Theme) => (
          <ThemeCard key={id} name={t(id)} active={!activeCustom && theme === id} onClick={() => chooseTheme(id)}>
            {id === "system" ? (
              <Preview colors={previewOf("light")} system={previewOf("dark")} />
            ) : (
              <Preview colors={previewOf(id)} />
            )}
          </ThemeCard>
        ))}
        {customThemes.map((custom) => (
          <ThemeCard
            key={custom.id}
            name={custom.name}
            active={activeCustom?.id === custom.id}
            onClick={() => chooseCustomTheme(custom)}
          >
            <Preview colors={previewOf(custom.base, custom.colors)} />
          </ThemeCard>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        {t("manageHint")}{" "}
        <a
          href={PREFS_URL}
          target="_blank"
          rel="noopener"
          className="inline-flex items-center gap-1 text-primary hover:underline"
        >
          {t("manage")}
          <ExternalLink className="size-3" />
        </a>
      </p>
    </div>
  );
}

// "Sync my preferences" - theme, custom themes and language shared with the
// other bayfield.dev apps through prefs.bayfield.dev.
export function PrefsSyncRow() {
  const t = useTranslations("theme.sync");
  const { status, email } = usePrefsStatus();
  const hint =
    status === "connected"
      ? t("connected", { email: email ?? "" })
      : status === "connecting"
        ? t("approve")
        : status === "offline"
          ? t("offline")
          : status === "checking"
            ? t("checking")
            : t("hint");

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div>
        <p className="text-sm font-medium">{t("label")}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{hint}</p>
      </div>
      {status === "connected" ? (
        <Button variant="outline" size="sm" onClick={() => void disconnectPrefs()}>
          {t("disconnect")}
        </Button>
      ) : status === "disconnected" || status === "connecting" ? (
        <Button size="sm" onClick={() => void connectPrefs("Prisme")}>
          {t("connect")}
        </Button>
      ) : null}
    </div>
  );
}
