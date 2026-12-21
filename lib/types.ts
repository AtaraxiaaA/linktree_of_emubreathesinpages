export const LINK_KINDS = ["app", "website", "both"] as const;
export type LinkKind = (typeof LINK_KINDS)[number];
export const KIND_LABELS: Record<LinkKind, string> = { app: "App", website: "Website", both: "Both" };

export type LinkItem = {
  id: number;
  title: string;
  description: string;
  /** The website for kind "website", otherwise the app link. */
  url: string;
  /** Where Android phones go instead of the app link. May be empty. */
  playUrl: string;
  /** The website, for kind "both" only. */
  webUrl: string;
  kind: LinkKind;
  section: string;
  glyph: string;
  imageId: string | null;
  couponCode: string;
  couponNote: string;
  /** YYYY-MM-DD, or null when the code has no end date */
  couponExpires: string | null;
  visible: boolean;
  clicks: number;
};

export const SOCIAL_PLATFORMS = [
  "instagram",
  "tiktok",
  "youtube",
  "threads",
  "x",
  "pinterest",
  "linkedin",
  "email",
] as const;
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];
export type Socials = Partial<Record<SocialPlatform, string>>;

export const SOCIAL_LABELS: Record<SocialPlatform, string> = {
  instagram: "Instagram",
  tiktok: "TikTok",
  youtube: "YouTube",
  threads: "Threads",
  x: "X",
  pinterest: "Pinterest",
  linkedin: "LinkedIn",
  email: "Email",
};

export type Profile = {
  /** The heading on the page. Empty means the name is used. */
  title: string;
  name: string;
  handle: string;
  bio: string;
  avatarId: string | null;
  socials: Socials;
};

export type SaveResult = { ok: true } | { ok: false; errors: Record<string, string> };

/** Offered as section names in the admin, next to the ones already in use. */
export const SUGGESTED_SECTIONS = ["Productivity and routine", "Study", "Mindfulness and focus"];

/** Groups links by section, keeping the order in which sections first appear. */
export function groupBySection<T extends { section: string }>(links: T[]) {
  const groups = new Map<string, T[]>();
  for (const link of links) {
    const group = groups.get(link.section);
    if (group) group.push(link);
    else groups.set(link.section, [link]);
  }
  return [...groups].map(([section, items]) => ({ section, items }));
}

/** Coupons are good through the end of their last day (UTC). */
export function isExpired(date: string | null) {
  return date !== null && date < new Date().toISOString().slice(0, 10);
}
