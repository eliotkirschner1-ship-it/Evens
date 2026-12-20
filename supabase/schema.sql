-- Evens database. Paste this whole file into Supabase > SQL Editor > Run.

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  code text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists friendships (
  a uuid not null references profiles(id) on delete cascade,
  b uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (a, b)
);

create table if not exists slates (
  id text primary key,
  creator uuid not null references profiles(id) on delete cascade,
  opp uuid not null references profiles(id) on delete cascade,
  rev int not null default 0,
  doc jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (creator <> opp)
);

create table if not exists offers (
  id text primary key,
  by_id uuid not null references profiles(id) on delete cascade,
  status text not null default 'open' check (status in ('open','taken','cancelled')),
  taken_by uuid references profiles(id),
  slate_id text,
  doc jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists payments (
  id text primary key,
  from_id uuid not null references profiles(id) on delete cascade,
  to_id uuid not null references profiles(id) on delete cascade,
  c int not null check (c > 0),
  at timestamptz not null default now(),
  created_by uuid not null default auth.uid()
);

-- A short friend code like ABC-4F7K for every new account.
create or replace function gen_friend_code(nm text) returns text
language plpgsql as $$
declare
  alpha text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  letters text := upper(regexp_replace(coalesce(nm,''), '[^A-Za-z]', '', 'g'));
  result text;
  i int;
begin
  letters := rpad(left(letters, 3), 3, 'X');
  loop
    result := letters || '-';
    for i in 1..4 loop
      result := result || substr(alpha, 1 + floor(random() * length(alpha))::int, 1);
    end loop;
    exit when not exists (select 1 from profiles where code = result);
  end loop;
  return result;
end $$;

create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare nm text := left(trim(coalesce(new.raw_user_meta_data->>'name', split_part(new.email,'@',1))), 24);
begin
  insert into profiles (id, name, code) values (new.id, nm, gen_friend_code(nm));
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- Add a friend by code. Creates both directions.
create or replace function add_friend(friend_code text) returns profiles
language plpgsql security definer set search_path = public as $$
declare f profiles;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into f from profiles where code = upper(trim(friend_code));
  if not found then raise exception 'No one has that code'; end if;
  if f.id = auth.uid() then raise exception 'That is your own code'; end if;
  insert into friendships (a, b) values (auth.uid(), f.id) on conflict do nothing;
  insert into friendships (a, b) values (f.id, auth.uid()) on conflict do nothing;
  return f;
end $$;

-- Take an open board bet: marks it taken and creates the one-leg slate in one step.
create or replace function take_offer(offer_id text, slate jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare o offers;
begin
  select * into o from offers where id = offer_id for update;
  if not found or o.status <> 'open' then raise exception 'That bet was already taken'; end if;
  if o.by_id = auth.uid() then raise exception 'You cannot take your own bet'; end if;
  insert into slates (id, creator, opp, rev, doc)
    values (slate->>'id', o.by_id, auth.uid(), 0, slate - 'id');
  update offers set status = 'taken', taken_by = auth.uid(), slate_id = slate->>'id' where id = offer_id;
end $$;

-- Row level security
alter table profiles enable row level security;
alter table friendships enable row level security;
alter table slates enable row level security;
alter table offers enable row level security;
alter table payments enable row level security;

drop policy if exists profiles_read on profiles;
create policy profiles_read on profiles for select to authenticated using (true);
drop policy if exists profiles_update on profiles;
create policy profiles_update on profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists friends_read on friendships;
create policy friends_read on friendships for select to authenticated using (a = auth.uid() or b = auth.uid());
drop policy if exists friends_delete on friendships;
create policy friends_delete on friendships for delete to authenticated using (a = auth.uid() or b = auth.uid());

drop policy if exists slates_read on slates;
create policy slates_read on slates for select to authenticated using (creator = auth.uid() or opp = auth.uid());
drop policy if exists slates_insert on slates;
create policy slates_insert on slates for insert to authenticated
  with check (creator = auth.uid() and exists (select 1 from friendships f where f.a = auth.uid() and f.b = opp));
drop policy if exists slates_update on slates;
create policy slates_update on slates for update to authenticated
  using (creator = auth.uid() or opp = auth.uid()) with check (creator = auth.uid() or opp = auth.uid());
drop policy if exists slates_delete on slates;
create policy slates_delete on slates for delete to authenticated using (creator = auth.uid());

drop policy if exists offers_read on offers;
create policy offers_read on offers for select to authenticated using (true);
drop policy if exists offers_insert on offers;
create policy offers_insert on offers for insert to authenticated with check (by_id = auth.uid() and status = 'open');
drop policy if exists offers_cancel on offers;
create policy offers_cancel on offers for update to authenticated
  using (by_id = auth.uid() and status = 'open') with check (by_id = auth.uid() and status in ('open','cancelled'));

drop policy if exists payments_read on payments;
create policy payments_read on payments for select to authenticated using (from_id = auth.uid() or to_id = auth.uid());
drop policy if exists payments_insert on payments;
create policy payments_insert on payments for insert to authenticated
  with check ((from_id = auth.uid() or to_id = auth.uid()) and created_by = auth.uid());
drop policy if exists payments_delete on payments;
create policy payments_delete on payments for delete to authenticated using (from_id = auth.uid() or to_id = auth.uid());

-- Live updates between friends
do $$ begin
  begin alter publication supabase_realtime add table slates; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table offers; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table payments; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table friendships; exception when duplicate_object then null; end;
end $$;
