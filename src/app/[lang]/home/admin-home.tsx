"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { collection, deleteField, doc, onSnapshot, serverTimestamp, updateDoc } from "firebase/firestore";
import { firebase } from "@/lib/firebase";
import type { Dictionary } from "../dictionaries";
import type { Coach, CoachPrivate } from "./coach";

type Row = Coach & { id: string };
const SECTIONS = ["pending", "approved", "suspended", "rejected"] as const;

export function AdminHome({ dict }: { dict: Dictionary }) {
  const t = dict.admin;
  const [coaches, setCoaches] = useState<Row[] | null>(null);
  const [details, setDetails] = useState<Record<string, CoachPrivate>>({});
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const { db } = firebase();
    // shortcut: loads every coach; add a status filter + pagination once there are hundreds.
    const stopCoaches = onSnapshot(collection(db, "coaches"), (snap) =>
      setCoaches(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Coach) }))),
    );
    const stopDetails = onSnapshot(collection(db, "coachPrivate"), (snap) =>
      setDetails(Object.fromEntries(snap.docs.map((d) => [d.id, d.data() as CoachPrivate]))),
    );
    return () => {
      stopCoaches();
      stopDetails();
    };
  }, []);

  async function review(id: string, status: Coach["status"], rejectionReason?: string) {
    setError(false);
    try {
      await updateDoc(doc(firebase().db, "coaches", id), {
        status,
        rejectionReason: rejectionReason ?? deleteField(),
        reviewedAt: serverTimestamp(),
      });
      setRejecting(null);
    } catch (err) {
      console.error(err);
      setError(true);
    }
  }

  if (!coaches) return <p className="text-steel">{dict.home.loading}</p>;

  return (
    <section className="flex flex-col gap-8">
      <h1 className="text-3xl font-bold tracking-tight">{t.title}</h1>
      {error && (
        <p role="alert" className="rounded-md bg-plate-red/10 px-3 py-2 text-plate-red">
          {t.actionError}
        </p>
      )}

      {SECTIONS.map((status) => {
        const rows = coaches.filter((c) => c.status === status);
        if (rows.length === 0 && status !== "pending") return null;
        return (
          <div key={status} className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold">
              {t[status]} ({rows.length})
            </h2>
            {rows.length === 0 && <p className="text-steel">{t.pendingEmpty}</p>}

            {rows.map((c) => (
              <article key={c.id} className="flex flex-col gap-3 rounded-lg border border-graphite/10 bg-white p-4">
                <div className="flex items-center gap-3">
                  <Image src={c.photo} alt="" width={56} height={56} unoptimized className="size-14 rounded-full object-cover" />
                  <div>
                    <p className="font-semibold">{c.displayName}</p>
                    <p className="text-sm text-steel">
                      {c.priceTND} {t.price}
                    </p>
                  </div>
                </div>

                {status === "pending" && (
                  <>
                    <p dir="auto" className="whitespace-pre-line">{c.bio}</p>
                    <p className="text-sm">{c.specialties.map((s) => dict.specialties[s]).join(", ")}</p>
                    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                      <dt className="text-steel">{t.phone}</dt>
                      <dd dir="ltr" className="text-start">{details[c.id]?.phone ?? t.none}</dd>
                      <dt className="text-steel">{t.social}</dt>
                      <dd className="truncate">{c.socialLink ? <ExternalLink href={c.socialLink} /> : t.none}</dd>
                      <dt className="text-steel">{t.certificate}</dt>
                      <dd className="truncate">
                        {details[c.id]?.certificateLink ? <ExternalLink href={details[c.id].certificateLink} /> : t.none}
                      </dd>
                    </dl>
                  </>
                )}

                {status === "rejected" && <p className="text-sm text-steel">{c.rejectionReason}</p>}

                {rejecting === c.id ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      review(c.id, "rejected", String(new FormData(e.currentTarget).get("reason")).trim());
                    }}
                    className="flex flex-col gap-2"
                  >
                    <label className="flex flex-col gap-1.5 text-sm font-medium">
                      {t.rejectReason}
                      <textarea name="reason" required minLength={5} maxLength={500} rows={3} className="field" />
                    </label>
                    <div className="flex gap-2">
                      <button type="submit" className="btn bg-plate-red text-white hover:bg-plate-red/90">
                        {t.confirmReject}
                      </button>
                      <button type="button" onClick={() => setRejecting(null)} className="btn-secondary">
                        {t.cancel}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="flex gap-2">
                    {status === "pending" && (
                      <>
                        <button type="button" onClick={() => review(c.id, "approved")} className="btn-primary">
                          {t.approve}
                        </button>
                        <button type="button" onClick={() => setRejecting(c.id)} className="btn-secondary">
                          {t.reject}
                        </button>
                      </>
                    )}
                    {status === "approved" && (
                      <button type="button" onClick={() => review(c.id, "suspended")} className="btn-secondary">
                        {t.suspend}
                      </button>
                    )}
                    {status === "suspended" && (
                      <button type="button" onClick={() => review(c.id, "approved")} className="btn-secondary">
                        {t.reactivate}
                      </button>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>
        );
      })}
    </section>
  );
}

function ExternalLink({ href }: { href: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" dir="ltr" className="text-plate-blue underline underline-offset-4">
      {href}
    </a>
  );
}
