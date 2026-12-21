import Link from "next/link";
import { ExternalLink, LogOut } from "lucide-react";
import { logout } from "@/app/admin/actions";

export function AdminBar({ current }: { current: "links" | "profile" }) {
  return (
    <header className="bar">
      <nav aria-label="Admin">
        <Link href="/admin" aria-current={current === "links" ? "page" : undefined}>Links</Link>
        <Link href="/admin/profile" aria-current={current === "profile" ? "page" : undefined}>Profile</Link>
      </nav>
      <div className="bar-end">
        <a href="/" target="_blank"><ExternalLink aria-hidden size={18} /> View page</a>
        <form action={logout}>
          <button type="submit" aria-label="Sign out" title="Sign out"><LogOut aria-hidden size={18} /></button>
        </form>
      </div>
    </header>
  );
}
