-- =============================================================================
-- 001_schema.sql — Skema Dasar Warung Kelontong (Diperbarui untuk TAHAP 8)
-- Jalankan di Supabase SQL Editor jika database dibuat dari nol.
-- =============================================================================

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  nama text not null unique,
  dibuat_pada timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories(id) on delete set null,
  nama text not null,
  barcode text unique,
  harga_modal numeric(12,2) not null default 0 check (harga_modal >= 0),
  harga_jual numeric(12,2) not null default 0 check (harga_jual >= 0),
  stok numeric(12,3) not null default 0 check (stok >= 0),
  stok_minimum numeric(12,3) not null default 0 check (stok_minimum >= 0),
  satuan text not null default 'pcs',
  aktif boolean not null default true,
  dibuat_pada timestamptz not null default now()
);

create table if not exists public.sales (
  id uuid primary key default gen_random_uuid(),
  kasir_id uuid references auth.users(id) on delete set null,
  total numeric(12,2) not null default 0,
  total_laba numeric(12,2) not null default 0,
  uang_diterima numeric(12,2) not null default 0,
  kembalian numeric(12,2) not null default 0,
  status text not null default 'selesai' check (status in ('selesai', 'dibatalkan')),
  waktu timestamptz not null default now()
);

create table if not exists public.sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid references public.sales(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  jumlah numeric(12,3) not null check (jumlah > 0),
  harga_jual_saat_itu numeric(12,2) not null,
  harga_modal_saat_itu numeric(12,2) not null,
  subtotal numeric(12,2) not null,
  subtotal_laba numeric(12,2) not null
);

create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products(id) on delete cascade,
  tipe text not null check (tipe in ('masuk', 'keluar', 'koreksi', 'rusak', 'hilang', 'kedaluwarsa')),
  jumlah numeric(12,3) not null,
  stok_sebelum numeric(12,3),
  stok_sesudah numeric(12,3),
  harga_modal numeric(12,2),
  catatan text,
  dibuat_pada timestamptz not null default now()
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  tanggal date not null default current_date,
  kategori text not null,
  jumlah numeric(14,2) not null check (jumlah > 0),
  catatan text,
  aktif boolean not null default true,
  dibuat_pada timestamptz not null default now()
);

-- RLS
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.stock_movements enable row level security;
alter table public.expenses enable row level security;

create policy "Auth select categories" on public.categories for select to authenticated using (true);
create policy "Auth all categories" on public.categories for all to authenticated using (true) with check (true);

create policy "Auth select products" on public.products for select to authenticated using (true);
create policy "Auth all products" on public.products for all to authenticated using (true) with check (true);

create policy "Auth select sales" on public.sales for select to authenticated using (true);
create policy "Auth all sales" on public.sales for all to authenticated using (true) with check (true);

create policy "Auth select sale_items" on public.sale_items for select to authenticated using (true);
create policy "Auth all sale_items" on public.sale_items for all to authenticated using (true) with check (true);

create policy "Auth select stock_movements" on public.stock_movements for select to authenticated using (true);
create policy "Auth all stock_movements" on public.stock_movements for all to authenticated using (true) with check (true);

create policy "Auth select expenses" on public.expenses for select to authenticated using (true);
create policy "Auth all expenses" on public.expenses for all to authenticated using (true) with check (true);
