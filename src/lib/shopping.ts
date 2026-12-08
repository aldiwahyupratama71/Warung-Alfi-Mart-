import { getSupabase } from './supabase'

export type ShoppingItem = {
  id: string
  product_id: string | null
  nama: string
  jumlah: number
  satuan: string
  sudah_dibeli: boolean
  catatan: string | null
  dibuat_pada: string
}

export async function ambilDaftarBelanja(): Promise<ShoppingItem[]> {
  const { data, error } = await getSupabase()
    .from('shopping_items')
    .select('*')
    .order('dibuat_pada', { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []) as ShoppingItem[]
}

export async function tambahItemBelanja(item: {
  product_id?: string | null
  nama: string
  jumlah: number
  satuan: string
  catatan?: string | null
}): Promise<void> {
  const { error } = await getSupabase().from('shopping_items').insert({
    product_id: item.product_id || null,
    nama: item.nama,
    jumlah: item.jumlah,
    satuan: item.satuan,
    catatan: item.catatan || null,
  })
  if (error) throw new Error(error.message)
}

export async function ubahStatusBelanja(id: string, sudah_dibeli: boolean): Promise<void> {
  const { error } = await getSupabase()
    .from('shopping_items')
    .update({ sudah_dibeli })
    .eq('id', id)
  if (error) throw new Error(error.message)
}

export async function ubahJumlahBelanja(id: string, jumlah: number): Promise<void> {
  const { error } = await getSupabase()
    .from('shopping_items')
    .update({ jumlah })
    .eq('id', id)
  if (error) throw new Error(error.message)
}

export async function hapusItemBelanja(id: string): Promise<void> {
  const { error } = await getSupabase().from('shopping_items').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

export async function bersihkanBelanjaSelesai(): Promise<void> {
  const { error } = await getSupabase()
    .from('shopping_items')
    .delete()
    .eq('sudah_dibeli', true)
  if (error) throw new Error(error.message)
}
