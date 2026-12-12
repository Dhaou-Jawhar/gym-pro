"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { doc, onSnapshot } from "firebase/firestore";
import { firebase } from "@/lib/firebase";
import type { Dictionary } from "../dictionaries";
import type { Coach, CoachPrivate } from "./coach";
import { CoachProfileForm } from "./coach-profile-form";
import { CoachStudents } from "./coach-students";

export function CoachHome({ uid, defaultName, dict }: { uid: string; defaultName: string; dict: Dictionary }) {
  const t = dict.coach;
  const { lang } = useParams<{ lang: string }>();
  // undefined = still loading, null = nothing submitted yet
  const [coach, setCoach] = useState<Coach | null | undefined>(undefined);
  const [details, setDetails] = useState<CoachPrivate | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const { db } = firebase();
    const stopCoach = onSnapshot(doc(db, "coaches", uid), (s) => setCoach(s.exists() ? (s.data() as Coach) : null));
    const stopDetails = onSnapshot(doc(db, "coachPrivate", uid), (s) => setDetails(s.exists() ? (s.data() as CoachPrivate) : null));
    return () => {
      stopCoach();
      stopDetails();
    };
  }, [uid]);

  if (coach === undefined || details === undefined) return <p className="text-muted">{dict.home.loading}</p>;

  if (!coach || coach.status === "rejected" || editing) {
    return (
      <CoachProfileForm
        uid={uid}
        coach={coach}
        details={details}
        defaultName={defaultName}
        dict={dict}
        onSubmitted={() => setEditing(false)}
        onCancel={editing ? () => setEditing(false) : undefined}
      />
    );
  }

  if (coach.status === "pending") {
    return (
      <section className="flex flex-col gap-4">
        <h1 className="text-3xl title">{t.pendingTitle}</h1>
        <p className="text-muted">{t.pendingHint}</p>
        <button type="button" onClick={() => setEditing(true)} className="btn-secondary self-start">
          {t.edit}
        </button>
      </section>
    );
  }

  if (coach.status === "suspended") {
    return (
      <section className="flex flex-col gap-4">
        <h1 className="text-3xl title">{t.suspendedTitle}</h1>
        <p className="text-muted">{t.suspendedHint}</p>
      </section>
    );
  }

  async function copyInvite() {
    // No language in the link: it opens in each student's own language.
    await navigator.clipboard.writeText(`${location.origin}/coach/${uid}`);
    setCopied(true);
  }

  return (
    <section className="flex flex-col gap-6">
      <CoachStudents uid={uid} name={coach.displayName} priceTND={coach.priceTND} dict={dict} />

      {/* Secondary: sharing and editing the coach's own profile. */}
      <div className="surface mt-2 flex flex-col gap-3 p-4">
        <div>
          <h2 className="font-semibold">{t.inviteTitle}</h2>
          <p className="text-sm text-muted">{t.inviteHint}</p>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-black/40 p-1.5 ps-3">
          <span dir="ltr" className="min-w-0 flex-1 truncate font-mono text-sm text-brand-light">
            {location.host}/coach/{uid}
          </span>
          <button type="button" onClick={copyInvite} className={`btn shrink-0 px-3 py-1.5 text-sm ${copied ? "bg-brand/15 text-brand-light" : "btn-primary"}`}>
            {copied ? t.inviteCopied : t.inviteCopy}
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Link href={`/${lang}/coach/${uid}`} className="link text-sm">
            {t.viewProfile}
          </Link>
          <button type="button" onClick={() => setEditing(true)} className="link text-sm">
            {t.edit}
          </button>
        </div>
      </div>
    </section>
  );
}
