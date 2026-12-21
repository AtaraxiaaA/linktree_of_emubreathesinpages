import "server-only";
import { STARTER_CONTENT } from "./starter-content";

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
alter table profile add column if not exists title text not null default '';
alter table links add column if not exists play_url text not null default '';
alter table links add column if not exists web_url text not null default '';
do $$ begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'links_kind_check' and pg_get_constraintdef(oid) like '%both%'
  ) then
    alter table links drop constraint if exists links_kind_check;
    alter table links add constraint links_kind_check check (kind in ('app', 'website', 'both'));
  end if;
end $$;
create table if not exists content_updates (
  name text primary key,
  at timestamptz not null default now()
);
`;

// Safe to run on every start: each part only does something the first time.
const SETUP = `${SCHEMA}
insert into profile (id) values (1) on conflict do nothing;
${STARTER_CONTENT}`;

async function connectHosted(connectionString: string): Promise<Db> {
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString, max: 3, connectionTimeoutMillis: 10_000 });
  // Without a listener, a dropped idle connection would crash the process.
  pool.on("error", (error) => console.error("Postgres connection lost:", error.message));
  // The lock stops two servers starting at once from creating the same tables.
  await pool.query(
    `begin; select pg_advisory_xact_lock(726151); ${SETUP} commit;`,
  );
  return { query: async (sql, params) => (await pool.query(sql, params)).rows };
}

async function connectLocal(): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const { mkdir } = await import("node:fs/promises");
  const dir = process.env.LOCAL_DB_DIR || ".data/postgres";
  await mkdir(dir, { recursive: true });
  const db = await PGlite.create(dir);
  await db.exec(SETUP);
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
