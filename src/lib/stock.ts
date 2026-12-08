import { getSupabase } from './supabase'

export type StockMovement = {
  id: string
  product_id: string
  tipe: 'masuk' | 'keluar' | 'koreksi' | 'rusak' | 'hilang' | 'kedaluwarsa'
  jumlah: number
  stok_sebelum: number | null
  stok_sesudah: number | null
  harga_modal: number | null
  catatan: string | null
  dibuat_pada: string
  products?: { nama: string; satuan: string } | null
}

/** Ambil 100 pergerakan stok terbaru */
export async function ambilRiwayatStok(): Promise<StockMovement[]> {
  const { data, error } = await getSupabase()
    .from('stock_movements')
    .select('*, products(nama, satuan)')
    .order('dibuat_pada', { ascending: false })
    .limit(100)
  if (error) throw new Error(error.message)
  return (data ?? []) as StockMovement[]
}

/** Panggil RPC add_stock (Barang Masuk) */
export async function barangMasuk(
  product_id: string,
  jumlah: number,
  harga_modal: number | null,
  catatan: string,
): Promise<void> {
  const supabase = getSupabase()
  const { error } = await supabase.rpc('add_stock', {
    product_id,
    jumlah,
    harga_modal: harga_modal && harga_modal > 0 ? harga_modal : null,
    catatan: catatan.trim() || 'Barang masuk',
  })
  if (error) throw new Error(error.message)
}

/** Panggil RPC adjust_stock (Koreksi Stok Fisik) */
export async function koreksiStok(
  product_id: string,
  stok_sebenarnya: number,
  catatan: string,
): Promise<void> {
  const supabase = getSupabase()
  const { error } = await supabase.rpc('adjust_stock', {
    product_id,
    stok_sebenarnya,
    catatan: catatan.trim() || 'Koreksi stok fisik',
  })
  if (error) throw new Error(error.message)
}
