"use client";

import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { firebase } from "@/lib/firebase";
import type { Dictionary } from "../dictionaries";
import type { Coach } from "./coach";
import { CoachProfileForm } from "./coach-profile-form";

export function CoachHome({ uid, defaultName, dict }: { uid: string; defaultName: string; dict: Dictionary }) {
  const t = dict.coach;
  // undefined = still loading, null = no profile submitted yet
  const [coach, setCoach] = useState<Coach | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);

  useEffect(
    () => onSnapshot(doc(firebase().db, "coaches", uid), (snap) => setCoach(snap.exists() ? (snap.data() as Coach) : null)),
    [uid],
  );

  if (coach === undefined) return <p className="text-steel">{dict.home.loading}</p>;

  if (!coach || coach.status === "rejected" || editing) {
    return <CoachProfileForm uid={uid} coach={coach} defaultName={defaultName} dict={dict} onSubmitted={() => setEditing(false)} />;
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

  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold tracking-tight">{t.studentsTitle}</h1>
      <p className="rounded-lg border-2 border-dashed border-graphite/15 p-6 text-steel">{t.studentsEmpty}</p>
    </section>
  );
}
