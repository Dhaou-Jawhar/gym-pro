import Link from "next/link";
import { lang } from "next/root-params";
import { getDictionary } from "./dictionaries";

// Plate sizes for one side of the bar, outermost last: 25, 20, 15, 10 kg.
const plates = [
  "h-24 bg-plate-red",
  "h-20 bg-plate-blue",
  "h-16 bg-plate-yellow",
  "h-12 bg-plate-green",
];

function Barbell() {
  const side = plates.map((p) => <span key={p} className={`w-3 rounded-sm sm:w-4 ${p}`} />);
  return (
    <div aria-hidden className="flex items-center justify-center gap-1 py-10">
      <span className="h-2 w-6 rounded-s-full bg-graphite/70" />
      {[...side].reverse()}
      <span className="h-5 w-2 rounded-sm bg-graphite/70" />
      <span className="h-2 flex-1 bg-graphite/70" />
      <span className="h-5 w-2 rounded-sm bg-graphite/70" />
      {side}
      <span className="h-2 w-6 rounded-e-full bg-graphite/70" />
    </div>
  );
}

export default async function Landing() {
  const locale = await lang();
  const t = (await getDictionary()).landing;

  return (
    <section className="flex flex-1 flex-col justify-center">
      <Barbell />
      <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl">{t.title}</h1>
      <p className="mt-4 max-w-prose text-lg text-steel">{t.subtitle}</p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link href={`/${locale}/signup`} className="btn-primary">
          {t.ctaStudent}
        </Link>
        <Link href={`/${locale}/signup`} className="btn-secondary">
          {t.ctaCoach}
        </Link>
      </div>
      <p className="mt-6 text-steel">
        {t.haveAccount}{" "}
        <Link href={`/${locale}/login`} className="font-semibold text-plate-blue underline-offset-4 hover:underline">
          {t.login}
        </Link>
      </p>
    </section>
  );
}
