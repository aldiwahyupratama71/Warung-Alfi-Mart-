import { getSupabase } from './supabase'
import type { Sale } from './sales'
import type { Expense } from './expenses'
import type { LossMovement } from './loss'
import type { ShoppingItem } from './shopping'
import type { Customer, DebtEntry } from './debt'

export type RingkasanLaporan = {
  omzetHariIni: number
  labaKotorHariIni: number
  transaksiHariIni: number
  totalOmzetPeriode: number
  totalLabaKotorPeriode: number
  totalPengeluaranPeriode: number
  totalKerugianPeriode: number
  totalLabaBersihPeriode: number
  totalTransaksiPeriode: number
  totalKasbonBelumDibayar: number
}

export type ProdukTerlaris = {
  product_id: string
  nama: string
  satuan: string
  total_terjual: number
  total_omzet: number
}

/** Ambil ringkasan laporan penjualan & pengeluaran berdasarkan rentang tanggal (YYYY-MM-DD) */
export async function ambilRingkasanLaporan(
  tglMulai: string,
  tglSelesai: string,
): Promise<{
  ringkasan: RingkasanLaporan
  penjualan: Sale[]
  pengeluaran: Expense[]
  kerugian: LossMovement[]
  belanja: ShoppingItem[]
  pelanggan: Customer[]
  entriHutang: DebtEntry[]
  terlaris: ProdukTerlaris[]
}> {
  const [resSales, resExpenses, resLoss, resShopping, resCustomers, resDebt] = await Promise.all([
    getSupabase()
      .from('sales')
      .select('*, sale_items(*, products(nama, satuan))')
      .eq('status', 'selesai')
      .gte('waktu', `${tglMulai}T00:00:00+07:00`)
      .lte('waktu', `${tglSelesai}T23:59:59+07:00`)
      .order('waktu', { ascending: false }),
    getSupabase()
      .from('expenses')
      .select('*')
      .eq('aktif', true)
      .gte('tanggal', tglMulai)
      .lte('tanggal', tglSelesai)
      .order('tanggal', { ascending: false }),
    getSupabase()
      .from('stock_movements')
      .select('*, products(nama, satuan, harga_modal)')
      .in('tipe', ['rusak', 'hilang', 'kedaluwarsa'])
      .gte('dibuat_pada', `${tglMulai}T00:00:00+07:00`)
      .lte('dibuat_pada', `${tglSelesai}T23:59:59+07:00`)
      .order('dibuat_pada', { ascending: false }),
    getSupabase()
      .from('shopping_items')
      .select('*')
      .order('dibuat_pada', { ascending: false }),
    getSupabase()
      .from('customers')
      .select('*')
      .order('nama', { ascending: true }),
    getSupabase()
      .from('debt_entries')
      .select('*')
      .order('waktu', { ascending: false }),
  ])

  if (resSales.error) throw new Error(resSales.error.message)
  if (resExpenses.error) throw new Error(resExpenses.error.message)
  if (resLoss.error) throw new Error(resLoss.error.message)

  const penjualan = (resSales.data ?? []) as Sale[]
  const pengeluaran = (resExpenses.data ?? []) as Expense[]
  const kerugian = (resLoss.data ?? []) as LossMovement[]
  const belanja = (resShopping.data ?? []) as ShoppingItem[]
  const pelanggan = (resCustomers.data ?? []) as Customer[]
  const entriHutang = (resDebt.data ?? []) as DebtEntry[]

  const hariIniStr = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' })

  let omzetHariIni = 0
  let labaKotorHariIni = 0
  let transaksiHariIni = 0

  let totalOmzetPeriode = 0
  let totalLabaKotorPeriode = 0

  const petaProduk: Record<string, { nama: string; satuan: string; total_terjual: number; total_omzet: number }> = {}

  for (const s of penjualan) {
    const tglS = new Date(s.waktu).toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' })
    totalOmzetPeriode += s.total
    totalLabaKotorPeriode += s.total_laba

    if (tglS === hariIniStr) {
      omzetHariIni += s.total
      labaKotorHariIni += s.total_laba
      transaksiHariIni += 1
    }

    if (s.sale_items) {
      for (const item of s.sale_items) {
        const pid = item.product_id
        const nama = item.products?.nama ?? 'Produk'
        const satuan = item.products?.satuan ?? 'pcs'
        if (!petaProduk[pid]) {
          petaProduk[pid] = { nama, satuan, total_terjual: 0, total_omzet: 0 }
        }
        petaProduk[pid].total_terjual += item.jumlah
        petaProduk[pid].total_omzet += item.subtotal
      }
    }
  }

  let totalPengeluaranPeriode = 0
  for (const e of pengeluaran) {
    totalPengeluaranPeriode += e.jumlah
  }

  let totalKerugianPeriode = 0
  for (const k of kerugian) {
    const modal = k.harga_modal ?? k.products?.harga_modal ?? 0
    totalKerugianPeriode += Math.abs(k.jumlah) * modal
  }

  const totalLabaBersihPeriode = totalLabaKotorPeriode - totalPengeluaranPeriode - totalKerugianPeriode

  let totalKasbonBelumDibayar = 0
  for (const d of entriHutang) {
    totalKasbonBelumDibayar += d.tipe === 'hutang' ? Number(d.jumlah) : -Number(d.jumlah)
  }
  totalKasbonBelumDibayar = Math.max(0, totalKasbonBelumDibayar)

  const terlaris: ProdukTerlaris[] = Object.entries(petaProduk).map(([product_id, v]) => ({
    product_id,
    ...v,
  }))
  terlaris.sort((a, b) => b.total_terjual - a.total_terjual)

  return {
    ringkasan: {
      omzetHariIni,
      labaKotorHariIni,
      transaksiHariIni,
      totalOmzetPeriode,
      totalLabaKotorPeriode,
      totalPengeluaranPeriode,
      totalKerugianPeriode,
      totalLabaBersihPeriode,
      totalTransaksiPeriode: penjualan.length,
      totalKasbonBelumDibayar,
    },
    penjualan,
    pengeluaran,
    kerugian,
    belanja,
    pelanggan,
    entriHutang,
    terlaris,
  }
}

/** Unduh CSV gabungan penjualan, pengeluaran, barang rusak/hilang, daftar belanja, dan kasbon */
export function unduhCsvLaporan(
  penjualan: Sale[],
  pengeluaran: Expense[],
  kerugian: LossMovement[],
  belanja: ShoppingItem[],
  pelanggan: Customer[],
  entriHutang: DebtEntry[],
  tglMulai: string,
  tglSelesai: string,
) {
  const baris: string[] = []
  baris.push('=== DATA PENJUALAN ===')
  baris.push('ID Transaksi,Waktu,Status,Total Belanja (Rp),Laba Kotor (Rp),Uang Diterima (Rp),Kembalian (Rp)')

  for (const s of penjualan) {
    baris.push(
      `"${s.id}","${s.waktu}","${s.status}",${s.total},${s.total_laba},${s.uang_diterima},${s.kembalian}`,
    )
  }

  baris.push('')
  baris.push('=== DATA PENGELUARAN ===')
  baris.push('ID Pengeluaran,Tanggal,Kategori,Jumlah (Rp),Catatan')
  for (const e of pengeluaran) {
    const catatan = (e.catatan || '').replace(/"/g, '""')
    baris.push(`"${e.id}","${e.tanggal}","${e.kategori}",${e.jumlah},"${catatan}"`)
  }

  baris.push('')
  baris.push('=== DATA BARANG RUSAK / HILANG ===')
  baris.push('ID,Waktu,Barang,Jenis,Jumlah,Harga Modal (Rp),Total Kerugian (Rp),Catatan')
  for (const k of kerugian) {
    const nama = (k.products?.nama ?? 'Produk').replace(/"/g, '""')
    const modal = k.harga_modal ?? k.products?.harga_modal ?? 0
    const jml = Math.abs(k.jumlah)
    const rugi = jml * modal
    const catatan = (k.catatan || '').replace(/"/g, '""')
    baris.push(`"${k.id}","${k.dibuat_pada}","${nama}","${k.tipe}",${jml},${modal},${rugi},"${catatan}"`)
  }

  baris.push('')
  baris.push('=== DATA DAFTAR BELANJA ===')
  baris.push('ID,Barang,Jumlah,Satuan,Sudah Dibeli,Catatan,Dibuat Pada')
  for (const b of belanja) {
    const nama = b.nama.replace(/"/g, '""')
    const catatan = (b.catatan || '').replace(/"/g, '""')
    baris.push(`"${b.id}","${nama}",${b.jumlah},"${b.satuan}",${b.sudah_dibeli},"${catatan}","${b.dibuat_pada}"`)
  }

  baris.push('')
  baris.push('=== DATA PELANGGAN ===')
  baris.push('ID,Nama,Telepon,Catatan,Aktif,Dibuat Pada')
  for (const c of pelanggan) {
    const nama = c.nama.replace(/"/g, '""')
    const telp = (c.telepon || '').replace(/"/g, '""')
    const catatan = (c.catatan || '').replace(/"/g, '""')
    baris.push(`"${c.id}","${nama}","${telp}","${catatan}",${c.aktif},"${c.dibuat_pada}"`)
  }

  baris.push('')
  baris.push('=== DATA KASBON (DEBT ENTRIES) ===')
  baris.push('ID,Customer ID,Tipe,Jumlah (Rp),Sale ID,Catatan,Waktu')
  for (const d of entriHutang) {
    const catatan = (d.catatan || '').replace(/"/g, '""')
    baris.push(`"${d.id}","${d.customer_id}","${d.tipe}",${d.jumlah},"${d.sale_id ?? ''}","${catatan}","${d.waktu}"`)
  }

  const blob = new Blob([baris.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `laporan-warung-${tglMulai}-sampai-${tglSelesai}.csv`
  a.click()
  URL.revokeObjectURL(url)
}
