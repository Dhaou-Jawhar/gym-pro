import { getDictionary } from "../dictionaries";
import { Settings } from "./settings";

export default async function SettingsPage() {
  return <Settings dict={await getDictionary()} />;
}
