begin;
alter table public.site_settings add column if not exists integrations jsonb
 check(jsonb_typeof(integrations)='object' and octet_length(integrations::text)<16384);
grant select(integrations) on public.site_settings to anon,authenticated;
grant update(integrations) on public.site_settings to authenticated;
create table if not exists public.delivery_history(
 id uuid primary key default gen_random_uuid(),
 created_at timestamptz not null default now(),
 destination text not null check(destination in ('DataCrazy','Webhook')),
 status text not null check(status in ('accepted','failed')),
 http_status integer check(http_status between 100 and 599)
);
alter table public.delivery_history enable row level security;
revoke all on public.delivery_history from anon,authenticated;
grant select on public.delivery_history to authenticated;
grant insert on public.delivery_history to service_role;
create policy "admin delivery history" on public.delivery_history for select to authenticated
using(exists(select 1 from public.site_admins a where a.user_id=auth.uid()));
commit;
