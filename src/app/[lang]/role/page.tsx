import { getDictionary } from "../dictionaries";
import { RolePicker } from "./role-picker";

export default async function RolePage() {
  return <RolePicker t={(await getDictionary()).role} />;
}
