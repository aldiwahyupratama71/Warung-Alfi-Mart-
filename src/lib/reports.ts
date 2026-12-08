import { getSupabase } from './supabase'
import type { Sale } from './sales'
import type { Expense } from './expenses'
import type { LossMovement } from './loss'
import type { ShoppingItem } from './shopping'
import type { Customer, DebtEntry } from './debt'
import type { ServiceAccount, ServiceEntry, ServiceSaleItem } from './services'
import type { QrCode } from './api'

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
  /** Omzet layanan (uang diterima) — TIDAK termasuk omzet barang */
  totalOmzetLayananPeriode: number
  /** Modal saldo yang terpakai untuk layanan */
  totalModalLayananPeriode: number
  /** Laba layanan (harga jual − modal), sudah masuk laba kotor/bersih */
  totalLabaLayananPeriode: number
  jumlahTransaksiLayananPeriode: number
  /** Total penjualan (barang + layanan) per metode bayar */
  totalTunaiPeriode: number
  totalQrisPeriode: number
  totalTransferPeriode: number
  totalKasbonPeriode: number
  /** Uang laci fisik hanya dari metode bayar tunai */
  uangLaciTunaiPeriode: number
  /** Rincian penjualan transfer per bank/rekening */
  transferPerBank: {
    key: string
    nama_bank: string
    nomor_rekening: string
    atas_nama: string
    jumlah_transaksi: number
    total: number
  }[]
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
  akunLayanan: ServiceAccount[]
  entriLayanan: ServiceEntry[]
  itemLayanan: ServiceSaleItem[]
  qrCodes: QrCode[]
}> {
  const [resSales, resExpenses, resLoss, resShopping, resCustomers, resDebt, resAkunLayanan, resEntriLayanan, resItemLayanan, resQrCodes] =
    await Promise.all([
    getSupabase()
      .from('sales')
      .select('*, qr_codes(id, jenis, label, nama_bank, nomor_rekening, atas_nama), sale_items(*, products(nama, satuan))')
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
    getSupabase()
      .from('service_balances')
      .select('*')
      .order('nama', { ascending: true }),
    getSupabase()
      .from('service_entries')
      .select('*')
      .order('waktu', { ascending: false }),
    getSupabase()
      .from('service_sale_items')
      .select('*'),
    getSupabase()
      .from('qr_codes')
      .select('id, jenis, label, nama_bank, nomor_rekening, atas_nama, file_path, aktif, urutan, dibuat_pada')
      .order('urutan', { ascending: true }),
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
  const akunLayanan = (resAkunLayanan.data ?? []).map((a) => ({
    ...a,
    saldo: Number(a.saldo ?? 0),
    saldo_minimum: Number(a.saldo_minimum ?? 0),
  })) as ServiceAccount[]
  const entriLayanan = (resEntriLayanan.data ?? []) as ServiceEntry[]
  const itemLayanan = (resItemLayanan.data ?? []) as ServiceSaleItem[]
  const qrCodes = (resQrCodes.data ?? []) as QrCode[]

  const hariIniStr = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' })

  let omzetHariIni = 0
  let labaKotorHariIni = 0
  let transaksiHariIni = 0

  let totalOmzetPeriode = 0
  let totalLabaKotorPeriode = 0
  let totalOmzetLayananPeriode = 0
  let totalModalLayananPeriode = 0
  let totalLabaLayananPeriode = 0
  let jumlahTransaksiLayananPeriode = 0

  let totalTunaiPeriode = 0
  let totalQrisPeriode = 0
  let totalTransferPeriode = 0
  let totalKasbonPeriode = 0

  const petaProduk: Record<string, { nama: string; satuan: string; total_terjual: number; total_omzet: number }> = {}
  const petaTransferBank: Record<
    string,
    { nama_bank: string; nomor_rekening: string; atas_nama: string; jumlah_transaksi: number; total: number }
  > = {}

  for (const s of penjualan) {
    const tglS = new Date(s.waktu).toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' })
    const layanan = s.jenis === 'layanan'

    // Omzet barang tidak termasuk layanan; laba kotor mencakup keduanya
    if (!layanan) totalOmzetPeriode += s.total
    totalLabaKotorPeriode += s.total_laba

    // Total penjualan per metode bayar (uang laci hanya dari tunai)
    const metode = s.metode_bayar ?? 'tunai'
    if (metode === 'tunai') totalTunaiPeriode += s.total
    else if (metode === 'qris') totalQrisPeriode += s.total
    else if (metode === 'transfer') {
      totalTransferPeriode += s.total
      const ref = s.qr_codes
      const key = ref?.id ?? 'lainnya'
      const nama_bank = ref?.nama_bank ?? ref?.label ?? 'Transfer (Lainnya)'
      const nomor_rekening = ref?.nomor_rekening ?? '-'
      const atas_nama = ref?.atas_nama ?? '-'
      if (!petaTransferBank[key]) {
        petaTransferBank[key] = {
          nama_bank,
          nomor_rekening,
          atas_nama,
          jumlah_transaksi: 0,
          total: 0,
        }
      }
      petaTransferBank[key].jumlah_transaksi += 1
      petaTransferBank[key].total += s.total
    } else if (metode === 'kasbon') totalKasbonPeriode += s.total

    if (layanan) {
      totalOmzetLayananPeriode += s.total
      totalLabaLayananPeriode += s.total_laba
      totalModalLayananPeriode += s.total - s.total_laba
      jumlahTransaksiLayananPeriode += 1
    }

    if (tglS === hariIniStr) {
      if (!layanan) omzetHariIni += s.total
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

  const transferPerBank = Object.entries(petaTransferBank)
    .map(([key, v]) => ({ key, ...v }))
    .sort((a, b) => b.total - a.total)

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
      totalOmzetLayananPeriode,
      totalModalLayananPeriode,
      totalLabaLayananPeriode,
      jumlahTransaksiLayananPeriode,
      totalTunaiPeriode,
      totalQrisPeriode,
      totalTransferPeriode,
      totalKasbonPeriode,
      uangLaciTunaiPeriode: totalTunaiPeriode,
      transferPerBank,
    },
    penjualan,
    pengeluaran,
    kerugian,
    belanja,
    pelanggan,
    entriHutang,
    terlaris,
    akunLayanan,
    entriLayanan,
    itemLayanan,
    qrCodes,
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
  akunLayanan: ServiceAccount[],
  entriLayanan: ServiceEntry[],
  itemLayanan: ServiceSaleItem[],
  qrCodes: QrCode[],
  tglMulai: string,
  tglSelesai: string,
) {
  const baris: string[] = []
  baris.push('=== DATA PENJUALAN ===')
  baris.push('ID Transaksi,Waktu,Jenis,Metode Bayar,Status,Total Belanja (Rp),Laba Kotor (Rp),Uang Diterima (Rp),Kembalian (Rp)')

  for (const s of penjualan) {
    baris.push(
      `"${s.id}","${s.waktu}","${s.jenis ?? 'barang'}","${s.metode_bayar ?? 'tunai'}","${s.status}",${s.total},${s.total_laba},${s.uang_diterima},${s.kembalian}`,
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

  baris.push('')
  baris.push('=== SALDO LAYANAN ===')
  baris.push('ID Akun,Nama Akun,Saldo (Rp),Batas Minimum (Rp),Aktif')
  for (const a of akunLayanan) {
    const nama = a.nama.replace(/"/g, '""')
    baris.push(`"${a.account_id}","${nama}",${a.saldo},${a.saldo_minimum},${a.aktif}`)
  }

  baris.push('')
  baris.push('=== ENTRI SALDO LAYANAN ===')
  baris.push('ID,ID Akun,Nama Akun,Tipe,Jumlah Bertanda (Rp),Sale ID,Catatan,Waktu')
  const namaAkunCsv = new Map(akunLayanan.map((a) => [a.account_id, a.nama]))
  for (const e of entriLayanan) {
    const nama = (namaAkunCsv.get(e.account_id) ?? '').replace(/"/g, '""')
    const catatan = (e.catatan || '').replace(/"/g, '""')
    baris.push(`"${e.id}","${e.account_id}","${nama}","${e.tipe}",${e.jumlah},"${e.sale_id ?? ''}","${catatan}","${e.waktu}"`)
  }

  baris.push('')
  baris.push('=== PENJUALAN LAYANAN ===')
  baris.push('ID,Sale ID,ID Akun,Jenis,Nominal (Rp),Harga Jual (Rp),Modal (Rp),Laba (Rp),Catatan')
  for (const it of itemLayanan) {
    const jenis = it.jenis.replace(/"/g, '""')
    const catatan = (it.catatan || '').replace(/"/g, '""')
    const laba = Number(it.harga_jual) - Number(it.modal)
    baris.push(`"${it.id}","${it.sale_id}","${it.account_id}","${jenis}",${it.nominal},${it.harga_jual},${it.modal},${laba},"${catatan}"`)
  }

  baris.push('')
  baris.push('=== QR & REKENING BAYAR (TANPA GAMBAR) ===')
  baris.push('ID,Jenis,Label,Nama Bank,Nomor Rekening,Atas Nama,File Path,Aktif,Urutan,Dibuat Pada')
  for (const q of qrCodes) {
    const label = (q.label || '').replace(/"/g, '""')
    const bank = (q.nama_bank || '').replace(/"/g, '""')
    const norek = (q.nomor_rekening || '').replace(/"/g, '""')
    const atasNama = (q.atas_nama || '').replace(/"/g, '""')
    const filePath = (q.file_path || '').replace(/"/g, '""')
    baris.push(
      `"${q.id}","${q.jenis ?? 'qris'}","${label}","${bank}","${norek}","${atasNama}","${filePath}",${q.aktif},${q.urutan},"${q.dibuat_pada}"`,
    )
  }

  const blob = new Blob([baris.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `laporan-warung-${tglMulai}-sampai-${tglSelesai}.csv`
  a.click()
  URL.revokeObjectURL(url)
}
