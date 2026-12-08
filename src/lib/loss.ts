import { getSupabase } from './supabase'

export type LossMovement = {
  id: string
  product_id: string
  tipe: 'rusak' | 'hilang' | 'kedaluwarsa'
  jumlah: number // bernilai negatif di DB
  stok_sebelum: number | null
  stok_sesudah: number | null
  harga_modal: number | null
  catatan: string | null
  dibuat_pada: string
  products?: { nama: string; satuan: string; harga_modal: number } | null
}

export async function ambilRiwayatLoss(): Promise<LossMovement[]> {
  const { data, error } = await getSupabase()
    .from('stock_movements')
    .select('*, products(nama, satuan, harga_modal)')
    .in('tipe', ['rusak', 'hilang', 'kedaluwarsa'])
    .order('dibuat_pada', { ascending: false })
    .limit(100)
  if (error) throw new Error(error.message)
  return (data ?? []) as LossMovement[]
}

export async function catatBarangRusakHilang(
  product_id: string,
  jumlah: number,
  tipe: 'rusak' | 'hilang' | 'kedaluwarsa',
  catatan?: string,
  izinkan_stok_minus: boolean = false,
): Promise<void> {
  const { error } = await getSupabase().rpc('record_loss', {
    p_product_id: product_id,
    p_jumlah: jumlah,
    p_tipe: tipe,
    p_catatan: catatan || null,
    p_izinkan_stok_minus: izinkan_stok_minus,
  })
  if (error) throw new Error(error.message)
}
