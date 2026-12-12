"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { collection, deleteDoc, doc, onSnapshot, query, where } from "firebase/firestore";
import { firebase } from "@/lib/firebase";
import type { Dictionary } from "../dictionaries";
import { EQUIPMENT, MUSCLES, loadLibrary, matches, type CustomExercise, type Exercise } from "./exercises";

const MAX_RESULTS = 60;

// Searchable list of library + the coach's own exercises. Part 7 passes onPick to use it as a picker.
export function ExerciseLibrary({ uid, dict, onPick }: { uid: string; dict: Dictionary; onPick?: (exercise: Exercise) => void }) {
  const t = dict.exercises;
  const [library, setLibrary] = useState<Exercise[] | null>(null);
  const [custom, setCustom] = useState<Exercise[]>([]);
  const [search, setSearch] = useState("");
  const [muscle, setMuscle] = useState("");
  const [equipment, setEquipment] = useState("");

  useEffect(() => {
    loadLibrary().then(setLibrary);
  }, []);

  useEffect(
    () =>
      onSnapshot(query(collection(firebase().db, "customExercises"), where("coachId", "==", uid)), (snap) =>
        setCustom(
          snap.docs.map((d) => {
            const c = d.data() as CustomExercise;
            return { id: `custom:${d.id}`, name: c.name, muscle: c.muscle, equipment: "other", image: null, link: c.link };
          }),
        ),
      ),
    [uid],
  );

  const results = useMemo(
    () => [...custom, ...(library ?? [])].filter((x) => matches(x, search.trim(), muscle, equipment)),
    [custom, library, search, muscle, equipment],
  );

  async function remove(exercise: Exercise) {
    if (confirm(t.deleteConfirm.replace("{name}", exercise.name))) {
      await deleteDoc(doc(firebase().db, "customExercises", exercise.id.slice("custom:".length)));
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={t.search}
        aria-label={t.search}
        dir="ltr"
        className="field"
      />
      <div className="grid grid-cols-2 gap-2">
        <select value={muscle} onChange={(e) => setMuscle(e.target.value)} aria-label={t.muscle} className="field">
          <option value="">{t.allMuscles}</option>
          {MUSCLES.map((m) => (
            <option key={m} value={m}>
              {dict.muscles[m]}
            </option>
          ))}
        </select>
        <select value={equipment} onChange={(e) => setEquipment(e.target.value)} aria-label={t.equipment} className="field">
          <option value="">{t.allEquipment}</option>
          {EQUIPMENT.map((x) => (
            <option key={x} value={x}>
              {dict.equipment[x]}
            </option>
          ))}
        </select>
      </div>

      {!library ? (
        <p className="text-steel">{dict.home.loading}</p>
      ) : results.length === 0 ? (
        <p className="text-steel">{t.empty}</p>
      ) : (
        <>
          <p className="text-sm text-steel">{t.results.replace("{n}", String(results.length))}</p>
          <ul className="flex flex-col divide-y divide-graphite/10 rounded-lg border border-graphite/10 bg-white">
            {results.slice(0, MAX_RESULTS).map((x) => {
              const body = (
                <>
                  {x.image ? (
                    <Image src={x.image} alt="" width={56} height={56} unoptimized loading="lazy" className="size-14 shrink-0 rounded-md bg-graphite/5 object-cover" />
                  ) : (
                    <span className="size-14 shrink-0 rounded-md bg-graphite/5" />
                  )}
                  <span className="min-w-0 flex-1 text-start">
                    <span dir="auto" className="block font-medium">
                      {x.name}
                    </span>
                    <span className="block text-sm text-steel">
                      {dict.muscles[x.muscle]}
                      {x.id.startsWith("custom:") ? ` · ${t.custom}` : ` · ${dict.equipment[x.equipment]}`}
                    </span>
                  </span>
                </>
              );
              return (
                <li key={x.id} className="flex items-center gap-2 pe-3">
                  {onPick ? (
                    <button type="button" onClick={() => onPick(x)} className="flex flex-1 items-center gap-3 p-2 hover:bg-graphite/5 focus-visible:outline-2 focus-visible:outline-plate-blue">
                      {body}
                    </button>
                  ) : (
                    <div className="flex flex-1 items-center gap-3 p-2">{body}</div>
                  )}
                  {x.link && (
                    <a href={x.link} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-plate-blue underline-offset-4 hover:underline">
                      {t.open}
                    </a>
                  )}
                  {!onPick && x.id.startsWith("custom:") && (
                    <button type="button" onClick={() => remove(x)} className="text-sm font-medium text-plate-red underline-offset-4 hover:underline">
                      {t.delete}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          {results.length > MAX_RESULTS && <p className="text-sm text-steel">{t.more}</p>}
        </>
      )}
    </div>
  );
}
