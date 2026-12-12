import { getDictionary } from "../dictionaries";
import { AuthForm } from "../auth-form";

export default async function LoginPage() {
  return <AuthForm initialMode="signin" t={(await getDictionary()).auth} />;
}
