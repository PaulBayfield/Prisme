"use client";

import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { Search, Settings } from "lucide-react";

import { useAppShell } from "@/components/app-shell";
import { Kbd } from "@/components/ui/kbd";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { isNavItemActive, NAV_ITEMS, NAV_ITEMS_SYSTEM, NAV_ITEMS_TOOLS } from "@/lib/navigation";
import { useModKey } from "@/lib/use-mod-key";
import HelpDialog from "./help-dialog";

type NavItem = (typeof NAV_ITEMS)[number] | (typeof NAV_ITEMS_TOOLS)[number] | (typeof NAV_ITEMS_SYSTEM)[number];

function NavGroup({ label, items, numbered }: { label: string; items: readonly NavItem[]; numbered?: boolean }) {
  const pathname = usePathname();
  const t = useTranslations("nav");
  const tShortcuts = useTranslations("shortcuts");
  return (
    <SidebarGroup>
      <SidebarGroupLabel>{label}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu className="space-y-1">
          {items.map((item, index) => {
            const label = t(`items.${item.labelKey}`);
            return (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton
                  render={<Link href={item.href} />}
                  isActive={isNavItemActive(pathname, item.href)}
                  tooltip={label}
                  // Main pages are reachable with 1-9 (see lib/shortcuts.ts).
                  title={numbered ? tShortcuts("goToHint", { key: index + 1 }) : undefined}
                >
                  <item.icon />
                  <span>{label}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

export function AppSidebar() {
  const t = useTranslations("nav");
  const tSettings = useTranslations("settings");
  const tSearch = useTranslations("search");
  const { openSettings, openSearch } = useAppShell();
  const modKey = useModKey();

  return (
    <Sidebar collapsible="icon">
      {/* Same height as the page header (h-14) with a bottom border, so the
          two borders line up - the sidebar-top of every *.bayfield.dev app. */}
      <SidebarHeader className="h-14 shrink-0 justify-center border-b border-sidebar-border">
        <SidebarMenu>
          <SidebarMenuItem>
            {/* Collapsed, the button shrinks to 32px with 8px padding - drop the
                padding and keep the image from being squeezed by the base
                img { max-width: 100% } rule, or the logo gets distorted. */}
            <SidebarMenuButton
              render={<Link href="/" />}
              className="h-10 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0!"
            >
              <Image
                src="/logo-icon.png"
                alt=""
                width={28}
                height={28}
                className="size-7 max-w-none shrink-0 object-contain"
                priority
              />
              {/* Hidden when collapsed - otherwise it still takes up room and
                  justify-center pushes the logo off to the left. */}
              <div className="grid flex-1 text-left leading-tight group-data-[collapsible=icon]:hidden">
                <span className="truncate text-sm font-semibold">{t("brand")}</span>
                <span className="truncate text-xs text-muted-foreground">{t("tagline")}</span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarHeader className="pt-3 pb-0">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={openSearch}
              tooltip={tSearch("trigger")}
              className="border bg-background text-muted-foreground shadow-xs hover:text-foreground"
            >
              <Search />
              <span className="flex-1">{tSearch("trigger")}</span>
              <Kbd className="group-data-[collapsible=icon]:hidden">{modKey} K</Kbd>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavGroup label={t("groups.navigation")} items={NAV_ITEMS} numbered />
        <NavGroup label={t("groups.tools")} items={NAV_ITEMS_TOOLS} />
        <NavGroup label={t("groups.system")} items={NAV_ITEMS_SYSTEM} />
        <SidebarGroup className="mt-auto">
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem key="settings">
                <SidebarMenuButton onClick={() => openSettings()} tooltip={tSettings("trigger")}>
                  <Settings />
                  <span className="flex-1">{tSettings("trigger")}</span>
                  <Kbd className="group-data-[collapsible=icon]:hidden">{modKey} ,</Kbd>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem key="help" suppressHydrationWarning={true}>
                <HelpDialog />
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}
