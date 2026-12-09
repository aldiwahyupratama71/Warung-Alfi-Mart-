import { useQuery } from '@tanstack/react-query'
import { ClipboardList, Coins, HandCoins, PackageX } from 'lucide-react'
import type { IkonNav } from '../config/nav'
import { ambilProduk } from './products'
import { ambilAkunLayanan, saldoMenipis } from './services'
import { ambilRingkasanKasbon } from './debt'
import { formatRupiah, formatStok } from './format'

export type BarisPeringatan = {
  id: string
  ikon: IkonNav
  judul: string
  ket: string
  ke: string
  jumlah: number
}

export type HasilPeringatan = {
  /** memuat / gagal = belum boleh mengklaim "Semua aman" */
  status: 'memuat' | 'gagal' | 'sebagian' | 'siap'
  baris: BarisPeringatan[]
  jumlahBadge: number
}

/**
 * Peringatan lonceng. Menggabungkan data yang sudah ada:
 * stok menipis, saldo layanan di bawah minimum, dan total kasbon.
 * Tidak ada tabel baru; memakai cache query yang sama dengan halaman lain.
 */
export function usePeringatan(): HasilPeringatan {
  const qProduk = useQuery({ queryKey: ['produk'], queryFn: ambilProduk })
  const qAkun = useQuery({ queryKey: ['layanan-akun'], queryFn: ambilAkunLayanan })
  const qKasbon = useQuery({ queryKey: ['kasbon'], queryFn: ambilRingkasanKasbon })

  const baris: BarisPeringatan[] = []

  const produkMenipis = (qProduk.data ?? []).filter(
    (p) => p.aktif && p.stok <= p.stok_minimum,
  )
  if (produkMenipis.length > 0) {
    const contoh = produkMenipis
      .slice(0, 2)
      .map((p) => `${p.nama} (${formatStok(p.stok)} ${p.satuan})`)
      .join(', ')
    baris.push({
      id: 'stok-menipis',
      ikon: ClipboardList,
      judul: `${produkMenipis.length} barang stoknya menipis`,
      ket: contoh,
      ke: '/daftar-belanja',
      jumlah: produkMenipis.length,
    })
  }

  for (const akun of saldoMenipis(qAkun.data ?? [])) {
    baris.push({
      id: `saldo-${akun.account_id}`,
      ikon: Coins,
      judul: `Saldo ${akun.nama} menipis`,
      ket: `Sisa ${formatRupiah(akun.saldo)} • minimum ${formatRupiah(akun.saldo_minimum)}`,
      ke: '/saldo-layanan',
      jumlah: 1,
    })
  }

  const kasbon = (qKasbon.data ?? []).filter((k) => k.saldo > 0)
  if (kasbon.length > 0) {
    const total = kasbon.reduce((sum, k) => sum + k.saldo, 0)
    baris.push({
      id: 'kasbon',
      ikon: HandCoins,
      judul: `Kasbon ${formatRupiah(total)}`,
      ket: `${kasbon.length} pelanggan belum membayar`,
      ke: '/kasbon',
      jumlah: kasbon.length,
    })
  }

  const adaError = qProduk.isError || qAkun.isError || qKasbon.isError
  const adaMemuat = qProduk.isPending || qAkun.isPending || qKasbon.isPending

  const status: HasilPeringatan['status'] = adaMemuat
    ? 'memuat'
    : adaError
      ? baris.length > 0
        ? 'sebagian'
        : 'gagal'
      : 'siap'

  return { status, baris, jumlahBadge: baris.length }
}

/** Ikon pengganti saat peringatan gagal dimuat */
export const IKON_GAGAL: IkonNav = PackageX
