import type { ComponentType } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Archive,
  BarChart3,
  ClipboardList,
  Coins,
  HandCoins,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Package,
  PackageX,
  Printer,
  QrCode,
  Settings,
  ShoppingCart,
  Layers,
  Wallet,
} from 'lucide-react'
import { useAuth } from '../lib/auth'
import { ambilProduk } from '../lib/products'

type Menu = {
  ke: string
  label: string
  labelSidebar?: string
  ikon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
  /** Sembunyikan dari navigasi bawah HP */
  hanyaSidebar?: boolean
}

// Menu utama. Ikon dari lucide-react, selalu berpasangan dengan label teks.
const menu: Menu[] = [
  { ke: '/beranda', label: 'Beranda', ikon: LayoutDashboard },
  { ke: '/kasir', label: 'Kasir', ikon: ShoppingCart },
  { ke: '/produk', label: 'Produk', ikon: Package },
  { ke: '/stok', label: 'Stok', ikon: Layers },
  { ke: '/laporan', label: 'Laporan', ikon: BarChart3, hanyaSidebar: true },
  { ke: '/pengeluaran', label: 'Pengeluaran', ikon: Wallet },
  {
    ke: '/barang-rusak',
    label: 'Rusak/Hilang',
    labelSidebar: 'Barang Rusak/Hilang',
    ikon: PackageX,
    hanyaSidebar: true,
  },
  {
    ke: '/daftar-belanja',
    label: 'Belanja',
    labelSidebar: 'Daftar Belanja',
    ikon: ClipboardList,
    hanyaSidebar: true,
  },
  {
    ke: '/kasbon',
    label: 'Kasbon',
    labelSidebar: 'Kasbon Pelanggan',
    ikon: HandCoins,
    hanyaSidebar: true,
  },
  {
    ke: '/saldo-layanan',
    label: 'Saldo Layanan',
    ikon: Coins,
    hanyaSidebar: true,
  },
  {
    ke: '/barang-tidak-laku',
    label: 'Barang Tidak Laku',
    ikon: Archive,
    hanyaSidebar: true,
  },
  {
    ke: '/qr-bayar',
    label: 'QR & Rekening Bayar',
    ikon: QrCode,
    hanyaSidebar: true,
  },
  {
    ke: '/cetak-harga',
    label: 'Cetak Daftar Harga',
    ikon: Printer,
    hanyaSidebar: true,
  },
]

/**
 * Kerangka aplikasi (TAHAP 12):
 * - HP: header ringkas + navigasi bawah 5 item (ikon di atas label).
 * - Laptop: menu samping hitam, menu aktif biru langit dengan teks hitam.
 */
export default function Layout() {
  const { sesi, keluar } = useAuth()
  const navigate = useNavigate()
  const lokasi = useLocation()
  const qProduk = useQuery({ queryKey: ['produk'], queryFn: ambilProduk })
  const jumlahMenipis = (qProduk.data ?? []).filter((p) => p.aktif && p.stok <= p.stok_minimum).length

  const menuBawah = menu.filter(
    (m) => ['/beranda', '/kasir', '/produk', '/stok'].includes(m.ke),
  )

  async function tanganiKeluar() {
    await keluar()
    navigate('/login', { replace: true })
  }

  const email = sesi?.user.email ?? ''

  return (
    <div className="min-h-dvh bg-surface md:flex">
      {/* Menu samping: hanya di laptop, disembunyikan saat cetak */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col bg-ink md:flex print:hidden">
        <div className="flex items-center gap-3 px-5 py-6">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky text-lg font-bold text-ink">
            W
          </span>
          <div className="min-w-0">
            <p className="text-base font-bold leading-tight text-white">Warung Saya</p>
            <p className="truncate text-xs text-white/50" title={email}>
              {email}
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3">
          {menu.map((m) => {
            const Ikon = m.ikon
            return (
              <NavLink
                key={m.ke}
                to={m.ke}
                className={({ isActive }) =>
                  `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm ${
                    isActive
                      ? 'bg-sky font-bold text-ink'
                      : 'font-medium text-white/70 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <Ikon className="h-5 w-5 shrink-0" aria-hidden={true} />
                <span className="flex-1">{m.labelSidebar ?? m.label}</span>
                {m.ke === '/daftar-belanja' && jumlahMenipis > 0 && (
                  <span className="rounded-full bg-warn px-2 py-0.5 text-[11px] font-bold text-ink">
                    {jumlahMenipis}
                  </span>
                )}
              </NavLink>
            )
          })}
        </nav>

        <div className="space-y-1 border-t border-white/10 p-3">
          <button
            type="button"
            disabled
            title="Segera hadir"
            className="flex min-h-11 w-full cursor-not-allowed items-center gap-3 rounded-xl px-3 text-sm font-medium text-white/35"
          >
            <Settings className="h-5 w-5" aria-hidden="true" />
            Pengaturan
          </button>
          <button
            type="button"
            onClick={tanganiKeluar}
            className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-white/70 hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-5 w-5" aria-hidden="true" />
            Keluar
          </button>
        </div>
      </aside>

      <div className="flex min-h-dvh flex-1 flex-col">
        {/* Header: di HP memuat nama warung + tombol Keluar, disembunyikan saat cetak */}
        <header className="flex items-center justify-between gap-3 border-b border-line bg-white px-4 py-3 md:hidden print:hidden">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky text-base font-bold text-ink">
              W
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold leading-tight">Warung Saya</p>
              <p className="truncate text-[11px] text-muted">{email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={tanganiKeluar}
            aria-label="Keluar"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-line text-ink"
          >
            <LogOut className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        {/* Isi halaman. pb-24 memberi ruang untuk navigasi bawah di HP */}
        <main className="flex-1 px-4 py-5 pb-28 md:px-8 md:py-7 md:pb-8 print:p-0">
          {/* Kunci per alamat: animasi hanya jalan saat pindah halaman */}
          <div key={lokasi.pathname} className="animasi-halaman">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Navigasi bawah: hanya di HP, 5 item, tiap tombol >= 44 px, disembunyikan saat cetak */}
      <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden print:hidden">
        {menuBawah.map((m) => {
          const Ikon = m.ikon
          return (
            <NavLink
              key={m.ke}
              to={m.ke}
              className={({ isActive }) =>
                `flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] ${
                  isActive ? 'font-bold text-ink' : 'font-medium text-muted'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`flex h-8 w-12 items-center justify-center rounded-lg ${
                      isActive ? 'bg-sky' : ''
                    }`}
                  >
                    <Ikon className="h-5 w-5" aria-hidden={true} />
                  </span>
                  {m.label}
                </>
              )}
            </NavLink>
          )
        })}
        {/* Lainnya: pintu ke halaman lain di HP */}
        <NavLink
          to="/lainnya"
          className={({ isActive }) =>
            `flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] ${
              isActive ? 'font-bold text-ink' : 'font-medium text-muted'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <span
                className={`flex h-8 w-12 items-center justify-center rounded-lg ${
                  isActive ? 'bg-sky' : ''
                }`}
              >
                <LayoutGrid className="h-5 w-5" aria-hidden="true" />
              </span>
              Lainnya
            </>
          )}
        </NavLink>
      </nav>
    </div>
  )
}
