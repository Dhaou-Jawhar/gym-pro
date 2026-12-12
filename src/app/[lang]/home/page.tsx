import { getDictionary } from "../dictionaries";
import { Home } from "./home";

export default async function HomePage() {
  return <Home dict={await getDictionary()} />;
}
