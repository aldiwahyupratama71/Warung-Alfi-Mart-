import type { ReactNode } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../lib/auth'
import { ambilProduk } from '../lib/products'

// Menu utama. Ikon dibuat sederhana (SVG garis) supaya tidak perlu pustaka tambahan.
const menu = [
  {
    ke: '/kasir',
    label: 'Kasir',
    ikon: (
      <path d="M3 4h2l2.4 10.2A2 2 0 0 0 9.36 16H18a2 2 0 0 0 1.96-1.6L21 8H6M9 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm9 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" />
    ),
  },
  {
    ke: '/produk',
    label: 'Produk',
    ikon: (
      <path d="M21 8 12 3 3 8v8l9 5 9-5V8ZM3 8l9 5 9-5M12 13v8" />
    ),
  },
  {
    ke: '/stok',
    label: 'Stok',
    ikon: (
      <path d="M4 7h16M4 12h16M4 17h16M8 4v16M16 4v16" />
    ),
  },
  {
    ke: '/laporan',
    label: 'Laporan',
    ikon: (
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    ),
  },
  {
    ke: '/pengeluaran',
    label: 'Pengeluaran',
    labelSidebar: 'Catatan Pengeluaran',
    ikon: (
      <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
    ),
  },
  {
    ke: '/barang-rusak',
    label: 'Rusak/Hilang',
    labelSidebar: 'Barang Rusak/Hilang',
    hanyaSidebar: true,
    ikon: (
      <path d="M12 9v4m0 4h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
    ),
  },
  {
    ke: '/daftar-belanja',
    label: 'Belanja',
    labelSidebar: 'Daftar Belanja',
    hanyaSidebar: true,
    ikon: (
      <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2m-6 9 2 2 4-4" />
    ),
  },
  {
    ke: '/kasbon',
    label: 'Kasbon',
    labelSidebar: 'Kasbon Pelanggan',
    hanyaSidebar: true,
    ikon: (
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 7a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm14 14v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    ),
  },
]

function Ikon({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-6 w-6"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

/**
 * Kerangka aplikasi:
 * - HP (< 768 px): header ringkas + navigasi bawah, ibu jari mudah menjangkau.
 * - Laptop (>= 768 px): menu samping kiri, isi di kanan.
 */
export default function Layout() {
  const { sesi, keluar } = useAuth()
  const navigate = useNavigate()
  const qProduk = useQuery({ queryKey: ['produk'], queryFn: ambilProduk })
  const jumlahMenipis = (qProduk.data ?? []).filter((p) => p.aktif && p.stok <= p.stok_minimum).length

  async function tanganiKeluar() {
    await keluar()
    navigate('/login', { replace: true })
  }

  const email = sesi?.user.email ?? ''

  return (
    <div className="min-h-dvh bg-neutral-50 md:flex">
      {/* Menu samping: hanya di laptop */}
      <aside className="hidden w-60 shrink-0 border-r border-neutral-200 bg-white md:flex md:flex-col">
        <div className="px-5 py-6">
          <p className="text-xl font-bold text-brand-700">Warung</p>
          <p className="mt-1 truncate text-xs text-neutral-500" title={email}>
            {email}
          </p>
        </div>
        <nav className="flex-1 space-y-1 px-3">
          {menu.map((m) => (
            <NavLink
              key={m.ke}
              to={m.ke}
              className={({ isActive }) =>
                `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium ${
                  isActive
                    ? 'bg-brand-50 text-brand-700'
                    : 'text-neutral-600 hover:bg-neutral-100'
                }`
              }
            >
              <Ikon>{m.ikon}</Ikon>
              <span className="flex-1">
                {'labelSidebar' in m && m.labelSidebar ? m.labelSidebar : m.label}
              </span>
              {m.ke === '/daftar-belanja' && jumlahMenipis > 0 && (
                <span className="rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white">
                  {jumlahMenipis}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
        <button
          type="button"
          onClick={tanganiKeluar}
          className="m-3 min-h-11 rounded-xl border border-neutral-300 px-3 text-sm font-medium text-neutral-700 hover:bg-neutral-100"
        >
          Keluar
        </button>
      </aside>

      <div className="flex min-h-dvh flex-1 flex-col">
        {/* Header: di HP memuat nama halaman + tombol Keluar */}
        <header className="flex items-center justify-between gap-3 border-b border-neutral-200 bg-white px-4 py-3 md:hidden">
          <div className="min-w-0">
            <p className="text-base font-bold text-brand-700">Warung</p>
            <p className="truncate text-xs text-neutral-500">{email}</p>
          </div>
          <button
            type="button"
            onClick={tanganiKeluar}
            className="min-h-11 rounded-xl border border-neutral-300 px-3 text-sm font-medium text-neutral-700"
          >
            Keluar
          </button>
        </header>

        {/* Isi halaman. pb-24 memberi ruang untuk navigasi bawah di HP */}
        <main className="flex-1 px-4 py-5 pb-28 md:px-8 md:pb-8">
          <Outlet />
        </main>
      </div>

      {/* Navigasi bawah: hanya di HP, tiap tombol >= 44 px */}
      <nav className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-5 border-t border-neutral-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
        {menu
          .filter((m) => !('hanyaSidebar' in m && m.hanyaSidebar))
          .map((m) => (
          <NavLink
            key={m.ke}
            to={m.ke}
            className={({ isActive }) =>
              `flex min-h-14 flex-col items-center justify-center gap-1 text-xs font-medium ${
                isActive ? 'text-brand-700' : 'text-neutral-500'
              }`
            }
          >
            <Ikon>{m.ikon}</Ikon>
            {m.label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
