"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { doc, getDoc } from "firebase/firestore";
import { firebase } from "@/lib/firebase";
import type { Dictionary } from "../../dictionaries";
import { useAuth } from "../../auth-provider";
import type { Coach } from "../../home/coach";
import { isOpen, useCurrentRelationship } from "../../home/relationship";

// Public page (no sign-in needed): it is also the coach's invite link.
export function CoachProfile({ dict }: { dict: Dictionary }) {
  const t = dict.coachPage;
  const { lang, uid } = useParams<{ lang: string; uid: string }>();
  // undefined = loading, null = missing or not approved (the rules refuse those reads)
  const [coach, setCoach] = useState<Coach | null | undefined>(undefined);

  useEffect(() => {
    getDoc(doc(firebase().db, "coaches", uid))
      .then((snap) => setCoach(snap.exists() ? (snap.data() as Coach) : null))
      .catch(() => setCoach(null));
  }, [uid]);

  if (coach === undefined) return <p className="pt-6 text-steel">{dict.home.loading}</p>;
  if (coach === null) return <p className="pt-6 text-steel">{t.notFound}</p>;

  return (
    <article className="flex flex-col gap-6 pt-6">
      <Link href={`/${lang}/home`} className="self-start text-sm font-medium text-plate-blue underline-offset-4 hover:underline">
        {t.back}
      </Link>

      <div className="flex items-center gap-5">
        <Image src={coach.photo} alt="" width={112} height={112} unoptimized className="size-28 rounded-full object-cover" />
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{coach.displayName}</h1>
          <p className="mt-1 text-lg font-semibold text-plate-blue">
            {coach.priceTND} {dict.directory.perMonth}
          </p>
        </div>
      </div>

      <ul className="flex flex-wrap gap-2">
        {coach.specialties.map((s) => (
          <li key={s} className="rounded-full bg-plate-blue/10 px-3 py-1 text-sm font-medium text-plate-blue">
            {dict.specialties[s]}
          </li>
        ))}
      </ul>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">{t.about}</h2>
        <p dir="auto" className="whitespace-pre-line">
          {coach.bio}
        </p>
      </section>

      <JoinAction dict={dict} lang={lang} coachId={uid} />

      {coach.socialLink && (
        <a
          href={coach.socialLink}
          target="_blank"
          rel="noopener noreferrer"
          dir="ltr"
          className="self-start truncate font-medium text-plate-blue underline underline-offset-4"
        >
          {coach.socialLink}
        </a>
      )}
    </article>
  );
}

function JoinAction({ dict, lang, coachId }: { dict: Dictionary; lang: string; coachId: string }) {
  const t = dict.coachPage;
  const auth = useAuth();
  const isStudent = auth.status === "signedIn" && auth.profile?.role === "student";
  const current = useCurrentRelationship(isStudent ? auth.user.uid : null);

  if (auth.status === "signedOut") {
    return (
      <Link
        href={`/${lang}/signup`}
        // Home sends the new student back here once they have picked their role.
        onClick={() => {
          try {
            localStorage.setItem("returnTo", `/${lang}/coach/${coachId}`);
          } catch {}
        }}
        className="btn-primary"
      >
        {t.joinSignedOut}
      </Link>
    );
  }
  if (!isStudent || current === undefined) return null;
  if (isOpen(current?.data)) {
    return <p className="rounded-md bg-graphite/5 px-4 py-3 text-steel">{current!.data.status === "pending" ? t.hasRequest : t.hasCoach}</p>;
  }
  return (
    <Link href={`/${lang}/coach/${coachId}/join`} className="btn-primary">
      {t.join}
    </Link>
  );
}
