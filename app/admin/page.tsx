import { AdminBar } from "@/components/admin/admin-bar";
import { LinkManager } from "@/components/admin/link-manager";
import { requireAdmin } from "@/lib/auth";
import { getAllLinks } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  await requireAdmin();
  const links = await getAllLinks();
  return (
    <>
      <AdminBar current="links" />
      <main className="panel"><LinkManager links={links} /></main>
    </>
  );
}
