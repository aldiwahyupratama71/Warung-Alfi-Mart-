-- =============================================================================
-- 008_product_photos.sql — Bucket foto produk & kolom foto_path
-- Cara pakai: Supabase Dashboard -> SQL Editor -> New query -> tempel -> Run.
-- =============================================================================

-- 1. Kolom foto_path pada products (boleh kosong)
alter table public.products
  add column if not exists foto_path text;

-- 2. Bucket product-photos: baca publik, unggah/ubah/hapus hanya user login
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-photos',
  'product-photos',
  true,
  2097152, -- 2 MB jaring pengaman; file dari aplikasi sudah dikecilkan < 100 KB
  array['image/webp', 'image/jpeg', 'image/png', 'image/heic', 'image/heif']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 3. Kebijakan akses Storage
drop policy if exists "Foto produk bisa dibaca publik" on storage.objects;
create policy "Foto produk bisa dibaca publik"
  on storage.objects for select
  to public
  using (bucket_id = 'product-photos');

drop policy if exists "User login boleh unggah foto produk" on storage.objects;
create policy "User login boleh unggah foto produk"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'product-photos');

drop policy if exists "User login boleh ganti foto produk" on storage.objects;
create policy "User login boleh ganti foto produk"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'product-photos')
  with check (bucket_id = 'product-photos');

drop policy if exists "User login boleh hapus foto produk" on storage.objects;
create policy "User login boleh hapus foto produk"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'product-photos');
