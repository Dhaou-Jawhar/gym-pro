"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { collection, getDocs, query, where } from "firebase/firestore";
import { firebase } from "@/lib/firebase";
import type { Dictionary } from "../dictionaries";
import type { Coach } from "./coach";

export function Directory({ dict }: { dict: Dictionary }) {
  const t = dict.directory;
  const { lang } = useParams<{ lang: string }>();
  const [coaches, setCoaches] = useState<(Coach & { id: string })[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    // shortcut: loads every approved coach; add search/pagination once the list is long.
    getDocs(query(collection(firebase().db, "coaches"), where("status", "==", "approved")))
      .then((snap) => setCoaches(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Coach) }))))
      .catch((err) => {
        console.error(err);
        setFailed(true);
      });
  }, []);

  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">{t.title}</h1>
      {failed ? (
        <p role="alert" className="rounded-md bg-plate-red/10 px-3 py-2 text-plate-red">
          {t.error}
        </p>
      ) : !coaches ? (
        <p className="text-steel">{dict.home.loading}</p>
      ) : coaches.length === 0 ? (
        <p className="rounded-lg border-2 border-dashed border-graphite/15 p-6 text-steel">{t.empty}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {coaches.map((c) => (
            <li key={c.id}>
              <Link
                href={`/${lang}/coach/${c.id}`}
                className="flex gap-4 rounded-lg border border-graphite/10 bg-white p-4 hover:border-plate-blue/40 focus-visible:outline-2 focus-visible:outline-plate-blue"
              >
                <Image src={c.photo} alt="" width={72} height={72} unoptimized className="size-18 shrink-0 rounded-full object-cover" />
                <div className="flex min-w-0 flex-col gap-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <p className="text-lg font-semibold">{c.displayName}</p>
                    <p className="text-sm font-semibold text-plate-blue">
                      {c.priceTND} {t.perMonth}
                    </p>
                  </div>
                  <p className="text-sm text-steel">{c.specialties.map((s) => dict.specialties[s]).join(" · ")}</p>
                  <p dir="auto" className="line-clamp-2 text-sm">
                    {c.bio}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
