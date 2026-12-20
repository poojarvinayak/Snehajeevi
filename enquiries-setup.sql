-- Run once after supabase-setup.sql in the Supabase SQL editor.
create table if not exists public.site_enquiries (
    id uuid primary key default gen_random_uuid(),
    created_at timestamptz not null default now(),
    name text not null check (length(trim(name)) between 1 and 100),
    phone text not null check (length(trim(phone)) between 1 and 30),
    email text check (email is null or length(email) <= 254),
    details text not null check (length(trim(details)) between 1 and 2000),
    page text not null check (page ~ '^[a-z0-9-]{1,80}$'),
    is_read boolean not null default false
);

alter table public.site_enquiries enable row level security;
revoke all on public.site_enquiries from anon, authenticated;
grant insert (name, phone, email, details, page) on public.site_enquiries to anon, authenticated;
grant insert (name, phone, email, details, page) on public.site_enquiries to service_role;
grant select, delete on public.site_enquiries to authenticated;
grant update (is_read) on public.site_enquiries to authenticated;

create policy "Visitors can submit enquiries" on public.site_enquiries
    for insert to anon, authenticated with check (true);
create policy "Owners can read enquiries" on public.site_enquiries
    for select to authenticated using (public.is_site_admin());
create policy "Owners can update enquiries" on public.site_enquiries
    for update to authenticated using (public.is_site_admin()) with check (public.is_site_admin());
create policy "Owners can delete enquiries" on public.site_enquiries
    for delete to authenticated using (public.is_site_admin());
