-- Celebrity Connector. Run once in the Supabase SQL editor.
-- WARNING: permanently deletes every profile and event stored by the old Speaker Connector.
-- Login accounts (auth.users) are kept.
begin;
drop table if exists public.sc_records, public.sc_accounts;

create table public.sc_members(
 id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 kind text not null check(kind in ('celebrity','place'))
);

-- Public profile. No contact details live here.
create table public.sc_celebrities(
 id uuid primary key default auth.uid() references public.sc_members(id) on delete cascade,
 name text not null check(length(trim(name)) between 1 and 180),
 types text[] not null check(cardinality(types) between 1 and 8 and types <@
  array['Speaker','Motivational speaker','Singer','Dancer','Actor','Comedian','Athlete','Influencer']),
 skills text[] not null default '{}' check(cardinality(skills)<=6),
 role text not null default '' check(length(role)<=180),
 org text not null default '' check(length(org)<=180),
 city text not null default '' check(length(city)<=180),
 bio text not null check(length(trim(bio)) between 1 and 1500),
 experience text not null default '' check(length(experience)<=1500),
 linkedin text not null default '' check(length(linkedin)<=180),
 published boolean not null default false
);

-- Contact details, readable by a place only while it has an accepted booking.
create table public.sc_contacts(
 id uuid primary key default auth.uid() references public.sc_members(id) on delete cascade,
 email text not null check(length(email)<=180),
 phone text not null default '' check(length(phone)<=40)
);

create table public.sc_bookings(
 id uuid primary key default gen_random_uuid(),
 celebrity_id uuid not null references public.sc_celebrities(id) on delete cascade,
 celebrity_name text not null default '',
 place_id uuid not null default auth.uid() references public.sc_members(id) on delete cascade,
 place_name text not null check(length(trim(place_name)) between 1 and 180),
 place_email text not null check(length(place_email) between 3 and 180),
 booking_type text not null check(booking_type in ('one_to_one','event')),
 status text not null default 'pending' check(status in ('pending','accepted','declined','cancelled')),
 booking_date date not null,
 start_time time not null,
 duration_minutes int not null check(duration_minutes between 15 and 1440),
 mode text check(mode in ('online','in_person')),
 topic text not null default '' check(length(topic)<=180),
 message text not null default '' check(length(message)<=1500),
 venue text not null default '' check(length(venue)<=300),
 city text not null default '' check(length(city)<=180),
 audience int check(audience between 1 and 1000000),
 budget int check(budget between 0 and 1000000000),
 description text not null default '' check(length(description)<=1500),
 created_at timestamptz not null default now(),
 constraint one_to_one_fields check(booking_type<>'one_to_one' or
  (mode is not null and trim(topic)<>'' and trim(message)<>'' and (mode='online' or trim(venue)<>''))),
 constraint event_fields check(booking_type<>'event' or
  (trim(venue)<>'' and trim(city)<>'' and trim(description)<>'' and audience is not null and budget is not null))
);
create index sc_bookings_celebrity on public.sc_bookings(celebrity_id);
create index sc_bookings_place on public.sc_bookings(place_id);
create unique index sc_bookings_no_repeat on public.sc_bookings
 (place_id,celebrity_id,booking_type,booking_date,start_time) where status='pending';

-- Open calls posted by places.
create table public.sc_events(
 id uuid primary key default gen_random_uuid(),
 place_id uuid not null default auth.uid() references public.sc_members(id) on delete cascade,
 name text not null check(length(trim(name)) between 1 and 180),
 org text not null check(length(trim(org)) between 1 and 180),
 city text not null check(length(trim(city)) between 1 and 180),
 email text not null check(length(email)<=180),
 event_date date not null,
 bio text not null check(length(trim(bio)) between 1 and 1500),
 types text[] not null default '{}' check(cardinality(types)<=8),
 shared boolean not null default false
);

create function public.sc_booking_rules() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='INSERT' then
  select c.name into new.celebrity_name from public.sc_celebrities c where c.id=new.celebrity_id and c.published;
  if new.celebrity_name is null then raise exception 'This celebrity is not accepting bookings.'; end if;
  if new.booking_date < (now() at time zone 'Asia/Kolkata')::date then raise exception 'Choose a date from today onwards.'; end if;
  new.status:='pending';
 elsif not coalesce(
   (old.status='pending' and new.status in ('accepted','declined') and auth.uid()=old.celebrity_id) or
   (old.status in ('pending','accepted') and new.status='cancelled' and auth.uid()=old.place_id), false) then
  raise exception 'That change to the booking is not allowed.';
 end if;
 return new;
end $$;
create trigger sc_booking_rules before insert or update on public.sc_bookings
 for each row execute function public.sc_booking_rules();

alter table public.sc_members enable row level security;
alter table public.sc_celebrities enable row level security;
alter table public.sc_contacts enable row level security;
alter table public.sc_bookings enable row level security;
alter table public.sc_events enable row level security;
revoke all on public.sc_members,public.sc_celebrities,public.sc_contacts,public.sc_bookings,public.sc_events
 from anon,authenticated,public;
grant select on public.sc_celebrities to anon;
grant select,insert on public.sc_members to authenticated;
grant select,insert,update,delete on public.sc_celebrities,public.sc_contacts,public.sc_events to authenticated;
grant select on public.sc_bookings to authenticated;
grant insert(celebrity_id,place_name,place_email,booking_type,booking_date,start_time,duration_minutes,
 mode,topic,message,venue,city,audience,budget,description) on public.sc_bookings to authenticated;
grant update(status) on public.sc_bookings to authenticated;

create policy self_view on public.sc_members for select to authenticated using (id=auth.uid());
create policy self_create on public.sc_members for insert to authenticated with check (id=auth.uid());

create policy published_profiles on public.sc_celebrities for select to anon,authenticated using (published);
create policy own_profile on public.sc_celebrities for all to authenticated
 using (id=auth.uid())
 with check (id=auth.uid() and exists(select 1 from public.sc_members m where m.id=auth.uid() and m.kind='celebrity'));

create policy own_contact on public.sc_contacts for all to authenticated
 using (id=auth.uid())
 with check (id=auth.uid() and exists(select 1 from public.sc_members m where m.id=auth.uid() and m.kind='celebrity'));
create policy booked_contact on public.sc_contacts for select to authenticated using
 (exists(select 1 from public.sc_bookings b
  where b.celebrity_id=sc_contacts.id and b.place_id=auth.uid() and b.status='accepted'));

create policy my_bookings on public.sc_bookings for select to authenticated
 using (auth.uid() in (place_id,celebrity_id));
create policy place_books on public.sc_bookings for insert to authenticated
 with check (place_id=auth.uid() and exists(select 1 from public.sc_members m where m.id=auth.uid() and m.kind='place'));
create policy answer_booking on public.sc_bookings for update to authenticated
 using (auth.uid() in (place_id,celebrity_id)) with check (auth.uid() in (place_id,celebrity_id));

create policy own_events on public.sc_events for all to authenticated
 using (place_id=auth.uid())
 with check (place_id=auth.uid() and exists(select 1 from public.sc_members m where m.id=auth.uid() and m.kind='place'));
create policy open_calls on public.sc_events for select to authenticated using
 (shared and exists(select 1 from public.sc_members m where m.id=auth.uid() and m.kind='celebrity'));
commit;
