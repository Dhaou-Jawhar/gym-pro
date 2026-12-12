import { getDictionary } from "../dictionaries";
import { AuthForm } from "../auth-form";

export default async function SignupPage() {
  return <AuthForm initialMode="signup" t={(await getDictionary()).auth} />;
}
