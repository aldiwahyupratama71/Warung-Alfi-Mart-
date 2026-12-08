-- =============================================================================
-- 005_loss.sql — Pencatatan Barang Rusak, Hilang, Kedaluwarsa & RPC record_loss
-- Cara pakai: Supabase Dashboard -> SQL Editor -> New query -> tempel -> Run.
-- =============================================================================

-- 0. Pastikan kolom stok_sebelum, stok_sesudah, harga_modal ada di stock_movements
alter table public.stock_movements
  add column if not exists stok_sebelum numeric(12,3),
  add column if not exists stok_sesudah numeric(12,3),
  add column if not exists harga_modal numeric(12,2);

-- 1. Perbarui constraint tipe di stock_movements agar menerima rusak, hilang, kedaluwarsa
alter table public.stock_movements drop constraint if exists stock_movements_tipe_check;
alter table public.stock_movements drop constraint if exists stock_movements_arah;

alter table public.stock_movements
  add constraint stock_movements_tipe_check
  check (tipe in ('masuk', 'keluar', 'koreksi', 'rusak', 'hilang', 'kedaluwarsa'));

-- Arah pergerakan: masuk +, keluar/rusak/hilang/kedaluwarsa -, koreksi bebas
alter table public.stock_movements
  add constraint stock_movements_arah check (
    (tipe = 'masuk'  and jumlah > 0) or
    (tipe in ('keluar', 'rusak', 'hilang', 'kedaluwarsa') and jumlah < 0) or
    (tipe = 'koreksi')
  );

-- 2. Fungsi RPC record_loss
create or replace function public.record_loss(
  p_product_id         uuid,
  p_jumlah             numeric,
  p_tipe               text,
  p_catatan            text default null,
  p_izinkan_stok_minus boolean default false
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_produk public.products;
  v_stok_sebelum numeric(12,3);
  v_stok_sesudah numeric(12,3);
begin
  if auth.uid() is null then
    raise exception 'Harus login untuk mencatat barang rusak/hilang';
  end if;

  if p_jumlah is null or p_jumlah <= 0 then
    raise exception 'Jumlah harus lebih besar dari 0';
  end if;

  if p_tipe not in ('rusak', 'hilang', 'kedaluwarsa') then
    raise exception 'Jenis kerugian tidak valid';
  end if;

  -- Kunci produk
  select * into v_produk
    from public.products
   where id = p_product_id
     and aktif
   for update;

  if not found then
    raise exception 'Produk tidak ditemukan atau sudah nonaktif';
  end if;

  v_stok_sebelum := v_produk.stok;
  v_stok_sesudah := v_stok_sebelum - p_jumlah;

  if v_stok_sesudah < 0 and not p_izinkan_stok_minus then
    raise exception 'Stok % tidak cukup (sisa %). Apakah tetap ingin dilanjutkan?', v_produk.nama, v_stok_sebelum;
  end if;

  -- Catat ke stock_movements (jumlah negatif; trigger stock_movements_terapkan otomatis mengurangi products.stok)
  insert into public.stock_movements (
    product_id,
    tipe,
    jumlah,
    stok_sebelum,
    stok_sesudah,
    harga_modal,
    catatan
  ) values (
    p_product_id,
    p_tipe,
    -p_jumlah,
    v_stok_sebelum,
    v_stok_sesudah,
    v_produk.harga_modal,
    p_catatan
  );
end;
$$;

revoke execute on function public.record_loss(uuid, numeric, text, text, boolean) from public;
grant execute on function public.record_loss(uuid, numeric, text, text, boolean) to authenticated;
