-- AudioTwin database (AGENTS.md section 6). Run once against the Neon database, for example
-- with the Neon SQL editor, or `psql "$DATABASE_URL" -f db/schema.sql`.
-- No screenshots are ever stored. Only the API (using DATABASE_URL) touches these tables.

create extension if not exists pgcrypto;

create table entries (
  id                  uuid primary key default gen_random_uuid(),
  created_at          timestamptz not null default now(),

  -- consent records
  terms_version       text not null,
  consent_adult_at    timestamptz not null,
  consent_terms_at    timestamptz not null,
  consent_matching_at timestamptz not null,
  shows_details       boolean not null default false,
  wants_chat          boolean not null default false,  -- consent 5

  -- my twin's card (read from screenshot 1)
  twin_city           text not null,
  twin_country        text not null,
  twin_age            int,
  twin_star_sign      text,
  twin_listening_time text not null,
  twin_joined_month   text,

  -- the "How you're connected" card
  shared_song         text not null,
  song_artists        text[] not null,
  shared_top_artists  int  not null,
  hop_artists         text[] not null,
  played_at_least     int,
  song_key            text not null,   -- normalized song title, for candidate lookup
  fingerprint         text not null,   -- exact key of the whole connection card

  -- safety
  findable            boolean not null default true,
  report_count        int not null default 0,
  strikes             int not null default 0,
  manage_token_hash   text not null unique
);

-- fast candidate lookup (AGENTS.md section 4.5)
create index entries_fingerprint_idx on entries (fingerprint) where findable;
create index entries_song_idx on entries (song_key) where findable;
create index entries_created_idx on entries (created_at);

create table matches (
  id                uuid primary key default gen_random_uuid(),
  created_at        timestamptz not null default now(),
  entry_a           uuid not null references entries(id) on delete cascade,
  entry_b           uuid not null references entries(id) on delete cascade,
  tier              text not null check (tier in ('match', 'possible')),
  reasons           jsonb not null default '[]',
  a_confirmed_me    boolean not null default false,  -- "Yes, that's me"
  b_confirmed_me    boolean not null default false,
  a_wants_chat      boolean not null default false,
  b_wants_chat      boolean not null default false,
  chat_closed       boolean not null default false,
  possibly_copied   boolean not null default false,
  unique (entry_a, entry_b)
);

create table reports (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  match_id      uuid not null references matches(id) on delete cascade,
  reported_by   uuid not null references entries(id) on delete cascade,
  reason        text check (char_length(reason) <= 500)
);

-- Row-level security ON with no policies: the browser can read or write nothing.
alter table entries enable row level security;
alter table matches enable row level security;
alter table reports enable row level security;

-- In-app chat (AGENTS.md section 7b). Text only, checked before delivery, kept 30 days.
create table messages (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  match_id    uuid not null references matches(id) on delete cascade,
  sender      uuid not null references entries(id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 1000),
  delivered   boolean not null,          -- false = blocked by moderation
  flag        text                        -- why it was blocked, if it was
);
create index messages_match_idx on messages (match_id, created_at);

create table blocks (
  blocker   uuid not null references entries(id) on delete cascade,
  blocked   uuid not null references entries(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked)
);

alter table messages enable row level security;
alter table blocks enable row level security;
