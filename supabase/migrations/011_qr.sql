-- =============================================================================
-- 011_qr.sql — QR Bayar & Metode Bayar Non-Tunai (TAHAP 15 / FR-18)
-- Cara pakai: Supabase Dashboard -> SQL Editor -> New query -> tempel -> Run.
-- =============================================================================

-- 1. Tabel qr_codes
create table if not exists public.qr_codes (
  id          uuid primary key default gen_random_uuid(),
  label       text not null,
  file_path   text not null,
  aktif       boolean not null default true,
  urutan      integer not null default 0,
  dibuat_pada timestamptz not null default now()
);

alter table public.qr_codes enable row level security;

drop policy if exists "Auth select qr_codes" on public.qr_codes;
create policy "Auth select qr_codes"
  on public.qr_codes for select to authenticated using (true);

drop policy if exists "Auth insert qr_codes" on public.qr_codes;
create policy "Auth insert qr_codes"
  on public.qr_codes for insert to authenticated with check (true);

drop policy if exists "Auth update qr_codes" on public.qr_codes;
create policy "Auth update qr_codes"
  on public.qr_codes for update to authenticated using (true) with check (true);

drop policy if exists "Auth delete qr_codes" on public.qr_codes;
create policy "Auth delete qr_codes"
  on public.qr_codes for delete to authenticated using (true);

-- 2. Perluas nilai sales.metode_bayar menjadi tunai, qris, transfer, kasbon
alter table public.sales drop constraint if exists sales_metode_bayar_check;
alter table public.sales
  add constraint sales_metode_bayar_check
  check (metode_bayar in ('tunai', 'qris', 'transfer', 'kasbon'));

-- 3. Perbarui RPC create_sale untuk mendukung tunai, qris, transfer, kasbon
create or replace function public.create_sale(
  items         jsonb,
  uang_diterima numeric,
  metode_bayar  text default 'tunai',
  customer_id   uuid default null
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

  if metode_bayar not in ('tunai', 'qris', 'transfer', 'kasbon') then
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
      raise exception 'Jumlah barang harus lebih besar dari 0';
    end if;

    select * into v_produk
      from public.products
     where id = v_item.product_id
       and aktif
     for update;

    if not found then
      raise exception 'Produk tidak ditemukan atau sudah nonaktif';
    end if;

    if v_produk.stok < v_item.jumlah and not v_item.izinkan_stok_minus then
      raise exception 'Stok % tidak cukup (sisa %, diminta %)',
        v_produk.nama, v_produk.stok, v_item.jumlah;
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

  if metode_bayar in ('tunai', 'qris', 'transfer') then
    if uang_diterima < v_total then
      raise exception 'Uang diterima (%) kurang dari total (%)', uang_diterima, v_total;
    end if;
    v_kembalian := uang_diterima - v_total;
  else
    if uang_diterima >= v_total then
      v_kembalian   := uang_diterima - v_total;
      v_sisa_hutang := 0;
    else
      v_kembalian   := 0;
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

-- 4. Perbarui RPC create_service_sale untuk juga menerima qris/transfer
create or replace function public.create_service_sale(
  p_account_id          uuid,
  p_jenis               text,
  p_nominal             numeric,
  p_harga_jual          numeric,
  p_modal               numeric,
  p_catatan             text default null,
  p_metode_bayar        text default 'tunai',
  p_customer_id         uuid default null,
  p_uang_diterima       numeric default 0,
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

  if p_metode_bayar not in ('tunai', 'qris', 'transfer', 'kasbon') then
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

  if p_metode_bayar in ('tunai', 'qris', 'transfer') then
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

-- 5. Bucket Storage PRIVAT qr-bayar (terpisah dari product-photos)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'qr-bayar',
  'qr-bayar',
  false, -- PRIVAT: hanya bisa dibaca lewat signed URL oleh user login
  5242880, -- 5 MB
  array['image/png', 'image/webp', 'image/jpeg', 'image/heic', 'image/heif']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Kebijakan Storage: hanya authenticated yang boleh membaca, menulis, mengubah, menghapus
drop policy if exists "User login boleh baca QR bayar" on storage.objects;
create policy "User login boleh baca QR bayar"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'qr-bayar');

drop policy if exists "User login boleh unggah QR bayar" on storage.objects;
create policy "User login boleh unggah QR bayar"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'qr-bayar');

drop policy if exists "User login boleh ganti QR bayar" on storage.objects;
create policy "User login boleh ganti QR bayar"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'qr-bayar')
  with check (bucket_id = 'qr-bayar');

drop policy if exists "User login boleh hapus QR bayar" on storage.objects;
create policy "User login boleh hapus QR bayar"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'qr-bayar');
