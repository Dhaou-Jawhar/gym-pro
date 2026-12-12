import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Readex_Pro } from "next/font/google";
import { lang } from "next/root-params";
import "../globals.css";
import { AuthProvider } from "./auth-provider";
import { LangSwitch } from "./lang-switch";
import { OfflineBanner } from "./offline-banner";
import { TabBar } from "./tab-bar";
import { getDictionary, locales } from "./dictionaries";

// HEXP is Readex Pro's width axis, used by the `title` and `figure` utilities.
const readex = Readex_Pro({ subsets: ["latin", "arabic"], axes: ["HEXP"], variable: "--font-readex" });

export async function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export const metadata: Metadata = {
  title: "Gym Pro",
  description: "Coaching sportif : programmes hebdomadaires et suivi des charges.",
};

export const viewport: Viewport = {
  themeColor: "#1D4ED8",
};

export default async function RootLayout({ children }: LayoutProps<"/[lang]">) {
  const locale = await lang();
  const dict = await getDictionary();

  return (
    <html lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} className={`${readex.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <OfflineBanner message={dict.nav.offline} />
        <AuthProvider>
          <header className="mx-auto flex w-full max-w-xl items-center justify-between px-4 py-4">
            <Link href={`/${locale}`} className="title text-lg">
              Gym Pro
            </Link>
            {/* Reads the URL, which on dynamic routes (coach/[uid]) is request-time data. */}
            <Suspense>
              <LangSwitch label={dict.nav.switchLang} />
            </Suspense>
          </header>
          {/* Bottom padding leaves room for the tab bar. */}
          <main className="mx-auto flex w-full max-w-xl flex-1 flex-col px-4 pb-28">{children}</main>
          <Suspense>
            <TabBar t={dict.nav} />
          </Suspense>
        </AuthProvider>
      </body>
    </html>
  );
}
