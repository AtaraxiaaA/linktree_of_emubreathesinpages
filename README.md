# linktree_of_emubreathesinpages

A self-hosted link-in-bio page for sharing app and website recommendations, with optional coupon codes. It has a public page for visitors and a password-protected admin for managing everything on it.

| Public page | Admin |
| --- | --- |
| <img src="docs/page.png" width="320" alt="Public page: dark brown header and link cards on a cream background, one with a coupon code"> | <img src="docs/admin.png" width="320" alt="Admin: links grouped by section, with buttons to move, hide, edit and delete"> |

## Features

**For visitors**

- Every link is a plain link straight to the website or app store, with no redirect page in between
- Coupon codes with a one-tap copy button
- Links grouped into named sections
- Works on phones, tablets and desktops

**For the admin**

- Add, edit, delete, hide and reorder links
- Mark each one as an app, a website or both; an app can have a separate Google Play link for Android phones
- Fetch an icon from the link, upload one, or pick a built-in symbol
- Add a coupon to any link, with an optional last day after which it disappears
- Edit the page title, photo, name, bio and social links
- See how many clicks each link gets

## Built with

Next.js, React, TypeScript and Postgres. Without a hosted database it uses [PGlite](https://pglite.dev), an embedded Postgres, so there is nothing extra to install for local development.

## Run it locally

You need Node.js 22 or newer.

```bash
git clone https://github.com/AtaraxiaaA/linktree_of_emubreathesinpages.git
cd linktree_of_emubreathesinpages
npm install
cp .env.example .env.local
```

Open `.env.local`, set `ADMIN_PASSWORD` to a password of at least 8 characters, then start it:

```bash
npm run dev
```

- Public page: http://localhost:3000
- Admin: http://localhost:3000/admin

The first run creates a local database in `.data/` with the starter links from `lib/starter-content.ts`. Change that file before the first run to start with your own. Stop `npm run dev` before running `npm run build`, because both use that folder.

## Settings

| Variable | Required | What it is |
| --- | --- | --- |
| `ADMIN_PASSWORD` | Yes | Password for `/admin`, at least 8 characters |
| `DATABASE_URL` | Online only | Postgres connection string |

Keep real values in `.env.local` or your host's settings. `.env.local` is ignored by git.

## Put it online

These steps use Neon for the database and Vercel for hosting.

1. Create a database at [neon.tech](https://neon.tech) and copy its connection string.
2. Import this repository at [vercel.com](https://vercel.com).
3. Add `DATABASE_URL` and `ADMIN_PASSWORD` as environment variables before the first deploy.
4. Deploy, then sign in at `/admin` and add your links.

The tables and starter links are added automatically, once. After that, links live in the database: edit them in `/admin`, not in the code. Local changes are not copied over. Uploaded pictures are stored in the database, so no file storage is needed.

## Good to know

- Changing `ADMIN_PASSWORD` signs out every device.
- Eight wrong passwords from one address lock sign-in there for 15 minutes.
- Expired coupon codes disappear within an hour after their last day (UTC).
- Clicks are not counted while you are signed in as admin.

## Project layout

```
app/          Pages, admin actions, image and click-count routes
components/   Link cards, icons and admin forms
lib/          Database, sign-in, validation and icon lookup
public/       Header pattern and scalloped shape
```
