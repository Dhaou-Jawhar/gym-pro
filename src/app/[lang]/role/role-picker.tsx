"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { firebase } from "@/lib/firebase";
import { useAuth } from "../auth-provider";
import type { Dictionary } from "../dictionaries";

export function RolePicker({ t }: { t: Dictionary["role"] }) {
  const auth = useAuth();
  const router = useRouter();
  const { lang } = useParams<{ lang: string }>();
  const [role, setRole] = useState<"coach" | "student" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (auth.status === "signedOut") router.replace(`/${lang}/login`);
    if (auth.status === "signedIn" && auth.profile) router.replace(`/${lang}/home`);
  }, [auth, lang, router]);

  async function save() {
    if (auth.status !== "signedIn" || !role) return;
    setBusy(true);
    setError(false);
    const { user } = auth;
    try {
      await setDoc(doc(firebase().db, "users", user.uid), {
        role,
        displayName: user.displayName ?? "",
        photoURL: user.photoURL,
        locale: lang,
        createdAt: serverTimestamp(),
      });
      // The profile snapshot updates useAuth, and the effect above sends us home.
    } catch {
      setError(true);
      setBusy(false);
    }
  }

  const options = [
    { value: "coach", label: t.coach, desc: t.coachDesc },
    { value: "student", label: t.student, desc: t.studentDesc },
  ] as const;

  return (
    <section className="flex flex-col gap-6 pt-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{t.title}</h1>
        <p className="mt-2 text-steel">{t.subtitle}</p>
      </div>

      <fieldset className="flex flex-col gap-3">
        {options.map((o) => (
          <label
            key={o.value}
            className="flex cursor-pointer gap-4 rounded-lg border-2 border-graphite/10 bg-white p-4 has-checked:border-plate-blue has-focus-visible:outline-2 has-focus-visible:outline-plate-blue"
          >
            <input
              type="radio"
              name="role"
              value={o.value}
              checked={role === o.value}
              onChange={() => setRole(o.value)}
              className="mt-1 size-5 accent-plate-blue"
            />
            <span>
              <span className="block text-lg font-semibold">{o.label}</span>
              <span className="block text-steel">{o.desc}</span>
            </span>
          </label>
        ))}
      </fieldset>

      {error && (
        <p role="alert" className="rounded-md bg-plate-red/10 px-3 py-2 text-plate-red">
          {t.error}
        </p>
      )}

      <button type="button" onClick={save} disabled={!role || busy || auth.status !== "signedIn"} className="btn-primary">
        {t.continue}
      </button>
    </section>
  );
}
