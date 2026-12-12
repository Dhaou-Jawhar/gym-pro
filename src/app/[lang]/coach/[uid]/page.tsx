import { Suspense } from "react";
import { getDictionary } from "../../dictionaries";
import { CoachProfile } from "./coach-profile";

export default async function CoachPage() {
  const dict = await getDictionary();
  // The uid is only known at request time, so the profile streams in behind a boundary.
  return (
    <Suspense fallback={<p className="pt-6 text-muted">{dict.home.loading}</p>}>
      <CoachProfile dict={dict} />
    </Suspense>
  );
}
