-- =============================================================================
-- 006_shopping.sql — Daftar Belanja & Restock Otomatis
-- Cara pakai: Supabase Dashboard -> SQL Editor -> New query -> tempel -> Run.
-- =============================================================================

create table if not exists public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products(id) on delete set null,
  nama text not null,
  jumlah numeric(12,3) not null default 1 check (jumlah > 0),
  satuan text not null default 'pcs',
  sudah_dibeli boolean not null default false,
  catatan text,
  dibuat_pada timestamptz not null default now()
);

alter table public.shopping_items enable row level security;

create policy "Auth select shopping_items" on public.shopping_items
  for select to authenticated using (true);

create policy "Auth all shopping_items" on public.shopping_items
  for all to authenticated using (true) with check (true);
