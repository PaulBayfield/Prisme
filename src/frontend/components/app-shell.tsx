"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { NAV_ITEMS } from "@/lib/navigation";
import { useBlur } from "@/components/blur-provider";
import { CommandPalette } from "@/components/command-palette";
import { SettingsDialog, type SettingsPage } from "@/components/settings-dialog";
import { useSidebar } from "@/components/ui/sidebar";
import type { LocalePreference } from "@/i18n/request";
import { isTypingTarget, matchShortcut } from "@/lib/shortcuts";
import type { Account, AssignedCategory, Category, CategoryUseCase } from "@/lib/types";
import { getUpdateStatus, type UpdateStatus } from "@/lib/updates";

// App-wide shell state shared by the header, sidebar, command palette and
// keyboard shortcuts - the Prisme equivalent of the *.bayfield.dev app
// context (openSettings(page), the search palette, the update check).
interface AppShellValue {
  openSettings: (page?: SettingsPage) => void;
  openSearch: () => void;
  updateStatus: UpdateStatus | null;
  checkingUpdates: boolean;
  checkForUpdates: () => void;
}

const AppShellContext = React.createContext<AppShellValue | null>(null);

export function useAppShell(): AppShellValue {
  const context = React.useContext(AppShellContext);
  if (!context) throw new Error("useAppShell must be used within an AppShellProvider");
  return context;
}

export interface AppShellData {
  accounts: Account[];
  categories: Category[];
  categoryUseCases: Record<CategoryUseCase, AssignedCategory[]>;
  hasLclCredentials: boolean;
  isDemoMode: boolean;
  initialLowBalanceThreshold: number;
  localePreference: LocalePreference;
}

// Plain-key shortcuts stay quiet while a dialog, sheet or menu is open -
// those own the keyboard (Esc, typing, arrow keys).
function overlayOpen(): boolean {
  return document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]') !== null;
}

export function AppShellProvider({ children, ...data }: AppShellData & { children: React.ReactNode }) {
  const router = useRouter();
  const { toggleSidebar } = useSidebar();
  const { toggle: toggleAmounts } = useBlur();
  const [settingsPage, setSettingsPage] = React.useState<SettingsPage | null>(null);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [updateStatus, setUpdateStatus] = React.useState<UpdateStatus | null>(null);
  const [checkingUpdates, startUpdateCheck] = React.useTransition();

  const openSettings = React.useCallback((page: SettingsPage = "preferences") => {
    setSearchOpen(false);
    setSettingsPage(page);
  }, []);
  const openSearch = React.useCallback(() => setSearchOpen(true), []);

  const checkForUpdates = React.useCallback(
    (force = true) => {
      startUpdateCheck(async () => {
        try {
          setUpdateStatus(await getUpdateStatus(force));
        } catch {
          // Offline or the server action failed - leave the last answer.
        }
      });
    },
    [],
  );

  // One cached check per page load, so the version button in Settings can
  // show an "update available" badge without the user opening About.
  React.useEffect(() => {
    checkForUpdates(false);
  }, [checkForUpdates]);

  React.useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing) return;
      const mod = event.ctrlKey || event.metaKey;
      // Modifier shortcuts work everywhere (even in a text field); plain
      // keys only when not typing and no overlay owns the keyboard.
      if (!mod && (isTypingTarget(event.target) || overlayOpen())) return;

      const id = matchShortcut(event);
      // Ctrl+B is already bound by the shadcn SidebarProvider itself
      // (components/ui/sidebar.tsx) - only add the "\" alternative here.
      if (id === "toggleSidebar" && mod) return;
      if (id) {
        event.preventDefault();
        switch (id) {
          case "search":
            setSettingsPage(null);
            setSearchOpen((open) => !open);
            return;
          case "toggleSidebar":
            toggleSidebar();
            return;
          case "settings":
            openSettings();
            return;
          case "shortcuts":
            openSettings("shortcuts");
            return;
          case "toggleAmounts":
            toggleAmounts();
            return;
          default:
            return;
        }
      }

      // 1-9: jump to the n-th main navigation page.
      if (!mod && !event.altKey && /^[1-9]$/.test(event.key)) {
        const item = NAV_ITEMS[Number(event.key) - 1];
        if (item) {
          event.preventDefault();
          router.push(item.href);
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [router, toggleSidebar, toggleAmounts, openSettings]);

  const value = React.useMemo<AppShellValue>(
    () => ({
      openSettings,
      openSearch,
      updateStatus,
      checkingUpdates,
      checkForUpdates: () => checkForUpdates(true),
    }),
    [openSettings, openSearch, updateStatus, checkingUpdates, checkForUpdates],
  );

  return (
    <AppShellContext.Provider value={value}>
      {children}
      <CommandPalette open={searchOpen} onOpenChange={setSearchOpen} accounts={data.accounts} />
      <SettingsDialog
        page={settingsPage}
        onPageChange={setSettingsPage}
        accounts={data.accounts}
        categories={data.categories}
        categoryUseCases={data.categoryUseCases}
        hasLclCredentials={data.hasLclCredentials}
        isDemoMode={data.isDemoMode}
        initialLowBalanceThreshold={data.initialLowBalanceThreshold}
        localePreference={data.localePreference}
      />
    </AppShellContext.Provider>
  );
}
