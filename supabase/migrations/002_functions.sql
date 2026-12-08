-- =============================================================================
-- 002_functions.sql — trigger stok + fungsi RPC transaksi
-- Jalankan setelah 001_schema.sql.
--
-- Semua fungsi RPC memakai security definer supaya bisa menulis beberapa tabel
-- sekaligus dalam satu transaksi, dan tetap menolak pemanggil yang belum login
-- (cek auth.uid()).
-- #variable_conflict use_variable dipakai karena nama parameter sama dengan
-- nama kolom (product_id, sale_id, ...) — ini membuat Postgres memilih variabel.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Trigger 1: products.stok selalu dihitung dari stock_movements
-- Satu-satunya cara stok berubah adalah menambah baris pergerakan stok.
-- -----------------------------------------------------------------------------
create or replace function public.trg_terapkan_pergerakan_stok()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.products
     set stok = stok + new.jumlah
   where id = new.product_id;

  return new;
end;
$$;

drop trigger if exists stock_movements_terapkan on public.stock_movements;
create trigger stock_movements_terapkan
  after insert on public.stock_movements
  for each row
  execute function public.trg_terapkan_pergerakan_stok();

-- -----------------------------------------------------------------------------
-- Trigger 2: buku besar stok tidak boleh diubah atau dihapus
-- -----------------------------------------------------------------------------
create or replace function public.trg_tolak_ubah_pergerakan_stok()
returns trigger
language plpgsql
as $$
begin
  raise exception 'Riwayat pergerakan stok tidak boleh diubah atau dihapus';
end;
$$;

drop trigger if exists stock_movements_kunci on public.stock_movements;
create trigger stock_movements_kunci
  before update or delete on public.stock_movements
  for each row
  execute function public.trg_tolak_ubah_pergerakan_stok();

-- =============================================================================
-- create_sale(items jsonb, uang_diterima numeric) -> uuid
--
-- items: [{"product_id": "...", "jumlah": 2, "izinkan_stok_minus": false}, ...]
-- Semua langkah (penjualan, item, stok, pergerakan) satu transaksi:
-- kalau satu gagal, semuanya batal.
-- =============================================================================
create or replace function public.create_sale(items jsonb, uang_diterima numeric)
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

  -- Kepala transaksi dibuat dulu, total diisi setelah semua item dihitung
  insert into public.sales (uang_diterima)
  values (uang_diterima)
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

    -- Kunci baris produk: mencegah stok berebut kalau ada dua transaksi bersamaan
    select * into v_produk
      from public.products
     where id = v_item.product_id
       and aktif
     for update;

    if not found then
      raise exception 'Produk tidak ditemukan atau sudah nonaktif';
    end if;

    -- Stok boleh minus hanya kalau pengguna sudah mengonfirmasi di layar kasir
    if v_produk.stok - v_item.jumlah < 0 and not v_item.izinkan_stok_minus then
      raise exception 'Stok % tidak cukup (sisa %)', v_produk.nama, v_produk.stok;
    end if;

    v_harga_jual  := v_produk.harga_jual;
    v_harga_modal := v_produk.harga_modal;
    v_subtotal    := round(v_harga_jual * v_item.jumlah); -- bulat ke rupiah terdekat

    insert into public.sale_items
      (sale_id, product_id, jumlah, harga_jual_saat_itu, harga_modal_saat_itu, subtotal)
    values
      (v_sale_id, v_produk.id, v_item.jumlah, v_harga_jual, v_harga_modal, v_subtotal);

    -- Baris ini yang mengurangi products.stok lewat trigger di atas
    insert into public.stock_movements
      (product_id, tipe, jumlah, harga_modal, catatan, sale_id)
    values
      (v_produk.id, 'keluar', -v_item.jumlah, v_harga_modal, 'Penjualan', v_sale_id);

    v_total := v_total + v_subtotal;
    v_laba  := v_laba + round((v_harga_jual - v_harga_modal) * v_item.jumlah);
  end loop;

  if uang_diterima < v_total then
    raise exception 'Uang diterima (%) kurang dari total (%)', uang_diterima, v_total;
  end if;

  update public.sales
     set total      = v_total,
         total_laba = v_laba,
         kembalian  = uang_diterima - v_total
   where id = v_sale_id;

  return v_sale_id;
end;
$$;

-- =============================================================================
-- cancel_sale(sale_id uuid) -> void
-- Stok dikembalikan lewat pergerakan stok tipe 'masuk' (jejak audit terjaga).
-- =============================================================================
create or replace function public.cancel_sale(sale_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_variable
declare
  v_status text;
  v_item   record;
begin
  if auth.uid() is null then
    raise exception 'Harus login untuk membatalkan transaksi';
  end if;

  select status into v_status
    from public.sales
   where id = cancel_sale.sale_id
   for update;

  if not found then
    raise exception 'Transaksi tidak ditemukan';
  end if;

  if v_status = 'batal' then
    raise exception 'Transaksi ini sudah dibatalkan';
  end if;

  -- sale_id harus ditulis "cancel_sale.sale_id": kalau hanya "sale_id",
  -- Postgres membacanya sebagai kolom sale_items.sale_id = dirinya sendiri
  -- dan semua item dari semua transaksi ikut dikembalikan.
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

  update public.sales set status = 'batal' where id = cancel_sale.sale_id;
end;
$$;

-- =============================================================================
-- add_stock(product_id uuid, jumlah numeric, harga_modal numeric, catatan text)
-- Barang masuk. Kalau harga_modal diisi, harga modal produk ikut diperbarui
-- (aturan: harga modal = harga pembelian terakhir, bukan rata-rata).
-- =============================================================================
create or replace function public.add_stock(
  product_id  uuid,
  jumlah      numeric,
  harga_modal numeric default null,
  catatan     text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_variable
declare
  v_movement_id uuid;
  v_produk      public.products;
begin
  if auth.uid() is null then
    raise exception 'Harus login untuk mencatat barang masuk';
  end if;

  if jumlah is null or jumlah <= 0 then
    raise exception 'Jumlah barang masuk harus lebih dari 0';
  end if;

  if harga_modal is not null and harga_modal < 0 then
    raise exception 'Harga modal tidak boleh negatif';
  end if;

  select * into v_produk from public.products where id = product_id for update;

  if not found then
    raise exception 'Produk tidak ditemukan';
  end if;

  if harga_modal is not null then
    update public.products set harga_modal = harga_modal where id = product_id;
  end if;

  insert into public.stock_movements (product_id, tipe, jumlah, harga_modal, catatan)
  values (product_id, 'masuk', jumlah, coalesce(harga_modal, v_produk.harga_modal), catatan)
  returning id into v_movement_id;

  return v_movement_id;
end;
$$;

-- =============================================================================
-- adjust_stock(product_id uuid, stok_sebenarnya numeric, catatan text) -> numeric
-- Koreksi stok hasil hitung fisik. Mengembalikan selisih yang dicatat.
-- Selisih 0 tetap dicatat supaya hitung fisik punya jejak.
-- =============================================================================
create or replace function public.adjust_stock(
  product_id     uuid,
  stok_sebenarnya numeric,
  catatan        text default null
)
returns numeric
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_variable
declare
  v_stok_lama numeric(12,3);
  v_selisih   numeric(12,3);
begin
  if auth.uid() is null then
    raise exception 'Harus login untuk mengoreksi stok';
  end if;

  if stok_sebenarnya is null or stok_sebenarnya < 0 then
    raise exception 'Stok sebenarnya tidak boleh negatif';
  end if;

  select stok into v_stok_lama from public.products where id = product_id for update;

  if not found then
    raise exception 'Produk tidak ditemukan';
  end if;

  v_selisih := stok_sebenarnya - v_stok_lama;

  insert into public.stock_movements (product_id, tipe, jumlah, catatan)
  values (product_id, 'koreksi', v_selisih, coalesce(catatan, 'Koreksi stok'));

  return v_selisih;
end;
$$;

-- =============================================================================
-- Hak eksekusi fungsi: hanya pengguna login
-- (revoke dari public karena Postgres memberi execute ke semua orang secara default)
-- =============================================================================
revoke execute on function public.create_sale(jsonb, numeric)          from public;
revoke execute on function public.cancel_sale(uuid)                    from public;
revoke execute on function public.add_stock(uuid, numeric, numeric, text) from public;
revoke execute on function public.adjust_stock(uuid, numeric, text)    from public;

grant execute on function public.create_sale(jsonb, numeric)          to authenticated;
grant execute on function public.cancel_sale(uuid)                    to authenticated;
grant execute on function public.add_stock(uuid, numeric, numeric, text) to authenticated;
grant execute on function public.adjust_stock(uuid, numeric, text)    to authenticated;
