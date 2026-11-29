import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans } from "next/font/google";
import { getServerSession } from "next-auth";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import "./globals.css";
import { SessionProvider } from "@/components/session-provider";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { authOptions } from "@/lib/auth";
import { getLocaleCookie, getLocalePreference } from "@/i18n/request";
import { THEME_VARS_SCRIPT } from "@/lib/custom-themes";

const ibmPlexSans = IBM_Plex_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Prisme",
  description: "Personal finance dashboard",
  applicationName: "Prisme",
  // iOS ignores most of the web manifest (app/manifest.ts) - these are what
  // make "Add to Home Screen" open Prisme standalone, without Safari's UI.
  appleWebApp: {
    capable: true,
    title: "Prisme",
    statusBarStyle: "default",
  },
};

// Tints the browser/OS chrome around the app to match --background in
// globals.css. Follows the system scheme rather than the in-app theme
// picker, which a static meta tag has no way to track.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a1628" },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getServerSession(authOptions);
  const locale = await getLocaleCookie();
  const localePreference = await getLocalePreference();
  const messages = await getMessages();

  return (
    <html lang={locale} className={ibmPlexSans.variable} suppressHydrationWarning>
      <head>
        {/* A custom theme's colours (Settings -> Preferences), applied
            before the first paint - see lib/custom-themes.ts. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_VARS_SCRIPT }} />
      </head>
      <body className="min-h-dvh antialiased">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
            localePreference={localePreference}
          >
            <SessionProvider session={session}>
              {children}
              <Toaster />
            </SessionProvider>
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
