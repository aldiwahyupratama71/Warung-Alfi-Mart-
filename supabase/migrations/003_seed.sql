-- =============================================================================
-- 003_seed.sql — data contoh: 3 kategori + 10 produk (2 produk timbangan)
-- Jalankan setelah 001_schema.sql dan 002_functions.sql.
--
-- Cara isi stok awal: produk dimasukkan dengan stok 0, lalu ditambah satu baris
-- pergerakan stok tipe 'masuk'. Trigger di 002 yang mengisi products.stok,
-- jadi aturan "stok = total pergerakan stok" tetap benar sejak awal.
-- (RPC add_stock tidak bisa dipakai di sini karena menolak jalan tanpa sesi login.)
--
-- Aman dijalankan ulang: kalau tabel products sudah berisi data, seed dilewati.
-- =============================================================================

do $$
declare
  v_sembako uuid;
  v_minuman uuid;
  v_rumah   uuid;
  v_produk  uuid;
  v_baris   record;
begin
  if exists (select 1 from public.products) then
    raise notice 'Seed dilewati: tabel products sudah berisi data.';
    return;
  end if;

  -- Kategori
  insert into public.categories (nama) values ('Sembako')      on conflict (lower(btrim(nama))) do nothing;
  insert into public.categories (nama) values ('Minuman')      on conflict (lower(btrim(nama))) do nothing;
  insert into public.categories (nama) values ('Rumah Tangga') on conflict (lower(btrim(nama))) do nothing;

  select id into v_sembako from public.categories where lower(btrim(nama)) = 'sembako';
  select id into v_minuman from public.categories where lower(btrim(nama)) = 'minuman';
  select id into v_rumah   from public.categories where lower(btrim(nama)) = 'rumah tangga';

  -- Produk contoh: nama, jenis, satuan, harga modal, harga jual, stok awal, stok minimum
  for v_baris in
    select * from (values
      ('Beras Premium',         v_sembako, 'kg',      12000, 13500, 25, 5),
      ('Telur Ayam',            v_sembako, 'kg',      26000, 29000, 12, 3),
      ('Gula Pasir 1kg',        v_sembako, 'bungkus', 15000, 17000, 20, 5),
      ('Minyak Goreng 1L',      v_sembako, 'bungkus', 16000, 18500, 18, 4),
      ('Masako Sapi 250g',      v_sembako, 'pcs',      2500,  3000, 30, 6),
      ('Indomie Goreng',        v_sembako, 'pcs',      2800,  3500, 40, 10),
      ('Aqua 600ml',            v_minuman, 'botol',    2500,  4000, 24, 6),
      ('Kopi Kapal Api Sachet', v_minuman, 'pcs',      1200,  2000, 50, 10),
      ('Sabun Lifebuoy',        v_rumah,   'pcs',      3500,  5000, 15, 4),
      ('Rinso 800g',            v_rumah,   'bungkus', 17000, 20000,  8, 3)
    ) as t(nama, category_id, satuan, harga_modal, harga_jual, stok_awal, stok_minimum)
  loop
    insert into public.products
      (nama, category_id, satuan, harga_modal, harga_jual, stok, stok_minimum)
    values
      (v_baris.nama, v_baris.category_id, v_baris.satuan,
       v_baris.harga_modal, v_baris.harga_jual, 0, v_baris.stok_minimum)
    returning id into v_produk;

    -- Stok awal masuk lewat buku besar; trigger 002 yang menambah products.stok
    insert into public.stock_movements (product_id, tipe, jumlah, harga_modal, catatan)
    values (v_produk, 'masuk', v_baris.stok_awal, v_baris.harga_modal, 'Stok awal (data contoh)');
  end loop;

  raise notice 'Seed selesai: % produk, % kategori.',
    (select count(*) from public.products),
    (select count(*) from public.categories);
end;
$$;
