-- Ejecutar completo en Supabase > SQL Editor

create table if not exists public.sales (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  sale_date date not null default current_date,
  buyer text,
  notes text,
  guide_path text,    -- ruta en bucket sale-docs
  receipt_path text,  -- ruta en bucket sale-docs
  created_at timestamptz not null default now()
);

create table if not exists public.animals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  status text not null default 'activo' check (status in ('activo','vendido')),
  photo_front text,   -- rutas en bucket animal-photos
  photo_left text,
  photo_right text,
  sale_id uuid references public.sales(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists animals_user_status_idx on public.animals(user_id, status);
create index if not exists animals_sale_idx on public.animals(sale_id);

alter table public.animals enable row level security;
alter table public.sales enable row level security;

create policy "animals_owner" on public.animals
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "sales_owner" on public.sales
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Buckets privados
insert into storage.buckets (id, name, public)
values ('animal-photos','animal-photos',false), ('sale-docs','sale-docs',false)
on conflict (id) do nothing;

-- Cada usuario solo accede a la carpeta que empieza con su uid
create policy "photos_owner" on storage.objects
  for all to authenticated
  using (bucket_id = 'animal-photos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'animal-photos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "saledocs_owner" on storage.objects
  for all to authenticated
  using (bucket_id = 'sale-docs' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'sale-docs' and (storage.foldername(name))[1] = auth.uid()::text);
