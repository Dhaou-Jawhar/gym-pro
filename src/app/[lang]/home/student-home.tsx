"use client";

import { useState } from "react";
import { doc, updateDoc } from "firebase/firestore";
import { firebase } from "@/lib/firebase";
import type { Dictionary } from "../dictionaries";
import { Directory } from "./directory";
import { useCurrentRelationship } from "./relationship";

export function StudentHome({ uid, dict }: { uid: string; dict: Dictionary }) {
  const t = dict.student;
  const current = useCurrentRelationship(uid);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  if (current === undefined) return <p className="text-steel">{dict.home.loading}</p>;

  if (current?.data.status === "pending") {
    const { id, data } = current;
    async function cancel() {
      setBusy(true);
      setError(false);
      try {
        await updateDoc(doc(firebase().db, "relationships", id), { status: "cancelled" });
      } catch (err) {
        console.error(err);
        setError(true);
      }
      setBusy(false);
    }

    return (
      <section className="flex flex-col gap-4">
        <h1 className="text-3xl font-bold tracking-tight">{t.pendingTitle}</h1>
        <p className="text-steel">{t.pendingHint.replace("{coach}", data.coachName)}</p>
        {error && (
          <p role="alert" className="rounded-md bg-plate-red/10 px-3 py-2 text-plate-red">
            {t.cancelError}
          </p>
        )}
        <button type="button" onClick={cancel} disabled={busy} className="btn-secondary self-start">
          {t.cancel}
        </button>
      </section>
    );
  }

  if (current?.data.status === "active") {
    // Part 8 replaces this with today's workout.
    return (
      <section className="flex flex-col gap-4">
        <h1 className="text-3xl font-bold tracking-tight">{t.activeTitle}</h1>
        <p className="text-steel">{t.activeHint.replace("{coach}", current.data.coachName)}</p>
      </section>
    );
  }

  return <Directory dict={dict} />;
}
