"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "../auth-provider";
import type { Dictionary } from "../dictionaries";
import { useCurrentRelationship } from "../home/relationship";
import { ProgressDashboard } from "./progress-dashboard";

// The student's own progress tab.
export function StudentProgress({ dict }: { dict: Dictionary }) {
  const auth = useAuth();
  const router = useRouter();
  const { lang } = useParams<{ lang: string }>();
  const uid = auth.status === "signedIn" && auth.profile?.role === "student" ? auth.user.uid : null;
  const current = useCurrentRelationship(uid);

  useEffect(() => {
    if (auth.status === "signedOut") router.replace(`/${lang}/login`);
    if (auth.status === "signedIn" && auth.profile?.role !== "student") router.replace(`/${lang}/home`);
  }, [auth, lang, router]);

  if (!uid || current === undefined) return <p className="pt-6 text-muted">{dict.home.loading}</p>;

  return (
    <section className="flex flex-col gap-6 pt-2">
      <h1 className="title text-3xl">{dict.progress.title}</h1>
      <ProgressDashboard studentId={uid} dict={dict} heightCm={current?.data.intake.heightCm ?? null} />
    </section>
  );
}
