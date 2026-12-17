begin;
create table public.sc_accounts(
 id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
 kind text not null check(kind in ('org','speaker')),
 unique(id,kind)
);
create table public.sc_records(
 id uuid primary key, owner uuid not null default auth.uid(),
 kind text not null, shared boolean not null default false,
 details jsonb not null check(jsonb_typeof(details)='object' and octet_length(details::text)<50000),
 excel text not null check(length(excel)<100000),
 foreign key(owner,kind) references public.sc_accounts(id,kind) on delete cascade,
 check(kind='org' or id=owner)
);
create index sc_owner on public.sc_records(owner);
alter table public.sc_accounts enable row level security;
alter table public.sc_records enable row level security;
revoke all on public.sc_accounts,public.sc_records from anon,authenticated,public;
grant select,insert on public.sc_accounts to authenticated;
grant select,insert,delete,update on public.sc_records to authenticated;
create policy self_view on public.sc_accounts for select to authenticated using (id=auth.uid());
create policy self_create on public.sc_accounts for insert to authenticated with check (id=auth.uid());
create policy my_entries on public.sc_records for all to authenticated using(owner=auth.uid()) with check(owner=auth.uid());
create policy directory on public.sc_records for select to authenticated using
 (shared and exists(select 1 from public.sc_accounts a where a.id=auth.uid() and a.kind<>sc_records.kind));
commit;
