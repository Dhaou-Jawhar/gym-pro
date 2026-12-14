import { getDictionary } from "../dictionaries";
import { MealsPage } from "./meals-page";

export default async function Page() {
  return <MealsPage dict={await getDictionary()} />;
}
