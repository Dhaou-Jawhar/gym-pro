import { Suspense } from "react";
import { getDictionary } from "../../dictionaries";
import { WeekEditor } from "./week-editor";

export default async function ProgramPage() {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="pt-6 text-steel">{dict.home.loading}</p>}>
      <WeekEditor dict={dict} />
    </Suspense>
  );
}
