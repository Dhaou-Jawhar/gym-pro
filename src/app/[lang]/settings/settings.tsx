"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { logOut, useAuth } from "../auth-provider";
import type { Dictionary } from "../dictionaries";
import { Avatar } from "../home/avatar";

// "Mon profil": who you are in the app, plus sign-out.
export function Settings({ t }: { t: Dictionary["settings"] }) {
  const auth = useAuth();
  const router = useRouter();
  const { lang } = useParams<{ lang: string }>();

  useEffect(() => {
    if (auth.status === "signedOut") router.replace(`/${lang}/login`);
  }, [auth, lang, router]);

  if (auth.status !== "signedIn" || !auth.profile) return null;
  const { displayName, photoURL, role } = auth.profile;

  return (
    <section className="flex flex-col gap-6 pt-2">
      <div>
        <p className="eyebrow">{t.roles[role]}</p>
        <h1 className="title text-3xl">{t.title}</h1>
      </div>

      <div className="surface flex items-center gap-4 p-4">
        <Avatar name={displayName} photo={photoURL} size={64} />
        <div className="min-w-0">
          <p dir="auto" className="truncate text-lg font-semibold">
            {displayName}
          </p>
          <p className="truncate text-muted" dir="ltr">
            {auth.user.email}
          </p>
        </div>
      </div>

      {role === "coach" && (
        <Link href={`/${lang}/coach/${auth.user.uid}`} className="link self-start">
          {t.publicProfile}
        </Link>
      )}

      <button type="button" onClick={() => logOut(lang)} className="btn-secondary self-start text-plate-red">
        {t.signOut}
      </button>
    </section>
  );
}
