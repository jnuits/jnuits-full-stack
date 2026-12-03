import localFont from "next/font/local";
import { NonceProvider } from "@/components/security/nonce-provider";
import { ThemeInitScript } from "@/components/theme/theme-init-script";
import "@/app/globals.css";

// Bundled fonts keep builds independent of Google response formats and availability.
const bodyFont = localFont({
  src: "../../assets/fonts/inter/Inter-Variable.woff2",
  variable: "--font-sans",
  display: "swap",
  weight: "400 800",
});

const monoFont = localFont({
  src: "../../assets/fonts/jetbrainsmono/JetBrainsMono-Variable.woff2",
  variable: "--font-mono",
  display: "swap",
  weight: "400 600",
});

const serifFont = localFont({
  src: "../../assets/fonts/lora/Lora-Variable.woff2",
  variable: "--font-serif",
  display: "swap",
  weight: "400 700",
  adjustFontFallback: "Times New Roman",
});

const bengaliFont = localFont({
  src: "../../assets/fonts/noto-sans-bengali/NotoSansBengali-Variable.ttf",
  variable: "--font-bengali",
  display: "swap",
  weight: "100 900",
  fallback: ["Arial", "sans-serif"],
});

export const rootFontClassNames = `${bodyFont.variable} ${monoFont.variable} ${serifFont.variable} ${bengaliFont.variable}`;

export function RootDocumentShell({
  children,
  nonce,
}: Readonly<{
  children: React.ReactNode;
  nonce?: string;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-theme="light"
      data-scroll-behavior="smooth"
      className={`${rootFontClassNames} h-full antialiased`}
    >
      {/* eslint-disable-next-line @next/next/no-head-element -- Shared App Router root layout shell */}
      <head>
        <ThemeInitScript nonce={nonce} />
      </head>
      <body
        suppressHydrationWarning
        className="min-h-full bg-background text-foreground flex flex-col"
      >
        <NonceProvider nonce={nonce}>{children}</NonceProvider>
      </body>
    </html>
  );
}
