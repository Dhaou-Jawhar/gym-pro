"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useAuth } from "./auth-provider";
import type { Dictionary } from "./dictionaries";

const icons = {
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  exercises: "M2 9v6M6 6v12M18 6v12M22 9v6M6 12h12",
  profile: "M20 21a8 8 0 0 0-16 0M12 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  progress: "M3 3v18h18M7 15l4-4 3 3 6-6",
  meals: "M7 2v20M4 2v6a3 3 0 0 0 6 0V2M17 22V2c-2 1.5-3 4-3 8s1 4.5 3 4.5",
};

// App navigation once signed in; tabs depend on the role.
export function TabBar({ t }: { t: Dictionary["nav"] }) {
  const auth = useAuth();
  const pathname = usePathname();
  const { lang } = useParams<{ lang: string }>();
  // The week editor is a focused screen with its own save bar and back link.
  if (auth.status !== "signedIn" || !auth.profile || pathname.includes("/program/")) return null;

  const role = auth.profile.role;
  const tabs = [
    { key: "home", href: `/${lang}/home`, label: role === "admin" ? t.coaches : t.home, icon: icons.home },
    ...(role === "coach" ? [{ key: "exercises", href: `/${lang}/exercises`, label: t.exercises, icon: icons.exercises }] : []),
    ...(role === "student" ? [{ key: "progress", href: `/${lang}/progress`, label: t.progress, icon: icons.progress }] : []),
    { key: "meals", href: `/${lang}/meals`, label: t.meals, icon: icons.meals },
    { key: "settings", href: `/${lang}/settings`, label: t.profile, icon: icons.profile },
  ];
  // Student and program pages are reached from home, so home stays highlighted there.
  const active = tabs.find((tab) => tab.key !== "home" && pathname.startsWith(tab.href))?.key ?? "home";

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-fg/10 bg-panel/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <ul className="mx-auto flex max-w-xl">
        {tabs.map((tab) => (
          <li key={tab.key} className="flex-1">
            <Link
              href={tab.href}
              aria-current={tab.key === active ? "page" : undefined}
              className={`relative flex flex-col items-center gap-0.5 py-2.5 text-xs font-medium focus-visible:outline-2 focus-visible:outline-brand ${
                tab.key === active ? "text-brand" : "text-muted hover:text-fg"
              }`}
            >
              {/* Active tab: a brand bar on top, like a loaded plate. */}
              {tab.key === active && <span className="glow absolute top-0 h-1 w-10 rounded-b-full bg-brand" />}
              <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d={tab.icon} />
              </svg>
              {tab.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
