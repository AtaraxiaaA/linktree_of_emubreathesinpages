import { AdminBar } from "@/components/admin/admin-bar";
import { ProfileForm } from "@/components/admin/profile-form";
import { requireAdmin } from "@/lib/auth";
import { getProfile } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  await requireAdmin();
  const profile = await getProfile();
  return (
    <>
      <AdminBar current="profile" />
      <main className="panel"><ProfileForm profile={profile} /></main>
    </>
  );
}
