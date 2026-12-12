"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { firebase } from "@/lib/firebase";
import type { Dictionary } from "../dictionaries";
import { Avatar } from "./avatar";
import { isPaymentDue, type Relationship } from "./relationship";

type Row = Relationship & { id: string };

// Approved coach's home: join requests first, then current students.
export function CoachStudents({ uid, dict }: { uid: string; dict: Dictionary }) {
  const t = dict.coach;
  const { lang } = useParams<{ lang: string }>();
  const [rows, setRows] = useState<Row[] | null>(null);

  useEffect(
    () =>
      onSnapshot(
        query(collection(firebase().db, "relationships"), where("coachId", "==", uid), where("status", "in", ["pending", "active"])),
        (snap) => setRows(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Relationship) }))),
      ),
    [uid],
  );

  if (!rows) return <p className="text-muted">{dict.home.loading}</p>;

  const requests = rows.filter((r) => r.status === "pending");
  const students = rows.filter((r) => r.status === "active");
  const card = "flex items-center gap-3 surface p-3 ring-1 ring-fg/10 hover:ring-brand/40 focus-visible:outline-2 focus-visible:outline-brand";

  return (
    <>
      <div>
        <p className="eyebrow">
          {t.countsLabel.replace("{students}", String(students.length)).replace("{requests}", String(requests.length))}
        </p>
        <h1 className="title text-3xl">{t.studentsTitle}</h1>
      </div>

      {requests.length > 0 && (
        <div className="flex flex-col gap-2">
          <h2 className="flex items-center gap-2 font-semibold">
            {t.requestsTitle} <span className="chip bg-plate-yellow text-night">{requests.length}</span>
          </h2>
          {/* Pending = plate yellow, same meaning everywhere in the app. */}
          <ul className="list overflow-hidden border-s-4 border-plate-yellow">
            {requests.map((r) => (
              <li key={r.id}>
                <Link href={`/${lang}/student/${r.id}`} className="flex items-center gap-3 p-3 hover:bg-fg/5 focus-visible:outline-2 focus-visible:outline-brand">
                  <Avatar name={r.studentName} photo={r.studentPhotoURL} size={44} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{r.studentName}</p>
                    <p className="text-sm text-muted">{dict.intake.goalOptions[r.intake.goal]}</p>
                  </div>
                  <span aria-hidden className="text-muted rtl:rotate-180">›</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-col gap-3">
        {students.length === 0 ? (
          <p className="rounded-xl border-2 border-dashed border-fg/15 p-6 text-muted">{t.studentsEmpty}</p>
        ) : (
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {students.map((r) => {
              const due = isPaymentDue(r);
              return (
                <li key={r.id}>
                  <Link href={`/${lang}/student/${r.id}`} className={card}>
                    <Avatar name={r.studentName} photo={r.studentPhotoURL} size={56} />
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{r.studentName}</p>
                      <p className={`text-sm font-medium ${due ? "text-plate-red" : "text-plate-green"}`}>
                        {due ? `● ${t.paymentDue}` : `● ${t.paymentOk}`}
                      </p>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}
