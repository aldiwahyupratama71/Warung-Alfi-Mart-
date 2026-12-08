import { getSupabase } from './supabase'

export type ItemKeranjang = {
  product_id: string
  nama: string
  satuan: string
  harga_jual: number
  stok_saat_ini: number
  jumlah: number
  foto_path?: string | null
}

export type SaleItemDetail = {
  id: string
  product_id: string
  jumlah: number
  harga_jual_saat_itu: number
  harga_modal_saat_itu: number
  subtotal: number
  products?: { nama: string; satuan: string } | null
}

export type Sale = {
  id: string
  waktu: string
  total: number
  total_laba: number
  uang_diterima: number
  kembalian: number
  status: 'selesai' | 'batal'
  metode_bayar?: 'tunai' | 'qris' | 'transfer' | 'kasbon'
  pembayaran_ref_id?: string | null
  qr_codes?: {
    id: string
    jenis: 'qris' | 'rekening'
    label: string
    nama_bank: string | null
    nomor_rekening: string | null
    atas_nama: string | null
  } | null
  /** Barang (keranjang) atau layanan (pulsa/token/DANA) */
  jenis?: 'barang' | 'layanan'
  customer_id?: string | null
  customers?: { nama: string } | null
  dibuat_pada: string
  sale_items?: SaleItemDetail[]
}

/** Simpan transaksi penjualan lewat RPC create_sale */
export async function simpanPenjualan(
  items: { product_id: string; jumlah: number; izinkan_stok_minus: boolean }[],
  uang_diterima: number,
  metode_bayar: 'tunai' | 'qris' | 'transfer' | 'kasbon' = 'tunai',
  customer_id: string | null = null,
  pembayaran_ref_id: string | null = null,
): Promise<string> {
  const { data, error } = await getSupabase().rpc('create_sale', {
    items,
    uang_diterima,
    metode_bayar,
    customer_id,
    pembayaran_ref_id,
  })
  if (error) throw new Error(error.message)
  return data as string
}

/** Ambil riwayat penjualan terbaru (50 transaksi terakhir) beserta detail itemnya */
export async function ambilRiwayatPenjualan(): Promise<Sale[]> {
  const { data, error } = await getSupabase()
    .from('sales')
    .select('*, customers(nama), qr_codes(id, jenis, label, nama_bank, nomor_rekening, atas_nama), sale_items(*, products(nama, satuan))')
    .order('waktu', { ascending: false })
    .limit(50)
  if (error) throw new Error(error.message)
  return (data ?? []) as Sale[]
}

/** Batalkan transaksi lewat RPC cancel_sale */
export async function batalkanPenjualan(sale_id: string): Promise<void> {
  const { error } = await getSupabase().rpc('cancel_sale', { sale_id })
  if (error) throw new Error(error.message)
}
