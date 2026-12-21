/**
 * The page's first links. This runs once per database, recorded in content_updates,
 * so links edited or deleted in the admin later are never put back.
 */
export const STARTER_CONTENT = `
with first_run as (
  insert into content_updates (name) values ('starter-links') on conflict do nothing returning name
), new_profile as (
  update profile set
    title = 'Welcome to emubreathesinpages'' linktree',
    name = 'emubreathesinpages'
  where name = 'Your name' and exists (select 1 from first_run)
)
insert into links (title, description, url, kind, section, glyph, coupon_code, coupon_note, position)
select starter.title, starter.description, starter.url, starter.kind, starter.section, starter.glyph,
  starter.coupon_code, starter.coupon_note, (select coalesce(max(position), 0) from links) + starter.place
from (values
  (1, 'Thine', 'AI notes for meetings, lectures and ideas',
   'https://link.thine.com/?c=emubreathesinpages', 'app', 'Productivity and routine', 'chat',
   'APP01', 'Use code APP01 to get your first month of Thine for just $1'),
  (2, 'Lifestack', 'AI planner built around your energy',
   'https://lifestack-ad-to-app.onelink.me/2g50/ot42yhj6', 'app', 'Productivity and routine', 'calendar', '', ''),
  (3, 'Olo', 'Sound for any moment. One month free trial for new subscribers',
   'https://olo.space/yasmine', 'app', 'Mindfulness and focus', 'headphones', '', '')
) as starter (place, title, description, url, kind, section, glyph, coupon_code, coupon_note)
where exists (select 1 from first_run)
  and not exists (select 1 from links where links.url = starter.url);

-- The first version also filled in a bio. Clear it once, unless it was rewritten since.
with first_run as (
  insert into content_updates (name) values ('clear-starter-bio') on conflict do nothing returning name
)
update profile set bio = ''
where bio = 'Apps I recommend for productivity and mindfulness.' and exists (select 1 from first_run);
`;
