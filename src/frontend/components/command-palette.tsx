"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { signOut } from "next-auth/react";
import {
  CornerDownLeft,
  Eye,
  LogOut,
  Palette,
  PanelLeft,
  Search,
  Settings,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import { useAppShell } from "@/components/app-shell";
import { useBlur } from "@/components/blur-provider";
import { SETTINGS_PAGES } from "@/components/settings-dialog";
import { THEMES, useAppearance } from "@/components/theme-provider";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";
import { useSidebar } from "@/components/ui/sidebar";
import { NAV_ITEMS, NAV_ITEMS_SYSTEM, NAV_ITEMS_TOOLS } from "@/lib/navigation";
import type { Account } from "@/lib/types";
import { cn } from "@/lib/utils";

interface PaletteItem {
  id: string;
  group: "pages" | "accounts" | "settings" | "actions";
  label: string;
  hint?: string;
  keywords?: string;
  icon: LucideIcon;
  run: () => void;
}

// Case- and accent-insensitive, so "tresorerie" finds "Trésorerie".
function normalize(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

function matches(item: PaletteItem, query: string): boolean {
  if (!query) return true;
  const haystack = normalize(`${item.label} ${item.hint ?? ""} ${item.keywords ?? ""}`);
  return normalize(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word));
}

// Command palette on Ctrl+K or "/" - pages, accounts, settings pages and
// quick actions, with arrow-key navigation (same idea as the SearchDialog
// in the other *.bayfield.dev apps).
export function CommandPalette({
  open,
  onOpenChange,
  accounts,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accounts: Account[];
}) {
  const t = useTranslations("search");
  const tNav = useTranslations("nav");
  const tSettings = useTranslations("settings");
  const tTheme = useTranslations("theme");
  const router = useRouter();
  const { openSettings } = useAppShell();
  const { toggleSidebar } = useSidebar();
  const { blurred, toggle: toggleAmounts } = useBlur();
  const { chooseTheme, chooseCustomTheme, customThemes } = useAppearance();
  const [query, setQuery] = React.useState("");
  const [active, setActive] = React.useState(0);
  const listRef = React.useRef<HTMLDivElement>(null);

  const items = React.useMemo<PaletteItem[]>(() => {
    const go = (href: string) => () => router.push(href);
    return [
      ...[...NAV_ITEMS, ...NAV_ITEMS_TOOLS, ...NAV_ITEMS_SYSTEM].map((item) => ({
        id: `page:${item.href}`,
        group: "pages" as const,
        label: tNav(`items.${item.labelKey}`),
        icon: item.icon,
        run: go(item.href),
      })),
      ...accounts
        .filter((account) => !account.excluded)
        .map((account) => ({
          id: `account:${account.internalId}`,
          group: "accounts" as const,
          label: account.label,
          hint: account.shortLabel,
          icon: Wallet,
          run: go(`/accounts/${account.internalId}`),
        })),
      ...SETTINGS_PAGES.map(({ id, icon }) => ({
        id: `settings:${id}`,
        group: "settings" as const,
        label: tSettings(`sections.${id}`),
        keywords: tSettings("trigger"),
        icon,
        run: () => openSettings(id),
      })),
      {
        id: "action:amounts",
        group: "actions" as const,
        label: blurred ? t("actions.showAmounts") : t("actions.hideAmounts"),
        icon: Eye,
        run: toggleAmounts,
      },
      {
        id: "action:sidebar",
        group: "actions" as const,
        label: t("actions.toggleSidebar"),
        icon: PanelLeft,
        run: toggleSidebar,
      },
      ...THEMES.map((theme) => ({
        id: `action:theme:${theme}`,
        group: "actions" as const,
        label: t("actions.theme", { theme: tTheme(theme) }),
        keywords: "theme thème",
        icon: Palette,
        run: () => chooseTheme(theme),
      })),
      ...customThemes.map((custom) => ({
        id: `action:custom-theme:${custom.id}`,
        group: "actions" as const,
        label: t("actions.theme", { theme: custom.name }),
        keywords: "theme thème custom",
        icon: Palette,
        run: () => chooseCustomTheme(custom),
      })),
      {
        id: "action:settings",
        group: "actions" as const,
        label: t("actions.openSettings"),
        icon: Settings,
        run: () => openSettings(),
      },
      {
        id: "action:signout",
        group: "actions" as const,
        label: t("actions.signOut"),
        icon: LogOut,
        run: () => void signOut({ callbackUrl: "/" }),
      },
    ];
  }, [accounts, blurred, chooseCustomTheme, chooseTheme, customThemes, openSettings, router, t, tNav, tSettings, tTheme, toggleAmounts, toggleSidebar]);

  const results = React.useMemo(() => items.filter((item) => matches(item, query)), [items, query]);

  function handleOpenChange(next: boolean) {
    if (!next) {
      setQuery("");
      setActive(0);
    }
    onOpenChange(next);
  }

  function run(item: PaletteItem) {
    handleOpenChange(false);
    item.run();
  }

  React.useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((index) => (results.length ? (index + 1) % results.length : 0));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => (results.length ? (index - 1 + results.length) % results.length : 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const item = results[active];
      if (item) run(item);
    }
  }

  let lastGroup: PaletteItem["group"] | null = null;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="top-[15%] w-[95vw] max-w-[95vw] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-[560px]"
      >
        <DialogTitle className="sr-only">{t("title")}</DialogTitle>
        <div className="flex items-center gap-2 border-b px-3">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input
            autoFocus
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            placeholder={t("placeholder")}
            aria-label={t("placeholder")}
            role="combobox"
            aria-expanded="true"
            aria-controls="command-palette-list"
            aria-activedescendant={results[active] ? `palette-${results[active].id}` : undefined}
            className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          <Kbd>Esc</Kbd>
        </div>
        <div ref={listRef} id="command-palette-list" role="listbox" className="max-h-[min(400px,60svh)] overflow-y-auto p-2">
          {results.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-muted-foreground">{t("empty")}</p>
          ) : (
            results.map((item, index) => {
              const header = item.group !== lastGroup ? t(`groups.${item.group}`) : null;
              lastGroup = item.group;
              const Icon = item.icon;
              return (
                <React.Fragment key={item.id}>
                  {header ? (
                    <p className="px-2 pt-2 pb-1 text-xs font-medium text-muted-foreground">{header}</p>
                  ) : null}
                  <div
                    id={`palette-${item.id}`}
                    role="option"
                    aria-selected={index === active}
                    data-index={index}
                    onMouseMove={() => setActive(index)}
                    onClick={() => run(item)}
                    className={cn(
                      "flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-sm",
                      index === active ? "bg-accent text-accent-foreground" : "text-foreground",
                    )}
                  >
                    <Icon className="size-4 shrink-0 text-muted-foreground" />
                    <span className={cn("flex-1 truncate", item.group === "accounts" && "blur-sensitive")}>
                      {item.label}
                    </span>
                    {index === active ? <CornerDownLeft className="size-3.5 text-muted-foreground" /> : null}
                  </div>
                </React.Fragment>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
