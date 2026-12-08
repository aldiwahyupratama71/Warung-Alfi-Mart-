import { getSupabase } from './supabase'
import type { Expense } from './expenses'

export async function ubahPengeluaran(
  id: string,
  item: { tanggal: string; kategori: string; jumlah: number; catatan?: string },
): Promise<void> {
  const { error } = await getSupabase().from('expenses').update(item).eq('id', id)
  if (error) throw new Error(error.message)
}

export const KATEGORI_PENGELUARAN = [
  'Listrik',
  'Air',
  'Sewa',
  'Gaji',
  'Kemasan/Plastik',
  'Transport',
  'Lainnya',
] as const

export function unduhCsvPengeluaran(data: Expense[], bulan: string) {
  const baris: string[] = []
  baris.push('ID,Tanggal,Kategori,Jumlah (Rp),Catatan,Status')
  for (const e of data) {
    const status = e.aktif ? 'aktif' : 'batal'
    const catatan = (e.catatan || '').replace(/"/g, '""')
    baris.push(`"${e.id}","${e.tanggal}","${e.kategori}",${e.jumlah},"${catatan}","${status}"`)
  }
  const blob = new Blob([baris.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `pengeluaran-${bulan}.csv`
  a.click()
  URL.revokeObjectURL(url)
}
