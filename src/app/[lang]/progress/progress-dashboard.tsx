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

// Period filter: months back from today, 0 = all history.
const RANGES = [
  ["1m", 1],
  ["3m", 3],
  ["6m", 6],
  ["all", 0],
] as const;

const num = (n: number) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(n);
// "▲ +1,2 kg": direction in shape and sign, so it never relies on color.
const change = (d: number, u?: string) => {
  const r = Math.round(d * 10) / 10;
  return `${r > 0 ? "▲ +" : r < 0 ? "▼ −" : "= "}${num(Math.abs(r))}${u ? ` ${u}` : ""}`;
};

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
  const [range, setRange] = useState<(typeof RANGES)[number][0]>("all");
  const [now] = useState(Date.now);

  if (training === undefined || metrics === undefined) return <p className="text-muted">{dict.home.loading}</p>;
  if (training === null || metrics === null) return <p className="text-plate-red">{t.error}</p>;

  const short = (iso: string) => formatDay(iso, lang, { day: "numeric", month: "short" });
  const chartLabel = (name: string, from: string, to: string) => t.chartLabel.replace("{name}", name).replace("{from}", from).replace("{to}", to);
  const months = RANGES.find(([k]) => k === range)![1];
  const cutoff = months ? now - months * 30.44 * 86400000 : 0;
  const inRange = (iso: string) => Date.parse(iso) >= cutoff;

  const tracked = training.weeks.filter((w) => w.planned > 0 && inRange(w.weekStart));
  const done = tracked.reduce((s, w) => s + w.done, 0);
  const planned = tracked.reduce((s, w) => s + w.planned, 0);
  const lifts = training.lifts.map((l) => ({ ...l, points: l.points.filter((p) => inRange(p.weekStart)) })).filter((l) => l.points.length);
  const lift = lifts.find((l) => l.exerciseId === liftId) ?? lifts[0];
  const body = metrics.filter((m) => m.date.toMillis() >= cutoff);
  const weightDelta = body.length > 1 ? body.at(-1)!.weightKg - body[0].weightKg : null;
  const metric = METRICS.find(([k]) => k === metricKey)!;
  const metricDate = (m: BodyMetric) =>
    new Intl.DateTimeFormat(lang === "ar" ? "ar-TN" : "fr-TN", { day: "numeric", month: "short" }).format(m.date.toDate());
  // Empty because of the filter, or because nothing was ever recorded.
  const empty = (any: boolean, text: string) => <Empty>{any ? t.noDataRange : text}</Empty>;

  return (
    <div className="flex flex-col gap-6">
      {/* One filter for every chart, above them. */}
      <div role="group" aria-label={t.range} className="grid grid-cols-4 gap-1 rounded-xl border border-white/10 bg-white/5 p-1">
        {RANGES.map(([k]) => (
          <button
            key={k}
            type="button"
            aria-pressed={k === range}
            onClick={() => setRange(k)}
            className={`rounded-lg px-2 py-1.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-brand ${
              k === range ? "bg-brand text-night" : "text-muted hover:text-fg"
            }`}
          >
            {t.ranges[k]}
          </button>
        ))}
      </div>

      <dl className="grid grid-cols-3 gap-2">
        <Stat label={t.sessions} value={String(done)} />
        <Stat label={t.adherence} value={planned ? `${Math.round((done / planned) * 100)}%` : "–"} />
        <Stat label={t.weightChange} value={weightDelta === null ? "–" : `${weightDelta > 0 ? "+" : weightDelta < 0 ? "−" : ""}${num(Math.abs(weightDelta))} ${kg}`} />
      </dl>

      <Section title={t.consistency} hint={t.consistencyHint}>
        {tracked.length ? (
          <>
            <Headline
              value={`${Math.round((done / planned) * 100)}`}
              unit="%"
              note={t.sessionsOf.replace("{done}", String(done)).replace("{planned}", String(planned))}
            />
            <WeekBars
              points={tracked.map((w) => ({ label: short(w.weekStart), value: w.done, max: w.planned }))}
              format={(p) => t.sessionsOf.replace("{done}", String(p.value)).replace("{planned}", String(p.max))}
              label={chartLabel(t.consistency, short(tracked[0].weekStart), short(tracked.at(-1)!.weekStart))}
              tableCaption={t.showData}
            />
          </>
        ) : (
          empty(training.weeks.some((w) => w.planned > 0), t.noTraining)
        )}
      </Section>

      <Section title={t.strength} hint={t.strengthHint}>
        {lift ? (
          <>
            <select value={lift.exerciseId} onChange={(e) => setLiftId(e.target.value)} aria-label={t.chooseExercise} className="field py-2 text-sm" dir="auto">
              {lifts.map((l) => (
                <option key={l.exerciseId} value={l.exerciseId}>
                  {l.name}
                </option>
              ))}
            </select>
            <Headline
              value={num(lift.points.at(-1)!.kg)}
              unit={kg}
              delta={lift.points.length > 1 ? change(lift.points.at(-1)!.kg - lift.points[0].kg, kg) : undefined}
              note={t.bestValue.replace("{value}", `${num(Math.max(...lift.points.map((p) => p.kg)))} ${kg}`)}
            />
            <LineChart
              points={lift.points.map((p) => ({ x: Date.parse(p.weekStart), label: short(p.weekStart), value: p.kg }))}
              unit={kg}
              label={chartLabel(lift.name, `${num(lift.points[0].kg)} ${kg}`, `${num(lift.points.at(-1)!.kg)} ${kg}`)}
              tableCaption={t.showData}
              bestLabel={t.best}
            />
          </>
        ) : (
          empty(training.lifts.length > 0, t.noLifts)
        )}
      </Section>

      <Section title={t.body}>
        {body.length ? (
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
                    {num(body.at(-1)![field])} {unit(u)}
                  </span>
                  {body.length > 1 && (
                    <span dir="ltr" className="block text-xs whitespace-nowrap text-muted">
                      {change(body.at(-1)![field] - body[0][field])}
                    </span>
                  )}
                </button>
              ))}
            </div>
            <LineChart
              points={body.map((m) => ({ x: m.date.toMillis(), label: metricDate(m), value: m[metric[1]] }))}
              unit={unit(metric[2])}
              label={chartLabel(t[metric[0]], `${num(body[0][metric[1]])} ${unit(metric[2])}`, `${num(body.at(-1)![metric[1]])} ${unit(metric[2])}`)}
            />
            <BodyHistory metrics={body} date={metricDate} unit={unit} t={t} />
          </>
        ) : (
          empty(metrics.length > 0, t.noMetrics)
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

// The chart's current value, its change over the period, and a note.
function Headline({ value, unit, delta, note }: { value: string; unit: string; delta?: string; note?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <p className="figure text-3xl" dir="ltr">
        {value}
        <span className="ms-1 text-base font-medium text-muted">{unit}</span>
      </p>
      {delta && (
        <span dir="ltr" className="chip bg-white/5 text-fg">
          {delta}
        </span>
      )}
      {note && <span className="text-sm text-muted">{note}</span>}
    </div>
  );
}

// Every measurement, newest first, with the change since the one before.
function BodyHistory({
  metrics,
  date,
  unit,
  t,
}: {
  metrics: BodyMetric[];
  date: (m: BodyMetric) => string;
  unit: (u: string) => string;
  t: Dictionary["progress"];
}) {
  const [all, setAll] = useState(false);
  const rows = metrics.map((m, i) => ({ m, prev: metrics[i - 1] })).reverse();
  return (
    <div className="flex flex-col gap-2 border-t border-white/10 pt-4">
      <h3 className="font-semibold">{t.history}</h3>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs text-muted">
            <th className="pb-2 text-start font-normal">{t.date}</th>
            {METRICS.map(([k, , u]) => (
              <th key={k} className="pb-2 text-end font-normal">
                {t[k]} ({unit(u)})
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {(all ? rows : rows.slice(0, 5)).map(({ m, prev }) => (
            <tr key={m.date.toMillis()} className="border-t border-white/5">
              <td className="py-2 text-muted">{date(m)}</td>
              {METRICS.map(([k, field]) => (
                <td key={k} className="py-2 text-end">
                  <span className="figure block">{num(m[field])}</span>
                  {prev && (
                    <span dir="ltr" className="block text-xs whitespace-nowrap text-muted">
                      {change(m[field] - prev[field])}
                    </span>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > 5 && (
        <button type="button" onClick={() => setAll(!all)} className="link self-start text-sm">
          {all ? t.showLess : t.showAll.replace("{n}", String(rows.length))}
        </button>
      )}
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
