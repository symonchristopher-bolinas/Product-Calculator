
create table public.materials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  price numeric not null default 0,
  capital numeric not null default 0,
  quantity numeric not null default 0,
  created_at timestamptz not null default now()
);
create index materials_user_id_idx on public.materials(user_id);
alter table public.materials enable row level security;
create policy "own materials select" on public.materials for select using (auth.uid() = user_id);
create policy "own materials insert" on public.materials for insert with check (auth.uid() = user_id);
create policy "own materials update" on public.materials for update using (auth.uid() = user_id);
create policy "own materials delete" on public.materials for delete using (auth.uid() = user_id);

create table public.pricing_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_name text not null,
  retail_price numeric not null,
  materials_used text not null,
  created_at timestamptz not null default now()
);
create index pricing_history_user_id_idx on public.pricing_history(user_id);
alter table public.pricing_history enable row level security;
create policy "own history select" on public.pricing_history for select using (auth.uid() = user_id);
create policy "own history insert" on public.pricing_history for insert with check (auth.uid() = user_id);
create policy "own history delete" on public.pricing_history for delete using (auth.uid() = user_id);
