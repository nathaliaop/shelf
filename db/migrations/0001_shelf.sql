-- shelf's database. Only the server talks to it, and every row says whose it is.
-- Ids are made on the device so titles can be added offline; they are unique per person, not globally.

-- Accounts, as Better Auth keeps them.
create table "user" ("id" text not null primary key, "name" text not null, "email" text not null unique, "emailVerified" boolean not null, "image" text, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz default CURRENT_TIMESTAMP not null);

create table "session" ("id" text not null primary key, "expiresAt" timestamptz not null, "token" text not null unique, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz not null, "ipAddress" text, "userAgent" text, "userId" text not null references "user" ("id") on delete cascade);

create table "account" ("id" text not null primary key, "accountId" text not null, "providerId" text not null, "userId" text not null references "user" ("id") on delete cascade, "accessToken" text, "refreshToken" text, "idToken" text, "accessTokenExpiresAt" timestamptz, "refreshTokenExpiresAt" timestamptz, "scope" text, "password" text, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz not null);

create table "verification" ("id" text not null primary key, "identifier" text not null, "value" text not null, "expiresAt" timestamptz not null, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz default CURRENT_TIMESTAMP not null);

create index "session_userId_idx" on "session" ("userId");

create index "account_userId_idx" on "account" ("userId");

create index "verification_identifier_idx" on "verification" ("identifier");

create table media_items (
  user_id text not null references "user" (id) on delete cascade,
  id text not null,
  kind text not null check (kind in ('book_fiction','book_nonfiction','book_technical','manga','tv','movie','anime_tv','anime_movie','course','game')),
  title text not null,
  subtitle text not null default '',
  creator text not null default '',
  cover_url text,
  external_source text not null default 'manual' check (external_source in ('tmdb','anilist','openlibrary','rawg','steam','nx','manual')),
  external_id text,
  format text check (format in ('Physical','Ebook','Audiobook','Digital')),
  platform text,
  provider text not null default '',
  status text not null check (status in ('active','queued','finished','dropped')),
  is_favorite boolean not null default false,
  missables_notes text not null default '',
  completed_at date,
  metadata_json jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table media_runs (
  user_id text not null references "user" (id) on delete cascade,
  id text not null,
  media_item_id text not null,
  run_number integer not null check (run_number > 0),
  started_at date,
  finished_at date,
  progress_value integer not null default 0 check (progress_value >= 0),
  -- Kindle shows a percentage, not a page. An audiobook's length lives in metadata_json.
  progress_percent integer check (progress_percent between 0 and 100),
  -- When a console last saw the game played. Its hours are not counted after that day.
  last_played_at date,
  time_spent_mins integer not null default 0 check (time_spent_mins >= 0),
  watch_location text check (watch_location in ('theater','home')),
  theater_note text not null default '',
  watched_with text[] not null default '{}',
  notes text not null default '',
  -- The special edition a reading was in. Blank for the ordinary one.
  edition text not null default '',
  primary key (user_id, id),
  foreign key (user_id, media_item_id) references media_items (user_id, id) on delete cascade
);
create index on media_runs (user_id, media_item_id);

create table episode_progress (
  user_id text not null references "user" (id) on delete cascade,
  id text not null,
  media_run_id text not null,
  episode_id text not null,
  watched_at date,
  sort_order integer not null default 0,
  primary key (user_id, id),
  foreign key (user_id, media_run_id) references media_runs (user_id, id) on delete cascade
);
create index on episode_progress (user_id, media_run_id);

create table game_achievements (
  user_id text not null references "user" (id) on delete cascade,
  id text not null,
  media_item_id text not null,
  api_name text not null,
  display_name text not null,
  description text not null default '',
  icon_url text,
  global_percent double precision,
  is_unlocked boolean not null default false,
  unlocked_at date,
  sort_order integer not null default 0,
  primary key (user_id, id),
  foreign key (user_id, media_item_id) references media_items (user_id, id) on delete cascade
);
create index on game_achievements (user_id, media_item_id);

create table media_checklist_items (
  user_id text not null references "user" (id) on delete cascade,
  id text not null,
  media_item_id text not null,
  entry_id text not null,
  label text not null,
  is_done boolean not null default false,
  sort_order integer not null default 0,
  primary key (user_id, id),
  foreign key (user_id, media_item_id) references media_items (user_id, id) on delete cascade
);
create index on media_checklist_items (user_id, media_item_id);

-- Quotes and notes from books.
create table highlights (
  user_id text not null references "user" (id) on delete cascade,
  id text not null,
  media_item_id text not null,
  entry_id text not null,
  quote text not null,
  note text not null default '',
  chapter text not null default '',
  page text,
  highlighted_at date,
  kind text not null default 'quote' check (kind in ('quote','lookup')),
  is_starred boolean not null default false,
  is_synced boolean not null default false,
  sort_order integer not null default 0,
  primary key (user_id, id),
  foreign key (user_id, media_item_id) references media_items (user_id, id) on delete cascade
);
create index on highlights (user_id, media_item_id);

create table year_plan_items (
  user_id text not null references "user" (id) on delete cascade,
  id text not null,
  media_item_id text not null,
  year integer not null,
  quarter text not null check (quarter in ('Q1','Q2','Q3','Q4')),
  rolled_from_year integer,
  updated_at timestamptz not null default now(),
  primary key (user_id, id),
  foreign key (user_id, media_item_id) references media_items (user_id, id) on delete cascade
);
create index on year_plan_items (user_id, media_item_id);

create table user_settings (
  user_id text not null references "user" (id) on delete cascade,
  id text not null default 'settings' check (id = 'settings'),
  theme_default text not null default 'auto' check (theme_default in ('auto','light','dark')),
  language text not null default 'auto' check (language in ('auto','en','pt')),
  -- The country that counts as home when Stats says where titles come from.
  home_country text not null default 'BR' check (home_country ~ '^[A-Z]{2}$'),
  weekly_backup boolean not null default true,
  steam_id text not null default '',
  -- Tells whose e-reader is calling. Only a fingerprint: the key is shown once, and lives on your own server.
  reader_key_hash text not null default '',
  last_steam_sync_at text,
  last_nx_import_at text,
  -- Remembers what was deleted, so an offline device cannot bring it back.
  tombstones jsonb not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create unique index on user_settings (reader_key_hash) where reader_key_hash <> '';

-- Goes up by one with every change, so a device can tell in one short question that nothing is new.
create table diary_versions (
  user_id text primary key references "user" (id) on delete cascade,
  version bigint not null default 0,
  -- What the last backup email held. With nothing new since, no other is sent.
  emailed_version bigint,
  emailed_at timestamptz
);

-- What the e-reader last said about each book, word for word. The server only drops it here; each device takes it
-- into the diary itself, so nothing is ever written over an edit the server has not seen.
create table reader_books (
  user_id text not null references "user" (id) on delete cascade,
  id text not null,
  stamp text not null,
  report jsonb not null,
  received_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Every step of every reading, watching and playing, with the time it was saved. The app writes nothing here and shows
-- none of it: the database keeps it by itself, so no device can forget to.
create table progress_log (
  id bigint generated always as identity primary key,
  user_id text not null references "user" (id) on delete cascade,
  media_item_id text not null,
  media_run_id text not null,
  logged_at timestamptz not null default now(),
  progress_value integer not null,
  progress_percent integer,
  time_spent_mins integer not null,
  started_at date,
  finished_at date,
  foreign key (user_id, media_item_id) references media_items (user_id, id) on delete cascade
);
create index on progress_log (user_id, media_item_id, logged_at);

create function log_progress() returns trigger language plpgsql as $$
begin
  insert into progress_log (user_id, media_item_id, media_run_id, progress_value, progress_percent, time_spent_mins, started_at, finished_at)
  values (new.user_id, new.media_item_id, new.id, new.progress_value, new.progress_percent, new.time_spent_mins, new.started_at, new.finished_at);
  return null;
end
$$;
create trigger log_first_progress after insert on media_runs for each row execute function log_progress();
create trigger log_progress after update on media_runs for each row
  when ((old.progress_value, old.progress_percent, old.time_spent_mins, old.finished_at) is distinct from (new.progress_value, new.progress_percent, new.time_spent_mins, new.finished_at))
  execute function log_progress();
