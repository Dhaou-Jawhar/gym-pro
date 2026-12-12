"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { addDoc, collection, getDocs, onSnapshot, query, serverTimestamp, where } from "firebase/firestore";
import { firebase } from "@/lib/firebase";
import type { Dictionary } from "../dictionaries";
import type { Relationship } from "../home/relationship";
import { addDays, copyDays, emptyDays, formatDay, mondayOf, type Program, type ProgramDay } from "./program";

type Week = Program & { id: string };
const byNewest = (a: Week, b: Week) => b.weekStart.localeCompare(a.weekStart);

// Weeks list on the coach's student page, with the three ways to start a new week.
export function StudentPrograms({ relId, studentId, coachId, dict }: { relId: string; studentId: string; coachId: string; dict: Dictionary }) {
  const t = dict.program;
  const router = useRouter();
  const { lang } = useParams<{ lang: string }>();
  const [weeks, setWeeks] = useState<Week[] | null>(null);
  // Other students' weeks, loaded when the coach opens "copy from another student".
  const [others, setOthers] = useState<{ id: string; label: string; days: ProgramDay[] }[] | null>(null);
  const [copying, setCopying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  useEffect(
    () =>
      onSnapshot(
        // coachId is in the query so the rules can prove every result is this coach's.
        query(collection(firebase().db, "programs"), where("coachId", "==", coachId), where("relationshipId", "==", relId)),
        (snap) => setWeeks(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Program) })).sort(byNewest)),
      ),
    [coachId, relId],
  );

  const weekLabel = (weekStart: string) => t.weekOf.replace("{date}", formatDay(weekStart, lang, { day: "numeric", month: "long" }));

  async function create(days: ProgramDay[]) {
    if (!weeks) return;
    setBusy(true);
    setError(false);
    try {
      const weekStart = weeks[0] ? addDays(weeks[0].weekStart, 7) : mondayOf(new Date());
      const ref = await addDoc(collection(firebase().db, "programs"), {
        relationshipId: relId,
        coachId,
        studentId,
        weekStart,
        status: "draft",
        days,
        updatedAt: serverTimestamp(),
      });
      router.push(`/${lang}/program/${ref.id}`);
    } catch (err) {
      console.error(err);
      setError(true);
      setBusy(false);
    }
  }

  async function openCopy() {
    setCopying(true);
    const { db } = firebase();
    const [rels, programs] = await Promise.all([
      getDocs(query(collection(db, "relationships"), where("coachId", "==", coachId), where("status", "==", "active"))),
      getDocs(query(collection(db, "programs"), where("coachId", "==", coachId))),
    ]);
    const names = Object.fromEntries(rels.docs.map((d) => [d.id, (d.data() as Relationship).studentName]));
    setOthers(
      programs.docs
        .map((d) => ({ id: d.id, ...(d.data() as Program) }))
        .filter((p) => p.relationshipId !== relId && names[p.relationshipId])
        .sort(byNewest)
        .map((p) => ({ id: p.id, label: `${names[p.relationshipId]} · ${weekLabel(p.weekStart)}`, days: p.days })),
    );
  }

  if (!weeks) return <p className="text-steel">{dict.home.loading}</p>;

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">{t.title}</h2>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => create(emptyDays())} disabled={busy} className="btn-primary">
          {t.newWeek}
        </button>
        {weeks[0] && (
          <button type="button" onClick={() => create(copyDays(weeks[0].days))} disabled={busy} className="btn-secondary">
            {t.duplicate}
          </button>
        )}
        {!copying && (
          <button type="button" onClick={openCopy} disabled={busy} className="btn-secondary">
            {t.copyFrom}
          </button>
        )}
      </div>

      {copying &&
        (!others ? (
          <p className="text-steel">{dict.home.loading}</p>
        ) : others.length === 0 ? (
          <p className="text-steel">{t.nothingToCopy}</p>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const source = others.find((o) => o.id === new FormData(e.currentTarget).get("source"));
              if (source) create(copyDays(source.days));
            }}
            className="flex flex-wrap gap-2"
          >
            <select name="source" required defaultValue="" aria-label={t.chooseWeek} className="field flex-1">
              <option value="" disabled>
                {t.chooseWeek}
              </option>
              {others.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
            <button type="submit" disabled={busy} className="btn-secondary">
              {t.copy}
            </button>
          </form>
        ))}

      {error && (
        <p role="alert" className="rounded-md bg-plate-red/10 px-3 py-2 text-plate-red">
          {dict.studentPage.actionError}
        </p>
      )}

      {weeks.length === 0 ? (
        <p className="text-steel">{t.empty}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {weeks.map((w) => (
            <li key={w.id}>
              <Link
                href={`/${lang}/program/${w.id}`}
                className="flex items-center justify-between gap-3 rounded-lg border border-graphite/10 bg-white p-3 hover:border-plate-blue/40 focus-visible:outline-2 focus-visible:outline-plate-blue"
              >
                <span className="font-medium">{weekLabel(w.weekStart)}</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-sm font-medium ${
                    w.status === "published" ? "bg-plate-green/15 text-plate-green" : "bg-graphite/10 text-steel"
                  }`}
                >
                  {w.status === "published" ? t.published : t.draft}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
