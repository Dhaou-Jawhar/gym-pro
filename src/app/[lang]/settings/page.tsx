import { getDictionary } from "../dictionaries";
import { Settings } from "./settings";

export default async function SettingsPage() {
  return <Settings t={(await getDictionary()).settings} />;
}
