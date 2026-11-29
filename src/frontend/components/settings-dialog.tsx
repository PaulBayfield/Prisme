"use client";

import { useEffect, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { signOut, useSession } from "next-auth/react";
import {
  ArrowRightLeft,
  ArrowUpRight,
  Bell,
  Bug,
  Database,
  FolderGit2,
  Info,
  Keyboard,
  KeyRound,
  Landmark,
  LogOut,
  RefreshCw,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Tag,
  User,
  type LucideIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { AccountVisibilityList } from "@/components/account-visibility-list";
import { useAppShell } from "@/components/app-shell";
import { useBlur } from "@/components/blur-provider";
import { CategoryManagement } from "@/components/category-management";
import { CategoryUseCasePicker } from "@/components/category-use-case-picker";
import { DeleteAccountDialog } from "@/components/delete-account-dialog";
import { useDisplayCurrency } from "@/components/display-currency-provider";
import { LclConnectionPanel } from "@/components/lcl-connection-panel";
import { LowBalanceThresholdForm } from "@/components/low-balance-threshold-form";
import { SessionList } from "@/components/session-list";
import { ShortcutList } from "@/components/shortcut-list";
import { PrefsSyncRow, ThemePicker } from "@/components/theme-picker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import type { LocalePreference } from "@/i18n/request";
import { setLocaleCookie } from "@/lib/actions";
import { CURRENCIES } from "@/lib/currencies";
import { formatDateTime } from "@/lib/format";
import type { Account, AssignedCategory, Category, CategoryUseCase } from "@/lib/types";
import { cn } from "@/lib/utils";

// Same page set and grouping as every *.bayfield.dev Settings dialog
// (Profile · Security · Preferences · Data, then Shortcuts · About), plus
// Prisme's own Alerts / Categories / Features pages.
export type SettingsPage =
  | "profile"
  | "security"
  | "preferences"
  | "alerts"
  | "categories"
  | "useCases"
  | "data"
  | "shortcuts"
  | "about";

type SettingsGroup = "account" | "preferences" | "app";

export const SETTINGS_PAGES: { id: SettingsPage; icon: LucideIcon; group: SettingsGroup }[] = [
  { id: "profile", icon: User, group: "account" },
  { id: "security", icon: Shield, group: "account" },
  { id: "data", icon: Database, group: "account" },
  { id: "preferences", icon: SlidersHorizontal, group: "preferences" },
  { id: "alerts", icon: Bell, group: "preferences" },
  { id: "categories", icon: Tag, group: "preferences" },
  { id: "useCases", icon: Sparkles, group: "preferences" },
  { id: "shortcuts", icon: Keyboard, group: "app" },
  { id: "about", icon: Info, group: "app" },
];

const GROUPS: SettingsGroup[] = ["account", "preferences", "app"];

const LANGUAGES: LocalePreference[] = ["auto", "fr", "en"];

const PROJECT_LINKS = [
  { icon: FolderGit2, labelKey: "githubRepo" as const, href: "https://github.com/PaulBayfield/Prisme" },
  { icon: Bug, labelKey: "reportIssue" as const, href: "https://github.com/PaulBayfield/Prisme/issues" },
];

const EXTERNAL_SERVICES = [
  { icon: Landmark, label: "LCL", descKey: "lcl" as const, href: "https://www.lcl.fr/" },
  { icon: KeyRound, label: "Authentik", descKey: "authentik" as const, href: "https://goauthentik.io" },
  { icon: ArrowRightLeft, label: "Frankfurter", descKey: "frankfurter" as const, href: "https://frankfurter.dev" },
];

const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION || "dev";

function SettingsNav({ active, onChange }: { active: SettingsPage; onChange: (page: SettingsPage) => void }) {
  const t = useTranslations("settings");
  const { updateStatus } = useAppShell();
  return (
    <nav className="flex shrink-0 flex-row gap-0.5 overflow-x-auto border-b bg-muted/20 p-2 sm:w-52 sm:flex-col sm:overflow-y-auto sm:border-r sm:border-b-0">
      {GROUPS.map((group) => (
        <div key={group} className="contents sm:mb-2 sm:block">
          <p className="hidden px-3 pt-2 pb-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase sm:block">
            {t(`groups.${group}`)}
          </p>
          {SETTINGS_PAGES.filter((page) => page.group === group).map(({ id, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              aria-current={active === id ? "page" : undefined}
              className={cn(
                "flex items-center gap-2 rounded-md px-3 py-2 text-sm whitespace-nowrap transition-colors",
                "sm:w-full sm:text-left",
                active === id
                  ? "bg-background font-medium text-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-background/60 hover:text-foreground",
              )}
            >
              <Icon className="size-4 shrink-0" />
              <span>{t(`sections.${id}`)}</span>
            </button>
          ))}
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange("about")}
        className="mt-auto hidden items-center gap-2 px-3 py-2 text-left text-xs text-muted-foreground hover:text-foreground sm:flex"
      >
        <span>{t("version", { version: APP_VERSION })}</span>
        {updateStatus?.available ? <Badge className="h-4 px-1.5 text-[10px]">{t("updateShort")}</Badge> : null}
      </button>
    </nav>
  );
}

function SectionHeader({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-6">
      <h3 className="text-base font-semibold">{title}</h3>
      <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

function SettingRow({
  label,
  description,
  children,
}: {
  label: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div>
        <p className="text-sm font-medium">{label}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
      </div>
      {children}
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border p-4">
      <p className="mb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</p>
      <p className="text-sm font-medium">{value || "—"}</p>
    </div>
  );
}

function formatSessionDuration(durationMs: number) {
  const totalSeconds = Math.max(0, Math.floor(durationMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) return `${hours} h ${String(minutes).padStart(2, "0")} min`;
  if (minutes > 0) return `${minutes} min`;
  return `${seconds} s`;
}

function ProfilePage() {
  const t = useTranslations("account");
  const { data: session } = useSession();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const sessionDuration = session?.loginTime ? now - session.loginTime : null;

  return (
    <div className="space-y-4">
      <SectionHeader title={t("profile.title")} description={t("profile.description")} />
      <Field label={t("profile.name")} value={session?.user?.name ?? ""} />
      <Field label={t("profile.email")} value={session?.user?.email ?? ""} />
      <div className="rounded-lg border p-4">
        <p className="mb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {t("profile.sessionActive")}
        </p>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-xs">
            {t("profile.active")}
          </Badge>
          {sessionDuration !== null ? (
            <span className="text-sm text-muted-foreground">
              {t("profile.since", { duration: formatSessionDuration(sessionDuration) })}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function SecurityPage() {
  const t = useTranslations("account");
  return (
    <div className="space-y-4">
      <SectionHeader title={t("security.title")} description={t("security.description")} />
      <SessionList />
      <div className="rounded-lg border p-4 text-sm text-muted-foreground">{t("security.note")}</div>
      <Button variant="destructive" className="w-full" onClick={() => signOut({ callbackUrl: "/" })}>
        <LogOut className="size-4" />
        {t("signOut")}
      </Button>
    </div>
  );
}

function PreferencesPage({ localePreference }: { localePreference: LocalePreference }) {
  const t = useTranslations("settings");
  const tCommon = useTranslations("common");
  const tCurrencies = useTranslations("currencies");
  const { blurred, setBlurred } = useBlur();
  const { code: displayCurrency, isPending: isCurrencyPending, setDisplayCurrency } = useDisplayCurrency();
  const locale = useLocale();
  const router = useRouter();
  const [language, setLanguage] = useState<LocalePreference>(localePreference);
  const [isLocalePending, startLocaleTransition] = useTransition();

  function changeLanguage(next: LocalePreference) {
    setLanguage(next);
    startLocaleTransition(async () => {
      try {
        await setLocaleCookie(next);
        router.refresh();
      } catch (error) {
        setLanguage(localePreference);
        toast.error(error instanceof Error ? error.message : tCommon("genericError"));
      }
    });
  }

  const currencyItems = CURRENCIES.map((currency) => ({
    value: currency.code,
    label: `${currency.code} — ${tCurrencies(currency.code)}`,
  }));
  const languageItems = LANGUAGES.map((value) => ({
    value,
    label:
      value === "auto"
        ? t("preferences.languageAuto", { language: t(`preferences.languages.${locale}`) })
        : t(`preferences.languages.${value}`),
  }));

  return (
    <div className="space-y-6">
      <SectionHeader title={t("preferences.title")} description={t("preferences.description")} />
      <div className="space-y-2">
        <div>
          <p className="text-sm font-medium">{t("preferences.theme")}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{t("preferences.themeDescription")}</p>
        </div>
        <ThemePicker />
      </div>
      <SettingRow label={t("preferences.language")} description={t("preferences.languageDescription")}>
        <Select
          items={languageItems}
          value={language}
          onValueChange={(next) => next && changeLanguage(next as LocalePreference)}
          disabled={isLocalePending}
        >
          <SelectTrigger className="w-full sm:w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {languageItems.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </SettingRow>
      <SettingRow label={t("preferences.currency")} description={t("preferences.currencyDescription")}>
        <Select
          items={currencyItems}
          value={displayCurrency}
          onValueChange={(next) => next && setDisplayCurrency(next)}
          disabled={isCurrencyPending}
        >
          <SelectTrigger className="w-full sm:w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {currencyItems.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </SettingRow>
      <SettingRow label={t("preferences.hideAmounts")} description={t("preferences.hideAmountsDescription")}>
        <Switch checked={blurred} onCheckedChange={setBlurred} />
      </SettingRow>
      <div className="border-t pt-6">
        <PrefsSyncRow />
      </div>
    </div>
  );
}

function AboutPage() {
  const t = useTranslations("settings");
  const { updateStatus, checkingUpdates, checkForUpdates } = useAppShell();

  let updateLine: string;
  if (checkingUpdates && !updateStatus) updateLine = t("about.checking");
  else if (!updateStatus) updateLine = t("about.notChecked");
  else if (updateStatus.available) updateLine = t("about.updateAvailable", { version: updateStatus.latest ?? "" });
  else if (updateStatus.error) updateLine = t("about.checkFailed");
  else if (APP_VERSION === "dev") updateLine = t("about.devBuild", { version: updateStatus.latest ?? "?" });
  else updateLine = t("about.upToDate");

  return (
    <div className="space-y-6">
      <SectionHeader title={t("about.title")} description={t("about.description")} />

      <div className="space-y-3 rounded-lg border p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-medium">{t("about.version")}</p>
          <Badge variant="outline">v{APP_VERSION}</Badge>
        </div>
        <div className="flex flex-col gap-3 border-t pt-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className={cn("text-sm", updateStatus?.available ? "font-medium text-primary" : "text-muted-foreground")}>
              {updateLine}
            </p>
            {updateStatus ? (
              <p className="mt-0.5 text-xs text-muted-foreground">
                {t("about.checkedAt", { date: formatDateTime(updateStatus.checkedAt) })}
              </p>
            ) : null}
          </div>
          <div className="flex gap-2">
            {updateStatus?.available ? (
              <Button
                variant="outline"
                size="sm"
                nativeButton={false}
                render={<a href={updateStatus.releasesUrl} target="_blank" rel="noreferrer" />}
              >
                {t("about.whatsNew")}
                <ArrowUpRight className="size-4" />
              </Button>
            ) : null}
            <Button variant="outline" size="sm" disabled={checkingUpdates} onClick={checkForUpdates}>
              {checkingUpdates ? <Spinner /> : <RefreshCw className="size-4" />}
              {t("about.checkForUpdates")}
            </Button>
          </div>
        </div>
      </div>

      <div className="rounded-lg border p-4">
        <p className="text-sm font-medium">{t("about.credits")}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{t("about.createdBy")}</p>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium">{t("about.externalApis")}</p>
        {EXTERNAL_SERVICES.map(({ icon: Icon, label, descKey, href }) => (
          <a
            key={href}
            href={href}
            target="_blank"
            rel="noreferrer"
            className="flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm transition-colors hover:bg-muted"
          >
            <span className="flex items-start gap-2">
              <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <span>
                <span className="block font-medium">{label}</span>
                <span className="block text-xs text-muted-foreground">{t(`about.services.${descKey}`)}</span>
              </span>
            </span>
            <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" />
          </a>
        ))}
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium">{t("about.links")}</p>
        {PROJECT_LINKS.map(({ icon: Icon, labelKey, href }) => (
          <a
            key={href}
            href={href}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between rounded-lg border px-4 py-3 text-sm transition-colors hover:bg-muted"
          >
            <span className="flex items-center gap-2">
              <Icon className="size-4 text-muted-foreground" />
              {t(`about.${labelKey}`)}
            </span>
            <ArrowUpRight className="size-4 text-muted-foreground" />
          </a>
        ))}
      </div>
    </div>
  );
}

// Controlled by AppShellProvider (components/app-shell.tsx): `page` is the
// open page, or null when closed. Opened from the sidebar, the account
// menu, the command palette, or Ctrl+, / "?".
export function SettingsDialog({
  page,
  onPageChange,
  accounts,
  categories,
  categoryUseCases,
  hasLclCredentials,
  isDemoMode,
  initialLowBalanceThreshold,
  localePreference,
}: {
  page: SettingsPage | null;
  onPageChange: (page: SettingsPage | null) => void;
  accounts: Account[];
  categories: Category[];
  categoryUseCases: Record<CategoryUseCase, AssignedCategory[]>;
  hasLclCredentials: boolean;
  isDemoMode: boolean;
  initialLowBalanceThreshold: number;
  localePreference: LocalePreference;
}) {
  const t = useTranslations("settings");
  // Keep showing the last page while the close animation plays.
  const [lastPage, setLastPage] = useState<SettingsPage>("preferences");
  if (page && page !== lastPage) setLastPage(page);
  const section = page ?? lastPage;

  return (
    <Dialog open={page !== null} onOpenChange={(open) => !open && onPageChange(null)}>
      <DialogContent className="h-[min(600px,85svh)] w-[92vw] max-w-[92vw] gap-0 overflow-hidden p-0 sm:max-w-[860px]">
        <DialogTitle className="sr-only">{t("title")}</DialogTitle>
        <div className="flex h-full flex-col overflow-hidden sm:flex-row">
          <SettingsNav active={section} onChange={onPageChange} />

          <div className="flex-1 overflow-y-auto p-6">
            {section === "profile" ? <ProfilePage /> : null}
            {section === "security" ? <SecurityPage /> : null}
            {section === "preferences" ? <PreferencesPage localePreference={localePreference} /> : null}

            {section === "alerts" ? (
              <>
                <SectionHeader title={t("alerts.title")} description={t("alerts.description")} />
                <LowBalanceThresholdForm initialValue={initialLowBalanceThreshold} />
              </>
            ) : null}

            {section === "categories" ? (
              <>
                <SectionHeader title={t("categories.title")} description={t("categories.description")} />
                <CategoryManagement categories={categories} />
              </>
            ) : null}

            {section === "useCases" ? (
              <>
                <SectionHeader title={t("useCases.title")} description={t("useCases.description")} />
                <div className="space-y-5">
                  <SettingRow label={t("useCases.incomeLabel")} description={t("useCases.incomeDescription")}>
                    <CategoryUseCasePicker
                      useCase="income_forecast"
                      selected={categoryUseCases.income_forecast}
                      categories={categories}
                    />
                  </SettingRow>
                  <SettingRow
                    label={t("useCases.incomeExcludeLabel")}
                    description={t("useCases.incomeExcludeDescription")}
                  >
                    <CategoryUseCasePicker
                      useCase="income_exclude"
                      selected={categoryUseCases.income_exclude}
                      categories={categories}
                    />
                  </SettingRow>
                  <SettingRow label={t("useCases.savingsLabel")} description={t("useCases.savingsDescription")}>
                    <CategoryUseCasePicker
                      useCase="savings"
                      selected={categoryUseCases.savings}
                      categories={categories}
                    />
                  </SettingRow>
                </div>
              </>
            ) : null}

            {section === "data" ? (
              <div className="space-y-6">
                <SectionHeader title={t("account.title")} description={t("account.description")} />

                <div className="space-y-3">
                  <div>
                    <p className="text-sm font-medium">{t("account.bankConnectionLabel")}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {t("account.bankConnectionDescription")}
                    </p>
                  </div>
                  <LclConnectionPanel initialHasCredentials={hasLclCredentials} isDemoMode={isDemoMode} />
                </div>

                <div className="space-y-3">
                  <div>
                    <p className="text-sm font-medium">{t("account.visibilityLabel")}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">{t("account.visibilityDescription")}</p>
                  </div>
                  <AccountVisibilityList accounts={accounts} />
                </div>

                <div className="space-y-3 rounded-lg border border-destructive/30 p-4">
                  <div>
                    <p className="text-sm font-medium">{t("account.deleteAccountLabel")}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {t("account.deleteAccountDescription")}
                    </p>
                  </div>
                  <DeleteAccountDialog isDemoMode={isDemoMode} />
                </div>
              </div>
            ) : null}

            {section === "shortcuts" ? (
              <>
                <SectionHeader title={t("shortcuts.title")} description={t("shortcuts.description")} />
                <ShortcutList />
              </>
            ) : null}

            {section === "about" ? <AboutPage /> : null}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
