"use client";

import { useState, type FormEvent } from "react";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { firebase } from "@/lib/firebase";
import type { Dictionary } from "../dictionaries";
import { MUSCLES } from "./exercises";

export function CustomExerciseForm({ uid, dict, onDone }: { uid: string; dict: Dictionary; onDone: () => void }) {
  const t = dict.exercises;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const value = (name: string) => String(form.get(name) ?? "").trim();
    setBusy(true);
    setError(false);
    try {
      await addDoc(collection(firebase().db, "customExercises"), {
        coachId: uid,
        name: value("name"),
        muscle: value("muscle"),
        link: value("link"),
        createdAt: serverTimestamp(),
      });
      onDone();
    } catch (err) {
      console.error(err);
      setError(true);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 rounded-lg border border-graphite/10 bg-white p-4">
      <label className="flex flex-col gap-1.5 font-medium">
        {t.name}
        <input name="name" required minLength={2} maxLength={80} dir="auto" className="field" />
      </label>
      <label className="flex flex-col gap-1.5 font-medium">
        {t.muscle}
        <select name="muscle" required defaultValue="" className="field">
          <option value="" disabled>
            {t.chooseMuscle}
          </option>
          {MUSCLES.map((m) => (
            <option key={m} value={m}>
              {dict.muscles[m]}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 font-medium">
        {t.link}
        <input name="link" type="url" maxLength={300} dir="ltr" placeholder="https://youtube.com/…" className="field" />
      </label>
      {error && (
        <p role="alert" className="rounded-md bg-plate-red/10 px-3 py-2 text-plate-red">
          {t.saveError}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className="btn-primary">
          {t.save}
        </button>
        <button type="button" onClick={onDone} className="btn-secondary">
          {t.cancel}
        </button>
      </div>
    </form>
  );
}
