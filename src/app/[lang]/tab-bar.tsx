"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useAuth } from "./auth-provider";
import type { Dictionary } from "./dictionaries";

const icons = {
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  exercises: "M2 9v6M6 6v12M18 6v12M22 9v6M6 12h12",
  settings:
    "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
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
    { key: "settings", href: `/${lang}/settings`, label: t.settings, icon: icons.settings },
  ];
  // Student and program pages are reached from home, so home stays highlighted there.
  const active = tabs.find((tab) => tab.key !== "home" && pathname.startsWith(tab.href))?.key ?? "home";

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-graphite/10 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <ul className="mx-auto flex max-w-xl">
        {tabs.map((tab) => (
          <li key={tab.key} className="flex-1">
            <Link
              href={tab.href}
              aria-current={tab.key === active ? "page" : undefined}
              className={`relative flex flex-col items-center gap-0.5 py-2.5 text-xs font-medium focus-visible:outline-2 focus-visible:outline-plate-blue ${
                tab.key === active ? "text-plate-blue" : "text-steel hover:text-graphite"
              }`}
            >
              {/* Active tab: a plate-blue bar on top, like a loaded plate. */}
              {tab.key === active && <span className="absolute top-0 h-1 w-10 rounded-b-full bg-plate-blue" />}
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
