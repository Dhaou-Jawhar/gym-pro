"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { firebase } from "@/lib/firebase";
import { shrinkImage } from "@/lib/image";
import type { Dictionary } from "../dictionaries";
import { MEAL_TYPES, TIMINGS } from "./meals";

export function MealForm({ uid, coachName, dict, onDone }: { uid: string; coachName: string; dict: Dictionary; onDone: () => void }) {
  const t = dict.meals;
  const [photo, setPhoto] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const value = (name: string) => String(form.get(name) ?? "").trim();
    if (!photo) return setError(t.photoRequired);
    setBusy(true);
    setError(null);
    try {
      await addDoc(collection(firebase().db, "meals"), {
        coachId: uid,
        coachName,
        title: value("title"),
        photo,
        recipe: value("recipe"),
        calories: Number(value("calories")),
        proteinG: Number(value("proteinG")),
        mealType: value("mealType"),
        timing: value("timing"),
        createdAt: serverTimestamp(),
      });
      onDone();
    } catch (err) {
      console.error(err);
      setError(t.saveError);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 surface p-4">
      <div className="flex items-center gap-4">
        {photo ? (
          <Image src={photo} alt="" width={96} height={72} unoptimized className="h-18 w-24 rounded-lg object-cover" />
        ) : (
          <span className="h-18 w-24 rounded-lg bg-fg/10" />
        )}
        <label className="btn-secondary cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-brand">
          {photo ? t.photoChange : t.photo}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (file) setPhoto(await shrinkImage(file, 800));
            }}
          />
        </label>
      </div>
      <label className="flex flex-col gap-1.5 font-medium">
        {t.name}
        <input name="title" required minLength={2} maxLength={80} dir="auto" className="field" />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1.5 font-medium">
          {t.calories}
          <input name="calories" type="number" required min={1} max={5000} step={1} inputMode="numeric" className="field" />
        </label>
        <label className="flex flex-col gap-1.5 font-medium">
          {t.protein}
          <input name="proteinG" type="number" required min={0} max={500} step={0.1} inputMode="decimal" className="field" />
        </label>
        <label className="flex flex-col gap-1.5 font-medium">
          {t.type}
          <select name="mealType" required defaultValue="" className="field">
            <option value="" disabled>
              {t.choose}
            </option>
            {MEAL_TYPES.map((x) => (
              <option key={x} value={x}>
                {t.types[x]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 font-medium">
          {t.timing}
          <select name="timing" required defaultValue="" className="field">
            <option value="" disabled>
              {t.choose}
            </option>
            {TIMINGS.map((x) => (
              <option key={x} value={x}>
                {t.timings[x]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="flex flex-col gap-1.5 font-medium">
        {t.recipe}
        <textarea name="recipe" required maxLength={3000} rows={6} dir="auto" placeholder={t.recipeHint} className="field" />
      </label>
      {error && (
        <p role="alert" className="rounded-md bg-plate-red/10 px-3 py-2 text-plate-red">
          {error}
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
