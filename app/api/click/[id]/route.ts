import { isAdmin } from "@/lib/auth";
import { query } from "@/lib/db";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  // Your own clicks are not counted while you are signed in.
  if (Number.isInteger(id) && id > 0 && id < 2 ** 31 && !(await isAdmin())) {
    await query("update links set clicks = clicks + 1 where id = $1 and visible", [id]);
  }
  return new Response(null, { status: 204 });
}
