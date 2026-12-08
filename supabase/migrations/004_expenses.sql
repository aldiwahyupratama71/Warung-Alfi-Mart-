-- =============================================================================
-- 004_expenses.sql — Tabel catatan pengeluaran operasional warung
-- Cara pakai: Supabase Dashboard -> SQL Editor -> New query -> tempel -> Run.
-- =============================================================================

create table if not exists public.expenses (
  id           uuid primary key default gen_random_uuid(),
  tanggal      date not null default current_date,
  kategori     text not null check (length(btrim(kategori)) > 0),
  jumlah       numeric(14,2) not null check (jumlah > 0),
  catatan      text,
  aktif        boolean not null default true,
  dibuat_pada  timestamptz not null default now()
);

create index if not exists expenses_tanggal_idx on public.expenses (tanggal desc);
create index if not exists expenses_kategori_idx on public.expenses (kategori);

-- RLS
alter table public.expenses enable row level security;

create policy expenses_baca   on public.expenses for select to authenticated using (true);
create policy expenses_tambah on public.expenses for insert to authenticated with check (true);
create policy expenses_ubah   on public.expenses for update to authenticated using (true) with check (true);

-- Revoke hapus fisik
revoke delete on public.expenses from authenticated;
revoke all on public.expenses from anon;
grant select, insert, update on public.expenses to authenticated;
