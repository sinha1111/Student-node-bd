-- =====================================================================
--  Student Notes BD  —  isolated Supabase schema  (snbd)
--  Run once in: Supabase Dashboard -> SQL Editor -> New query -> Run
--
--  Isolation:
--   * Everything lives in its own schema "snbd". Nothing in "public",
--     "auth" or "storage" is touched, so the other 5 apps are unaffected.
--   * Own users table (own password hashes). The same email used in other
--     apps is NOT linked to this app's users.
--   * Tables are locked (RLS on, no policies, no grants). The app can only
--     call the functions below (RPC), never read tables directly.
--
--  After running, do this ONE manual step in the dashboard:
--   Project Settings -> API -> "Exposed schemas" -> add:  snbd
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

create schema if not exists snbd;

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------
create table if not exists snbd.users (
  id            bigint generated always as identity primary key,
  name          text not null check (char_length(name) between 1 and 100),
  email         text not null check (char_length(email) <= 254),
  password_hash text not null,
  points        integer not null default 0,
  role          text not null default 'user' check (role in ('user','admin')),
  avatar_url    text,
  created_at    timestamptz not null default now()
);
create unique index if not exists snbd_users_email_uq on snbd.users (lower(email));

create table if not exists snbd.sessions (
  token_hash text primary key,
  user_id    bigint not null references snbd.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days')
);
create index if not exists snbd_sessions_user_idx on snbd.sessions (user_id);

create table if not exists snbd.login_attempts (
  email        text primary key,
  fail_count   integer not null default 0,
  first_at     timestamptz not null default now(),
  locked_until timestamptz
);

create table if not exists snbd.notes (
  id          bigint generated always as identity primary key,
  title       text not null check (char_length(title) between 1 and 200),
  class       text not null check (class in ('SSC','HSC','Admission')),
  subject     text not null check (char_length(subject) between 1 and 100),
  description text not null default '',
  content     text not null default '' check (char_length(content) <= 50000),
  file_url    text not null default '',
  uploader_id bigint not null references snbd.users(id) on delete cascade,
  status      text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at  timestamptz not null default now()
);
create index if not exists snbd_notes_status_idx  on snbd.notes (status);
create index if not exists snbd_notes_class_idx   on snbd.notes (class);
create index if not exists snbd_notes_subject_idx on snbd.notes (subject);

create table if not exists snbd.favorites (
  user_id    bigint not null references snbd.users(id) on delete cascade,
  note_id    bigint not null references snbd.notes(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, note_id)
);

create table if not exists snbd.point_history (
  id         bigint generated always as identity primary key,
  user_id    bigint not null references snbd.users(id) on delete cascade,
  note_id    bigint references snbd.notes(id) on delete set null,
  points     integer not null default 10,
  reason     text not null default 'Note approved',
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Lock the tables: RLS on, no policies, no direct privileges
-- ---------------------------------------------------------------------
alter table snbd.users          enable row level security;
alter table snbd.sessions       enable row level security;
alter table snbd.login_attempts enable row level security;
alter table snbd.notes          enable row level security;
alter table snbd.favorites      enable row level security;
alter table snbd.point_history  enable row level security;

revoke all on all tables    in schema snbd from public, anon, authenticated;
revoke all on all sequences in schema snbd from public, anon, authenticated;
grant usage on schema snbd to anon, authenticated;

-- ---------------------------------------------------------------------
-- Internal helpers (NOT callable from the app)
-- ---------------------------------------------------------------------
create or replace function snbd._hash_token(p_token text)
returns text language sql immutable
set search_path = extensions, pg_temp
as $$ select encode(digest(p_token, 'sha256'), 'hex') $$;

-- returns the user row for a valid token, or raises
create or replace function snbd._auth(p_token text)
returns snbd.users
language plpgsql security definer
set search_path = snbd, extensions, pg_temp
as $$
declare u snbd.users;
begin
  if p_token is null or length(p_token) < 20 then
    raise exception 'Please log in again.';
  end if;
  select us.* into u
  from snbd.sessions s join snbd.users us on us.id = s.user_id
  where s.token_hash = snbd._hash_token(p_token) and s.expires_at > now();
  if not found then
    raise exception 'Session expired. Please log in again.';
  end if;
  return u;
end $$;

create or replace function snbd._new_session(p_user_id bigint)
returns text
language plpgsql security definer
set search_path = snbd, extensions, pg_temp
as $$
declare t text := encode(gen_random_bytes(32), 'hex');
begin
  delete from snbd.sessions where expires_at < now();
  insert into snbd.sessions (token_hash, user_id) values (snbd._hash_token(t), p_user_id);
  return t;
end $$;

create or replace function snbd._user_json(u snbd.users)
returns jsonb language sql immutable
as $$ select jsonb_build_object('id', u.id, 'name', u.name, 'email', u.email,
                                'role', u.role, 'points', u.points, 'avatarUrl', u.avatar_url) $$;

revoke all on function snbd._hash_token(text)     from public, anon, authenticated;
revoke all on function snbd._auth(text)           from public, anon, authenticated;
revoke all on function snbd._new_session(bigint)  from public, anon, authenticated;
revoke all on function snbd._user_json(snbd.users) from public, anon, authenticated;

create or replace function snbd._note_json(n snbd.notes, uname text)
returns jsonb language sql immutable
as $$ select jsonb_build_object('id', n.id, 'title', n.title, 'description', n.description,
        'content', n.content, 'class', n.class, 'subject', n.subject, 'file_url', n.file_url,
        'uploader_id', n.uploader_id, 'uploader_name', uname, 'status', n.status,
        'created_at', to_char(n.created_at, 'YYYY-MM-DD')) $$;

revoke all on function snbd._note_json(snbd.notes, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Auth
-- ---------------------------------------------------------------------
create or replace function snbd.register(p_name text, p_email text, p_password text)
returns jsonb
language plpgsql security definer
set search_path = snbd, extensions, pg_temp
as $$
declare
  v_email text := lower(trim(p_email));
  v_name  text := left(regexp_replace(trim(p_name), '[<>''"]', '', 'g'), 100);
  u snbd.users;
begin
  if v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then raise exception 'Invalid email address.'; end if;
  if p_password is null or length(p_password) < 6   then raise exception 'Password must be at least 6 characters.'; end if;
  if length(p_password) > 128 then raise exception 'Password is too long.'; end if;
  if v_name = '' then raise exception 'Name is required.'; end if;
  if exists (select 1 from snbd.users where lower(email) = v_email) then
    raise exception 'This email is already registered.';
  end if;
  insert into snbd.users (name, email, password_hash)
  values (v_name, v_email, crypt(p_password, gen_salt('bf', 10)))
  returning * into u;
  return jsonb_build_object('user', snbd._user_json(u), 'token', snbd._new_session(u.id));
end $$;

create or replace function snbd.login(p_email text, p_password text)
returns jsonb
language plpgsql security definer
set search_path = snbd, extensions, pg_temp
as $$
declare
  v_email text := lower(trim(p_email));
  a snbd.login_attempts;
  u snbd.users;
  v_count integer;
begin
  -- NOTE: failures are RETURNED as {"error": "..."} (not raised), because a
  -- raised exception would roll back the failed-attempt counter.
  select * into a from snbd.login_attempts where email = v_email;
  if found and a.locked_until is not null and a.locked_until > now() then
    return jsonb_build_object('error', format('Too many failed attempts. Please try again in %s minute(s).',
      greatest(1, ceil(extract(epoch from (a.locked_until - now())) / 60)::int)));
  end if;

  select * into u from snbd.users where lower(email) = v_email;
  if not found or u.password_hash <> crypt(p_password, u.password_hash) then
    v_count := case when (a.locked_until is not null and a.locked_until <= now()) then 1 else coalesce(a.fail_count, 0) + 1 end;
    insert into snbd.login_attempts (email, fail_count, first_at, locked_until)
    values (v_email, v_count, now(), case when v_count >= 5 then now() + interval '5 minutes' end)
    on conflict (email) do update
      set fail_count = excluded.fail_count,
          locked_until = excluded.locked_until;
    if v_count >= 5 then
      return jsonb_build_object('error', 'Too many failed attempts. Account locked for 5 minutes.');
    end if;
    return jsonb_build_object('error', format('Incorrect email or password. %s attempt(s) remaining.', 5 - v_count));
  end if;

  delete from snbd.login_attempts where email = v_email;
  return jsonb_build_object('user', snbd._user_json(u), 'token', snbd._new_session(u.id));
end $$;

create or replace function snbd.me(p_token text)
returns jsonb
language plpgsql security definer stable
set search_path = snbd, extensions, pg_temp
as $$
declare u snbd.users := snbd._auth(p_token);
begin
  return snbd._user_json(u);
end $$;

create or replace function snbd.logout(p_token text)
returns void
language sql security definer
set search_path = snbd, extensions, pg_temp
as $$ delete from snbd.sessions where token_hash = snbd._hash_token(p_token) $$;

create or replace function snbd.update_profile(
  p_token text, p_name text default null,
  p_current_password text default null, p_new_password text default null)
returns jsonb
language plpgsql security definer
set search_path = snbd, extensions, pg_temp
as $$
declare u snbd.users := snbd._auth(p_token);
begin
  if p_name is not null and trim(p_name) <> '' then
    update snbd.users set name = left(regexp_replace(trim(p_name), '[<>''"]', '', 'g'), 100)
    where id = u.id;
  end if;
  if p_new_password is not null then
    if length(p_new_password) < 6 or length(p_new_password) > 128 then
      raise exception 'Password must be 6-128 characters.';
    end if;
    if p_current_password is null or u.password_hash <> crypt(p_current_password, u.password_hash) then
      raise exception 'Current password is incorrect.';
    end if;
    update snbd.users set password_hash = crypt(p_new_password, gen_salt('bf', 10)) where id = u.id;
    delete from snbd.sessions
      where user_id = u.id and token_hash <> snbd._hash_token(p_token);  -- log out other devices
  end if;
  select * into u from snbd.users where id = u.id;
  return snbd._user_json(u);
end $$;

create or replace function snbd.set_avatar(p_token text, p_avatar_url text)
returns jsonb
language plpgsql security definer
set search_path = snbd, extensions, pg_temp
as $$
declare u snbd.users := snbd._auth(p_token);
begin
  if p_avatar_url is null or p_avatar_url not like 'https://dmcyeawqfhyrlodorohs.supabase.co/storage/v1/object/public/snbd-avatars/%' then
    raise exception 'Invalid avatar.';
  end if;
  update snbd.users set avatar_url = p_avatar_url where id = u.id returning * into u;
  return snbd._user_json(u);
end $$;

-- deletes the account and ALL of its data (notes, favorites, points, sessions)
create or replace function snbd.delete_account(p_token text, p_password text)
returns void
language plpgsql security definer
set search_path = snbd, extensions, pg_temp
as $$
declare u snbd.users := snbd._auth(p_token);
begin
  if p_password is null or u.password_hash <> crypt(p_password, u.password_hash) then
    raise exception 'Password is incorrect.';
  end if;
  delete from snbd.users where id = u.id;   -- cascades to everything
end $$;

-- ---------------------------------------------------------------------
-- Notes  (text notes; published immediately, +10 points - same as the app)
-- ---------------------------------------------------------------------
create or replace function snbd.get_notes(
  p_class text default null, p_subject text default null, p_search text default null)
returns jsonb
language sql security definer stable
set search_path = snbd, extensions, pg_temp
as $$
  select coalesce(jsonb_agg(snbd._note_json(n, us.name) order by n.created_at desc, n.id desc), '[]'::jsonb)
  from snbd.notes n join snbd.users us on us.id = n.uploader_id
  where n.status = 'approved'
    and (p_class   is null or p_class   = '' or n.class = p_class)
    and (p_subject is null or p_subject = '' or lower(n.subject) = lower(p_subject))
    and (p_search  is null or p_search  = ''
         or n.title ilike '%' || p_search || '%' or n.description ilike '%' || p_search || '%'
         or n.content ilike '%' || p_search || '%' or n.subject ilike '%' || p_search || '%')
$$;

create or replace function snbd.my_notes(p_token text)
returns jsonb
language plpgsql security definer stable
set search_path = snbd, extensions, pg_temp
as $$
declare u snbd.users := snbd._auth(p_token);
begin
  return (select coalesce(jsonb_agg(snbd._note_json(n, u.name) order by n.created_at desc, n.id desc), '[]'::jsonb)
          from snbd.notes n where n.uploader_id = u.id);
end $$;

create or replace function snbd.upload_note(
  p_token text, p_title text, p_class text, p_subject text, p_description text, p_content text)
returns jsonb
language plpgsql security definer
set search_path = snbd, extensions, pg_temp
as $$
declare u snbd.users := snbd._auth(p_token); n snbd.notes;
begin
  if p_title is null or trim(p_title) = '' then raise exception 'Title is required.'; end if;
  if p_class not in ('SSC','HSC','Admission') then raise exception 'Invalid class.'; end if;
  if p_subject is null or trim(p_subject) = '' then raise exception 'Subject is required.'; end if;
  if p_content is null or length(trim(p_content)) < 10 then
    raise exception 'Please write at least 10 characters in your note.';
  end if;
  if length(p_content) > 50000 then raise exception 'Note is too long.'; end if;

  insert into snbd.notes (title, class, subject, description, content, uploader_id, status)
  values (left(trim(p_title), 200), p_class, left(trim(p_subject), 100),
          left(coalesce(p_description, ''), 2000), trim(p_content), u.id, 'approved')
  returning * into n;

  update snbd.users set points = points + 10 where id = u.id;
  insert into snbd.point_history (user_id, note_id, points, reason)
  values (u.id, n.id, 10, 'Note published');

  return snbd._note_json(n, u.name);
end $$;

create or replace function snbd.delete_note(p_token text, p_note_id bigint)
returns void
language plpgsql security definer
set search_path = snbd, extensions, pg_temp
as $$
declare u snbd.users := snbd._auth(p_token);
begin
  delete from snbd.notes where id = p_note_id and (uploader_id = u.id or u.role = 'admin');
  if not found then raise exception 'Note not found or not allowed.'; end if;
end $$;

-- ---------------------------------------------------------------------
-- Favorites
-- ---------------------------------------------------------------------
create or replace function snbd.add_favorite(p_token text, p_note_id bigint)
returns void
language plpgsql security definer
set search_path = snbd, extensions, pg_temp
as $$
declare u snbd.users := snbd._auth(p_token);
begin
  insert into snbd.favorites (user_id, note_id)
  select u.id, n.id from snbd.notes n where n.id = p_note_id and n.status = 'approved'
  on conflict do nothing;
end $$;

create or replace function snbd.remove_favorite(p_token text, p_note_id bigint)
returns void
language plpgsql security definer
set search_path = snbd, extensions, pg_temp
as $$
declare u snbd.users := snbd._auth(p_token);
begin
  delete from snbd.favorites where user_id = u.id and note_id = p_note_id;
end $$;

create or replace function snbd.my_favorites(p_token text)
returns jsonb
language plpgsql security definer stable
set search_path = snbd, extensions, pg_temp
as $$
declare u snbd.users := snbd._auth(p_token);
begin
  return (select coalesce(jsonb_agg(snbd._note_json(n, us.name) order by f.created_at desc), '[]'::jsonb)
          from snbd.favorites f
          join snbd.notes n  on n.id  = f.note_id and n.status = 'approved'
          join snbd.users us on us.id = n.uploader_id
          where f.user_id = u.id);
end $$;

-- ---------------------------------------------------------------------
-- Leaderboard  ->  [{rank, userId, name, points, approvedNotes}]
-- ---------------------------------------------------------------------
create or replace function snbd.leaderboard()
returns jsonb
language sql security definer stable
set search_path = snbd, extensions, pg_temp
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'rank', r.rn, 'userId', r.id, 'name', r.name,
           'points', r.points, 'approvedNotes', r.cnt) order by r.rn), '[]'::jsonb)
  from (
    select u.id, u.name, u.points,
           (select count(*) from snbd.notes n where n.uploader_id = u.id and n.status = 'approved')::int as cnt,
           row_number() over (order by u.points desc, u.id asc) as rn
    from snbd.users u where u.points > 0
    order by u.points desc, u.id asc limit 50
  ) r
$$;

-- ---------------------------------------------------------------------
-- Admin  (pending notes only exist if you ever add review again)
-- ---------------------------------------------------------------------
create or replace function snbd.admin_pending(p_token text)
returns jsonb
language plpgsql security definer stable
set search_path = snbd, extensions, pg_temp
as $$
declare u snbd.users := snbd._auth(p_token);
begin
  if u.role <> 'admin' then raise exception 'Admin only.'; end if;
  return (select coalesce(jsonb_agg(snbd._note_json(n, us.name) order by n.created_at asc), '[]'::jsonb)
          from snbd.notes n join snbd.users us on us.id = n.uploader_id
          where n.status = 'pending');
end $$;

create or replace function snbd.admin_approve(p_token text, p_note_id bigint)
returns void
language plpgsql security definer
set search_path = snbd, extensions, pg_temp
as $$
declare u snbd.users := snbd._auth(p_token); n snbd.notes;
begin
  if u.role <> 'admin' then raise exception 'Admin only.'; end if;
  update snbd.notes set status = 'approved'
  where id = p_note_id and status = 'pending' returning * into n;
  if not found then raise exception 'Note not found or already reviewed.'; end if;
  update snbd.users set points = points + 10 where id = n.uploader_id;
  insert into snbd.point_history (user_id, note_id, points, reason)
  values (n.uploader_id, n.id, 10, 'Note approved');
end $$;

create or replace function snbd.admin_reject(p_token text, p_note_id bigint)
returns void
language plpgsql security definer
set search_path = snbd, extensions, pg_temp
as $$
declare u snbd.users := snbd._auth(p_token);
begin
  if u.role <> 'admin' then raise exception 'Admin only.'; end if;
  update snbd.notes set status = 'rejected' where id = p_note_id and status = 'pending';
  if not found then raise exception 'Note not found or already reviewed.'; end if;
end $$;

-- ---------------------------------------------------------------------
-- Storage: ONE private-to-this-app bucket for profile pictures only.
-- Policies are scoped by bucket_id, so other apps' buckets are untouched.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('snbd-avatars', 'snbd-avatars', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
  set public = true, file_size_limit = 2097152,
      allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "snbd avatars anon upload" on storage.objects;
create policy "snbd avatars anon upload" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'snbd-avatars');

-- ---------------------------------------------------------------------
-- Let the app (anon key) call ONLY the public functions
-- ---------------------------------------------------------------------
grant execute on function
  snbd.register(text, text, text),
  snbd.login(text, text),
  snbd.logout(text),
  snbd.update_profile(text, text, text, text),
  snbd.set_avatar(text, text),
  snbd.delete_account(text, text),
  snbd.get_notes(text, text, text),
  snbd.my_notes(text),
  snbd.upload_note(text, text, text, text, text, text),
  snbd.me(text),
  snbd.delete_note(text, bigint),
  snbd.add_favorite(text, bigint),
  snbd.remove_favorite(text, bigint),
  snbd.my_favorites(text),
  snbd.leaderboard(),
  snbd.admin_pending(text),
  snbd.admin_approve(text, bigint),
  snbd.admin_reject(text, bigint)
to anon, authenticated;

-- ---------------------------------------------------------------------
-- Make yourself admin (run AFTER you register once in the app):
--   update snbd.users set role = 'admin' where lower(email) = lower('YOUR_EMAIL_HERE');
-- ---------------------------------------------------------------------
