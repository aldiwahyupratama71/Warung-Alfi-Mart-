-- =============================================================================
-- 010_archive.sql — Arsip Produk & Deteksi Barang Tidak Laku (TAHAP 14 / FR-17)
-- Cara pakai: Supabase Dashboard -> SQL Editor -> New query -> tempel -> Run.
-- =============================================================================

-- 1. RPC archive_product: nonaktifkan produk (aktif = false)
--    Jika catat_kerugian = true dan stok > 0, catat sisa stok memakai record_loss
--    dalam satu transaksi yang sama.
create or replace function public.archive_product(
  p_product_id     uuid,
  p_catat_kerugian boolean default false,
  p_tipe           text default 'rusak'
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_produk public.products;
begin
  if auth.uid() is null then
    raise exception 'Harus login untuk mengarsipkan produk';
  end if;

  select * into v_produk
    from public.products
   where id = p_product_id
   for update;

  if not found then
    raise exception 'Produk tidak ditemukan';
  end if;

  if not v_produk.aktif then
    raise exception 'Produk sudah berada di arsip';
  end if;

  -- Jika diminta catat kerugian dan stok > 0, gunakan logika record_loss
  if coalesce(p_catat_kerugian, false) and v_produk.stok > 0 then
    if p_tipe not in ('rusak', 'hilang', 'kedaluwarsa') then
      raise exception 'Jenis kerugian harus rusak, hilang, atau kedaluwarsa';
    end if;

    perform public.record_loss(
      p_product_id,
      v_produk.stok,
      p_tipe,
      'Arsip produk (sisa stok dicatat sebagai kerugian)',
      false
    );
  end if;

  update public.products
     set aktif = false
   where id = p_product_id;
end;
$$;

revoke execute on function public.archive_product(uuid, boolean, text) from public;
grant execute on function public.archive_product(uuid, boolean, text) to authenticated;

-- 2. RPC restore_product: memulihkan produk dari arsip (aktif = true)
create or replace function public.restore_product(
  p_product_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Harus login untuk memulihkan produk';
  end if;

  update public.products
     set aktif = true
   where id = p_product_id;

  if not found then
    raise exception 'Produk tidak ditemukan';
  end if;
end;
$$;

revoke execute on function public.restore_product(uuid) from public;
grant execute on function public.restore_product(uuid) to authenticated;

-- 3. RPC slow_moving_products: daftar produk aktif yang tidak terjual
--    selama p_hari hari terakhir (30, 60, atau 90 hari) dan dibuat lebih
--    lama dari periode tersebut. Urut nilai modal tertahan terbesar.
create or replace function public.slow_moving_products(
  p_hari integer default 30
)
returns table (
  id                uuid,
  nama              text,
  kategori          text,
  satuan            text,
  stok              numeric,
  harga_modal       numeric,
  harga_jual        numeric,
  nilai_modal       numeric,
  dibuat_pada       timestamptz,
  terakhir_terjual  timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  with penjualan_terakhir as (
    select si.product_id,
           max(s.waktu) as terakhir_terjual
      from public.sale_items si
      join public.sales s on s.id = si.sale_id
     where s.status = 'selesai'
       and si.product_id is not null
     group by si.product_id
  )
  select p.id,
         p.nama,
         c.nama as kategori,
         p.satuan,
         p.stok,
         p.harga_modal,
         p.harga_jual,
         round(p.stok * p.harga_modal, 2) as nilai_modal,
         p.dibuat_pada,
         pt.terakhir_terjual
    from public.products p
    left join public.categories c on c.id = p.category_id
    left join penjualan_terakhir pt on pt.product_id = p.id
   where auth.uid() is not null
     and p.aktif = true
     and p.dibuat_pada <= now() - make_interval(days => greatest(coalesce(p_hari, 30), 1))
     and (
       pt.terakhir_terjual is null
       or pt.terakhir_terjual < now() - make_interval(days => greatest(coalesce(p_hari, 30), 1))
     )
   order by (p.stok * p.harga_modal) desc, p.nama asc;
$$;

revoke execute on function public.slow_moving_products(integer) from public;
grant execute on function public.slow_moving_products(integer) to authenticated;
