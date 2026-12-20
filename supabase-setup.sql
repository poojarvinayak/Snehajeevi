-- Run once in the Supabase SQL editor, then add the owner's Auth user UUID
-- to site_admins as described in PHOTO-MANAGER-SETUP.md.
create table if not exists public.site_admins (
    user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.site_admins enable row level security;

create or replace function public.is_site_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
    select exists (select 1 from public.site_admins where user_id = auth.uid());
$$;
revoke all on function public.is_site_admin() from public;
grant execute on function public.is_site_admin() to authenticated;

create table if not exists public.site_images (
    id text primary key,
    storage_path text,
    alt text not null default '',
    gallery text,
    hidden boolean not null default false
);
alter table public.site_images enable row level security;
grant select on public.site_images to anon, authenticated;
grant insert, update, delete on public.site_images to authenticated;

create policy "Anyone can read website images" on public.site_images
    for select to anon, authenticated using (true);
create policy "Owners can insert website images" on public.site_images
    for insert to authenticated with check (public.is_site_admin());
create policy "Owners can update website images" on public.site_images
    for update to authenticated using (public.is_site_admin()) with check (public.is_site_admin());
create policy "Owners can delete website images" on public.site_images
    for delete to authenticated using (public.is_site_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-images', 'site-images', true, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = excluded.public,
    file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "Owners can view managed files" on storage.objects
    for select to authenticated using (bucket_id = 'site-images' and public.is_site_admin());
create policy "Owners can upload managed files" on storage.objects
    for insert to authenticated with check (bucket_id = 'site-images' and public.is_site_admin());
create policy "Owners can update managed files" on storage.objects
    for update to authenticated using (bucket_id = 'site-images' and public.is_site_admin())
    with check (bucket_id = 'site-images' and public.is_site_admin());
create policy "Owners can delete managed files" on storage.objects
    for delete to authenticated using (bucket_id = 'site-images' and public.is_site_admin());
