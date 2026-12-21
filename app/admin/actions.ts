"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { endSession, isConfigured, passwordMatches, requireAdmin, startSession } from "@/lib/auth";
import { getAllLinks } from "@/lib/data";
import { query } from "@/lib/db";
import { lookupIcon, type FoundIcon } from "@/lib/icon-lookup";
import { decodeImage, deleteImage, storeImage, type DecodedImage } from "@/lib/images";
import { groupBySection, LINK_KINDS, SOCIAL_PLATFORMS, type SaveResult, type Socials } from "@/lib/types";
import { normalizeUrl } from "@/lib/url";

const MAX_ATTEMPTS = 8;

export async function login(_previous: string | null, form: FormData): Promise<string | null> {
  if (!isConfigured()) return "Set ADMIN_PASSWORD first (at least 8 characters), then restart.";
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  await query("delete from login_attempts where at < now() - interval '15 minutes'");
  // Recorded before checking, so guesses sent all at once are counted too.
  await query("insert into login_attempts (ip) values ($1)", [ip]);
  const [row] = await query<{ count: number }>("select count(*)::int as count from login_attempts where ip = $1", [ip]);
  if ((row?.count ?? 0) > MAX_ATTEMPTS) return "Too many tries. Wait 15 minutes and try again.";
  if (!passwordMatches(String(form.get("password") ?? ""))) {
    return "That password is not right.";
  }
  await query("delete from login_attempts where ip = $1", [ip]);
  await startSession();
  redirect("/admin");
}

export async function logout() {
  await endSession();
  redirect("/admin/login");
}

function published() {
  revalidatePath("/");
  revalidatePath("/admin", "layout");
}

function fieldErrors(error: z.ZodError): SaveResult {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) errors[String(issue.path[0] ?? "form")] ??= issue.message;
  return { ok: false, errors };
}

const text = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters.`);

/** undefined keeps the current picture, null removes it, a data URL replaces it. */
const picture = z.string().nullable().optional();

function readPicture(value: string | null | undefined): DecodedImage | null | undefined | "invalid" {
  if (value == null) return value;
  return decodeImage(value) ?? "invalid";
}

/** Accepts an empty value, or a web address (on one particular site when host is given). */
const optionalUrl = (message: string, host?: string) =>
  z.string().max(2000, "This address is too long.").transform((value, context) => {
    if (!value.trim()) return "";
    const url = normalizeUrl(value);
    if (url && (!host || new URL(url).hostname === host)) return url;
    context.addIssue({ code: "custom", message });
    return z.NEVER;
  });

const linkSchema = z.object({
  id: z.int().positive().nullable(),
  title: text(60).min(1, "Give this link a name."),
  description: text(120),
  url: z.string().max(2000, "This address is too long.").transform((value, context) => {
    const url = normalizeUrl(value);
    if (url) return url;
    context.addIssue({ code: "custom", message: "Enter a full web address, like https://example.com" });
    return z.NEVER;
  }),
  playUrl: optionalUrl("Enter a Google Play link, like https://play.google.com/store/apps/details?id=...", "play.google.com"),
  webUrl: optionalUrl("Enter a full web address, like https://example.com"),
  kind: z.enum(LINK_KINDS),
  section: text(40),
  glyph: z.string().max(30),
  image: picture,
  couponCode: text(40),
  couponNote: text(80),
  couponExpires: z.union([z.literal("").transform(() => null), z.iso.date("Pick a valid date."), z.null()]),
  visible: z.boolean(),
});
export type LinkInput = z.input<typeof linkSchema>;

async function writeOrder(ids: number[]) {
  await query(
    `update links set position = next.position
     from unnest($1::int[]) with ordinality as next(id, position)
     where links.id = next.id`,
    [ids],
  );
}

export async function saveLink(input: LinkInput): Promise<SaveResult> {
  await requireAdmin();
  const parsed = linkSchema.safeParse(input);
  if (!parsed.success) return fieldErrors(parsed.error);
  const link = parsed.data;
  if (link.kind === "both" && !link.webUrl) {
    return { ok: false, errors: { webUrl: "Add the website link, or choose App." } };
  }
  const playUrl = link.kind === "website" ? "" : link.playUrl;
  const webUrl = link.kind === "both" ? link.webUrl : "";

  const image = readPicture(link.image);
  if (image === "invalid") return { ok: false, errors: { image: "That picture could not be read. Try a PNG or JPG." } };

  let oldImage: string | null = null;
  if (link.id !== null) {
    const [current] = await query<{ image_id: string | null }>("select image_id from links where id = $1", [link.id]);
    if (!current) return { ok: false, errors: { form: "This link was already deleted." } };
    oldImage = current.image_id;
  }
  const imageId = image === undefined ? oldImage : image === null ? null : await storeImage(image);

  const values = [
    link.title, link.description, link.url, link.kind, link.section, link.glyph, imageId,
    link.couponCode, link.couponNote, link.couponExpires, link.visible, playUrl, webUrl,
  ];
  if (link.id !== null) {
    await query(
      `update links set title = $1, description = $2, url = $3, kind = $4, section = $5, glyph = $6, image_id = $7,
         coupon_code = $8, coupon_note = $9, coupon_expires = $10, visible = $11,
         play_url = $12, web_url = $13
       where id = $14`,
      [...values, link.id],
    );
    if (oldImage !== imageId) await deleteImage(oldImage);
  } else {
    const [created] = await query<{ id: number }>(
      `insert into links (title, description, url, kind, section, glyph, image_id, coupon_code, coupon_note, coupon_expires, visible, play_url, web_url, position)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 1000000) returning id`,
      values,
    );
    // New links go to the top of their section.
    const groups = groupBySection(await getAllLinks());
    await writeOrder(
      groups.flatMap(({ items }) => {
        const ids = items.map((item) => item.id);
        return ids.includes(created!.id) ? [created!.id, ...ids.filter((id) => id !== created!.id)] : ids;
      }),
    );
  }
  published();
  return { ok: true };
}

export async function deleteLink(id: number) {
  await requireAdmin();
  const [row] = await query<{ image_id: string | null }>("delete from links where id = $1 returning image_id", [z.int().parse(id)]);
  await deleteImage(row?.image_id);
  published();
}

export async function setVisible(id: number, visible: boolean) {
  await requireAdmin();
  await query("update links set visible = $2 where id = $1", [z.int().parse(id), z.boolean().parse(visible)]);
  published();
}

export async function reorderLinks(ids: number[]) {
  await requireAdmin();
  await writeOrder(z.array(z.int()).max(1000).parse(ids));
  published();
}

export async function findIcon(url: string): Promise<FoundIcon | null> {
  await requireAdmin();
  return lookupIcon(z.string().max(2000).parse(url));
}

const profileSchema = z.object({
  title: text(80),
  name: text(50).min(1, "Add the name people know you by."),
  handle: text(40).transform((value) => value.replace(/^@+/, "")),
  bio: text(200),
  avatar: picture,
  socials: z.partialRecord(z.enum(SOCIAL_PLATFORMS), z.string().trim().max(500)),
});
export type ProfileInput = z.input<typeof profileSchema>;

export async function saveProfile(input: ProfileInput): Promise<SaveResult> {
  await requireAdmin();
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return fieldErrors(parsed.error);
  const profile = parsed.data;

  const socials: Socials = {};
  const errors: Record<string, string> = {};
  for (const platform of SOCIAL_PLATFORMS) {
    const value = profile.socials[platform];
    if (!value) continue;
    const clean = platform === "email" ? (z.email().safeParse(value).data ?? null) : normalizeUrl(value);
    if (clean) socials[platform] = clean;
    else errors[platform] = platform === "email" ? "Enter a valid email address." : "Paste the full link to your profile.";
  }
  if (Object.keys(errors).length) return { ok: false, errors };

  const avatar = readPicture(profile.avatar);
  if (avatar === "invalid") return { ok: false, errors: { avatar: "That picture could not be read. Try a PNG or JPG." } };

  const [current] = await query<{ avatar_id: string | null }>("select avatar_id from profile where id = 1");
  const oldAvatar = current?.avatar_id ?? null;
  const avatarId = avatar === undefined ? oldAvatar : avatar === null ? null : await storeImage(avatar);
  await query(
    `insert into profile (id, title, name, handle, bio, avatar_id, socials) values (1, $1, $2, $3, $4, $5, $6::jsonb)
     on conflict (id) do update set title = excluded.title, name = excluded.name, handle = excluded.handle, bio = excluded.bio,
       avatar_id = excluded.avatar_id, socials = excluded.socials`,
    [profile.title, profile.name, profile.handle, profile.bio, avatarId, JSON.stringify(socials)],
  );
  if (oldAvatar !== avatarId) await deleteImage(oldAvatar);
  published();
  return { ok: true };
}
