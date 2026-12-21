import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/login-form";
import { isAdmin, isConfigured } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await isAdmin()) redirect("/admin");
  return (
    <main className="login">
      <h1>Manage your links</h1>
      {isConfigured() ? (
        <LoginForm />
      ) : (
        <p>There is no admin password yet. Set <code>ADMIN_PASSWORD</code> (at least 8 characters) in your settings, then restart.</p>
      )}
    </main>
  );
}
