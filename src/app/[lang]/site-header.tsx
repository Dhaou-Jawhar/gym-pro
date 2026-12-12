"use client";

import { Suspense } from "react";
import Link from "next/link";
import { logOut, useAuth } from "./auth-provider";
import type { Dictionary } from "./dictionaries";
import { Avatar } from "./home/avatar";
import { LangSwitch } from "./lang-switch";

// Sticky glass header with the glowing logo tile and line, as in Footy-TN.
export function SiteHeader({ locale, t }: { locale: string; t: Dictionary["nav"] }) {
  const auth = useAuth();
  const signedIn = auth.status === "signedIn" && auth.profile ? auth : null;

  return (
    <header className="sticky top-0 z-30 mb-4 border-b border-brand/20 bg-night/85 shadow-[0_4px_30px_rgb(16_185_129/0.15)] backdrop-blur-xl">
      <div className="mx-auto flex max-w-xl items-center justify-between gap-3 px-4 py-3">
        {/* Signed in: the app's main page is your home, not the landing page. */}
        <Link href={signedIn ? `/${locale}/home` : `/${locale}`} className="flex items-center gap-3 focus-visible:outline-2 focus-visible:outline-brand">
          <span className="relative">
            <span aria-hidden className="absolute inset-0 rounded-xl bg-brand opacity-60 blur-lg" />
            <span className="relative flex size-9 rotate-3 items-center justify-center rounded-xl bg-linear-to-br from-emerald-400 to-emerald-600 shadow-[0_0_20px_rgb(16_185_129/0.6)]">
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="white" strokeWidth={2.5} strokeLinecap="round" aria-hidden>
                <path d="M2 9v6M6 6v12M18 6v12M22 9v6M6 12h12" />
              </svg>
            </span>
          </span>
          <span className="title bg-linear-to-b from-white to-emerald-200 bg-clip-text text-lg text-transparent">Gym Pro</span>
        </Link>

        <div className="flex items-center gap-1">
          {/* Reads the URL, which on dynamic routes (coach/[uid]) is request-time data. */}
          <Suspense>
            <LangSwitch label={t.switchLang} />
          </Suspense>
          {signedIn && (
            <>
              <Link
                href={`/${locale}/settings`}
                aria-label={t.profile}
                title={t.profile}
                className="rounded-full p-0.5 ring-2 ring-brand/40 hover:ring-brand focus-visible:outline-2 focus-visible:outline-brand"
              >
                <Avatar name={signedIn.profile!.displayName} photo={signedIn.profile!.photoURL} size={30} />
              </Link>
              <button
                type="button"
                onClick={() => logOut(locale)}
                aria-label={t.logout}
                title={t.logout}
                className="rounded-md p-2 text-muted hover:bg-white/5 hover:text-plate-red focus-visible:outline-2 focus-visible:outline-brand"
              >
                <svg viewBox="0 0 24 24" className="size-5 rtl:rotate-180" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
                </svg>
              </button>
            </>
          )}
        </div>
      </div>
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-px bg-linear-to-r from-transparent via-emerald-400/80 to-transparent" />
    </header>
  );
}
