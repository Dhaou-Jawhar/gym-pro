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

  if (coach === undefined || details === undefined) return <p className="text-steel">{dict.home.loading}</p>;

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
        <h1 className="text-3xl font-bold tracking-tight">{t.pendingTitle}</h1>
        <p className="text-steel">{t.pendingHint}</p>
        <button type="button" onClick={() => setEditing(true)} className="btn-secondary self-start">
          {t.edit}
        </button>
      </section>
    );
  }

  if (coach.status === "suspended") {
    return (
      <section className="flex flex-col gap-4">
        <h1 className="text-3xl font-bold tracking-tight">{t.suspendedTitle}</h1>
        <p className="text-steel">{t.suspendedHint}</p>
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
      <div className="flex flex-col gap-3 rounded-lg bg-plate-blue/5 p-4">
        <h2 className="font-semibold">{t.inviteTitle}</h2>
        <p className="text-sm text-steel">{t.inviteHint}</p>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={copyInvite} className="btn-primary">
            {copied ? t.inviteCopied : t.inviteCopy}
          </button>
          <Link href={`/${lang}/coach/${uid}`} className="font-semibold text-plate-blue underline-offset-4 hover:underline">
            {t.viewProfile}
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Link href={`/${lang}/exercises`} className="btn-secondary">
          {dict.exercises.title}
        </Link>
        <button type="button" onClick={() => setEditing(true)} className="btn-secondary">
          {t.edit}
        </button>
      </div>

      <CoachStudents uid={uid} dict={dict} />
    </section>
  );
}
