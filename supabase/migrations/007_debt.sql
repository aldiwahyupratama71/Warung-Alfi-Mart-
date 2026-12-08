-- =============================================================================
-- 007_debt.sql — Pelanggan, Kasbon (debt_entries), & Pembaruan RPC Penjualan
-- Cara pakai: Supabase Dashboard -> SQL Editor -> New query -> tempel -> Run.
-- =============================================================================

-- 1. Tabel customers
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  nama text not null,
  telepon text,
  catatan text,
  aktif boolean not null default true,
  dibuat_pada timestamptz not null default now()
);

alter table public.customers enable row level security;

create policy "Auth select customers" on public.customers
  for select to authenticated using (true);

create policy "Auth insert customers" on public.customers
  for insert to authenticated with check (true);

create policy "Auth update customers" on public.customers
  for update to authenticated using (true) with check (true);

-- 2. Tabel debt_entries
create table if not exists public.debt_entries (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete restrict,
  tipe text not null check (tipe in ('hutang', 'bayar')),
  jumlah numeric(14,2) not null check (jumlah > 0),
  sale_id uuid references public.sales(id) on delete set null,
  catatan text,
  waktu timestamptz not null default now()
);

create index if not exists idx_debt_entries_customer on public.debt_entries(customer_id);
create index if not exists idx_debt_entries_sale on public.debt_entries(sale_id);

alter table public.debt_entries enable row level security;

create policy "Auth select debt_entries" on public.debt_entries
  for select to authenticated using (true);

create policy "Auth insert debt_entries" on public.debt_entries
  for insert to authenticated with check (true);

create policy "Auth update debt_entries" on public.debt_entries
  for update to authenticated using (true) with check (true);

-- 3. Tambah kolom metode_bayar & customer_id di sales
alter table public.sales
  add column if not exists metode_bayar text not null default 'tunai' check (metode_bayar in ('tunai', 'kasbon')),
  add column if not exists customer_id uuid references public.customers(id) on delete set null;

-- 4. Perbarui RPC create_sale (drop signature lama agar tidak bentrok)
drop function if exists public.create_sale(jsonb, numeric);

create or replace function public.create_sale(
  items        jsonb,
  uang_diterima numeric,
  metode_bayar text default 'tunai',
  customer_id  uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_variable
declare
  v_sale_id     uuid;
  v_total       numeric(14,2) := 0;
  v_laba        numeric(14,2) := 0;
  v_subtotal    numeric(14,2);
  v_harga_jual  numeric(14,2);
  v_harga_modal numeric(14,2);
  v_produk      public.products;
  v_item        record;
  v_sisa_hutang numeric(14,2) := 0;
  v_kembalian   numeric(14,2) := 0;
  v_pelanggan   public.customers;
begin
  if auth.uid() is null then
    raise exception 'Harus login untuk menyimpan transaksi';
  end if;

  if items is null or jsonb_typeof(items) <> 'array' or jsonb_array_length(items) = 0 then
    raise exception 'Keranjang masih kosong';
  end if;

  if uang_diterima is null or uang_diterima < 0 then
    raise exception 'Uang diterima tidak valid';
  end if;

  if metode_bayar not in ('tunai', 'kasbon') then
    raise exception 'Metode bayar tidak valid';
  end if;

  if metode_bayar = 'kasbon' then
    if customer_id is null then
      raise exception 'Pelanggan wajib dipilih untuk transaksi kasbon';
    end if;
    select * into v_pelanggan from public.customers where id = customer_id and aktif;
    if not found then
      raise exception 'Pelanggan tidak ditemukan atau sudah nonaktif';
    end if;
  end if;

  -- Kepala transaksi dibuat dulu, total diisi setelah semua item dihitung
  insert into public.sales (uang_diterima, metode_bayar, customer_id)
  values (uang_diterima, metode_bayar, customer_id)
  returning id into v_sale_id;

  for v_item in
    select (x ->> 'product_id')::uuid                              as product_id,
           (x ->> 'jumlah')::numeric(12,3)                         as jumlah,
           coalesce((x ->> 'izinkan_stok_minus')::boolean, false)  as izinkan_stok_minus
      from jsonb_array_elements(items) as x
  loop
    if v_item.jumlah is null or v_item.jumlah <= 0 then
      raise exception 'Jumlah item harus lebih dari 0';
    end if;

    select * into v_produk
      from public.products
     where id = v_item.product_id
       and aktif
     for update;

    if not found then
      raise exception 'Produk tidak ditemukan atau sudah nonaktif';
    end if;

    if v_produk.stok - v_item.jumlah < 0 and not v_item.izinkan_stok_minus then
      raise exception 'Stok % tidak cukup (sisa %)', v_produk.nama, v_produk.stok;
    end if;

    v_harga_jual  := v_produk.harga_jual;
    v_harga_modal := v_produk.harga_modal;
    v_subtotal    := round(v_harga_jual * v_item.jumlah);

    insert into public.sale_items
      (sale_id, product_id, jumlah, harga_jual_saat_itu, harga_modal_saat_itu, subtotal)
    values
      (v_sale_id, v_produk.id, v_item.jumlah, v_harga_jual, v_harga_modal, v_subtotal);

    insert into public.stock_movements
      (product_id, tipe, jumlah, harga_modal, catatan, sale_id)
    values
      (v_produk.id, 'keluar', -v_item.jumlah, v_harga_modal, 'Penjualan', v_sale_id);

    v_total := v_total + v_subtotal;
    v_laba  := v_laba + round((v_harga_jual - v_harga_modal) * v_item.jumlah);
  end loop;

  if metode_bayar = 'tunai' then
    if uang_diterima < v_total then
      raise exception 'Uang diterima (%) kurang dari total (%)', uang_diterima, v_total;
    end if;
    v_kembalian := uang_diterima - v_total;
  else
    -- Kasbon: uang_diterima boleh 0 atau sebagian
    if uang_diterima >= v_total then
      v_kembalian := uang_diterima - v_total;
      v_sisa_hutang := 0;
    else
      v_kembalian := 0;
      v_sisa_hutang := v_total - uang_diterima;
    end if;
  end if;

  update public.sales
     set total      = v_total,
         total_laba = v_laba,
         kembalian  = v_kembalian
   where id = v_sale_id;

  if metode_bayar = 'kasbon' and v_sisa_hutang > 0 then
    insert into public.debt_entries (customer_id, tipe, jumlah, sale_id, catatan)
    values (customer_id, 'hutang', v_sisa_hutang, v_sale_id, 'Belanja kasbon');
  end if;

  return v_sale_id;
end;
$$;

revoke execute on function public.create_sale(jsonb, numeric, text, uuid) from public;
grant execute on function public.create_sale(jsonb, numeric, text, uuid) to authenticated;

-- 5. Perbarui RPC cancel_sale: balikkan catatan hutang jika transaksi kasbon
create or replace function public.cancel_sale(sale_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_variable
declare
  v_sale   public.sales;
  v_item   record;
  v_hutang numeric(14,2);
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

  -- Jika kasbon dan ada hutang tercatat untuk sale_id ini, balikkan
  if v_sale.metode_bayar = 'kasbon' and v_sale.customer_id is not null then
    select coalesce(sum(jumlah), 0) into v_hutang
      from public.debt_entries
     where sale_id = cancel_sale.sale_id
       and tipe = 'hutang';

    if v_hutang > 0 then
      insert into public.debt_entries (customer_id, tipe, jumlah, sale_id, catatan)
      values (v_sale.customer_id, 'bayar', v_hutang, cancel_sale.sale_id, 'Pembatalan transaksi kasbon');
    end if;
  end if;

  update public.sales set status = 'batal' where id = cancel_sale.sale_id;
end;
$$;

-- 6. RPC pay_debt(customer_id, jumlah, catatan)
create or replace function public.pay_debt(
  p_customer_id uuid,
  p_jumlah      numeric,
  p_catatan     text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pelanggan public.customers;
  v_saldo     numeric(14,2);
begin
  if auth.uid() is null then
    raise exception 'Harus login untuk mencatat pembayaran kasbon';
  end if;

  if p_jumlah is null or p_jumlah <= 0 then
    raise exception 'Jumlah pembayaran harus lebih besar dari 0';
  end if;

  select * into v_pelanggan
    from public.customers
   where id = p_customer_id
     and aktif
   for update;

  if not found then
    raise exception 'Pelanggan tidak ditemukan atau sudah nonaktif';
  end if;

  select coalesce(sum(case when tipe = 'hutang' then jumlah else -jumlah end), 0)
    into v_saldo
    from public.debt_entries
   where customer_id = p_customer_id;

  if p_jumlah > v_saldo then
    raise exception 'Jumlah bayar (%) melebihi sisa hutang (%)', p_jumlah, v_saldo;
  end if;

  insert into public.debt_entries (customer_id, tipe, jumlah, catatan)
  values (p_customer_id, 'bayar', p_jumlah, coalesce(nullif(trim(p_catatan), ''), 'Pembayaran kasbon'));
end;
$$;

revoke execute on function public.pay_debt(uuid, numeric, text) from public;
grant execute on function public.pay_debt(uuid, numeric, text) to authenticated;
