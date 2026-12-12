"use client";

import { useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Timestamp, doc, getDoc, onSnapshot, serverTimestamp, updateDoc } from "firebase/firestore";
import { firebase } from "@/lib/firebase";
import { useAuth } from "../../auth-provider";
import type { Dictionary } from "../../dictionaries";
import { Avatar } from "../../home/avatar";
import { MONTH_MS, isPaymentDue, type BodyMetric, type Relationship } from "../../home/relationship";
import { StudentPrograms } from "../../program/student-programs";
import { ProgressDashboard } from "../../progress/progress-dashboard";

// Coach's view of one request or student (relationships/{id}).
export function StudentDetail({ dict }: { dict: Dictionary }) {
  const t = dict.studentPage;
  const auth = useAuth();
  const router = useRouter();
  const { lang, id } = useParams<{ lang: string; id: string }>();
  // undefined = loading, null = not found / not this coach's (the rules refuse the read)
  const [rel, setRel] = useState<Relationship | null | undefined>(undefined);
  const [metric, setMetric] = useState<BodyMetric | null>(null);
  const [declining, setDeclining] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (auth.status === "signedOut") router.replace(`/${lang}/login`);
  }, [auth, lang, router]);

  const signedIn = auth.status === "signedIn";
  useEffect(() => {
    if (!signedIn) return;
    return onSnapshot(
      doc(firebase().db, "relationships", id),
      (snap) => setRel(snap.exists() ? (snap.data() as Relationship) : null),
      () => setRel(null),
    );
  }, [signedIn, id]);

  const studentId = rel?.studentId;
  const bodyMetricId = rel?.bodyMetricId;
  useEffect(() => {
    if (!studentId || !bodyMetricId) return;
    getDoc(doc(firebase().db, "students", studentId, "bodyMetrics", bodyMetricId))
      .then((snap) => setMetric((snap.data() as BodyMetric) ?? null))
      .catch(() => setMetric(null)); // no longer this coach's student
  }, [studentId, bodyMetricId]);

  if (rel === undefined) return <p className="pt-6 text-muted">{dict.home.loading}</p>;
  const isMine = auth.status === "signedIn" && rel?.coachId === auth.user.uid;
  if (!rel || !isMine || (rel.status !== "pending" && rel.status !== "active")) return <p className="pt-6 text-muted">{t.notFound}</p>;

  const date = (ts: Timestamp) => new Intl.DateTimeFormat(lang === "ar" ? "ar-TN" : "fr-TN", { dateStyle: "long" }).format(ts.toDate());

  async function update(data: Record<string, unknown>, done?: () => void) {
    setBusy(true);
    setError(false);
    try {
      await updateDoc(doc(firebase().db, "relationships", id), data);
      done?.();
    } catch (err) {
      console.error(err);
      setError(true);
    }
    setBusy(false);
  }

  const accept = () => update({ status: "active", acceptedAt: serverTimestamp(), paidUntil: Timestamp.fromMillis(Date.now() + MONTH_MS) });
  // Paying late starts the new month today; paying early extends the current one.
  const markPaid = () =>
    update({ paidUntil: Timestamp.fromMillis(Math.max(rel.paidUntil?.toMillis() ?? 0, Date.now()) + MONTH_MS) });
  const remove = () => {
    if (confirm(t.removeConfirm.replace("{name}", rel.studentName))) {
      update({ status: "ended", endedAt: serverTimestamp(), endedBy: "coach" }, () => router.replace(`/${lang}/home`));
    }
  };

  const i = rel.intake;
  const it = dict.intake;
  const due = isPaymentDue(rel);

  return (
    <article className="flex flex-col gap-6 pt-6">
      <Link href={`/${lang}/home`} className="self-start link text-sm">
        {t.back}
      </Link>

      <div className="flex items-center gap-4">
        <Avatar name={rel.studentName} photo={rel.studentPhotoURL} size={72} />
        <div>
          <h1 className="text-3xl title">{rel.studentName}</h1>
          {rel.status === "pending" && <p className="text-muted">{t.requestedOn.replace("{date}", date(rel.requestedAt))}</p>}
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-md bg-plate-red/10 px-3 py-2 text-plate-red">
          {t.actionError}
        </p>
      )}

      {rel.status === "pending" &&
        (declining ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const reason = String(new FormData(e.currentTarget).get("reason")).trim();
              update({ status: "declined", declineReason: reason }, () => router.replace(`/${lang}/home`));
            }}
            className="flex flex-col gap-3 surface p-4"
          >
            <label className="flex flex-col gap-1.5 font-medium">
              {t.declineReason}
              <textarea name="reason" maxLength={500} rows={3} dir="auto" className="field" />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={busy} className="btn bg-plate-red text-white hover:bg-plate-red/90">
                {t.confirmDecline}
              </button>
              <button type="button" onClick={() => setDeclining(false)} className="btn-secondary">
                {t.cancel}
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={accept} disabled={busy} className="btn-primary">
              {t.accept}
            </button>
            <button type="button" onClick={() => setDeclining(true)} disabled={busy} className="btn-secondary">
              {t.decline}
            </button>
          </div>
        ))}

      {rel.status === "active" && rel.paidUntil && (
        <div className={`flex flex-col gap-3 rounded-xl p-4 ${due ? "bg-plate-red/10" : "bg-plate-green/10"}`}>
          <p className={`font-semibold ${due ? "text-plate-red" : ""}`}>
            {(due ? t.overdue : t.paidUntil).replace("{date}", date(rel.paidUntil))}
          </p>
          <button type="button" onClick={markPaid} disabled={busy} className="btn-primary self-start">
            {t.markPaid}
          </button>
        </div>
      )}

      {rel.status === "active" && <StudentPrograms relId={id} studentId={rel.studentId} coachId={rel.coachId} dict={dict} />}

      {rel.status === "active" && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">{dict.progress.coachTitle}</h2>
          <ProgressDashboard studentId={rel.studentId} dict={dict} coach={{ coachId: rel.coachId, relId: id }} />
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{t.intakeTitle}</h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 surface p-4">
          <Row label={it.gender}>{i.gender === "male" ? it.male : it.female}</Row>
          <Row label={it.age}>{i.age}</Row>
          <Row label={it.height}>{i.heightCm}</Row>
          <Row label={it.goal}>{it.goalOptions[i.goal]}</Row>
          <Row label={it.targetWeight}>{i.targetWeightKg ?? t.none}</Row>
          <Row label={it.experience}>{it.levels[i.experience]}</Row>
          <Row label={it.days}>{i.daysPerWeek}</Row>
          <Row label={it.injuries}>{i.injuries}</Row>
          <Row label={it.notes}>{i.notes || t.none}</Row>
        </dl>
      </section>

      {metric && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">{t.inbodyOn.replace("{date}", date(metric.date))}</h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 surface p-4">
            <Row label={it.weight}>{metric.weightKg}</Row>
            <Row label={it.bodyFat}>{metric.bodyFatPct}</Row>
            <Row label={it.muscle}>{metric.skeletalMuscleKg}</Row>
            <Row label={t.bmi}>{metric.bmi}</Row>
          </dl>
          {metric.printout && (
            <a href={metric.printout} target="_blank" rel="noopener noreferrer" className="self-start">
              <Image src={metric.printout} alt={t.printout} width={240} height={320} unoptimized className="h-auto w-48 rounded-md border border-fg/10" />
            </a>
          )}
        </section>
      )}

      {rel.status === "active" && (
        <button type="button" onClick={remove} disabled={busy} className="self-start text-sm font-semibold text-plate-red underline-offset-4 hover:underline">
          {t.remove}
        </button>
      )}
    </article>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted">{label}</dt>
      <dd dir="auto" className="whitespace-pre-line">
        {children}
      </dd>
    </>
  );
}
