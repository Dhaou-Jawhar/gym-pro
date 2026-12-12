import { useEffect, useState } from "react";
import { collection, getDocs, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { firebase } from "@/lib/firebase";
import type { BodyMetric } from "../home/relationship";
import type { DayLog, Program } from "../program/program";

export type WeekStat = { id: string; weekStart: string; planned: number; done: number };
export type Lift = { exerciseId: string; name: string; points: { weekStart: string; kg: number }[] };
export type Training = { weeks: WeekStat[]; lifts: Lift[] };

// Body measurements, live so a new one shows up at once. null = refused or failed.
export function useBodyMetrics(studentId: string) {
  const [metrics, setMetrics] = useState<BodyMetric[] | null | undefined>(undefined);
  useEffect(
    () =>
      onSnapshot(
        query(collection(firebase().db, "students", studentId, "bodyMetrics"), orderBy("date")),
        // Skip the local echo of a new measurement until the server sets its date.
        (snap) => setMetrics(snap.docs.map((d) => d.data() as BodyMetric).filter((m) => m.date)),
        (err) => {
          console.error(err);
          setMetrics(null);
        },
      ),
    [studentId],
  );
  return metrics;
}

// Published weeks and their logs: the student sees all their history, a coach only their own weeks.
// shortcut: reads every week's logs once; cap to the last N weeks if histories get long.
export function useTraining(studentId: string, coach?: { coachId: string; relId: string }) {
  const coachId = coach?.coachId;
  const relId = coach?.relId;
  const [training, setTraining] = useState<Training | null | undefined>(undefined);

  useEffect(() => {
    const { db } = firebase();
    const scope = coachId ? [where("coachId", "==", coachId), where("relationshipId", "==", relId)] : [where("studentId", "==", studentId)];
    getDocs(query(collection(db, "programs"), ...scope, where("status", "==", "published")))
      .then(async (snap) => {
        const programs = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Program) })).sort((a, b) => a.weekStart.localeCompare(b.weekStart));
        const logs = await Promise.all(
          programs.map((p) => getDocs(collection(db, "programs", p.id, "logs")).then((s) => Object.fromEntries(s.docs.map((d) => [d.id, d.data() as DayLog])))),
        );
        setTraining(summarize(programs, logs));
      })
      .catch((err) => {
        console.error(err);
        setTraining(null);
      });
  }, [studentId, coachId, relId]);

  return training;
}

// Sessions done per week, and the heaviest completed set per exercise per week.
export function summarize(programs: (Program & { id: string })[], logs: Record<string, DayLog>[]): Training {
  const lifts = new Map<string, Lift>();
  const weeks = programs.map((p, i) => {
    p.days.forEach((day, di) =>
      day.exercises.forEach((ex) => {
        const kgs = ex.sets.map((s) => logs[i][di]?.sets[s.key]).flatMap((l) => (l?.done && l.weightKg ? [l.weightKg] : []));
        if (!kgs.length) return;
        const lift = lifts.get(ex.exerciseId) ?? { exerciseId: ex.exerciseId, name: ex.name, points: [] };
        lift.name = ex.name; // latest name wins
        const best = Math.max(...kgs);
        const last = lift.points.at(-1);
        if (last?.weekStart === p.weekStart) last.kg = Math.max(last.kg, best);
        else lift.points.push({ weekStart: p.weekStart, kg: best });
        lifts.set(ex.exerciseId, lift);
      }),
    );
    return {
      id: p.id,
      weekStart: p.weekStart,
      planned: p.days.filter((d) => d.exercises.length > 0).length,
      done: p.days.filter((d, di) => d.exercises.length > 0 && logs[i][di]?.completed).length,
    };
  });
  // Most-tracked exercises first.
  return { weeks, lifts: [...lifts.values()].sort((a, b) => b.points.length - a.points.length) };
}
