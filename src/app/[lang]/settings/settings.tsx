"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { doc, onSnapshot, writeBatch } from "firebase/firestore";
import { firebase } from "@/lib/firebase";
import { resizePhoto } from "@/lib/image";
import { logOut, useAuth, type Profile } from "../auth-provider";
import { Brackets } from "../brackets";
import type { Dictionary } from "../dictionaries";
import { Avatar } from "../home/avatar";
import type { Coach, CoachPrivate } from "../home/coach";
import { CoachProfileForm } from "../home/coach-profile-form";
import { isOpen, useCurrentRelationship } from "../home/relationship";
import { useBodyMetrics } from "../progress/progress-data";

// "Mon profil": a card with the photo and info, an edit form, and sign-out.
export function Settings({ dict }: { dict: Dictionary }) {
  const t = dict.settings;
  const auth = useAuth();
  const router = useRouter();
  const { lang } = useParams<{ lang: string }>();

  useEffect(() => {
    if (auth.status === "signedOut") router.replace(`/${lang}/login`);
  }, [auth, lang, router]);

  if (auth.status !== "signedIn" || !auth.profile) return null;
  const { uid, email } = auth.user;
  const props = { uid, email: email ?? "", profile: auth.profile, dict };

  return (
    <section className="flex flex-col gap-6 pt-2">
      <h1 className="title text-3xl">{t.title}</h1>
      {auth.profile.role === "coach" ? <CoachProfile {...props} /> : auth.profile.role === "student" ? <StudentProfile {...props} /> : <PersonProfile {...props} />}
      <button type="button" onClick={() => logOut(lang)} className="btn-secondary self-start text-plate-red">
        {t.signOut}
      </button>
    </section>
  );
}

type Props = { uid: string; email: string; profile: Profile; dict: Dictionary };

function StudentProfile(props: Props) {
  const { uid, profile, dict } = props;
  const t = dict.settings;
  const { lang } = useParams<{ lang: string }>();
  const current = useCurrentRelationship(uid);
  const metrics = useBodyMetrics(uid);
  const rel = current?.data;
  const weight = metrics?.at(-1)?.weightKg;

  return (
    <PersonProfile {...props} relId={current && isOpen(current.data) ? current.id : undefined}>
      <Row label={t.coach}>
        {rel?.status === "active" ? (
          rel.coachName
        ) : rel?.status === "pending" ? (
          `${rel.coachName} · ${t.requestPending}`
        ) : (
          <Link href={`/${lang}/home`} className="link">
            {t.findCoach}
          </Link>
        )}
      </Row>
      {rel && <Row label={t.goal}>{dict.intake.goalOptions[rel.intake.goal]}</Row>}
      {rel && <Row label={t.height}>{rel.intake.heightCm} cm</Row>}
      {weight !== undefined && (
        <Row label={t.weight}>
          {new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(weight)} {dict.training.kg}
        </Row>
      )}
      <Row label={t.memberSince}>{since(profile, lang)}</Row>
    </PersonProfile>
  );
}

const since = (profile: Profile, lang: string) =>
  profile.createdAt ? new Intl.DateTimeFormat(lang === "ar" ? "ar-TN" : "fr-TN", { month: "long", year: "numeric" }).format(profile.createdAt.toDate()) : "–";

// Students and admins: name and photo live on users/{uid}. relId = open request to keep in sync.
function PersonProfile({ uid, email, profile, dict, relId, children }: Props & { relId?: string; children?: ReactNode }) {
  const [editing, setEditing] = useState(false);
  if (editing) return <PersonForm uid={uid} profile={profile} relId={relId} t={dict.settings} onDone={() => setEditing(false)} />;
  return (
    <ProfileCard name={profile.displayName} photo={profile.photoURL} role={dict.settings.roles[profile.role]} email={email} onEdit={() => setEditing(true)} t={dict.settings}>
      {children}
    </ProfileCard>
  );
}

function CoachProfile({ uid, email, profile, dict }: Props) {
  const t = dict.settings;
  const { lang } = useParams<{ lang: string }>();
  // undefined = loading, null = profile not submitted yet
  const [coach, setCoach] = useState<Coach | null | undefined>(undefined);
  const [details, setDetails] = useState<CoachPrivate | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    const { db } = firebase();
    const stopCoach = onSnapshot(doc(db, "coaches", uid), (s) => setCoach(s.exists() ? (s.data() as Coach) : null));
    const stopDetails = onSnapshot(doc(db, "coachPrivate", uid), (s) => setDetails(s.exists() ? (s.data() as CoachPrivate) : null));
    return () => {
      stopCoach();
      stopDetails();
    };
  }, [uid]);

  if (coach === undefined || details === undefined) return <p className="text-muted">{dict.home.loading}</p>;
  if (editing) {
    return (
      <CoachProfileForm
        uid={uid}
        coach={coach}
        details={details}
        defaultName={profile.displayName}
        dict={dict}
        onSubmitted={() => setEditing(false)}
        onCancel={() => setEditing(false)}
      />
    );
  }

  return (
    <>
      <ProfileCard
        name={coach?.displayName ?? profile.displayName}
        photo={coach?.photo || profile.photoURL}
        role={t.roles.coach}
        email={email}
        // The rules refuse edits while suspended.
        onEdit={coach?.status === "suspended" ? undefined : () => setEditing(true)}
        t={t}
      >
        {coach ? (
          <>
            <Row label={t.status}>
              <span className={`chip ${STATUS_STYLE[coach.status]}`}>{t.statuses[coach.status]}</span>
            </Row>
            <Row label={t.specialties}>
              <span className="flex flex-wrap justify-end gap-1.5">
                {coach.specialties.map((s) => (
                  <span key={s} className="chip bg-white/5 text-fg">
                    {dict.specialties[s]}
                  </span>
                ))}
              </span>
            </Row>
            <Row label={t.price}>
              <span className="figure">{coach.priceTND}</span> {dict.directory.perMonth}
            </Row>
            {details && (
              <Row label={t.phone}>
                <span dir="ltr">{details.phone}</span>
              </Row>
            )}
            {coach.socialLink && (
              <Row label={t.social}>
                <a href={coach.socialLink} target="_blank" rel="noopener noreferrer" className="link" dir="ltr">
                  {coach.socialLink.replace(/^https?:\/\/(www\.)?/, "").slice(0, 30)}
                </a>
              </Row>
            )}
            <Row label={t.memberSince}>{since(profile, lang)}</Row>
          </>
        ) : undefined}
      </ProfileCard>

      {!coach && <p className="text-muted">{t.completeProfile}</p>}

      {coach?.bio && (
        <div className="surface p-4">
          <p className="eyebrow mb-2">{t.bio}</p>
          <p dir="auto" className="whitespace-pre-line">
            {coach.bio}
          </p>
        </div>
      )}

      {coach?.status === "approved" && (
        <Link href={`/${lang}/coach/${uid}`} className="link self-start">
          {t.publicProfile}
        </Link>
      )}
    </>
  );
}

const STATUS_STYLE: Record<Coach["status"], string> = {
  approved: "bg-brand/15 text-brand-light",
  pending: "bg-plate-yellow/15 text-plate-yellow",
  rejected: "bg-plate-red/15 text-plate-red",
  suspended: "bg-plate-red/15 text-plate-red",
};

function ProfileCard({
  name,
  photo,
  role,
  email,
  onEdit,
  t,
  children,
}: {
  name: string;
  photo: string | null;
  role: string;
  email: string;
  onEdit?: () => void;
  t: Dictionary["settings"];
  children?: ReactNode;
}) {
  return (
    <div className="surface overflow-hidden">
      {/* Floodlit band behind the photo; the corner marks frame the identity part only. */}
      <div className="relative">
        <Brackets />
        <div aria-hidden className="h-24 bg-linear-to-br from-brand/30 via-brand/5 to-transparent" />
        <div className="-mt-14 flex flex-col items-center gap-1 px-4 pb-6 text-center">
          <span className="glow rounded-full ring-4 ring-panel">
            <Avatar name={name} photo={photo} size={104} />
          </span>
          <p dir="auto" className="title mt-2 text-2xl">
            {name || "–"}
          </p>
          <span className="chip bg-brand/15 text-brand-light">{role}</span>
          <p className="mt-1 max-w-full truncate text-sm text-muted" dir="ltr">
            {email}
          </p>
          {onEdit && (
            <button type="button" onClick={onEdit} className="btn-secondary mt-3 py-2 text-sm">
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
              </svg>
              {t.edit}
            </button>
          )}
        </div>
      </div>
      {children && <dl className="flex flex-col divide-y divide-white/10 border-t border-white/10">{children}</dl>}
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <dt className="shrink-0 text-sm text-muted">{label}</dt>
      <dd dir="auto" className="min-w-0 text-end font-medium">
        {children}
      </dd>
    </div>
  );
}

function PersonForm({ uid, profile, relId, t, onDone }: { uid: string; profile: Profile; relId?: string; t: Dictionary["settings"]; onDone: () => void }) {
  const [photo, setPhoto] = useState(profile.photoURL);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const displayName = String(new FormData(e.currentTarget).get("displayName")).trim();
    setBusy(true);
    setError(false);
    try {
      const { db } = firebase();
      const batch = writeBatch(db);
      batch.update(doc(db, "users", uid), { displayName, photoURL: photo });
      // The coach's list shows the copy stored on the request.
      if (relId) batch.update(doc(db, "relationships", relId), { studentName: displayName, studentPhotoURL: photo });
      await batch.commit();
      onDone();
    } catch (err) {
      console.error(err);
      setError(true);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="surface relative flex flex-col gap-5 p-5">
      <Brackets />
      <h2 className="title text-xl">{t.editTitle}</h2>
      <div className="flex flex-wrap items-center gap-4">
        {photo ? (
          <Image src={photo} alt="" width={80} height={80} unoptimized className="size-20 rounded-full object-cover" />
        ) : (
          <Avatar name={profile.displayName} photo={null} size={80} />
        )}
        <div className="flex flex-wrap gap-2">
          <label className="btn-secondary cursor-pointer py-2 text-sm has-focus-visible:outline-2 has-focus-visible:outline-brand">
            {photo ? t.photoChange : t.photoAdd}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file) setPhoto(await resizePhoto(file));
              }}
            />
          </label>
          {photo && (
            <button type="button" onClick={() => setPhoto(null)} className="btn-secondary py-2 text-sm text-plate-red">
              {t.photoRemove}
            </button>
          )}
        </div>
      </div>
      <label className="flex flex-col gap-1.5 font-medium">
        {t.name}
        <input name="displayName" required minLength={2} maxLength={60} defaultValue={profile.displayName} dir="auto" className="field" />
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
