"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function LangSwitch({ label }: { label: string }) {
  const [, current, ...rest] = usePathname().split("/");
  const next = current === "ar" ? "fr" : "ar";

  return (
    <Link
      href={["", next, ...rest].join("/")}
      onClick={() => (document.cookie = `lang=${next}; path=/; max-age=31536000`)}
      className="rounded-md px-3 py-1.5 text-sm font-medium text-steel hover:bg-graphite/5 focus-visible:outline-2 focus-visible:outline-plate-blue"
    >
      {label}
    </Link>
  );
}
