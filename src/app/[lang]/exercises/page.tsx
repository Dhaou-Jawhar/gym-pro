import { getDictionary } from "../dictionaries";
import { ExercisesPage } from "./exercises-page";

export default async function Page() {
  return <ExercisesPage dict={await getDictionary()} />;
}
