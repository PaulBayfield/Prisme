"use client";

import { LogOut, Settings, User } from "lucide-react";
import { useTranslations } from "next-intl";
import { signOut, useSession } from "next-auth/react";

import { useAppShell } from "@/components/app-shell";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useModKey } from "@/lib/use-mod-key";

// Header avatar menu, as in every *.bayfield.dev app: who's signed in, then
// Profile / Settings (Ctrl+,) and Sign out. Desktop only - phones use
// MobileAccountSheet.
export function AccountMenu() {
  const { data: session } = useSession();
  const t = useTranslations("account");
  const tSettings = useTranslations("settings");
  const { openSettings } = useAppShell();
  const modKey = useModKey();

  if (!session?.user) return null;

  const initials = session.user.name?.slice(0, 2).toUpperCase() ?? "??";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon" className="hidden rounded-full md:inline-flex" aria-label={t("title")} />}
      >
        <Avatar size="sm">
          <AvatarFallback className="border bg-primary text-primary-foreground">{initials}</AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="min-w-60" align="end" sideOffset={6}>
        <DropdownMenuGroup>
          <DropdownMenuLabel className="p-0 font-normal">
            <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
              <Avatar>
                <AvatarFallback className="border bg-primary text-primary-foreground">{initials}</AvatarFallback>
              </Avatar>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium text-foreground">{session.user.name}</span>
                <span className="truncate text-xs text-muted-foreground">{session.user.email}</span>
              </div>
            </div>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem onClick={() => openSettings("profile")}>
            <User />
            {tSettings("sections.profile")}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => openSettings()}>
            <Settings />
            {tSettings("trigger")}
            <DropdownMenuShortcut>{modKey} ,</DropdownMenuShortcut>
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => signOut({ callbackUrl: "/" })}>
          <LogOut />
          {t("signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
