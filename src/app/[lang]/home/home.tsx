"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "../auth-provider";
import type { Dictionary } from "../dictionaries";
import { AdminHome } from "./admin-home";
import { CoachHome } from "./coach-home";
import { StudentHome } from "./student-home";

export function Home({ dict }: { dict: Dictionary }) {
  const t = dict.home;
  const auth = useAuth();
  const router = useRouter();
  const { lang } = useParams<{ lang: string }>();

  useEffect(() => {
    if (auth.status === "signedOut") router.replace(`/${lang}/login`);
    if (auth.status === "signedIn" && !auth.profile) router.replace(`/${lang}/role`);
    // Set when a signed-out visitor taps "join" on a coach's profile.
    if (auth.status === "signedIn" && auth.profile?.role === "student") {
      try {
        const returnTo = localStorage.getItem("returnTo");
        localStorage.removeItem("returnTo");
        if (returnTo?.startsWith("/") && !returnTo.startsWith("//")) router.replace(returnTo);
      } catch {}
    }
  }, [auth, lang, router]);

  if (auth.status !== "signedIn" || !auth.profile) return <p className="pt-6 text-steel">{t.loading}</p>;

  const { role, displayName } = auth.profile;
  return (
    <section className="flex flex-col gap-6 pt-6">
      <div className="flex items-center justify-between gap-4">
        <p className="text-steel">
          {t.hello} {displayName}
        </p>
        <Link href={`/${lang}/settings`} className="text-sm font-medium text-plate-blue underline-offset-4 hover:underline">
          {dict.nav.settings}
        </Link>
      </div>
      {role === "coach" ? (
        <CoachHome uid={auth.user.uid} defaultName={displayName} dict={dict} />
      ) : role === "admin" ? (
        <AdminHome dict={dict} />
      ) : (
        <StudentHome uid={auth.user.uid} dict={dict} />
      )}
    </section>
  );
}
