"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import { collection, deleteDoc, doc, onSnapshot, orderBy, query, serverTimestamp, setDoc } from "firebase/firestore";
import { firebase } from "@/lib/firebase";
import { useAuth } from "../auth-provider";
import type { Dictionary } from "../dictionaries";
import type { Coach } from "../home/coach";
import { MealForm } from "./meal-form";
import { MEAL_TYPES, TIMINGS, type Meal } from "./meals";

const SORTS = ["newest", "protein", "calories"] as const;

export function MealsPage({ dict }: { dict: Dictionary }) {
  const t = dict.meals;
  const auth = useAuth();
  const router = useRouter();
  const { lang } = useParams<{ lang: string }>();
  const uid = auth.status === "signedIn" ? auth.user.uid : null;
  const isCoach = auth.status === "signedIn" && auth.profile?.role === "coach";
  const [meals, setMeals] = useState<Meal[] | null>(null);
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [coach, setCoach] = useState<Coach | null>(null);
  const [adding, setAdding] = useState(false);
  const [mealType, setMealType] = useState("");
  const [timing, setTiming] = useState("");
  const [sort, setSort] = useState<(typeof SORTS)[number]>("newest");
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  useEffect(() => {
    if (auth.status === "signedOut") router.replace(`/${lang}/login`);
  }, [auth.status, lang, router]);

  useEffect(() => {
    if (!uid) return;
    const { db } = firebase();
    // shortcut: loads every meal with its photo; add paging when there are hundreds.
    const stopMeals = onSnapshot(query(collection(db, "meals"), orderBy("createdAt", "desc")), (snap) =>
      setMeals(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Meal)),
    );
    const stopFavorites = onSnapshot(collection(db, "users", uid, "favoriteMeals"), (snap) =>
      setFavorites(new Set(snap.docs.map((d) => d.id))),
    );
    return () => {
      stopMeals();
      stopFavorites();
    };
  }, [uid]);

  // Coaches share meals under their public profile name, once approved.
  useEffect(() => {
    if (!uid || !isCoach) return;
    return onSnapshot(doc(firebase().db, "coaches", uid), (snap) => setCoach(snap.exists() ? (snap.data() as Coach) : null));
  }, [uid, isCoach]);

  const shown = useMemo(() => {
    const list = (meals ?? []).filter(
      (m) => (!mealType || m.mealType === mealType) && (!timing || m.timing === timing) && (!favoritesOnly || favorites.has(m.id)),
    );
    if (sort === "protein") return list.toSorted((a, b) => b.proteinG - a.proteinG);
    if (sort === "calories") return list.toSorted((a, b) => a.calories - b.calories);
    return list;
  }, [meals, mealType, timing, favoritesOnly, favorites, sort]);

  if (!uid) return <p className="pt-6 text-muted">{dict.home.loading}</p>;

  function toggleFavorite(id: string) {
    const ref = doc(firebase().db, "users", uid!, "favoriteMeals", id);
    if (favorites.has(id)) deleteDoc(ref);
    else setDoc(ref, { createdAt: serverTimestamp() });
  }

  async function remove(meal: Meal) {
    if (confirm(t.deleteConfirm.replace("{name}", meal.title))) await deleteDoc(doc(firebase().db, "meals", meal.id));
  }

  return (
    <section className="flex flex-col gap-6 pt-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl title">{t.title}</h1>
        {isCoach && coach?.status === "approved" && !adding && (
          <button type="button" onClick={() => setAdding(true)} className="btn-secondary">
            {t.add}
          </button>
        )}
      </div>
      {isCoach && coach?.status !== "approved" && <p className="text-sm text-muted">{t.notApproved}</p>}
      {adding && coach && <MealForm uid={uid} coachName={coach.displayName} dict={dict} onDone={() => setAdding(false)} />}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <select value={mealType} onChange={(e) => setMealType(e.target.value)} aria-label={t.type} className="field">
          <option value="">{t.allTypes}</option>
          {MEAL_TYPES.map((x) => (
            <option key={x} value={x}>
              {t.types[x]}
            </option>
          ))}
        </select>
        <select value={timing} onChange={(e) => setTiming(e.target.value)} aria-label={t.timing} className="field">
          <option value="">{t.allTimings}</option>
          {TIMINGS.map((x) => (
            <option key={x} value={x}>
              {t.timings[x]}
            </option>
          ))}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label={t.sort} className="field col-span-2 sm:col-span-1">
          {SORTS.map((x) => (
            <option key={x} value={x}>
              {t.sorts[x]}
            </option>
          ))}
        </select>
      </div>
      <label className="flex items-center gap-2 self-start font-medium">
        <input type="checkbox" checked={favoritesOnly} onChange={(e) => setFavoritesOnly(e.target.checked)} className="size-4 accent-emerald-500" />
        {t.favoritesOnly}
      </label>

      {!meals ? (
        <p className="text-muted">{dict.home.loading}</p>
      ) : shown.length === 0 ? (
        <p className="text-muted">{meals.length === 0 ? t.empty : t.emptyFilters}</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {shown.map((m) => {
            const favorite = favorites.has(m.id);
            return (
              <li key={m.id} className="flex flex-col overflow-hidden surface">
                <div className="relative">
                  <Image src={m.photo} alt="" width={800} height={600} unoptimized loading="lazy" className="aspect-4/3 w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => toggleFavorite(m.id)}
                    aria-pressed={favorite}
                    aria-label={favorite ? t.unfavorite : t.favorite}
                    className="absolute end-2 top-2 grid size-10 place-items-center rounded-full bg-black/60 backdrop-blur focus-visible:outline-2 focus-visible:outline-brand"
                  >
                    <svg viewBox="0 0 24 24" className={`size-5 ${favorite ? "fill-plate-red text-plate-red" : "fill-none text-white"}`} stroke="currentColor" strokeWidth={2} strokeLinejoin="round" aria-hidden>
                      <path d="M12 21s-7.5-4.6-9.5-9.2C1 8.3 3.2 4.5 7 4.5c2.1 0 3.6 1.2 5 3 1.4-1.8 2.9-3 5-3 3.8 0 6 3.8 4.5 7.3C19.5 16.4 12 21 12 21z" />
                    </svg>
                  </button>
                </div>
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <h2 dir="auto" className="text-lg font-semibold">
                    {m.title}
                  </h2>
                  <p className="text-sm text-muted">{t.by.replace("{name}", m.coachName)}</p>
                  <p className="flex flex-wrap gap-1.5">
                    <span className="chip bg-brand/15 text-brand-light">{t.kcal.replace("{n}", String(m.calories))}</span>
                    <span className="chip bg-plate-blue/15 text-plate-blue">{t.proteinG.replace("{n}", String(m.proteinG))}</span>
                    <span className="chip bg-fg/10">{t.types[m.mealType]}</span>
                    {m.timing !== "any" && <span className="chip bg-fg/10">{t.timings[m.timing]}</span>}
                  </p>
                  <details className="mt-1">
                    <summary className="link cursor-pointer text-sm">{t.showRecipe}</summary>
                    <p dir="auto" className="mt-2 whitespace-pre-line">
                      {m.recipe}
                    </p>
                  </details>
                  {m.coachId === uid && (
                    <button type="button" onClick={() => remove(m)} className="mt-auto self-start pt-2 text-sm font-medium text-plate-red underline-offset-4 hover:underline">
                      {t.delete}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
