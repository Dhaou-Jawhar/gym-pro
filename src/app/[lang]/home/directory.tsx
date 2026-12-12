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
      <div>
        {coaches && coaches.length > 0 && <p className="eyebrow">{t.countLabel.replace("{n}", String(coaches.length))}</p>}
        <h1 className="title text-3xl">{t.title}</h1>
      </div>
      {failed ? (
        <p role="alert" className="rounded-md bg-plate-red/10 px-3 py-2 text-plate-red">
          {t.error}
        </p>
      ) : !coaches ? (
        <p className="text-muted">{dict.home.loading}</p>
      ) : coaches.length === 0 ? (
        <p className="rounded-xl border-2 border-dashed border-fg/15 p-6 text-muted">{t.empty}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {coaches.map((c) => (
            <li key={c.id}>
              <Link
                href={`/${lang}/coach/${c.id}`}
                className="flex gap-4 surface p-4 ring-1 ring-fg/10 hover:ring-brand/40 focus-visible:outline-2 focus-visible:outline-brand"
              >
                <Image src={c.photo} alt="" width={72} height={72} unoptimized className="size-18 shrink-0 rounded-full object-cover" />
                <div className="flex min-w-0 flex-col gap-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <p className="text-lg font-semibold">{c.displayName}</p>
                    <p className="text-sm text-brand">
                      <span className="figure text-base">{c.priceTND}</span> {t.perMonth}
                    </p>
                  </div>
                  <p className="text-sm text-muted">{c.specialties.map((s) => dict.specialties[s]).join(" · ")}</p>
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
