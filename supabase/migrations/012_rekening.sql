-- ============================================================
-- REVISI 1: Migrasi SQL untuk Transfer per Bank & Rekening di qr_codes & sales
-- Aman untuk data lama: semua data qr_codes lama otomatis menjadi jenis = 'qris'
-- ============================================================

-- 1. Tambah kolom pada qr_codes & jadikan file_path nullable
ALTER TABLE public.qr_codes
  ADD COLUMN IF NOT EXISTS jenis text NOT NULL DEFAULT 'qris',
  ADD COLUMN IF NOT EXISTS nama_bank text,
  ADD COLUMN IF NOT EXISTS nomor_rekening text,
  ADD COLUMN IF NOT EXISTS atas_nama text;

ALTER TABLE public.qr_codes
  ALTER COLUMN file_path DROP NOT NULL;

ALTER TABLE public.qr_codes DROP CONSTRAINT IF EXISTS qr_codes_jenis_check;
ALTER TABLE public.qr_codes
  ADD CONSTRAINT qr_codes_jenis_check CHECK (jenis IN ('qris', 'rekening'));

ALTER TABLE public.qr_codes DROP CONSTRAINT IF EXISTS qr_codes_validasi_isi;
ALTER TABLE public.qr_codes
  ADD CONSTRAINT qr_codes_validasi_isi CHECK (
    (jenis = 'qris' AND file_path IS NOT NULL) OR
    (jenis = 'rekening' AND nama_bank IS NOT NULL AND nomor_rekening IS NOT NULL AND atas_nama IS NOT NULL)
  );

-- Cegah duplikat nomor rekening untuk bank yang sama
CREATE UNIQUE INDEX IF NOT EXISTS qr_codes_rekening_unik_idx
  ON public.qr_codes (lower(nama_bank), nomor_rekening)
  WHERE jenis = 'rekening';

-- 2. Tambah kolom sales.pembayaran_ref_id (mengacu ke qr_codes.id)
ALTER TABLE public.sales
  ADD COLUMN IF NOT EXISTS pembayaran_ref_id uuid REFERENCES public.qr_codes(id) ON DELETE SET NULL;

-- 3. Perbarui RPC create_sale dengan parameter opsional pembayaran_ref_id
DROP FUNCTION IF EXISTS public.create_sale(jsonb, numeric, text, uuid);

CREATE OR REPLACE FUNCTION public.create_sale(
  items             jsonb,
  uang_diterima     numeric,
  metode_bayar      text DEFAULT 'tunai',
  customer_id       uuid DEFAULT NULL,
  pembayaran_ref_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_variable
DECLARE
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
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Harus login untuk menyimpan transaksi';
  END IF;

  IF items IS NULL OR jsonb_typeof(items) <> 'array' OR jsonb_array_length(items) = 0 THEN
    RAISE EXCEPTION 'Keranjang masih kosong';
  END IF;

  IF uang_diterima IS NULL OR uang_diterima < 0 THEN
    RAISE EXCEPTION 'Uang diterima tidak valid';
  END IF;

  IF metode_bayar NOT IN ('tunai', 'qris', 'transfer', 'kasbon') THEN
    RAISE EXCEPTION 'Metode bayar tidak valid';
  END IF;

  IF metode_bayar IN ('qris', 'transfer') THEN
    IF pembayaran_ref_id IS NULL THEN
      RAISE EXCEPTION 'QR atau rekening tujuan wajib dipilih untuk metode %', metode_bayar;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.qr_codes WHERE id = pembayaran_ref_id) THEN
      RAISE EXCEPTION 'QR atau rekening pembayaran tidak ditemukan';
    END IF;
  END IF;

  IF metode_bayar = 'kasbon' THEN
    IF customer_id IS NULL THEN
      RAISE EXCEPTION 'Pelanggan wajib dipilih untuk transaksi kasbon';
    END IF;
    SELECT * INTO v_pelanggan FROM public.customers WHERE id = customer_id AND aktif;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Pelanggan tidak ditemukan atau sudah nonaktif';
    END IF;
  END IF;

  INSERT INTO public.sales (uang_diterima, metode_bayar, customer_id, pembayaran_ref_id)
  VALUES (uang_diterima, metode_bayar, customer_id, pembayaran_ref_id)
  RETURNING id INTO v_sale_id;

  FOR v_item IN
    SELECT (x ->> 'product_id')::uuid                              AS product_id,
           (x ->> 'jumlah')::numeric(12,3)                         AS jumlah,
           coalesce((x ->> 'izinkan_stok_minus')::boolean, false)  AS izinkan_stok_minus
      FROM jsonb_array_elements(items) AS x
  LOOP
    IF v_item.jumlah IS NULL OR v_item.jumlah <= 0 THEN
      RAISE EXCEPTION 'Jumlah barang harus lebih besar dari 0';
    END IF;

    SELECT * INTO v_produk
      FROM public.products
     WHERE id = v_item.product_id
       AND aktif
     FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Produk tidak ditemukan atau sudah nonaktif';
    END IF;

    IF v_produk.stok < v_item.jumlah AND NOT v_item.izinkan_stok_minus THEN
      RAISE EXCEPTION 'Stok % tidak cukup (sisa %, diminta %)',
        v_produk.nama, v_produk.stok, v_item.jumlah;
    END IF;

    v_harga_jual  := v_produk.harga_jual;
    v_harga_modal := v_produk.harga_modal;
    v_subtotal    := round(v_harga_jual * v_item.jumlah);

    INSERT INTO public.sale_items
      (sale_id, product_id, jumlah, harga_jual_saat_itu, harga_modal_saat_itu, subtotal)
    VALUES
      (v_sale_id, v_produk.id, v_item.jumlah, v_harga_jual, v_harga_modal, v_subtotal);

    INSERT INTO public.stock_movements
      (product_id, tipe, jumlah, harga_modal, catatan, sale_id)
    VALUES
      (v_produk.id, 'keluar', -v_item.jumlah, v_harga_modal, 'Penjualan', v_sale_id);

    v_total := v_total + v_subtotal;
    v_laba  := v_laba + round((v_harga_jual - v_harga_modal) * v_item.jumlah);
  END LOOP;

  IF metode_bayar IN ('tunai', 'qris', 'transfer') THEN
    IF uang_diterima < v_total THEN
      RAISE EXCEPTION 'Uang diterima (%) kurang dari total (%)', uang_diterima, v_total;
    END IF;
    v_kembalian := uang_diterima - v_total;
  ELSE
    IF uang_diterima >= v_total THEN
      v_kembalian   := uang_diterima - v_total;
      v_sisa_hutang := 0;
    ELSE
      v_kembalian   := 0;
      v_sisa_hutang := v_total - uang_diterima;
    END IF;
  END IF;

  UPDATE public.sales
     SET total      = v_total,
         total_laba = v_laba,
         kembalian  = v_kembalian
   WHERE id = v_sale_id;

  IF metode_bayar = 'kasbon' AND v_sisa_hutang > 0 THEN
    INSERT INTO public.debt_entries (customer_id, tipe, jumlah, sale_id, catatan)
    VALUES (customer_id, 'hutang', v_sisa_hutang, v_sale_id, 'Belanja kasbon');
  END IF;

  RETURN v_sale_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.create_sale(jsonb, numeric, text, uuid, uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.create_sale(jsonb, numeric, text, uuid, uuid) TO authenticated;

-- 4. Perbarui RPC create_service_sale dengan parameter opsional p_pembayaran_ref_id
DROP FUNCTION IF EXISTS public.create_service_sale(uuid, text, numeric, numeric, numeric, text, text, uuid, numeric, boolean);

CREATE OR REPLACE FUNCTION public.create_service_sale(
  p_account_id          uuid,
  p_jenis               text,
  p_nominal             numeric,
  p_harga_jual          numeric,
  p_modal               numeric,
  p_catatan             text DEFAULT NULL,
  p_metode_bayar        text DEFAULT 'tunai',
  p_customer_id         uuid DEFAULT NULL,
  p_uang_diterima       numeric DEFAULT 0,
  p_izinkan_saldo_minus boolean DEFAULT false,
  p_pembayaran_ref_id   uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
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
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Harus login untuk menyimpan transaksi layanan';
  END IF;

  IF p_jenis IS NULL OR trim(p_jenis) = '' THEN
    RAISE EXCEPTION 'Jenis layanan wajib diisi';
  END IF;

  IF p_nominal IS NULL OR p_nominal <= 0 THEN
    RAISE EXCEPTION 'Nominal layanan harus lebih besar dari 0';
  END IF;

  IF p_harga_jual IS NULL OR p_harga_jual < 0 THEN
    RAISE EXCEPTION 'Harga jual tidak valid';
  END IF;

  IF p_modal IS NULL OR p_modal < 0 THEN
    RAISE EXCEPTION 'Modal tidak valid';
  END IF;

  IF p_metode_bayar NOT IN ('tunai', 'qris', 'transfer', 'kasbon') THEN
    RAISE EXCEPTION 'Metode bayar tidak valid';
  END IF;

  IF p_metode_bayar IN ('qris', 'transfer') AND p_pembayaran_ref_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM public.qr_codes WHERE id = p_pembayaran_ref_id) THEN
      RAISE EXCEPTION 'QR atau rekening pembayaran tidak ditemukan';
    END IF;
  END IF;

  IF p_metode_bayar = 'kasbon' THEN
    IF p_customer_id IS NULL THEN
      RAISE EXCEPTION 'Pelanggan wajib dipilih untuk transaksi kasbon';
    END IF;
    SELECT * INTO v_pelanggan
      FROM public.customers
     WHERE id = p_customer_id AND aktif;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Pelanggan tidak ditemukan atau sudah nonaktif';
    END IF;
  END IF;

  SELECT * INTO v_akun
    FROM public.service_accounts
   WHERE id = p_account_id AND aktif
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Akun layanan tidak ditemukan atau sudah nonaktif';
  END IF;

  SELECT coalesce(sum(jumlah), 0) INTO v_saldo
    FROM public.service_entries
   WHERE account_id = p_account_id;

  IF v_saldo < p_modal AND NOT coalesce(p_izinkan_saldo_minus, false) THEN
    RAISE EXCEPTION 'Saldo % tidak cukup (sisa %, butuh %)',
      v_akun.nama, v_saldo, p_modal;
  END IF;

  v_jual  := round(p_harga_jual, 2);
  v_modal := round(p_modal, 2);
  v_total := v_jual;
  v_laba  := round(v_jual - v_modal, 2);

  IF p_metode_bayar IN ('tunai', 'qris', 'transfer') THEN
    IF coalesce(p_uang_diterima, 0) < v_total THEN
      RAISE EXCEPTION 'Uang diterima (%) kurang dari total (%)', p_uang_diterima, v_total;
    END IF;
    v_kembalian := coalesce(p_uang_diterima, 0) - v_total;
  ELSE
    IF coalesce(p_uang_diterima, 0) >= v_total THEN
      v_kembalian   := coalesce(p_uang_diterima, 0) - v_total;
      v_sisa_hutang := 0;
    ELSE
      v_kembalian   := 0;
      v_sisa_hutang := v_total - coalesce(p_uang_diterima, 0);
    END IF;
  END IF;

  INSERT INTO public.sales
    (jenis, total, total_laba, uang_diterima, kembalian, metode_bayar, customer_id, pembayaran_ref_id)
  VALUES
    ('layanan', v_total, v_laba, coalesce(p_uang_diterima, 0), v_kembalian,
     p_metode_bayar, p_customer_id, p_pembayaran_ref_id)
  RETURNING id INTO v_sale_id;

  INSERT INTO public.service_sale_items
    (sale_id, account_id, jenis, nominal, harga_jual, modal, catatan)
  VALUES
    (v_sale_id, p_account_id, trim(p_jenis), round(p_nominal, 2), v_jual, v_modal,
     nullif(trim(p_catatan), ''));

  INSERT INTO public.service_entries (account_id, tipe, jumlah, sale_id, catatan)
  VALUES (p_account_id, 'penjualan', -v_modal, v_sale_id,
          coalesce(nullif(trim(p_catatan), ''), 'Penjualan ' || trim(p_jenis)));

  IF p_metode_bayar = 'kasbon' AND v_sisa_hutang > 0 THEN
    INSERT INTO public.debt_entries (customer_id, tipe, jumlah, sale_id, catatan)
    VALUES (p_customer_id, 'hutang', v_sisa_hutang, v_sale_id, 'Transaksi layanan kasbon');
  END IF;

  RETURN v_sale_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.create_service_sale(uuid, text, numeric, numeric, numeric, text, text, uuid, numeric, boolean, uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.create_service_sale(uuid, text, numeric, numeric, numeric, text, text, uuid, numeric, boolean, uuid) TO authenticated;
