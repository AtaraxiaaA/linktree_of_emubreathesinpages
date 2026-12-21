import "server-only";

type Row = Record<string, unknown>;
type Db = {
  query<T extends Row>(sql: string, params?: unknown[]): Promise<T[]>;
};

const SCHEMA = `
create table if not exists images (
  id uuid primary key default gen_random_uuid(),
  mime text not null,
  data bytea not null,
  created_at timestamptz not null default now()
);
create table if not exists profile (
  id int primary key default 1 check (id = 1),
  name text not null default 'Your name',
  handle text not null default '',
  bio text not null default '',
  avatar_id uuid references images(id) on delete set null,
  socials jsonb not null default '{}'
);
create table if not exists links (
  id serial primary key,
  title text not null,
  description text not null default '',
  url text not null,
  kind text not null default 'website' check (kind in ('app', 'website')),
  section text not null default '',
  glyph text not null default 'globe',
  image_id uuid references images(id) on delete set null,
  coupon_code text not null default '',
  coupon_note text not null default '',
  coupon_expires date,
  visible boolean not null default true,
  position int not null default 0,
  clicks int not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists login_attempts (
  ip text not null,
  at timestamptz not null default now()
);
create index if not exists login_attempts_ip_at on login_attempts (ip, at);
`;

// Shown only in the local database, so a fresh checkout has something to look at.
const LOCAL_EXAMPLES = `
insert into profile (id, name, handle, bio) values
  (1, 'Your name', 'yourhandle', 'Apps and websites I actually use, plus codes when I have them.');
insert into links (title, description, url, kind, section, glyph, coupon_code, coupon_note, position) values
  ('Canva', 'Where I make my stories and covers', 'https://www.canva.com', 'website', 'Creating', 'palette', 'EXAMPLE20', 'Example code, edit or delete me', 1),
  ('CapCut', 'Quick edits for reels', 'https://www.capcut.com', 'app', 'Creating', 'video', '', '', 2),
  ('Notion', 'My content calendar lives here', 'https://www.notion.com', 'website', 'Staying organised', 'calendar', '', '', 3),
  ('Spotify', 'What I listen to while I work', 'https://open.spotify.com', 'app', 'Staying organised', 'headphones', '', '', 4);
`;

async function connectHosted(connectionString: string): Promise<Db> {
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString, max: 3, connectionTimeoutMillis: 10_000 });
  // Without a listener, a dropped idle connection would crash the process.
  pool.on("error", (error) => console.error("Postgres connection lost:", error.message));
  // The lock stops two servers starting at once from creating the same tables.
  await pool.query(
    `begin; select pg_advisory_xact_lock(726151); ${SCHEMA}
     insert into profile (id) values (1) on conflict do nothing; commit;`,
  );
  return { query: async (sql, params) => (await pool.query(sql, params)).rows };
}

async function connectLocal(): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const { mkdir } = await import("node:fs/promises");
  const dir = process.env.LOCAL_DB_DIR || ".data/postgres";
  await mkdir(dir, { recursive: true });
  const db = await PGlite.create(dir);
  await db.exec(SCHEMA);
  const existing = await db.query("select 1 from profile");
  if (existing.rows.length === 0) await db.exec(LOCAL_EXAMPLES);
  return {
    query: async <T extends Row>(sql: string, params?: unknown[]) =>
      (await db.query<T>(sql, params)).rows,
  };
}

function connect(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) return connectHosted(url);
  if (process.env.VERCEL || process.env.NETLIFY) {
    throw new Error("DATABASE_URL is not set. Add your Postgres connection string to the hosting settings.");
  }
  return connectLocal();
}

// Kept on globalThis so dev-mode reloads reuse one connection.
const store = globalThis as typeof globalThis & { __linktreeDb?: Promise<Db> };

export async function query<T extends Row>(sql: string, params: unknown[] = []): Promise<T[]> {
  if (!store.__linktreeDb) {
    const pending = Promise.resolve().then(connect);
    store.__linktreeDb = pending;
    // Let the next request try again if the database was unreachable.
    pending.catch(() => {
      if (store.__linktreeDb === pending) store.__linktreeDb = undefined;
    });
  }
  return (await store.__linktreeDb).query<T>(sql, params);
}
