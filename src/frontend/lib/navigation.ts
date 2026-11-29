// Navigation entries shared by the sidebar, the mobile nav sheet, the
// header title, the command palette and the 1-9 shortcuts.
import {
  Activity,
  ArrowLeftRight,
  ArrowRightLeft,
  Bell,
  FileDown,
  Landmark,
  LayoutDashboard,
  PieChart,
  PiggyBank,
  Repeat,
  Scale,
  Target,
  Wallet,
} from "lucide-react";

export const NAV_ITEMS = [
  { href: "/", labelKey: "dashboard", icon: LayoutDashboard },
  { href: "/accounts", labelKey: "accounts", icon: Wallet },
  { href: "/transactions", labelKey: "transactions", icon: ArrowLeftRight },
  { href: "/insights", labelKey: "insights", icon: PieChart },
  { href: "/budgets", labelKey: "budgets", icon: PiggyBank },
  { href: "/subscriptions", labelKey: "subscriptions", icon: Repeat },
  { href: "/goals", labelKey: "goals", icon: Target },
  { href: "/patrimoine", labelKey: "patrimoine", icon: Landmark },
  { href: "/cash-debts", labelKey: "cashDebts", icon: Scale },
] as const;

export const NAV_ITEMS_TOOLS = [
  { href: "/currency-exchange", labelKey: "currencyExchange", icon: ArrowRightLeft },
  { href: "/reports", labelKey: "reports", icon: FileDown },
] as const;

export const NAV_ITEMS_SYSTEM = [
  { href: "/alerts", labelKey: "alerts", icon: Bell },
  { href: "/monitoring", labelKey: "monitoring", icon: Activity },
] as const;

export function isNavItemActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}
