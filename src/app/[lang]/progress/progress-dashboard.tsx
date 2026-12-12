"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useParams } from "next/navigation";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { firebase } from "@/lib/firebase";
import type { Dictionary } from "../dictionaries";
import type { BodyMetric } from "../home/relationship";
import { formatDay } from "../program/program";
import { LineChart, WeekBars } from "./charts";
import { useBodyMetrics, useTraining } from "./progress-data";

const METRICS = [
  ["weight", "weightKg", "kg"],
  ["bodyFat", "bodyFatPct", "%"],
  ["muscle", "skeletalMuscleKg", "kg"],
] as const;

const num = (n: number) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(n);

// Charts of one student's training and body. `coach` limits training to that coach's weeks;
// `heightCm` (student only) enables adding a measurement, null when no intake gave a height.
export function ProgressDashboard({
  studentId,
  dict,
  coach,
  heightCm,
}: {
  studentId: string;
  dict: Dictionary;
  coach?: { coachId: string; relId: string };
  heightCm?: number | null;
}) {
  const t = dict.progress;
  const kg = dict.training.kg;
  const unit = (u: string) => (u === "kg" ? kg : u);
  const { lang } = useParams<{ lang: string }>();
  const training = useTraining(studentId, coach);
  const metrics = useBodyMetrics(studentId);
  const [liftId, setLiftId] = useState<string | null>(null);
  const [metricKey, setMetricKey] = useState<(typeof METRICS)[number][0]>("weight");

  if (training === undefined || metrics === undefined) return <p className="text-muted">{dict.home.loading}</p>;
  if (training === null || metrics === null) return <p className="text-plate-red">{t.error}</p>;

  const short = (iso: string) => formatDay(iso, lang, { day: "numeric", month: "short" });
  const chartLabel = (name: string, from: string, to: string) => t.chartLabel.replace("{name}", name).replace("{from}", from).replace("{to}", to);

  const tracked = training.weeks.filter((w) => w.planned > 0);
  const done = tracked.reduce((s, w) => s + w.done, 0);
  const planned = tracked.reduce((s, w) => s + w.planned, 0);
  const recent = tracked.slice(-8); // shortcut: last 8 weeks only; add a range filter if students want more
  const lift = training.lifts.find((l) => l.exerciseId === liftId) ?? training.lifts[0];
  const weightDelta = metrics.length > 1 ? metrics.at(-1)!.weightKg - metrics[0].weightKg : null;
  const metric = METRICS.find(([k]) => k === metricKey)!;
  const metricDate = (m: BodyMetric) =>
    new Intl.DateTimeFormat(lang === "ar" ? "ar-TN" : "fr-TN", { day: "numeric", month: "short" }).format(m.date.toDate());

  return (
    <div className="flex flex-col gap-8">
      <dl className="grid grid-cols-3 gap-2">
        <Stat label={t.sessions} value={String(done)} />
        <Stat label={t.adherence} value={planned ? `${Math.round((done / planned) * 100)}%` : "–"} />
        <Stat label={t.weightChange} value={weightDelta === null ? "–" : `${weightDelta > 0 ? "+" : weightDelta < 0 ? "−" : ""}${num(Math.abs(weightDelta))} ${kg}`} />
      </dl>

      <Section title={t.consistency} hint={t.consistencyHint}>
        {recent.length ? (
          <WeekBars
            points={recent.map((w) => ({ label: short(w.weekStart), value: w.done, max: w.planned }))}
            format={(p) => t.sessionsOf.replace("{done}", String(p.value)).replace("{planned}", String(p.max))}
            label={chartLabel(t.consistency, short(recent[0].weekStart), short(recent.at(-1)!.weekStart))}
            tableCaption={t.showData}
          />
        ) : (
          <Empty>{t.noTraining}</Empty>
        )}
      </Section>

      <Section title={t.strength} hint={t.strengthHint}>
        {lift ? (
          <>
            <select value={lift.exerciseId} onChange={(e) => setLiftId(e.target.value)} aria-label={t.chooseExercise} className="field py-2 text-sm" dir="auto">
              {training.lifts.map((l) => (
                <option key={l.exerciseId} value={l.exerciseId}>
                  {l.name}
                </option>
              ))}
            </select>
            <LineChart
              points={lift.points.map((p) => ({ x: Date.parse(p.weekStart), label: short(p.weekStart), value: p.kg }))}
              unit={kg}
              label={chartLabel(lift.name, `${num(lift.points[0].kg)} ${kg}`, `${num(lift.points.at(-1)!.kg)} ${kg}`)}
              tableCaption={t.showData}
            />
          </>
        ) : (
          <Empty>{t.noLifts}</Empty>
        )}
      </Section>

      <Section title={t.body}>
        {metrics.length ? (
          <>
            {/* The tiles pick the metric: one chart, one axis. */}
            <div className="grid grid-cols-3 gap-2">
              {METRICS.map(([k, field, u]) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={k === metricKey}
                  onClick={() => setMetricKey(k)}
                  className={`rounded-xl border px-3 py-2 text-start transition focus-visible:outline-2 focus-visible:outline-brand ${
                    k === metricKey ? "border-brand/50 bg-brand/10" : "border-white/10 bg-white/5 hover:bg-white/10"
                  }`}
                >
                  <span className="block text-xs text-muted">{t[k]}</span>
                  <span className="figure block whitespace-nowrap">
                    {num(metrics.at(-1)![field])} {unit(u)}
                  </span>
                </button>
              ))}
            </div>
            <LineChart
              points={metrics.map((m) => ({ x: m.date.toMillis(), label: metricDate(m), value: m[metric[1]] }))}
              unit={unit(metric[2])}
              label={chartLabel(t[metric[0]], `${num(metrics[0][metric[1]])} ${unit(metric[2])}`, `${num(metrics.at(-1)![metric[1]])} ${unit(metric[2])}`)}
              tableCaption={t.showData}
            />
          </>
        ) : (
          <Empty>{t.noMetrics}</Empty>
        )}
        {heightCm !== undefined && <AddMeasurement studentId={studentId} heightCm={heightCm} t={t} it={dict.intake} />}
      </Section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="surface flex flex-col gap-1 p-3">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="figure text-lg whitespace-nowrap" dir="ltr">
        {value}
      </dd>
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="surface flex flex-col gap-3 p-4">
      <div>
        <h2 className="title text-lg">{title}</h2>
        {hint && <p className="text-sm text-muted">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border-2 border-dashed border-fg/15 p-4 text-sm text-muted">{children}</p>;
}

function AddMeasurement({ studentId, heightCm, t, it }: { studentId: string; heightCm: number | null; t: Dictionary["progress"]; it: Dictionary["intake"] }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const n = (name: string) => Number(form.get(name));
    const weightKg = n("weightKg");
    const height = heightCm ?? n("heightCm");
    setBusy(true);
    setError(false);
    try {
      await addDoc(collection(firebase().db, "students", studentId, "bodyMetrics"), {
        date: serverTimestamp(),
        weightKg,
        bodyFatPct: n("bodyFatPct"),
        skeletalMuscleKg: n("skeletalMuscleKg"),
        bmi: Math.round((weightKg / (height / 100) ** 2) * 10) / 10,
        printout: "",
      });
      setOpen(false);
    } catch (err) {
      console.error(err);
      setError(true);
    }
    setBusy(false);
  }

  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn-secondary self-start">
        {t.addMeasurement}
      </button>
    );

  const field = (name: string, label: string, max: number) => (
    <label className="flex flex-col gap-1.5 text-sm font-medium">
      {label}
      <input name={name} type="number" inputMode="decimal" required min={0.1} max={max} step={0.1} className="field" />
    </label>
  );

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3 border-t border-white/10 pt-4">
      <p className="text-sm text-muted">{t.addHint}</p>
      <div className="grid grid-cols-2 gap-3">
        {field("weightKg", it.weight, 400)}
        {field("bodyFatPct", it.bodyFat, 80)}
        {field("skeletalMuscleKg", it.muscle, 150)}
        {heightCm === null && field("heightCm", it.height, 250)}
      </div>
      {error && (
        <p role="alert" className="rounded-md bg-plate-red/10 px-3 py-2 text-sm text-plate-red">
          {t.saveError}
        </p>
      )}
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className="btn-primary">
          {t.save}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="btn-secondary">
          {t.cancel}
        </button>
      </div>
    </form>
  );
}
