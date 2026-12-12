import { Suspense } from "react";
import { getDictionary } from "../../../dictionaries";
import { IntakeForm } from "./intake-form";

export default async function JoinPage() {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="pt-6 text-muted">{dict.home.loading}</p>}>
      <IntakeForm dict={dict} />
    </Suspense>
  );
}
