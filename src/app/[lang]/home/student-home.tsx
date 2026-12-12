"use client";

import { useState } from "react";
import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { firebase } from "@/lib/firebase";
import type { Dictionary } from "../dictionaries";
import { Directory } from "./directory";
import { useCurrentRelationship } from "./relationship";
import { Training } from "./training";

export function StudentHome({ uid, dict }: { uid: string; dict: Dictionary }) {
  const t = dict.student;
  const current = useCurrentRelationship(uid);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  if (current === undefined) return <p className="text-steel">{dict.home.loading}</p>;

  const { id, data } = current ?? {};

  async function update(fields: Record<string, unknown>) {
    setBusy(true);
    setError(false);
    try {
      await updateDoc(doc(firebase().db, "relationships", id!), fields);
    } catch (err) {
      console.error(err);
      setError(true);
    }
    setBusy(false);
  }

  const alert = error && (
    <p role="alert" className="rounded-md bg-plate-red/10 px-3 py-2 text-plate-red">
      {t.actionError}
    </p>
  );

  if (data?.status === "pending") {
    return (
      <section className="flex flex-col gap-4">
        <h1 className="text-3xl font-bold tracking-tight">{t.pendingTitle}</h1>
        <p className="text-steel">{t.pendingHint.replace("{coach}", data.coachName)}</p>
        {alert}
        <button type="button" onClick={() => update({ status: "cancelled" })} disabled={busy} className="btn-secondary self-start">
          {t.cancel}
        </button>
      </section>
    );
  }

  if (data?.status === "active") {
    const leave = () => {
      if (confirm(t.leaveConfirm.replace("{coach}", data.coachName))) {
        update({ status: "ended", endedAt: serverTimestamp(), endedBy: "student" });
      }
    };
    return (
      <section className="flex flex-col gap-6">
        <p className="rounded-lg bg-plate-blue/5 px-4 py-3">
          <span className="text-steel">{t.activeTitle} : </span>
          <span className="font-semibold">{data.coachName}</span>
        </p>
        <Training uid={uid} relId={id!} coachName={data.coachName} dict={dict} />
        {alert}
        <button type="button" onClick={leave} disabled={busy} className="self-start text-sm font-semibold text-plate-red underline-offset-4 hover:underline">
          {t.leave}
        </button>
      </section>
    );
  }

  return (
    <>
      {data?.status === "declined" && (
        <div role="status" className="rounded-md bg-graphite/5 px-4 py-3">
          <p className="font-semibold">{t.declined.replace("{coach}", data.coachName)}</p>
          {data.declineReason && (
            <p dir="auto" className="mt-1 text-steel">
              {data.declineReason}
            </p>
          )}
        </div>
      )}
      <Directory dict={dict} />
    </>
  );
}
