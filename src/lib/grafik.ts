import type { Sale } from './sales'

/**
 * Batas warna batang grafik (mudah diubah).
 * Di bawah 80% rata-rata = Rendah (merah),
 * 80% s.d. 110% = Sedang (kuning), di atas 110% = Tinggi (hijau).
 */
export const AMBANG_RENDAH = 0.8
export const AMBANG_TINGGI = 1.1

export type TingkatBatang = 'rendah' | 'sedang' | 'tinggi'

/** Warna per tingkat. Hanya dipakai grafik, bukan warna antarmuka. */
export const WARNA_BATANG: Record<TingkatBatang, string> = {
  rendah: '#C62828',
  sedang: '#E0A100',
  tinggi: '#2E7D32',
}

export const LABEL_TINGKAT: Record<TingkatBatang, string> = {
  rendah: 'Rendah',
  sedang: 'Sedang',
  tinggi: 'Tinggi',
}

/** Tentukan tingkat sebuah nilai terhadap rata-rata periode */
export function tingkatBatang(nilai: number, rataRata: number): TingkatBatang {
  if (rataRata <= 0) return 'sedang'
  const rasio = nilai / rataRata
  if (rasio < AMBANG_RENDAH) return 'rendah'
  if (rasio > AMBANG_TINGGI) return 'tinggi'
  return 'sedang'
}

export type TitikHarian = {
  tanggal: string // YYYY-MM-DD (zona Asia/Jakarta)
  label: string // Sen, Sel, ...
  omzet: number
  laba: number
  transaksi: number
  hariIni: boolean
}

const NAMA_HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']

/** Tanggal hari ini di zona Asia/Jakarta, format YYYY-MM-DD */
export function tanggalJakarta(d: Date = new Date()): string {
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
}

/** Daftar tanggal n hari terakhir (termasuk hari ini), urut lama -> baru */
export function rentangTanggal(jumlahHari: number): string[] {
  const hasil: string[] = []
  const sekarang = new Date()
  for (let i = jumlahHari - 1; i >= 0; i--) {
    const d = new Date(sekarang.getTime() - i * 24 * 60 * 60 * 1000)
    hasil.push(tanggalJakarta(d))
  }
  return hasil
}

/** Ringkas penjualan menjadi deret harian (omzet, laba, jumlah transaksi) */
export function deretHarian(penjualan: Sale[], jumlahHari = 7): TitikHarian[] {
  const hariIni = tanggalJakarta()
  const peta = new Map<string, { omzet: number; laba: number; transaksi: number }>()

  for (const s of penjualan) {
    const kunci = tanggalJakarta(new Date(s.waktu))
    const cur = peta.get(kunci) ?? { omzet: 0, laba: 0, transaksi: 0 }
    // Omzet barang tidak termasuk layanan; laba mencakup barang + layanan
    if (s.jenis !== 'layanan') cur.omzet += Number(s.total)
    cur.laba += Number(s.total_laba)
    cur.transaksi += 1
    peta.set(kunci, cur)
  }

  return rentangTanggal(jumlahHari).map((tanggal) => {
    const d = peta.get(tanggal) ?? { omzet: 0, laba: 0, transaksi: 0 }
    // Tanggal kalender -> index hari (aman dari pergeseran zona waktu)
    const hari = new Date(`${tanggal}T00:00:00Z`).getUTCDay()
    return {
      tanggal,
      label: tanggal === hariIni ? 'Hari ini' : NAMA_HARI[hari],
      omzet: d.omzet,
      laba: d.laba,
      transaksi: d.transaksi,
      hariIni: tanggal === hariIni,
    }
  })
}

/** Angka ringkas untuk label di atas batang: 380000 -> "380rb" */
export function rupiahRingkas(nilai: number): string {
  if (nilai >= 1_000_000) {
    const juta = nilai / 1_000_000
    return `${juta.toFixed(juta >= 10 ? 0 : 1).replace('.', ',').replace(',0', '')}jt`
  }
  if (nilai >= 1_000) return `${Math.round(nilai / 1_000)}rb`
  return String(Math.round(nilai))
}
