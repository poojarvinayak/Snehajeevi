-- Run once on projects that already have supabase-setup.sql.
create table if not exists public.site_content (
    id text primary key,
    source_text text not null,
    value text not null,
    constraint site_content_id_length check (length(id) <= 1024),
    constraint site_content_value_length check (length(value) between 1 and 2000)
);

alter table public.site_content enable row level security;
grant select on public.site_content to anon, authenticated;
grant insert, update, delete on public.site_content to authenticated;

create policy "Anyone can read website content" on public.site_content
    for select to anon, authenticated using (true);
create policy "Owners can insert website content" on public.site_content
    for insert to authenticated with check (public.is_site_admin());
create policy "Owners can update website content" on public.site_content
    for update to authenticated using (public.is_site_admin()) with check (public.is_site_admin());
create policy "Owners can delete website content" on public.site_content
    for delete to authenticated using (public.is_site_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-videos', 'site-videos', true, 104857600, array['video/mp4', 'video/webm'])
on conflict (id) do update set public = excluded.public,
    file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "Owners can view banner videos" on storage.objects
    for select to authenticated using (bucket_id = 'site-videos' and public.is_site_admin());
create policy "Owners can upload banner videos" on storage.objects
    for insert to authenticated with check (bucket_id = 'site-videos' and public.is_site_admin());
create policy "Owners can delete banner videos" on storage.objects
    for delete to authenticated using (bucket_id = 'site-videos' and public.is_site_admin());
