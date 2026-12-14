"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { collection, getDocs, query, where } from "firebase/firestore";
import { firebase } from "@/lib/firebase";
import type { Dictionary } from "../dictionaries";
import { addDays, formatDay, type DayLog, type Program } from "../program/program";
import { findRecords, type PersonalRecord } from "../progress/progress-data";
import { Avatar } from "./avatar";
import type { Relationship } from "./relationship";

type Student = Relationship & { id: string };

// Personal records the coach's active students set in the last 7 days, newest first.
export function CoachRecords({ uid, students, dict }: { uid: string; students: Student[]; dict: Dictionary }) {
  const t = dict.coach;
  const { lang } = useParams<{ lang: string }>();
  const [records, setRecords] = useState<PersonalRecord[]>([]);

  useEffect(() => {
    const { db } = firebase();
    const since = addDays(new Date().toISOString().slice(0, 10), -7);
    // shortcut: reads every published week's logs once per visit; store records on save if coaches get many students.
    getDocs(query(collection(db, "programs"), where("coachId", "==", uid), where("status", "==", "published")))
      .then(async (snap) => {
        const programs = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Program) })).sort((a, b) => a.weekStart.localeCompare(b.weekStart));
        const logs = await Promise.all(
          programs.map((p) => getDocs(collection(db, "programs", p.id, "logs")).then((s) => Object.fromEntries(s.docs.map((d) => [d.id, d.data() as DayLog])))),
        );
        setRecords(findRecords(programs, logs).filter((r) => r.date >= since).reverse());
      })
      .catch((err) => console.error(err));
  }, [uid]);

  const byStudent = new Map(students.map((s) => [s.studentId, s]));
  const shown = records.filter((r) => byStudent.has(r.studentId));
  if (shown.length === 0) return null;

  const kg = (n: number) => `${n} ${dict.training.kg}`;
  return (
    <section className="flex flex-col gap-2">
      <h2 className="flex items-center gap-2 font-semibold">
        🏆 {t.recordsTitle} <span className="chip bg-plate-yellow text-night">{shown.length}</span>
      </h2>
      <p className="-mt-1 text-sm text-muted">{t.recordsHint}</p>
      <ul className="list overflow-hidden border-s-4 border-plate-yellow">
        {shown.map((r) => {
          const s = byStudent.get(r.studentId)!;
          return (
            <li key={`${r.studentId}-${r.exerciseId}-${r.date}`}>
              <Link href={`/${lang}/student/${s.id}`} className="flex items-center gap-3 p-3 hover:bg-fg/5 focus-visible:outline-2 focus-visible:outline-brand">
                <Avatar name={s.studentName} photo={s.studentPhotoURL} size={40} />
                <div className="min-w-0 flex-1">
                  <p dir="auto" className="truncate font-semibold">
                    {s.studentName}
                  </p>
                  <p dir="auto" className="truncate text-sm text-muted">
                    {r.name} · {formatDay(r.date, lang, { weekday: "short", day: "numeric", month: "short" })}
                  </p>
                </div>
                <div className="shrink-0 text-end" dir="ltr">
                  <p className="figure">{kg(r.kg)}</p>
                  <p className="text-xs font-medium text-plate-green">{t.recordGain.replace("{weight}", kg(+(r.kg - r.previousKg).toFixed(2)))}</p>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
