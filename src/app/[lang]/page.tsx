import Image from "next/image";
import Link from "next/link";
import { lang } from "next/root-params";
import { getDictionary } from "./dictionaries";
import hero from "../../../public/landing/hero.webp";
import footerGlow from "../../../public/landing/footer-glow.webp";

// Lucide-style strokes for the four feature tiles.
const icons = {
  weekly: "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z",
  loads: "M2 9v6M6 6v12M18 6v12M22 9v6M6 12h12",
  pair: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
  progress: "M6 20v-6M12 20V10M18 20V4",
} as const;

export default async function Landing() {
  const locale = await lang();
  const t = (await getDictionary()).landing;

  return (
    <section className="relative -mx-4 -mt-4 flex flex-1 flex-col">
      {/* The photo bleeds to the edges and fades into the page under the title. */}
      <Image src={hero} alt={t.heroAlt} priority sizes="(min-width: 576px) 576px, 100vw" className="h-auto w-full mask-b-from-60%" />

      <div className="relative z-10 -mt-10 px-4">
        <h1 className="title text-[2.15rem] sm:text-5xl">
          {t.title} <span className="text-brand-light">{t.titleAccent}</span>
        </h1>
        <p className="mt-4 max-w-prose text-lg text-muted">{t.subtitle}</p>

        <ul className="mt-6 grid grid-cols-4 gap-2">
          {(Object.keys(icons) as (keyof typeof icons)[]).map((k) => (
            <li key={k} className="surface flex flex-col items-center gap-2 border-brand/30 px-1 py-3 text-center text-xs font-medium sm:text-sm">
              <svg viewBox="0 0 24 24" className="size-7 text-brand-light" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d={icons[k]} />
              </svg>
              {t.features[k]}
            </li>
          ))}
        </ul>

        <div className="mt-8 flex flex-col gap-3">
          <Link href={`/${locale}/signup`} className="btn-primary py-4 text-lg">
            {t.ctaStudent}
            <svg viewBox="0 0 24 24" className="size-5 rtl:rotate-180" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M5 12h14M13 5l7 7-7 7" />
            </svg>
          </Link>
          <Link href={`/${locale}/signup`} className="btn-secondary py-4 text-lg">
            {t.ctaCoach}
          </Link>
        </div>
        <p className="mt-6 text-center text-muted">
          {t.haveAccount}{" "}
          <Link href={`/${locale}/login`} className="link">
            {t.login}
          </Link>
        </p>
      </div>

      <Image src={footerGlow} alt="" aria-hidden className="pointer-events-none mt-auto h-auto w-full mask-t-from-40% rtl:-scale-x-100" />
    </section>
  );
}
