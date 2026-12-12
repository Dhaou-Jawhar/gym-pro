"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import { collection, doc, getDoc, serverTimestamp, writeBatch } from "firebase/firestore";
import { firebase } from "@/lib/firebase";
import { shrinkImage } from "@/lib/image";
import { useAuth } from "../../../auth-provider";
import type { Dictionary } from "../../../dictionaries";
import type { Coach } from "../../../home/coach";
import { EXPERIENCE, GOALS, isOpen, useCurrentRelationship } from "../../../home/relationship";

export function IntakeForm({ dict }: { dict: Dictionary }) {
  const t = dict.intake;
  const auth = useAuth();
  const router = useRouter();
  const { lang, uid: coachId } = useParams<{ lang: string; uid: string }>();
  const student = auth.status === "signedIn" && auth.profile?.role === "student" ? auth : null;
  const current = useCurrentRelationship(student?.user.uid ?? null);
  const [coach, setCoach] = useState<Coach | null | undefined>(undefined);
  const [printout, setPrintout] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getDoc(doc(firebase().db, "coaches", coachId))
      .then((snap) => setCoach(snap.exists() && snap.get("status") === "approved" ? (snap.data() as Coach) : null))
      .catch(() => setCoach(null));
  }, [coachId]);

  useEffect(() => {
    if (auth.status === "signedOut") router.replace(`/${lang}/login`);
    else if (auth.status === "signedIn" && !auth.profile) router.replace(`/${lang}/role`);
    else if (auth.status === "signedIn" && auth.profile?.role !== "student") router.replace(`/${lang}/home`);
    // Already has a coach or a pending request: home shows that state.
    else if (isOpen(current?.data)) router.replace(`/${lang}/home`);
  }, [auth, current, lang, router]);

  if (!student || coach === undefined || current === undefined) return <p className="pt-6 text-steel">{dict.home.loading}</p>;
  if (coach === null) return <p className="pt-6 text-steel">{dict.coachPage.notFound}</p>;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!student || !coach) return;
    const form = new FormData(e.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    const num = (name: string) => Number(form.get(name));
    const heightCm = num("heightCm");
    const weightKg = num("weightKg");

    setError(false);
    setBusy(true);
    try {
      const { db } = firebase();
      const uid = student.user.uid;
      const relRef = doc(collection(db, "relationships"));
      const metricRef = doc(collection(db, "students", uid, "bodyMetrics"));
      // All three in one batch: the rules check them together to enforce one coach at a time.
      const batch = writeBatch(db);
      batch.set(metricRef, {
        date: serverTimestamp(),
        weightKg,
        bodyFatPct: num("bodyFatPct"),
        skeletalMuscleKg: num("skeletalMuscleKg"),
        bmi: Math.round((weightKg / (heightCm / 100) ** 2) * 10) / 10,
        printout,
      });
      batch.set(relRef, {
        coachId,
        studentId: uid,
        coachName: coach.displayName,
        studentName: student.profile!.displayName,
        studentPhotoURL: student.profile!.photoURL,
        status: "pending",
        intake: {
          age: num("age"),
          gender: text("gender"),
          heightCm,
          goal: text("goal"),
          targetWeightKg: text("targetWeightKg") ? num("targetWeightKg") : null,
          notes: text("notes"),
          experience: text("experience"),
          daysPerWeek: num("daysPerWeek"),
          injuries: text("injuries"),
        },
        bodyMetricId: metricRef.id,
        requestedAt: serverTimestamp(),
      });
      batch.set(doc(db, "students", uid), { currentRelationshipId: relRef.id });
      await batch.commit();
      router.replace(`/${lang}/home`);
    } catch (err) {
      console.error(err);
      setError(true);
      setBusy(false);
    }
  }

  return (
    <section className="flex flex-col gap-6 pt-6">
      <div className="flex items-center gap-4">
        <Image src={coach.photo} alt="" width={64} height={64} unoptimized className="size-16 rounded-full object-cover" />
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {t.title} {coach.displayName}
          </h1>
          <p className="text-steel">{t.hint}</p>
        </div>
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-8">
        <Section title={t.aboutYou}>
          <Choice name="gender" label={t.gender} options={[["male", t.male], ["female", t.female]]} />
          <div className="grid grid-cols-2 gap-4">
            <NumberField name="age" label={t.age} min={12} max={100} step={1} />
            <NumberField name="heightCm" label={t.height} min={100} max={250} step={1} />
          </div>
        </Section>

        <Section title={t.inbody}>
          <div className="grid grid-cols-2 gap-4">
            <NumberField name="weightKg" label={t.weight} min={20} max={400} step={0.1} />
            <NumberField name="bodyFatPct" label={t.bodyFat} min={1} max={80} step={0.1} />
          </div>
          <NumberField name="skeletalMuscleKg" label={t.muscle} min={1} max={150} step={0.1} />
          <p className="text-sm text-steel">{t.bmiNote}</p>
          <div className="flex flex-col gap-2">
            <span className="font-medium">{t.printout}</span>
            {printout && (
              <Image src={printout} alt="" width={240} height={320} unoptimized className="h-auto w-40 rounded-md border border-graphite/10" />
            )}
            <label className="btn-secondary cursor-pointer self-start has-focus-visible:outline-2 has-focus-visible:outline-plate-blue">
              {printout ? t.printoutChange : t.printoutAdd}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) setPrintout(await shrinkImage(file));
                }}
              />
            </label>
          </div>
        </Section>

        <Section title={t.goals}>
          <Choice name="goal" label={t.goal} options={GOALS.map((g) => [g, t.goalOptions[g]])} />
          <NumberField name="targetWeightKg" label={t.targetWeight} min={20} max={400} step={0.1} required={false} />
          <label className="flex flex-col gap-1.5 font-medium">
            {t.notes}
            <textarea name="notes" maxLength={1000} rows={3} dir="auto" className="field" />
          </label>
        </Section>

        <Section title={t.training}>
          <Choice name="experience" label={t.experience} options={EXPERIENCE.map((x) => [x, t.levels[x]])} />
          <NumberField name="daysPerWeek" label={t.days} min={1} max={7} step={1} />
          <label className="flex flex-col gap-1.5 font-medium">
            {t.injuries}
            <textarea name="injuries" required maxLength={500} rows={2} dir="auto" className="field" />
            <span className="text-sm font-normal text-steel">{t.injuriesHint}</span>
          </label>
        </Section>

        {error && (
          <p role="alert" className="rounded-md bg-plate-red/10 px-3 py-2 text-plate-red">
            {t.error}
          </p>
        )}

        <button type="submit" disabled={busy} className="btn-primary">
          {t.submit}
        </button>
      </form>
    </section>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-4">
      <legend className="mb-3 text-lg font-semibold">{title}</legend>
      {children}
    </fieldset>
  );
}

type NumberFieldProps = { name: string; label: string; min: number; max: number; step: number; required?: boolean };

function NumberField({ name, label, min, max, step, required = true }: NumberFieldProps) {
  return (
    <label className="flex flex-col gap-1.5 font-medium">
      {label}
      <input name={name} type="number" inputMode="decimal" required={required} min={min} max={max} step={step} dir="ltr" className="field" />
    </label>
  );
}

function Choice({ name, label, options }: { name: string; label: string; options: [string, string][] }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-col gap-1.5">
      <span className="font-medium">{label}</span>
      <div className="flex flex-wrap gap-2">
        {options.map(([value, text]) => (
          <label
            key={value}
            className="cursor-pointer rounded-full border border-graphite/20 bg-white px-4 py-2 has-checked:border-plate-blue has-checked:bg-plate-blue has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-plate-blue"
          >
            <input type="radio" name={name} value={value} required className="sr-only" />
            {text}
          </label>
        ))}
      </div>
    </div>
  );
}
