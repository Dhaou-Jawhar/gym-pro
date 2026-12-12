"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import { doc, serverTimestamp, writeBatch } from "firebase/firestore";
import { firebase } from "@/lib/firebase";
import type { Dictionary } from "../dictionaries";
import { resizePhoto } from "@/lib/image";
import { SPECIALTIES, type Coach, type CoachPrivate } from "./coach";

type Props = {
  uid: string;
  coach: Coach | null;
  details: CoachPrivate | null;
  defaultName: string;
  dict: Dictionary;
  onSubmitted: () => void;
  onCancel?: () => void;
};

export function CoachProfileForm({ uid, coach, details, defaultName, dict, onSubmitted, onCancel }: Props) {
  const t = dict.coach;
  const isApproved = coach?.status === "approved";
  const [photo, setPhoto] = useState(coach?.photo ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const value = (name: string) => String(form.get(name) ?? "").trim();
    const specialties = form.getAll("specialties");
    if (!photo) return setError(t.photoRequired);
    if (specialties.length === 0) return setError(t.specialtiesRequired);

    setError(null);
    setBusy(true);
    try {
      const priceTND = Number(value("priceTND"));
      // Approved coaches edit live; a new price goes back to review (the rules enforce the same).
      const status = coach?.status === "approved" && priceTND === coach.priceTND ? "approved" : "pending";
      const { db } = firebase();
      const batch = writeBatch(db);
      // Full overwrite on purpose: resubmitting clears the previous rejection reason.
      batch.set(doc(db, "coaches", uid), {
        displayName: value("displayName"),
        photo,
        bio: value("bio"),
        specialties,
        priceTND,
        socialLink: value("socialLink"),
        status,
        submittedAt: serverTimestamp(),
      });
      batch.set(doc(db, "coachPrivate", uid), { phone: value("phone"), certificateLink: value("certificateLink") });
      // Same name and photo in the header avatar and "Mon profil".
      batch.update(doc(db, "users", uid), { displayName: value("displayName"), photoURL: photo });
      await batch.commit();
      onSubmitted();
    } catch (err) {
      console.error(err);
      setError(t.saveError);
      setBusy(false);
    }
  }

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl title">{t.formTitle}</h1>
        <p className="mt-2 text-muted">{isApproved ? t.editHint : t.formHint}</p>
      </div>

      {coach?.status === "rejected" && (
        <div role="alert" className="rounded-md bg-plate-red/10 px-4 py-3">
          <p className="font-semibold text-plate-red">{t.rejected}</p>
          <p className="mt-1">{coach.rejectionReason}</p>
          <p className="mt-2 text-sm text-muted">{t.rejectedHint}</p>
        </div>
      )}

      <form onSubmit={onSubmit} className="flex flex-col gap-5">
        <div className="flex items-center gap-4">
          {photo ? (
            <Image src={photo} alt="" width={80} height={80} unoptimized className="size-20 rounded-full object-cover" />
          ) : (
            <span className="size-20 rounded-full bg-fg/10" />
          )}
          <label className="btn-secondary cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-brand">
            {photo ? t.photoChange : t.photo}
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
        </div>

        <label className="flex flex-col gap-1.5 font-medium">
          {t.name}
          <input name="displayName" required minLength={2} maxLength={60} defaultValue={coach?.displayName ?? defaultName} className="field" />
        </label>

        <label className="flex flex-col gap-1.5 font-medium">
          {t.bio}
          <textarea
            name="bio"
            required
            minLength={20}
            maxLength={1000}
            rows={5}
            dir="auto"
            defaultValue={coach?.bio}
            className="field"
          />
          <span className="text-sm font-normal text-muted">{t.bioHint}</span>
        </label>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 font-medium">{t.specialties}</legend>
          <div className="flex flex-wrap gap-2">
            {SPECIALTIES.map((s) => (
              <label
                key={s}
                className="cursor-pointer rounded-full border border-fg/20 bg-panel px-4 py-2 has-checked:border-brand has-checked:bg-brand has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-brand"
              >
                <input type="checkbox" name="specialties" value={s} defaultChecked={coach?.specialties.includes(s)} className="sr-only" />
                {dict.specialties[s]}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="flex flex-col gap-1.5 font-medium">
          {t.price}
          <input name="priceTND" type="number" required min={1} max={10000} step={1} defaultValue={coach?.priceTND} dir="ltr" className="field" />
          {isApproved && <span className="text-sm font-normal text-muted">{t.priceReviewHint}</span>}
        </label>

        <label className="flex flex-col gap-1.5 font-medium">
          {t.phone}
          <input name="phone" type="tel" required pattern="[0-9+ ]{8,20}" autoComplete="tel" defaultValue={details?.phone} dir="ltr" className="field" />
          <span className="text-sm font-normal text-muted">{t.phoneHint}</span>
        </label>

        <label className="flex flex-col gap-1.5 font-medium">
          {t.social}
          <input name="socialLink" type="url" maxLength={300} defaultValue={coach?.socialLink} dir="ltr" placeholder="https://instagram.com/…" className="field" />
        </label>

        <label className="flex flex-col gap-1.5 font-medium">
          {t.certificate}
          <input name="certificateLink" type="url" maxLength={300} defaultValue={details?.certificateLink} dir="ltr" className="field" />
          <span className="text-sm font-normal text-muted">{t.certificateHint}</span>
        </label>

        {error && (
          <p role="alert" className="rounded-md bg-plate-red/10 px-3 py-2 text-plate-red">
            {error}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={busy} className="btn-primary">
            {isApproved ? t.saveChanges : t.submit}
          </button>
          {onCancel && (
            <button type="button" onClick={onCancel} className="btn-secondary">
              {dict.exercises.cancel}
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
