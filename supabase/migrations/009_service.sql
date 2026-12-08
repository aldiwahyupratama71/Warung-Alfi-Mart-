-- =============================================================================
-- 009_service.sql — Layanan Digital (pulsa, token listrik, DANA)
-- Cara pakai: Supabase Dashboard -> SQL Editor -> New query -> tempel -> Run.
--
-- Aturan uang:
--   * Saldo akun TIDAK disimpan sebagai kolom. Saldo = jumlah semua baris
--     service_entries (buku besar). Jadi saldo selalu bisa diaudit:
--     "saldo = jumlah semua entri".
--   * service_entries tidak boleh diubah atau dihapus (ada trigger pengunci),
--     sama seperti stock_movements.
-- =============================================================================

-- 1. Akun layanan (dompet saldo)
create table if not exists public.service_accounts (
  id uuid primary key default gen_random_uuid(),
  nama text not null unique,
  saldo_minimum numeric(14,2) not null default 0 check (saldo_minimum >= 0),
  aktif boolean not null default true,
  dibuat_pada timestamptz not null default now()
);

-- 2. Buku besar saldo layanan (jumlah bertanda: tambah +, kurang -)
create table if not exists public.service_entries (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.service_accounts(id) on delete restrict,
  tipe text not null check (tipe in ('isi_saldo', 'penjualan', 'koreksi')),
  jumlah numeric(14,2) not null,
  sale_id uuid references public.sales(id) on delete set null,
  catatan text,
  waktu timestamptz not null default now()
);

create index if not exists idx_service_entries_account on public.service_entries(account_id);
create index if not exists idx_service_entries_sale on public.service_entries(sale_id);
create index if not exists idx_service_entries_waktu on public.service_entries(waktu desc);

-- 3. Rincian penjualan layanan (satu transaksi = satu baris di sini)
create table if not exists public.service_sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete cascade,
  account_id uuid not null references public.service_accounts(id) on delete restrict,
  jenis text not null,
  nominal numeric(14,2) not null check (nominal > 0),
  harga_jual numeric(14,2) not null check (harga_jual >= 0),
  modal numeric(14,2) not null check (modal >= 0),
  catatan text
);

create index if not exists idx_service_sale_items_sale on public.service_sale_items(sale_id);
create index if not exists idx_service_sale_items_account on public.service_sale_items(account_id);

-- 4. Pemisah transaksi barang vs layanan di sales
alter table public.sales
  add column if not exists jenis text not null default 'barang';

alter table public.sales drop constraint if exists sales_jenis_check;
alter table public.sales
  add constraint sales_jenis_check check (jenis in ('barang', 'layanan'));

-- Perbaikan status: kode lama menulis 'batal', sedangkan constraint 001 hanya
-- mengizinkan 'selesai'/'dibatalkan'. Disamakan ke 'batal' agar cancel_sale jalan.
alter table public.sales drop constraint if exists sales_status_check;
update public.sales set status = 'batal' where status = 'dibatalkan';
alter table public.sales
  add constraint sales_status_check check (status in ('selesai', 'batal'));

-- 5. RLS: baca/tulis untuk pengguna login, TANPA izin hapus (tanpa hapus fisik)
alter table public.service_accounts enable row level security;
alter table public.service_entries enable row level security;
alter table public.service_sale_items enable row level security;

drop policy if exists "Auth select service_accounts" on public.service_accounts;
create policy "Auth select service_accounts" on public.service_accounts
  for select to authenticated using (true);
drop policy if exists "Auth insert service_accounts" on public.service_accounts;
create policy "Auth insert service_accounts" on public.service_accounts
  for insert to authenticated with check (true);
drop policy if exists "Auth update service_accounts" on public.service_accounts;
create policy "Auth update service_accounts" on public.service_accounts
  for update to authenticated using (true) with check (true);

drop policy if exists "Auth select service_entries" on public.service_entries;
create policy "Auth select service_entries" on public.service_entries
  for select to authenticated using (true);
drop policy if exists "Auth insert service_entries" on public.service_entries;
create policy "Auth insert service_entries" on public.service_entries
  for insert to authenticated with check (true);

drop policy if exists "Auth select service_sale_items" on public.service_sale_items;
create policy "Auth select service_sale_items" on public.service_sale_items
  for select to authenticated using (true);
drop policy if exists "Auth insert service_sale_items" on public.service_sale_items;
create policy "Auth insert service_sale_items" on public.service_sale_items
  for insert to authenticated with check (true);

-- Hak akses tabel & view (tanpa delete, sesuai aturan tanpa hapus fisik)
revoke all on public.service_accounts   from anon;
revoke all on public.service_entries    from anon;
revoke all on public.service_sale_items from anon;
revoke delete on public.service_accounts   from authenticated;
revoke delete on public.service_entries    from authenticated;
revoke delete on public.service_sale_items from authenticated;
grant select, insert, update on public.service_accounts   to authenticated;
grant select, insert         on public.service_entries    to authenticated;
grant select, insert         on public.service_sale_items to authenticated;

-- Buku besar saldo dikunci: tidak boleh diubah/dihapus setelah dicatat
create or replace function public.trg_tolak_ubah_entri_layanan()
returns trigger
language plpgsql
as $$
begin
  raise exception 'Riwayat saldo layanan tidak boleh diubah atau dihapus';
end;
$$;

drop trigger if exists service_entries_kunci on public.service_entries;
create trigger service_entries_kunci
  before update or delete on public.service_entries
  for each row
  execute function public.trg_tolak_ubah_entri_layanan();

-- 6. View saldo: satu tempat menghitung saldo = sum(jumlah)
create or replace view public.service_balances
with (security_invoker = true)
as
select a.id            as account_id,
       a.nama          as nama,
       a.saldo_minimum as saldo_minimum,
       a.aktif         as aktif,
       coalesce(sum(e.jumlah), 0)::numeric(14,2) as saldo
  from public.service_accounts a
  left join public.service_entries e on e.account_id = a.id
 group by a.id, a.nama, a.saldo_minimum, a.aktif;

-- 7. Seed tiga akun (aman dijalankan berulang)
insert into public.service_accounts (nama, saldo_minimum)
values ('Saldo Pulsa', 0),
       ('Saldo Token Listrik', 0),
       ('Saldo DANA', 0)
on conflict (nama) do nothing;

-- View dipakai halaman Saldo Layanan & laporan
revoke all on public.service_balances from anon;
grant select on public.service_balances to authenticated;

-- =============================================================================
-- RPC top_up_service(account_id, jumlah, catatan)
-- =============================================================================
create or replace function public.top_up_service(
  p_account_id uuid,
  p_jumlah     numeric,
  p_catatan    text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_akun public.service_accounts;
begin
  if auth.uid() is null then
    raise exception 'Harus login untuk mengisi saldo layanan';
  end if;

  if p_jumlah is null or p_jumlah <= 0 then
    raise exception 'Jumlah isi saldo harus lebih besar dari 0';
  end if;

  select * into v_akun
    from public.service_accounts
   where id = p_account_id and aktif
   for update;

  if not found then
    raise exception 'Akun layanan tidak ditemukan atau sudah nonaktif';
  end if;

  insert into public.service_entries (account_id, tipe, jumlah, catatan)
  values (p_account_id, 'isi_saldo', p_jumlah,
          coalesce(nullif(trim(p_catatan), ''), 'Isi saldo ' || v_akun.nama));
end;
$$;

revoke execute on function public.top_up_service(uuid, numeric, text) from public;
grant execute on function public.top_up_service(uuid, numeric, text) to authenticated;

-- =============================================================================
-- RPC adjust_service_balance(account_id, saldo_sebenarnya, catatan)
-- Mencatat selisih antara saldo tercatat dan saldo fisik sebagai 'koreksi'.
-- =============================================================================
create or replace function public.adjust_service_balance(
  p_account_id       uuid,
  p_saldo_sebenarnya numeric,
  p_catatan          text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_akun  public.service_accounts;
  v_saldo numeric(14,2);
  v_selisih numeric(14,2);
begin
  if auth.uid() is null then
    raise exception 'Harus login untuk mengoreksi saldo layanan';
  end if;

  if p_saldo_sebenarnya is null or p_saldo_sebenarnya < 0 then
    raise exception 'Saldo sebenarnya tidak boleh negatif';
  end if;

  select * into v_akun
    from public.service_accounts
   where id = p_account_id and aktif
   for update;

  if not found then
    raise exception 'Akun layanan tidak ditemukan atau sudah nonaktif';
  end if;

  select coalesce(sum(jumlah), 0) into v_saldo
    from public.service_entries
   where account_id = p_account_id;

  v_selisih := round(p_saldo_sebenarnya - v_saldo, 2);

  if v_selisih = 0 then
    raise exception 'Saldo sudah sama dengan catatan (%), tidak ada yang dikoreksi', v_saldo;
  end if;

  insert into public.service_entries (account_id, tipe, jumlah, catatan)
  values (p_account_id, 'koreksi', v_selisih,
          coalesce(nullif(trim(p_catatan), ''), 'Koreksi saldo ' || v_akun.nama));
end;
$$;

revoke execute on function public.adjust_service_balance(uuid, numeric, text) from public;
grant execute on function public.adjust_service_balance(uuid, numeric, text) to authenticated;

-- =============================================================================
-- RPC create_service_sale(...) -> uuid
-- Satu transaksi: sales (jenis=layanan) + service_sale_items + service_entries.
-- Parameter ke-10 (izinkan_saldo_minus) opsional, sama pola dengan stok minus:
-- percobaan pertama gagal dengan pesan saldo, lalu UI menawarkan konfirmasi
-- dan memanggil ulang dengan true.
-- =============================================================================
create or replace function public.create_service_sale(
  p_account_id      uuid,
  p_jenis           text,
  p_nominal         numeric,
  p_harga_jual      numeric,
  p_modal           numeric,
  p_catatan         text default null,
  p_metode_bayar    text default 'tunai',
  p_customer_id     uuid default null,
  p_uang_diterima   numeric default 0,
  p_izinkan_saldo_minus boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_akun        public.service_accounts;
  v_sale_id     uuid;
  v_saldo       numeric(14,2);
  v_total       numeric(14,2);
  v_modal       numeric(14,2);
  v_laba        numeric(14,2);
  v_jual        numeric(14,2);
  v_kembalian   numeric(14,2) := 0;
  v_sisa_hutang numeric(14,2) := 0;
  v_pelanggan   public.customers;
begin
  if auth.uid() is null then
    raise exception 'Harus login untuk menyimpan transaksi layanan';
  end if;

  if p_jenis is null or trim(p_jenis) = '' then
    raise exception 'Jenis layanan wajib diisi';
  end if;

  if p_nominal is null or p_nominal <= 0 then
    raise exception 'Nominal layanan harus lebih besar dari 0';
  end if;

  if p_harga_jual is null or p_harga_jual < 0 then
    raise exception 'Harga jual tidak valid';
  end if;

  if p_modal is null or p_modal < 0 then
    raise exception 'Modal tidak valid';
  end if;

  if p_metode_bayar not in ('tunai', 'kasbon') then
    raise exception 'Metode bayar tidak valid';
  end if;

  if p_metode_bayar = 'kasbon' then
    if p_customer_id is null then
      raise exception 'Pelanggan wajib dipilih untuk transaksi kasbon';
    end if;
    select * into v_pelanggan
      from public.customers
     where id = p_customer_id and aktif;
    if not found then
      raise exception 'Pelanggan tidak ditemukan atau sudah nonaktif';
    end if;
  end if;

  select * into v_akun
    from public.service_accounts
   where id = p_account_id and aktif
   for update;

  if not found then
    raise exception 'Akun layanan tidak ditemukan atau sudah nonaktif';
  end if;

  select coalesce(sum(jumlah), 0) into v_saldo
    from public.service_entries
   where account_id = p_account_id;

  if v_saldo < p_modal and not coalesce(p_izinkan_saldo_minus, false) then
    raise exception 'Saldo % tidak cukup (sisa %, butuh %)',
      v_akun.nama, v_saldo, p_modal;
  end if;

  v_jual  := round(p_harga_jual, 2);
  v_modal := round(p_modal, 2);
  v_total := v_jual;
  v_laba  := round(v_jual - v_modal, 2);

  if p_metode_bayar = 'tunai' then
    if coalesce(p_uang_diterima, 0) < v_total then
      raise exception 'Uang diterima (%) kurang dari total (%)', p_uang_diterima, v_total;
    end if;
    v_kembalian := coalesce(p_uang_diterima, 0) - v_total;
  else
    if coalesce(p_uang_diterima, 0) >= v_total then
      v_kembalian   := coalesce(p_uang_diterima, 0) - v_total;
      v_sisa_hutang := 0;
    else
      v_kembalian   := 0;
      v_sisa_hutang := v_total - coalesce(p_uang_diterima, 0);
    end if;
  end if;

  insert into public.sales
    (jenis, total, total_laba, uang_diterima, kembalian, metode_bayar, customer_id)
  values
    ('layanan', v_total, v_laba, coalesce(p_uang_diterima, 0), v_kembalian,
     p_metode_bayar, p_customer_id)
  returning id into v_sale_id;

  insert into public.service_sale_items
    (sale_id, account_id, jenis, nominal, harga_jual, modal, catatan)
  values
    (v_sale_id, p_account_id, trim(p_jenis), round(p_nominal, 2), v_jual, v_modal,
     nullif(trim(p_catatan), ''));

  -- Saldo berkurang sebesar modal (bukan harga jual)
  insert into public.service_entries (account_id, tipe, jumlah, sale_id, catatan)
  values (p_account_id, 'penjualan', -v_modal, v_sale_id,
          coalesce(nullif(trim(p_catatan), ''), 'Penjualan ' || trim(p_jenis)));

  if p_metode_bayar = 'kasbon' and v_sisa_hutang > 0 then
    insert into public.debt_entries (customer_id, tipe, jumlah, sale_id, catatan)
    values (p_customer_id, 'hutang', v_sisa_hutang, v_sale_id, 'Transaksi layanan kasbon');
  end if;

  return v_sale_id;
end;
$$;

revoke execute on function public.create_service_sale(uuid, text, numeric, numeric, numeric, text, text, uuid, numeric, boolean) from public;
grant execute on function public.create_service_sale(uuid, text, numeric, numeric, numeric, text, text, uuid, numeric, boolean) to authenticated;

-- =============================================================================
-- cancel_sale: versi 009 — transaksi layanan mengembalikan saldo (entri pembalik)
-- =============================================================================
create or replace function public.cancel_sale(sale_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_variable
declare
  v_sale    public.sales;
  v_item    record;
  v_layanan record;
  v_hutang  numeric(14,2);
begin
  if auth.uid() is null then
    raise exception 'Harus login untuk membatalkan transaksi';
  end if;

  select * into v_sale
    from public.sales
   where id = cancel_sale.sale_id
   for update;

  if not found then
    raise exception 'Transaksi tidak ditemukan';
  end if;

  if v_sale.status = 'batal' then
    raise exception 'Transaksi ini sudah dibatalkan';
  end if;

  -- Transaksi barang: kembalikan stok
  for v_item in
    select si.product_id, si.jumlah
      from public.sale_items si
     where si.sale_id = cancel_sale.sale_id
  loop
    insert into public.stock_movements
      (product_id, tipe, jumlah, catatan, sale_id)
    values
      (v_item.product_id, 'masuk', v_item.jumlah, 'Pembatalan transaksi', cancel_sale.sale_id);
  end loop;

  -- Transaksi layanan: kembalikan saldo sebesar modal yang terpakai
  if v_sale.jenis = 'layanan' then
    for v_layanan in
      select ssi.account_id, ssi.modal
        from public.service_sale_items ssi
       where ssi.sale_id = cancel_sale.sale_id
    loop
      insert into public.service_entries (account_id, tipe, jumlah, sale_id, catatan)
      values (v_layanan.account_id, 'koreksi', v_layanan.modal, cancel_sale.sale_id,
              'Pembatalan transaksi layanan');
    end loop;
  end if;

  -- Kasbon: balikkan hutang yang tercatat untuk transaksi ini
  if v_sale.metode_bayar = 'kasbon' and v_sale.customer_id is not null then
    select coalesce(sum(jumlah), 0) into v_hutang
      from public.debt_entries
     where sale_id = cancel_sale.sale_id
       and tipe = 'hutang';

    if v_hutang > 0 then
      insert into public.debt_entries (customer_id, tipe, jumlah, sale_id, catatan)
      values (v_sale.customer_id, 'bayar', v_hutang, cancel_sale.sale_id,
              'Pembatalan transaksi kasbon');
    end if;
  end if;

  update public.sales set status = 'batal' where id = cancel_sale.sale_id;
end;
$$;

revoke execute on function public.cancel_sale(uuid) from public;
grant execute on function public.cancel_sale(uuid) to authenticated;

-- =============================================================================
-- Cek cepat setelah migrasi: saldo tiap akun (harus sama dengan halaman UI)
-- =============================================================================
-- select nama, saldo, saldo_minimum from public.service_balances order by nama;
