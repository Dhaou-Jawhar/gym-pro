"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, updateDoc } from "firebase/firestore";
import { firebase } from "@/lib/firebase";
import { useAuth } from "../../auth-provider";
import type { Dictionary } from "../../dictionaries";
import { ExerciseLibrary } from "../../exercises/exercise-library";
import {
  REPS_PATTERN,
  SET_TYPES,
  SET_TYPE_PLATE,
  addDays,
  formatDay,
  newKey,
  type DayLog,
  type Program,
  type ProgramDay,
  type ProgramSet,
} from "../program";

const defaultSet = (): ProgramSet => ({ key: newKey(), type: "normal", reps: "10", weightKg: null, restSec: 90 });

export function WeekEditor({ dict }: { dict: Dictionary }) {
  const t = dict.program;
  const auth = useAuth();
  const router = useRouter();
  const { lang, id } = useParams<{ lang: string; id: string }>();
  // undefined = loading, null = not found / not this coach's
  const [program, setProgram] = useState<Program | null | undefined>(undefined);
  const [days, setDays] = useState<ProgramDay[]>([]);
  const [dayIndex, setDayIndex] = useState(0);
  const [picking, setPicking] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [logs, setLogs] = useState<Record<string, DayLog>>({});

  const uid = auth.status === "signedIn" ? auth.user.uid : null;
  useEffect(() => {
    if (auth.status === "signedOut") router.replace(`/${lang}/login`);
  }, [auth, lang, router]);

  // Read once (not live) so a background update can't overwrite edits in progress.
  useEffect(() => {
    if (!uid) return;
    getDoc(doc(firebase().db, "programs", id))
      .then((snap) => {
        const data = snap.data() as Program | undefined;
        setProgram(data && data.coachId === uid ? data : null);
        if (data) setDays(data.days);
      })
      .catch(() => setProgram(null));
  }, [uid, id]);

  // What the student logged, shown under each exercise.
  const isMine = !!program;
  useEffect(() => {
    if (!isMine) return;
    getDocs(collection(firebase().db, "programs", id, "logs")).then((snap) =>
      setLogs(Object.fromEntries(snap.docs.map((d) => [d.id, d.data() as DayLog]))),
    );
  }, [isMine, id]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);

  if (program === undefined) return <p className="pt-6 text-muted">{dict.home.loading}</p>;
  if (program === null) return <p className="pt-6 text-muted">{t.notFound}</p>;

  // All edits go through here: copy, change, mark unsaved.
  function edit(change: (days: ProgramDay[]) => void) {
    setDays((current) => {
      const next = structuredClone(current);
      change(next);
      return next;
    });
    setDirty(true);
    setSaved(false);
  }

  async function save(publish: boolean) {
    setBusy(true);
    setError(false);
    try {
      const data: Record<string, unknown> = { days, updatedAt: serverTimestamp() };
      if (publish) Object.assign(data, { status: "published", publishedAt: serverTimestamp() });
      await updateDoc(doc(firebase().db, "programs", id), data);
      if (publish) setProgram((p) => p && { ...p, status: "published" });
      setDirty(false);
      setSaved(true);
    } catch (err) {
      console.error(err);
      setError(true);
    }
    setBusy(false);
  }

  async function removeDraft() {
    if (!program || !confirm(t.deleteConfirm)) return;
    await deleteDoc(doc(firebase().db, "programs", id));
    router.replace(`/${lang}/student/${program.relationshipId}`);
  }

  const day = days[dayIndex];
  const isDraft = program.status === "draft";
  const iconButton = "rounded-md px-2 py-1 text-muted hover:bg-fg/5 focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-30";

  return (
    <>
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save((e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "publish");
      }}
      className="flex flex-col gap-5 pt-6"
    >
      <Link href={`/${lang}/student/${program.relationshipId}`} className="self-start link text-sm">
        {t.back}
      </Link>

      <div>
        <p className={`eyebrow ${isDraft ? "text-plate-yellow/90" : ""}`}>{isDraft ? t.draft : t.published}</p>
        <h1 className="text-2xl title">
          {t.weekOf.replace("{date}", formatDay(program.weekStart, lang, { day: "numeric", month: "long" }))}
        </h1>
        <p className="mt-1 text-muted">{isDraft ? t.draftHint : t.publishedHint}</p>
        {!isDraft && (
          <p className="mt-1 font-medium">
            {t.completedDays
              .replace("{done}", String(days.filter((d, i) => d.exercises.length > 0 && logs[i]?.completed).length))
              .replace("{total}", String(days.filter((d) => d.exercises.length > 0).length))}
          </p>
        )}
      </div>

      {/* Day tabs: weekday + date; rest days are muted. */}
      <div role="tablist" className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {days.map((d, i) => {
          const date = addDays(program.weekStart, i);
          return (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={i === dayIndex}
              onClick={() => setDayIndex(i)}
              className={`flex min-w-14 flex-col items-center rounded-lg border px-2 py-2 text-sm focus-visible:outline-2 focus-visible:outline-brand ${
                i === dayIndex ? "glow border-brand bg-brand text-white" : "border-fg/10 bg-panel"
              } ${d.exercises.length === 0 && i !== dayIndex ? "text-muted" : ""}`}
            >
              <span className="font-semibold">{formatDay(date, lang, { weekday: "short" })}</span>
              <span>{formatDay(date, lang, { day: "numeric" })}</span>
              <span className="text-xs">{d.exercises.length || "–"}</span>
            </button>
          );
        })}
      </div>

      <label className="flex flex-col gap-1.5 font-medium">
        {t.dayName}
        <input
          value={day.name}
          onChange={(e) => edit((ds) => void (ds[dayIndex].name = e.target.value))}
          maxLength={40}
          dir="auto"
          placeholder={day.exercises.length === 0 ? t.rest : ""}
          className="field"
        />
      </label>

      {day.exercises.length === 0 && <p className="rounded-xl border-2 border-dashed border-fg/15 p-4 text-muted">{t.restHint}</p>}

      <ol className="flex flex-col gap-4">
        {day.exercises.map((ex, ei) => (
          <li key={ex.key} className="flex flex-col gap-3 surface p-3">
            <div className="flex items-center gap-3">
              {ex.image ? (
                <Image src={ex.image} alt="" width={48} height={48} unoptimized className="size-12 shrink-0 rounded-md object-cover" />
              ) : (
                <span className="size-12 shrink-0 rounded-md bg-fg/5" />
              )}
              <p dir="auto" className="min-w-0 flex-1 font-semibold">
                {ei + 1}. {ex.name}
              </p>
              <button
                type="button"
                aria-label={t.moveUp}
                disabled={ei === 0}
                onClick={() => edit((ds) => ds[dayIndex].exercises.splice(ei - 1, 0, ...ds[dayIndex].exercises.splice(ei, 1)))}
                className={iconButton}
              >
                ↑
              </button>
              <button
                type="button"
                aria-label={t.moveDown}
                disabled={ei === day.exercises.length - 1}
                onClick={() => edit((ds) => ds[dayIndex].exercises.splice(ei + 1, 0, ...ds[dayIndex].exercises.splice(ei, 1)))}
                className={iconButton}
              >
                ↓
              </button>
              <button
                type="button"
                aria-label={t.removeExercise}
                onClick={() => edit((ds) => void ds[dayIndex].exercises.splice(ei, 1))}
                className={`${iconButton} text-plate-red`}
              >
                ✕
              </button>
            </div>

            <input
              value={ex.notes}
              onChange={(e) => edit((ds) => void (ds[dayIndex].exercises[ei].notes = e.target.value))}
              maxLength={200}
              dir="auto"
              placeholder={t.notes}
              aria-label={t.notes}
              className="field text-sm"
            />

            <div className="grid grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))_auto] items-center gap-1.5 text-sm">
              <span className="truncate text-xs text-muted">{t.type}</span>
              <span className="truncate text-xs text-muted">{t.reps}</span>
              <span className="truncate text-xs text-muted">{t.kg}</span>
              <span className="truncate text-xs text-muted">{t.restSec}</span>
              <span />
              {ex.sets.map((s, si) => {
                const set = (change: (s: ProgramSet) => void) => edit((ds) => change(ds[dayIndex].exercises[ei].sets[si]));
                return (
                  <div key={s.key} className="contents">
                    <div className="flex min-w-0 items-center gap-1.5">
                      {/* Mini plate in the set type's colour, same as on the student's screen. */}
                      <span aria-hidden className={`w-1.5 shrink-0 rounded-sm ${SET_TYPE_PLATE[s.type]}`} />
                      <select
                        value={s.type}
                        onChange={(e) => set((x) => (x.type = e.target.value as ProgramSet["type"]))}
                        aria-label={t.type}
                        className="field min-w-0 px-1.5 py-2"
                      >
                        {SET_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {t.setTypesShort[type]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <input
                      value={s.reps}
                      onChange={(e) => set((x) => (x.reps = e.target.value.trim()))}
                      required
                      pattern={REPS_PATTERN}
                      inputMode="numeric"
                      aria-label={t.reps}
                      dir="ltr"
                      className="field figure px-1.5 py-2"
                    />
                    <input
                      type="number"
                      value={s.weightKg ?? ""}
                      onChange={(e) => set((x) => (x.weightKg = e.target.value === "" ? null : Number(e.target.value)))}
                      min={0}
                      max={500}
                      step={0.5}
                      inputMode="decimal"
                      aria-label={t.kg}
                      dir="ltr"
                      className="field figure px-1.5 py-2"
                    />
                    <input
                      type="number"
                      value={s.restSec}
                      onChange={(e) => set((x) => (x.restSec = Number(e.target.value)))}
                      required
                      min={0}
                      max={600}
                      step={5}
                      inputMode="numeric"
                      aria-label={t.restSec}
                      dir="ltr"
                      className="field figure px-1.5 py-2"
                    />
                    <button
                      type="button"
                      aria-label={t.removeSet}
                      disabled={ex.sets.length === 1}
                      onClick={() => edit((ds) => void ds[dayIndex].exercises[ei].sets.splice(si, 1))}
                      className={iconButton}
                    >
                      ✕
                    </button>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              // Copies the last set so 4x10 takes three taps.
              onClick={() => edit((ds) => {
                const sets = ds[dayIndex].exercises[ei].sets;
                sets.push({ ...(sets.at(-1) ?? defaultSet()), key: newKey() });
              })}
              className="self-start link text-sm"
            >
              + {t.addSet}
            </button>

            {(() => {
              const done = ex.sets.map((s) => logs[dayIndex]?.sets[s.key]).filter((l) => l?.done);
              return done.length > 0 ? (
                <p className="rounded-md bg-plate-green/10 px-3 py-2 text-sm">
                  {t.logged.replace("{sets}", done.map((l) => (l!.weightKg === null ? "✓" : `${l!.weightKg} kg`)).join(" · "))}
                </p>
              ) : null;
            })()}
          </li>
        ))}
      </ol>

      <button type="button" onClick={() => setPicking(true)} className="btn-secondary">
        + {t.addExercise}
      </button>

      {error && (
        <p role="alert" className="rounded-md bg-plate-red/10 px-3 py-2 text-plate-red">
          {t.saveError}
        </p>
      )}

      {/* Save bar stays reachable on long days. */}
      <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-2 border-t border-fg/10 bg-night px-4 py-3">
        <button type="submit" value="save" disabled={busy} className={isDraft ? "btn-secondary" : "btn-primary"}>
          {t.save}
        </button>
        {isDraft && (
          <button type="submit" value="publish" disabled={busy} className="btn-primary">
            {t.publish}
          </button>
        )}
        <span role="status" className="text-sm text-muted">
          {dirty ? t.unsaved : saved ? t.saved : ""}
        </span>
      </div>

      {isDraft && (
        <button type="button" onClick={removeDraft} className="self-start text-sm font-semibold text-plate-red underline-offset-4 hover:underline">
          {t.deleteDraft}
        </button>
      )}
    </form>

      {/* Outside the form, so Enter in the search box doesn't save the week. */}
      {picking && uid && (
        <div role="dialog" aria-modal="true" aria-label={t.addExercise} className="fixed inset-0 z-50 overflow-y-auto bg-night">
          <div className="mx-auto flex max-w-xl flex-col gap-4 px-4 py-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">{t.addExercise}</h2>
              <button type="button" onClick={() => setPicking(false)} className="btn-secondary px-4 py-2">
                {t.close}
              </button>
            </div>
            <ExerciseLibrary
              uid={uid}
              dict={dict}
              onPick={(x) => {
                edit((ds) =>
                  ds[dayIndex].exercises.push({
                    key: newKey(),
                    exerciseId: x.id,
                    name: x.name,
                    image: x.image,
                    notes: "",
                    sets: [defaultSet(), defaultSet(), defaultSet()],
                  }),
                );
                setPicking(false);
              }}
            />
          </div>
        </div>
      )}
    </>
  );
}
