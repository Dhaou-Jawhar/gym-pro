"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useParams } from "next/navigation";
import { collection, doc, getDocs, onSnapshot, query, serverTimestamp, setDoc, where } from "firebase/firestore";
import { firebase } from "@/lib/firebase";
import type { Dictionary } from "../dictionaries";
import { SET_TYPE_EDGE, addDays, formatDay, mondayOf, type DayLog, type Program } from "../program/program";
import { Brackets } from "../brackets";
import { gifOf } from "../exercises/exercises";
import { dayTops } from "../progress/progress-data";
import { BarbellProgress } from "./barbell-progress";

type Week = Program & { id: string };
type SetLog = DayLog["sets"][string];

// Student's published weeks with their current coach, and weight logging per set.
export function Training({ uid, relId, coachName, dict }: { uid: string; relId: string; coachName: string; dict: Dictionary }) {
  const t = dict.training;
  const { lang } = useParams<{ lang: string }>();
  const [weeks, setWeeks] = useState<Week[] | null>(null);
  const [weekId, setWeekId] = useState<string | null>(null);
  const [dayIndex, setDayIndex] = useState<number | null>(null);
  const [logs, setLogs] = useState<Record<string, DayLog>>({});
  // Logs of every week before the one shown (tagged with that week's id): "last time" and personal records.
  const [history, setHistory] = useState<{ weekId: string; weeks: Week[]; logs: Record<string, DayLog>[] } | null>(null);
  const [cheer, setCheer] = useState<string | null>(null); // record message, shown for a few seconds
  const [error, setError] = useState(false);
  const [openGif, setOpenGif] = useState<string | null>(null); // exercise key

  useEffect(
    () =>
      onSnapshot(
        query(
          collection(firebase().db, "programs"),
          where("studentId", "==", uid),
          where("status", "==", "published"),
          where("relationshipId", "==", relId),
        ),
        (snap) =>
          setWeeks(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Program) })).sort((a, b) => a.weekStart.localeCompare(b.weekStart))),
      ),
    [uid, relId],
  );

  // Default: this week, else the latest one already started, else the first upcoming.
  const thisMonday = mondayOf(new Date());
  const week =
    weeks?.find((w) => w.id === weekId) ??
    weeks?.find((w) => w.weekStart === thisMonday) ??
    weeks?.filter((w) => w.weekStart <= thisMonday).at(-1) ??
    weeks?.[0];

  const shownWeekId = week?.id;
  useEffect(() => {
    if (!shownWeekId) return;
    return onSnapshot(collection(firebase().db, "programs", shownWeekId, "logs"), (snap) =>
      setLogs(Object.fromEntries(snap.docs.map((d) => [d.id, d.data() as DayLog]))),
    );
  }, [shownWeekId]);

  // shortcut: reads every earlier week's logs once per week shown; cap to recent weeks if histories get long.
  const earlier = week && weeks ? weeks.slice(0, weeks.indexOf(week)) : null;
  const earlierIds = earlier?.map((w) => w.id).join();
  useEffect(() => {
    if (!earlier || !shownWeekId) return;
    Promise.all(
      earlier.map((w) => getDocs(collection(firebase().db, "programs", w.id, "logs")).then((s) => Object.fromEntries(s.docs.map((d) => [d.id, d.data() as DayLog])))),
    ).then((logs) => setHistory({ weekId: shownWeekId, weeks: earlier, logs }));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- earlierIds stands for earlier
  }, [earlierIds, shownWeekId]);
  const past = history?.weekId === shownWeekId ? history : null;

  // "Last time": weights by set index from the week just before.
  // shortcut: "last time" only looks one week back; keep a per-exercise history if coaches vary exercises week to week.
  const lastTime: Record<string, (number | null)[]> = {};
  const previous = past?.weeks.at(-1);
  previous?.days.forEach((day, i) =>
    day.exercises.forEach((ex) => {
      const weights = ex.sets.map((s) => past!.logs.at(-1)![i]?.sets[s.key]?.weightKg ?? null);
      if (weights.some((w) => w !== null)) lastTime[ex.exerciseId] = weights;
    }),
  );

  useEffect(() => {
    if (!cheer) return;
    const id = setTimeout(() => setCheer(null), 5000);
    return () => clearTimeout(id);
  }, [cheer]);

  if (!weeks) return <p className="text-muted">{dict.home.loading}</p>;
  if (!week) return <p className="rounded-xl border-2 border-dashed border-fg/15 p-6 text-muted">{t.noProgram.replace("{coach}", coachName)}</p>;

  const todayOffset = Math.round((Date.parse(mondayOf(new Date())) - Date.parse(week.weekStart)) / 86400000) + ((new Date().getDay() + 6) % 7);
  const di = dayIndex ?? (todayOffset >= 0 && todayOffset <= 6 ? todayOffset : 0);
  const day = week.days[di];
  const daySets = logs[di]?.sets ?? {};
  const setKeys = day.exercises.flatMap((e) => e.sets.map((s) => s.key));
  const doneCount = setKeys.filter((k) => daySets[k]?.done).length;

  // Best completed weight per exercise before this day: earlier weeks, then earlier days of this week.
  const bestBefore = new Map<string, number>();
  const addBests = (d: Week["days"][number], log: DayLog | undefined) =>
    dayTops(d, log).forEach((top) => bestBefore.set(top.exerciseId, Math.max(top.kg, bestBefore.get(top.exerciseId) ?? 0)));
  past?.weeks.forEach((w, i) => w.days.forEach((d, j) => addBests(d, past.logs[i][j])));
  week.days.slice(0, di).forEach((d, j) => addBests(d, logs[j]));
  // A record: today's top set beats every earlier day. Unknown until the history has loaded.
  const recordsOf = (sets: DayLog["sets"]) =>
    past ? dayTops(day, { sets, completed: false }).filter((top) => top.kg > (bestBefore.get(top.exerciseId) ?? Infinity)) : [];
  const records = new Map(recordsOf(daySets).map((r) => [r.setKey, r]));

  async function persist(sets: DayLog["sets"]) {
    setError(false);
    try {
      const completed = setKeys.length > 0 && setKeys.every((k) => sets[k]?.done);
      await setDoc(doc(firebase().db, "programs", week!.id, "logs", String(di)), { sets, completed, updatedAt: serverTimestamp() });
    } catch (err) {
      console.error(err);
      setError(true);
    }
  }

  // Updates one set locally; saves when asked (on ✓ and when leaving the weight field).
  function updateSet(key: string, patch: Partial<SetLog>, save: boolean) {
    const sets = { ...daySets, [key]: { ...(daySets[key] ?? { weightKg: null, done: false }), ...patch } };
    setLogs((l) => ({ ...l, [di]: { sets, completed: false } }));
    if (save) persist(sets);
    // Celebrate when this tap makes a new record.
    const record = recordsOf(sets).find((r) => r.setKey === key && !records.has(key));
    if (record && patch.done) {
      setCheer(t.recordToast.replace("{name}", record.name).replace("{weight}", kg(record.kg)).replace("{before}", kg(bestBefore.get(record.exerciseId)!)));
    }
  }

  const kg = (n: number) => `${n} ${t.kg}`;

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="title text-xl">
          {dict.program.weekOf.replace("{date}", formatDay(week.weekStart, lang, { day: "numeric", month: "long" }))}
        </h2>
        {weeks.length > 1 && (
          <select
            value={week.id}
            onChange={(e) => {
              setWeekId(e.target.value);
              setDayIndex(null);
            }}
            aria-label={t.chooseWeek}
            className="field w-auto shrink-0 py-1.5 text-sm"
          >
            {weeks.map((w) => (
              <option key={w.id} value={w.id}>
                {formatDay(w.weekStart, lang, { day: "numeric", month: "short" })}
              </option>
            ))}
          </select>
        )}
      </div>

      <div role="tablist" className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {week.days.map((d, i) => {
          const date = addDays(week.weekStart, i);
          return (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={i === di}
              onClick={() => setDayIndex(i)}
              className={`flex min-w-14 flex-col items-center rounded-lg border px-2 py-2 text-sm focus-visible:outline-2 focus-visible:outline-brand ${
                i === di ? "glow border-brand bg-brand text-white" : "border-fg/10 bg-panel"
              } ${d.exercises.length === 0 && i !== di ? "text-muted" : ""}`}
            >
              <span className="font-semibold">{formatDay(date, lang, { weekday: "short" })}</span>
              <span>{formatDay(date, lang, { day: "numeric" })}</span>
              <span className="text-xs">{logs[i]?.completed ? "✓" : d.exercises.length ? "•" : "–"}</span>
            </button>
          );
        })}
      </div>

      {cheer && (
        // Above the tab bar; a status message so screen readers announce it too.
        <p role="status" className="glow fixed inset-x-4 bottom-24 z-40 mx-auto max-w-md rounded-xl border border-plate-yellow/40 bg-panel px-4 py-3 text-center font-semibold">
          🏆 {cheer}
        </p>
      )}

      {day.exercises.length === 0 ? (
        <div className="rounded-xl border-2 border-dashed border-fg/15 p-6">
          <p className="font-semibold">{day.name || t.rest}</p>
          <p className="text-muted">{t.restHint}</p>
        </div>
      ) : (
        <>
          <div className="surface relative flex flex-col gap-1 px-5 pt-5 pb-2">
            <Brackets />
            <p className="eyebrow">{di === todayOffset ? t.today : formatDay(addDays(week.weekStart, di), lang, { weekday: "long" })}</p>
            <div className="flex items-baseline justify-between gap-3">
              <h3 dir="auto" className="title text-xl">
                {day.name || t.session}
              </h3>
              <p className={`text-sm font-medium ${doneCount === setKeys.length ? "text-plate-green" : "text-muted"}`}>
                {doneCount === setKeys.length ? `✓ ${t.completed}` : t.progress.replace("{done}", String(doneCount)).replace("{total}", String(setKeys.length))}
              </p>
            </div>
            <BarbellProgress sets={day.exercises.flatMap((e) => e.sets.map((s) => ({ type: s.type, done: !!daySets[s.key]?.done })))} />
          </div>

          {error && (
            <p role="alert" className="rounded-md bg-plate-red/10 px-3 py-2 text-plate-red">
              {t.saveError}
            </p>
          )}

          <ol className="flex flex-col gap-4">
            {day.exercises.map((ex) => (
              <li key={ex.key} className="flex flex-col gap-3 surface p-3">
                <div className="flex items-center gap-3">
                  {gifOf(ex.image) ? (
                    // Tap the thumbnail to see the movement; the GIF (~300 KB) loads only then.
                    <button
                      type="button"
                      aria-expanded={openGif === ex.key}
                      aria-label={t.showMovement.replace("{name}", ex.name)}
                      onClick={() => setOpenGif(openGif === ex.key ? null : ex.key)}
                      className="relative shrink-0 rounded-md focus-visible:outline-2 focus-visible:outline-brand"
                    >
                      <Image src={ex.image!} alt="" width={56} height={56} unoptimized className="size-14 rounded-md bg-white object-cover" />
                      <span aria-hidden className="absolute -end-1 -bottom-1 grid size-5 place-items-center rounded-full bg-brand text-[9px] text-night">
                        {openGif === ex.key ? "✕" : "▶"}
                      </span>
                    </button>
                  ) : ex.image ? (
                    <Image src={ex.image} alt="" width={56} height={56} unoptimized className="size-14 shrink-0 rounded-md object-cover" />
                  ) : (
                    <span className="size-14 shrink-0 rounded-md bg-fg/5" />
                  )}
                  <div className="min-w-0">
                    <p dir="auto" className="font-semibold">
                      {ex.name}
                    </p>
                    {ex.notes && (
                      <p dir="auto" className="text-sm text-muted">
                        {ex.notes}
                      </p>
                    )}
                  </div>
                </div>
                {openGif === ex.key && (
                  <Image src={gifOf(ex.image)!} alt={ex.name} width={360} height={360} unoptimized className="mx-auto w-full max-w-xs rounded-lg bg-white" />
                )}

                <ul className="flex flex-col gap-2">
                  {ex.sets.map((s, si) => {
                    const log = daySets[s.key];
                    const last = lastTime[ex.exerciseId]?.[si];
                    return (
                      <li
                        key={s.key}
                        className={`flex flex-col gap-1 rounded-e-md border-s-4 p-2 ${SET_TYPE_EDGE[s.type]} ${log?.done ? "bg-plate-green/10" : "bg-fg/[0.03]"}`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="figure w-6 shrink-0 text-sm text-muted">{si + 1}</span>
                          <span className="flex min-w-0 flex-1 flex-col">
                            <span className="figure">{t.reps.replace("{reps}", s.reps)}</span>
                            {(s.type !== "normal" || s.weightKg !== null) && (
                              <span className="text-xs text-muted">
                                {[s.type !== "normal" && dict.program.setTypes[s.type], s.weightKg !== null && `~${kg(s.weightKg)}`]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </span>
                            )}
                          </span>
                          <input
                            type="number"
                            value={log?.weightKg ?? ""}
                            onChange={(e) => updateSet(s.key, { weightKg: e.target.value === "" ? null : Number(e.target.value) }, false)}
                            onBlur={(e) => updateSet(s.key, { weightKg: e.target.value === "" ? null : Number(e.target.value) }, true)}
                            min={0}
                            max={500}
                            step={0.5}
                            inputMode="decimal"
                            placeholder={t.kg}
                            aria-label={`${t.weightUsed} ${si + 1}`}
                            dir="ltr"
                            className="field figure w-20 px-2 py-2"
                          />
                          <button
                            type="button"
                            aria-pressed={!!log?.done}
                            aria-label={`${t.markDone} ${si + 1}`}
                            onClick={() => updateSet(s.key, { done: !log?.done }, true)}
                            className={`size-10 shrink-0 rounded-md border-2 font-bold focus-visible:outline-2 focus-visible:outline-brand ${
                              log?.done ? "border-plate-green bg-plate-green text-night shadow-[0_0_14px_rgb(74_222_128/0.6)]" : "border-fg/20 bg-panel text-muted"
                            }`}
                          >
                            ✓
                          </button>
                        </div>
                        {(last != null || records.has(s.key)) && (
                          <p className="flex flex-wrap items-center gap-2 ps-8 text-xs text-muted">
                            {records.has(s.key) && (
                              <span className="chip bg-plate-yellow/15 text-xs font-semibold text-plate-yellow">🏆 {t.record}</span>
                            )}
                            {last != null && t.lastTime.replace("{kg}", String(last))}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
