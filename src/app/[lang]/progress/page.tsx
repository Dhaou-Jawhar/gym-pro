import { getDictionary } from "../dictionaries";
import { StudentProgress } from "./student-progress";

export default async function ProgressPage() {
  return <StudentProgress dict={await getDictionary()} />;
}
