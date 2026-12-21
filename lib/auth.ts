import "server-only";
import { createHmac, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

const COOKIE = "admin_session";
const MAX_AGE = 60 * 60 * 24 * 30;
const MIN_LENGTH = 8;

let cached: { password: string; key: Buffer } | undefined;

/** The signing key comes from the password, so changing it signs out every device. */
function signingKey(): Buffer | null {
  const password = process.env.ADMIN_PASSWORD ?? "";
  if (password.length < MIN_LENGTH) return null;
  if (cached?.password !== password) {
    cached = { password, key: scryptSync(password, "linktree-admin-session", 32) };
  }
  return cached.key;
}

const sign = (value: string, key: Buffer) => createHmac("sha256", key).update(value).digest();

export const isConfigured = () => signingKey() !== null;

export function passwordMatches(attempt: string) {
  const key = signingKey();
  if (!key) return false;
  // Hashing both sides gives equal lengths, which timingSafeEqual needs.
  return timingSafeEqual(sign(attempt, key), sign(process.env.ADMIN_PASSWORD ?? "", key));
}

export async function startSession() {
  const key = signingKey();
  if (!key) throw new Error("ADMIN_PASSWORD is not set");
  const expires = String(Math.floor(Date.now() / 1000) + MAX_AGE);
  (await cookies()).set(COOKIE, `${expires}.${sign(expires, key).toString("base64url")}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export async function isAdmin() {
  const value = (await cookies()).get(COOKIE)?.value;
  const key = signingKey();
  if (!value || !key) return false;
  const [expires = "", signature = ""] = value.split(".");
  const given = Buffer.from(signature, "base64url");
  const expected = sign(expires, key);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return false;
  return Number(expires) > Date.now() / 1000;
}

export async function requireAdmin() {
  if (!(await isAdmin())) redirect("/admin/login");
}
