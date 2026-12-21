import type { Metadata } from "next";
import { cache } from "react";
import { LinkCard } from "@/components/link-card";
import { SocialIcon } from "@/components/social-icon";
import { getProfile, getVisibleLinks } from "@/lib/data";
import { groupBySection, isExpired, SOCIAL_LABELS, SOCIAL_PLATFORMS } from "@/lib/types";

// Served from cache, so it stays up and fast even if the database is asleep.
// Saving in the admin refreshes it at once; the hourly refresh drops expired codes.
export const revalidate = 3600;

const profileOnce = cache(getProfile);

export async function generateMetadata(): Promise<Metadata> {
  const profile = await profileOnce();
  return { title: profile.name, description: profile.bio || `Links from ${profile.name}` };
}

export default async function Page() {
  const [profile, links] = await Promise.all([profileOnce(), getVisibleLinks()]);
  const groups = groupBySection(links.map((link) => (isExpired(link.couponExpires) ? { ...link, couponCode: "" } : link)));
  const socials = SOCIAL_PLATFORMS.filter((platform) => profile.socials[platform]);

  return (
    <>
      <header className="hero">
        <div className="hero-inner">
          <div className="avatar">
            {profile.avatarId ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/img/${profile.avatarId}`} alt={profile.name} width={116} height={116} />
            ) : (
              <span aria-hidden>{[...profile.name][0]?.toUpperCase()}</span>
            )}
          </div>
          <h1>{profile.title || profile.name}</h1>
          {profile.handle && <p className="handle">@{profile.handle}</p>}
          {profile.bio && <p className="bio">{profile.bio}</p>}
          {socials.length > 0 && (
            <ul className="socials">
              {socials.map((platform) => (
                <li key={platform}>
                  <a
                    href={platform === "email" ? `mailto:${profile.socials.email}` : profile.socials[platform]}
                    aria-label={SOCIAL_LABELS[platform]}
                  >
                    <SocialIcon platform={platform} />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </header>
      <main className="links">
        {groups.length === 0 && <p className="empty">Nothing here yet. Check back soon.</p>}
        {groups.map(({ section, items }) => (
          <section key={section}>
            {section && <h2>{section}</h2>}
            <ul>{items.map((link) => <LinkCard key={link.id} link={link} />)}</ul>
          </section>
        ))}
      </main>
    </>
  );
}
