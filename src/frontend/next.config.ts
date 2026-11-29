import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// 'unsafe-inline' on script/style is required here, not just permissive default:
// next-themes injects an inline bootstrap <script> to set the theme class before
// paint (avoids a flash of the wrong theme), and Radix/base-ui primitives (popovers,
// tooltips, the sidebar) set inline `style` attributes from JS for positioning -
// neither works under a nonce-only CSP without deeper framework-level wiring.
const ContentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  // prefs.bayfield.dev: theme, custom themes and language shared with the
  // other *.bayfield.dev apps (lib/prefs.ts).
  `connect-src 'self' ${process.env.NEXT_PUBLIC_PREFS_URL ?? "https://prefs.bayfield.dev"}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  // Standalone output traces the minimal node_modules subset into
  // .next/standalone, so the runner Docker stage doesn't need `npm install`
  // or the full node_modules tree copied in.
  output: "standalone",
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: ContentSecurityPolicy },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=15552000" },
        ],
      },
    ];
  },
};

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

export default withNextIntl(nextConfig);
