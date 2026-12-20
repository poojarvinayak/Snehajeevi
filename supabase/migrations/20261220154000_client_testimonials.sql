create table public.site_testimonials (
    id smallint primary key check (id between 1 and 5),
    name text not null check (length(btrim(name)) between 1 and 100),
    rating smallint not null check (rating between 1 and 5),
    review text not null check (length(btrim(review)) between 1 and 2000),
    photo_path text check (photo_path is null or photo_path ~ '^testimonials/[0-9a-f-]+\.(jpg|png|webp)$'),
    created_at timestamptz not null default now()
);

alter table public.site_testimonials enable row level security;
grant select on public.site_testimonials to anon, authenticated;
grant insert, delete on public.site_testimonials to authenticated;

create policy "Anyone can read client testimonials" on public.site_testimonials
    for select to anon, authenticated using (true);
create policy "Owners can add client testimonials" on public.site_testimonials
    for insert to authenticated with check (public.is_site_admin());
create policy "Owners can delete client testimonials" on public.site_testimonials
    for delete to authenticated using (public.is_site_admin());
