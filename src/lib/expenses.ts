import { getSupabase } from './supabase'

export type Expense = {
  id: string
  tanggal: string
  kategori: string
  jumlah: number
  catatan: string | null
  aktif: boolean
  dibuat_pada: string
}

export type InputExpense = {
  tanggal: string
  kategori: string
  jumlah: number
  catatan?: string
}

export async function ambilPengeluaran(): Promise<Expense[]> {
  const { data, error } = await getSupabase()
    .from('expenses')
    .select('*')
    .order('tanggal', { ascending: false })
    .order('dibuat_pada', { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []) as Expense[]
}

export async function tambahPengeluaran(item: InputExpense): Promise<void> {
  const { error } = await getSupabase().from('expenses').insert([item])
  if (error) throw new Error(error.message)
}

export async function setAktifPengeluaran(id: string, aktif: boolean): Promise<void> {
  const { error } = await getSupabase().from('expenses').update({ aktif }).eq('id', id)
  if (error) throw new Error(error.message)
}
