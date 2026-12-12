"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import { firebase } from "@/lib/firebase";
import { useAuth } from "../auth-provider";
import type { Dictionary } from "../dictionaries";

export function Settings({ t }: { t: Dictionary["settings"] }) {
  const auth = useAuth();
  const router = useRouter();
  const { lang } = useParams<{ lang: string }>();

  useEffect(() => {
    if (auth.status === "signedOut") router.replace(`/${lang}/login`);
  }, [auth, lang, router]);

  if (auth.status !== "signedIn") return null;

  return (
    <section className="flex flex-col gap-6 pt-6">
      <h1 className="text-3xl title">{t.title}</h1>
      <div className="surface p-4">
        <h2 className="font-semibold">{t.account}</h2>
        <p className="text-steel" dir="ltr">
          {auth.user.email}
        </p>
      </div>
      <button type="button" onClick={() => signOut(firebase().auth)} className="btn-secondary self-start text-plate-red">
        {t.signOut}
      </button>
    </section>
  );
}
