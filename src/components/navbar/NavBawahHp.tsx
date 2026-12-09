import { NavLink, useLocation } from 'react-router-dom'
import { LayoutGrid } from 'lucide-react'
import { MENU_BAWAH_HP, pathDiGrup } from '../../config/nav'

/**
 * Navigasi bawah HP: kapsul hitam melayang.
 * Item aktif ditentukan dari route (bukan state tab).
 */
export default function NavBawahHp() {
  const { pathname } = useLocation()

  const daftar = [
    ...MENU_BAWAH_HP.map((m) => ({ ke: m.ke, label: m.labelHp ?? m.label, ikon: m.ikon })),
    { ke: '/lainnya', label: 'Lainnya', ikon: LayoutGrid },
  ]

  function sedangAktif(ke: string): boolean {
    if (ke === '/lainnya') {
      return (
        pathname === '/lainnya' ||
        pathDiGrup(pathname, 'keuangan') ||
        pathDiGrup(pathname, 'kelola-barang')
      )
    }
    return pathname === ke
  }

  return (
    <nav
      aria-label="Navigasi bawah"
      className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 md:hidden print:hidden"
    >
      <div className="flex items-stretch gap-0.5 rounded-full bg-[#0B0B0C] p-1.5 shadow-[0_10px_30px_rgba(0,0,0,0.35)] ring-1 ring-white/10">
        {daftar.map((m) => {
          const aktif = sedangAktif(m.ke)
          const Ikon = m.ikon
          return (
            <NavLink
              key={m.ke}
              to={m.ke}
              aria-current={aktif ? 'page' : undefined}
              className={`relative flex min-h-[52px] flex-1 flex-col items-center justify-center gap-1 rounded-full px-1 text-[11px] leading-none transition-colors duration-200 ${
                aktif ? 'bg-[#27272A]' : ''
              }`}
            >
              {/* Lampu sky di atas item aktif */}
              {aktif && (
                <span
                  aria-hidden="true"
                  className="absolute -top-[5px] left-1/2 h-[3px] w-7 -translate-x-1/2 rounded-full bg-sky shadow-[0_0_8px_2px_rgba(56,189,248,0.55)] transition-all duration-200 motion-reduce:transition-none"
                />
              )}
              <span
                className={`flex h-7 w-9 items-center justify-center rounded-full transition-colors duration-200 motion-reduce:transition-none ${
                  aktif ? 'text-white' : 'text-white/60'
                }`}
              >
                <Ikon className="h-5 w-5" aria-hidden={true} />
              </span>
              <span className={aktif ? 'font-semibold text-white' : 'font-medium text-white/60'}>
                {m.label}
              </span>
            </NavLink>
          )
        })}
      </div>
    </nav>
  )
}
