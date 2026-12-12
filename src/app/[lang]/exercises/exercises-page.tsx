"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "../auth-provider";
import type { Dictionary } from "../dictionaries";
import { CustomExerciseForm } from "./custom-exercise-form";
import { ExerciseLibrary } from "./exercise-library";

export function ExercisesPage({ dict }: { dict: Dictionary }) {
  const t = dict.exercises;
  const auth = useAuth();
  const router = useRouter();
  const { lang } = useParams<{ lang: string }>();
  const [creating, setCreating] = useState(false);
  const isCoach = auth.status === "signedIn" && auth.profile?.role === "coach";

  useEffect(() => {
    if (auth.status === "signedOut") router.replace(`/${lang}/login`);
    else if (auth.status === "signedIn" && auth.profile?.role !== "coach") router.replace(`/${lang}/home`);
  }, [auth, lang, router]);

  if (!isCoach) return <p className="pt-6 text-steel">{dict.home.loading}</p>;

  return (
    <section className="flex flex-col gap-6 pt-6">
      <Link href={`/${lang}/home`} className="self-start text-sm font-medium text-plate-blue underline-offset-4 hover:underline">
        {dict.studentPage.back}
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight">{t.title}</h1>
        {!creating && (
          <button type="button" onClick={() => setCreating(true)} className="btn-secondary">
            {t.create}
          </button>
        )}
      </div>
      {creating && <CustomExerciseForm uid={auth.user.uid} dict={dict} onDone={() => setCreating(false)} />}
      <ExerciseLibrary uid={auth.user.uid} dict={dict} />
    </section>
  );
}
