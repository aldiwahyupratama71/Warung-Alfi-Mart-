import type { ComponentType } from 'react'
import {
  Archive,
  BarChart3,
  ClipboardList,
  Coins,
  HandCoins,
  Layers,
  LayoutDashboard,
  Package,
  PackageX,
  Printer,
  QrCode,
  ShoppingCart,
  Wallet,
} from 'lucide-react'

export type IkonNav = ComponentType<{ className?: string; 'aria-hidden'?: boolean }>

export type SumberBadge = 'stokMenipis'

export type ItemNav = {
  ke: string
  label: string
  /** Label ringkas khusus navigasi bawah HP jika berbeda */
  labelHp?: string
  /** Keterangan singkat yang tampil di halaman Lainnya HP */
  ket?: string
  ikon: IkonNav
  sumberBadge?: SumberBadge
}

export type GrupNav = {
  id: 'harian' | 'keuangan' | 'kelola-barang'
  judul: string
  bisaDilipat: boolean
  terbukaAwal: boolean
  tampilDiLainnya: boolean
  items: ItemNav[]
}

/** Item Beranda berdiri sendiri di paling atas sidebar & navigasi bawah HP */
export const BERANDA_ITEM: ItemNav = {
  ke: '/beranda',
  label: 'Beranda',
  ikon: LayoutDashboard,
}

/**
 * Satu sumber data menu untuk sidebar laptop dan halaman Lainnya di HP.
 * Urutan di dalam grup disusun berdasarkan seberapa sering dipakai.
 */
export const GRUP_NAV: GrupNav[] = [
  {
    id: 'harian',
    judul: 'Harian',
    bisaDilipat: false,
    terbukaAwal: true,
    tampilDiLainnya: false,
    items: [
      { ke: '/kasir', label: 'Kasir', ikon: ShoppingCart },
      { ke: '/produk', label: 'Produk', ikon: Package },
      { ke: '/stok', label: 'Stok', ikon: Layers },
    ],
  },
  {
    id: 'keuangan',
    judul: 'Keuangan',
    bisaDilipat: true,
    terbukaAwal: true,
    tampilDiLainnya: true,
    items: [
      {
        ke: '/laporan',
        label: 'Laporan',
        ket: 'Omzet, laba, pengeluaran, dan unduh CSV.',
        ikon: BarChart3,
      },
      {
        ke: '/pengeluaran',
        label: 'Pengeluaran',
        ket: 'Listrik, sewa, kemasan, transport, dan biaya toko.',
        ikon: Wallet,
      },
      {
        ke: '/kasbon',
        label: 'Kasbon Pelanggan',
        ket: 'Saldo hutang pelanggan dan pembayaran.',
        ikon: HandCoins,
      },
      {
        ke: '/saldo-layanan',
        label: 'Saldo Layanan',
        ket: 'Saldo pulsa, token listrik, dan DANA.',
        ikon: Coins,
      },
      {
        ke: '/qr-bayar',
        label: 'QR & Rekening Bayar',
        ket: 'Kelola gambar QRIS dan rekening bank / dompet digital.',
        ikon: QrCode,
      },
    ],
  },
  {
    id: 'kelola-barang',
    judul: 'Kelola Barang',
    bisaDilipat: true,
    terbukaAwal: false,
    tampilDiLainnya: true,
    items: [
      {
        ke: '/daftar-belanja',
        label: 'Daftar Belanja',
        ket: 'Daftar belanja dari stok menipis.',
        ikon: ClipboardList,
        sumberBadge: 'stokMenipis',
      },
      {
        ke: '/barang-rusak',
        label: 'Barang Rusak/Hilang',
        ket: 'Catat barang rusak, hilang, atau kedaluwarsa.',
        ikon: PackageX,
      },
      {
        ke: '/barang-tidak-laku',
        label: 'Barang Tidak Laku',
        ket: 'Produk mandek 30/60/90 hari dan arsipkan.',
        ikon: Archive,
      },
      {
        ke: '/cetak-harga',
        label: 'Cetak Daftar Harga',
        ket: 'Cetak daftar harga jual produk (siap cetak / PDF).',
        ikon: Printer,
      },
    ],
  },
]

/** 4 item utama navigasi bawah HP (item ke-5 adalah Lainnya di Layout) */
export const MENU_BAWAH_HP: ItemNav[] = [
  BERANDA_ITEM,
  ...(GRUP_NAV.find((g) => g.id === 'harian')?.items ?? []),
]

/** Grup yang tampil di halaman Lainnya HP */
export const GRUP_LAINNYA: GrupNav[] = GRUP_NAV.filter((g) => g.tampilDiLainnya)

/**
 * Judul halaman untuk navbar. Diambil dari label menu yang sama,
 * supaya tidak ada dua daftar nama halaman.
 */
export const JUDUL_HALAMAN: Record<string, string> = {
  '/beranda': 'Beranda',
  ...Object.fromEntries(
    GRUP_NAV.flatMap((grup) => grup.items.map((item) => [item.ke, item.label])),
  ),
  '/lainnya': 'Menu Lainnya',
  '/pengaturan': 'Pengaturan',
}

/** Judul halaman aktif; alamat tak dikenal jatuh ke nama warung */
export function judulHalaman(pathname: string): string {
  return JUDUL_HALAMAN[pathname] ?? 'Warung Saya'
}

/** Apakah path termasuk salah satu grup (dipakai tab Lainnya di HP) */
export function pathDiGrup(pathname: string, id: GrupNav['id']): boolean {
  const grup = GRUP_NAV.find((g) => g.id === id)
  return Boolean(grup?.items.some((item) => item.ke === pathname))
}
