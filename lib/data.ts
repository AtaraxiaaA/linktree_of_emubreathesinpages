import "server-only";
import { query } from "./db";
import type { LinkItem, Profile } from "./types";

const LINK_COLUMNS = `
  id, title, description, url, kind, section, glyph,
  play_url as "playUrl",
  web_url as "webUrl",
  image_id as "imageId",
  coupon_code as "couponCode",
  coupon_note as "couponNote",
  to_char(coupon_expires, 'YYYY-MM-DD') as "couponExpires",
  visible, clicks`;

export function getAllLinks() {
  return query<LinkItem>(`select ${LINK_COLUMNS} from links order by position, id`);
}

export function getVisibleLinks() {
  return query<LinkItem>(`select ${LINK_COLUMNS} from links where visible order by position, id`);
}

export async function getProfile(): Promise<Profile> {
  const [row] = await query<Profile>(
    `select title, name, handle, bio, avatar_id as "avatarId", socials from profile where id = 1`,
  );
  return row ?? { title: "", name: "Your name", handle: "", bio: "", avatarId: null, socials: {} };
}
