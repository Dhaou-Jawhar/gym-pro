import { Suspense } from "react";
import { getDictionary } from "../../dictionaries";
import { StudentDetail } from "./student-detail";

export default async function StudentPage() {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="pt-6 text-steel">{dict.home.loading}</p>}>
      <StudentDetail dict={dict} />
    </Suspense>
  );
}
