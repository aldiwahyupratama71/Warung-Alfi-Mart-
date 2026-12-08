import { Link } from 'react-router-dom'
import {
  BarChart3,
  ChevronRight,
  ClipboardList,
  Coins,
  HandCoins,
  PackageX,
  Printer,
  QrCode,
  Wallet,
} from 'lucide-react'

// Pintu ke halaman yang tidak masuk navigasi bawah HP.
const daftar = [
  {
    ke: '/laporan',
    label: 'Laporan',
    ket: 'Omzet, laba, pengeluaran, dan unduh CSV.',
    ikon: BarChart3,
  },
  {
    ke: '/pengeluaran',
    label: 'Catatan Pengeluaran',
    ket: 'Listrik, sewa, kemasan, transport, dan biaya toko.',
    ikon: Wallet,
  },
  {
    ke: '/barang-rusak',
    label: 'Barang Rusak/Hilang',
    ket: 'Catat barang rusak, hilang, atau kedaluwarsa.',
    ikon: PackageX,
  },
  {
    ke: '/daftar-belanja',
    label: 'Daftar Belanja',
    ket: 'Daftar belanja dari stok menipis.',
    ikon: ClipboardList,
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
    ke: '/barang-tidak-laku',
    label: 'Barang Tidak Laku',
    ket: 'Produk mandek 30/60/90 hari dan arsipkan.',
    ikon: PackageX,
  },
  {
    ke: '/qr-bayar',
    label: 'QR & Rekening Bayar',
    ket: 'Kelola gambar QRIS dan rekening bank / dompet digital.',
    ikon: QrCode,
  },
  {
    ke: '/cetak-harga',
    label: 'Cetak Daftar Harga',
    ket: 'Cetak daftar harga jual produk (siap cetak / PDF).',
    ikon: Printer,
  },
]

export default function HalamanLainnya() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Menu Lainnya</h1>
        <p className="text-xs text-muted">Semua halaman di luar menu utama.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {daftar.map(({ ke, label, ket, ikon: Ikon }) => (
          <Link
            key={ke}
            to={ke}
            className="flex min-h-16 items-center gap-3 rounded-2xl border border-line bg-white p-4 hover:border-sky"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-soft text-navy">
              <Ikon className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold">{label}</span>
              <span className="block text-xs text-muted">{ket}</span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
          </Link>
        ))}
      </div>
    </div>
  )
}
