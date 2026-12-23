-- Run after schema.sql. Adds the admin role and profiles that have no login account.
begin;
alter table public.sc_members drop constraint sc_members_kind_check;
alter table public.sc_members add constraint sc_members_kind_check check(kind in ('celebrity','place','admin'));
-- Nobody can sign themselves up as admin. Grant it from the SQL editor.
alter policy self_create on public.sc_members with check (id=auth.uid() and kind in ('celebrity','place'));

-- owner is empty for profiles added by an admin or as sample data.
alter table public.sc_celebrities drop constraint sc_celebrities_id_fkey;
alter table public.sc_celebrities add column owner uuid default auth.uid() references public.sc_members(id) on delete cascade;
alter table public.sc_celebrities add column is_demo boolean not null default false;
update public.sc_celebrities set owner=id;
alter table public.sc_contacts drop constraint sc_contacts_id_fkey;
alter table public.sc_contacts add column owner uuid default auth.uid() references public.sc_members(id) on delete cascade;
update public.sc_contacts set owner=id;

create function public.sc_is_admin() returns boolean language sql stable set search_path='' as
 $$ select exists(select 1 from public.sc_members m where m.id=auth.uid() and m.kind='admin') $$;
revoke all on function public.sc_is_admin() from public,anon;
grant execute on function public.sc_is_admin() to authenticated;

alter policy own_profile on public.sc_celebrities with check (id=auth.uid() and owner=auth.uid() and not is_demo and
 exists(select 1 from public.sc_members m where m.id=auth.uid() and m.kind='celebrity'));
alter policy own_contact on public.sc_contacts with check (id=auth.uid() and owner=auth.uid() and
 exists(select 1 from public.sc_members m where m.id=auth.uid() and m.kind='celebrity'));
create policy admin_profiles on public.sc_celebrities for all to authenticated using (public.sc_is_admin()) with check (public.sc_is_admin());
create policy admin_contacts on public.sc_contacts for all to authenticated using (public.sc_is_admin()) with check (public.sc_is_admin());
create policy admin_bookings on public.sc_bookings for select to authenticated using (public.sc_is_admin());
create policy admin_answer on public.sc_bookings for update to authenticated using (public.sc_is_admin()) with check (public.sc_is_admin());

-- Admins answer for profiles without a login. Today's times that have passed are refused.
create or replace function public.sc_booking_rules() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='INSERT' then
  select c.name into new.celebrity_name from public.sc_celebrities c where c.id=new.celebrity_id and c.published;
  if new.celebrity_name is null then raise exception 'This celebrity is not accepting bookings.'; end if;
  if new.booking_date+new.start_time < (now() at time zone 'Asia/Kolkata') then raise exception 'Choose a date and time in the future.'; end if;
  new.status:='pending';
 elsif not coalesce(
   (old.status='pending' and new.status in ('accepted','declined') and (auth.uid()=old.celebrity_id or
     (public.sc_is_admin() and exists(select 1 from public.sc_celebrities c where c.id=old.celebrity_id and c.owner is null)))) or
   (old.status in ('pending','accepted') and new.status='cancelled' and auth.uid()=old.place_id), false) then
  raise exception 'That change to the booking is not allowed.';
 end if;
 return new;
end $$;
commit;
