"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { collection, getDocs, onSnapshot, query, where, type Timestamp } from "firebase/firestore";
import { firebase } from "@/lib/firebase";
import type { Dictionary } from "../dictionaries";
import { mondayOf, type DayLog, type Program } from "../program/program";
import { Avatar } from "./avatar";
import { CoachRecords } from "./coach-records";
import { isPaymentDue, type Relationship } from "./relationship";

type Row = Relationship & { id: string };
// This week's program per relationship: null = none yet.
type Week = { status: Program["status"]; planned: number; done: number } | null;

// Approved coach's home: greeting and numbers, join requests, then students with what needs attention.
export function CoachStudents({ uid, name, priceTND, dict }: { uid: string; name: string; priceTND: number; dict: Dictionary }) {
  const t = dict.coach;
  const { lang } = useParams<{ lang: string }>();
  const [rows, setRows] = useState<Row[] | null>(null);
  const weeks = useThisWeek(uid);
  const [now] = useState(Date.now); // fixed per visit, for "2 days ago"

  useEffect(
    () =>
      onSnapshot(
        query(collection(firebase().db, "relationships"), where("coachId", "==", uid), where("status", "in", ["pending", "active"])),
        (snap) => setRows(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Relationship) }))),
      ),
    [uid],
  );

  if (!rows) return <p className="text-muted">{dict.home.loading}</p>;

  const locale = lang === "ar" ? "ar-TN" : "fr-TN";
  const requests = rows.filter((r) => r.status === "pending").sort((a, b) => a.requestedAt.toMillis() - b.requestedAt.toMillis());
  const weekOf = (id: string): Week => weeks?.[id] ?? null;
  // Late payments first, then students without a published week, then the rest.
  const attention = (r: Row) => (isPaymentDue(r) ? 0 : weekOf(r.id)?.status !== "published" ? 1 : 2);
  const students = rows
    .filter((r) => r.status === "active")
    .sort((a, b) => attention(a) - attention(b) || a.studentName.localeCompare(b.studentName));
  const overdue = students.filter(isPaymentDue).length;
  const today = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" }).format(new Date());
  const shortDate = (ts: Timestamp) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(ts.toDate());
  const ago = (ts: Timestamp) =>
    new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(-Math.round((now - ts.toMillis()) / 86400000), "day");

  return (
    <>
      <div>
        <p className="eyebrow">{today}</p>
        <h1 dir="auto" className="title text-3xl">
          {t.greeting.replace("{name}", name.split(" ")[0])}
        </h1>
      </div>

      <dl className="grid grid-cols-2 gap-2">
        <Stat label={t.statActive} value={students.length} />
        <Stat label={t.statRequests} value={requests.length} tone={requests.length ? "text-plate-yellow" : undefined} />
        <Stat label={t.statOverdue} value={overdue} tone={overdue ? "text-plate-red" : undefined} />
        <Stat label={t.statRevenue} value={students.length * priceTND} unit="TND" />
      </dl>

      <CoachRecords uid={uid} students={students} dict={dict} />

      {requests.length > 0 && (
        <section className="flex flex-col gap-2">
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
                    <p dir="auto" className="truncate font-semibold">
                      {r.studentName}
                    </p>
                    <p className="text-sm text-muted">
                      {dict.intake.goalOptions[r.intake.goal]} · {ago(r.requestedAt)}
                    </p>
                  </div>
                  <span className="chip shrink-0 bg-plate-yellow/15 text-plate-yellow">{t.review}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">{t.studentsTitle}</h2>
        {students.length === 0 ? (
          <p className="rounded-xl border-2 border-dashed border-fg/15 p-6 text-muted">{t.studentsEmpty}</p>
        ) : (
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {students.map((r) => {
              const due = isPaymentDue(r);
              const week = weekOf(r.id);
              return (
                <li key={r.id}>
                  <Link
                    href={`/${lang}/student/${r.id}`}
                    className="surface flex flex-col gap-3 p-3 transition hover:border-brand/40 focus-visible:outline-2 focus-visible:outline-brand"
                  >
                    <div className="flex items-center gap-3">
                      <Avatar name={r.studentName} photo={r.studentPhotoURL} size={48} />
                      <div className="min-w-0 flex-1">
                        <p dir="auto" className="truncate font-semibold">
                          {r.studentName}
                        </p>
                        <p className={`truncate text-sm font-medium ${due ? "text-plate-red" : "text-plate-green"}`}>
                          {"● "}
                          {due ? t.paymentDue : r.paidUntil ? t.paidUntilShort.replace("{date}", shortDate(r.paidUntil)) : t.paymentOk}
                        </p>
                      </div>
                      <span aria-hidden className="text-muted rtl:rotate-180">›</span>
                    </div>
                    <WeekLine week={weeks === undefined ? undefined : week} t={t} />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}

function Stat({ label, value, unit, tone }: { label: string; value: number; unit?: string; tone?: string }) {
  return (
    <div className="surface flex flex-col gap-1 p-3">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className={`figure text-2xl ${tone ?? ""}`} dir="ltr">
        {value} {unit && <span className="text-sm font-medium text-muted">{unit}</span>}
      </dd>
    </div>
  );
}

// This week at a glance: one segment per training day, filled when done.
function WeekLine({ week, t }: { week: Week | undefined; t: Dictionary["coach"] }) {
  if (week === undefined) return <div className="h-5" />;
  if (!week || week.status === "draft") {
    return (
      <p className="flex items-center gap-2 border-t border-white/10 pt-2 text-sm text-plate-yellow">
        <span aria-hidden className="size-1.5 rounded-full bg-plate-yellow" />
        {week ? t.weekDraft : t.weekNone}
      </p>
    );
  }
  if (week.planned === 0) return <p className="border-t border-white/10 pt-2 text-sm text-muted">{t.weekRest}</p>;
  return (
    <div className="flex items-center gap-3 border-t border-white/10 pt-2">
      <div aria-hidden className="flex flex-1 gap-1">
        {Array.from({ length: week.planned }, (_, i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full ${i < week.done ? "bg-brand shadow-[0_0_8px_rgb(16_185_129/0.6)]" : "bg-white/10"}`} />
        ))}
      </div>
      <span className="shrink-0 text-sm text-muted">
        {t.weekSessions.replace("{done}", String(week.done)).replace("{planned}", String(week.planned))}
      </span>
    </div>
  );
}

// This week's programs of all the coach's students, with sessions done. undefined = loading.
function useThisWeek(coachId: string) {
  const [weeks, setWeeks] = useState<Record<string, Week> | undefined>(undefined);

  useEffect(() => {
    const { db } = firebase();
    return onSnapshot(
      query(collection(db, "programs"), where("coachId", "==", coachId), where("weekStart", "==", mondayOf(new Date()))),
      async (snap) => {
        const entries = await Promise.all(
          snap.docs.map(async (d) => {
            const p = d.data() as Program;
            const trainingDays = p.days.flatMap((day, i) => (day.exercises.length ? [i] : []));
            // Students can only log published weeks, so drafts have no logs to read.
            // shortcut: logs are read when the week changes, not live; listen to them if coaches want live ticks.
            const logs = p.status === "published" ? await getDocs(collection(db, "programs", d.id, "logs")) : null;
            const completed = new Set(logs?.docs.filter((l) => (l.data() as DayLog).completed).map((l) => Number(l.id)));
            return [p.relationshipId, { status: p.status, planned: trainingDays.length, done: trainingDays.filter((i) => completed.has(i)).length }] as const;
          }),
        );
        setWeeks(Object.fromEntries(entries));
      },
      (err) => {
        console.error(err);
        setWeeks({});
      },
    );
  }, [coachId]);

  return weeks;
}
