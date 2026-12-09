import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { ambilProduk } from '../lib/products'
import { GradientSlideLink } from '@/components/ui/gradient-slide-button'
import NavbarAtas from './navbar/NavbarAtas'
import BarAtasHp from './navbar/BarAtasHp'
import NavBawahHp from './navbar/NavBawahHp'
import {
  BERANDA_ITEM,
  GRUP_NAV,
  type ItemNav,
  type SumberBadge,
} from '../config/nav'

const KUNCI_CIUT = 'warung_sidebar_ciut'
const KUNCI_GRUP = 'warung_sidebar_grup'

type StatusGrup = Record<string, boolean>
type TooltipInfo = { teks: string; top: number; left: number }

function buatDefaultGrup(): StatusGrup {
  const hasil: StatusGrup = {}
  for (const g of GRUP_NAV) {
    if (g.bisaDilipat) hasil[g.id] = g.terbukaAwal
  }
  return hasil
}

function bacaCiut(): boolean {
  try {
    return window.localStorage.getItem(KUNCI_CIUT) === '1'
  } catch {
    return false
  }
}

function simpanCiut(nilai: boolean) {
  try {
    window.localStorage.setItem(KUNCI_CIUT, nilai ? '1' : '0')
  } catch {
    // Abaikan jika penyimpanan lokal diblokir
  }
}

function bacaStatusGrup(): StatusGrup {
  const bawaan = buatDefaultGrup()
  try {
    const mentah = window.localStorage.getItem(KUNCI_GRUP)
    if (!mentah) return bawaan
    const parsed = JSON.parse(mentah) as Record<string, unknown>
    for (const id of Object.keys(bawaan)) {
      if (typeof parsed[id] === 'boolean') {
        bawaan[id] = parsed[id] as boolean
      }
    }
    return bawaan
  } catch {
    return bawaan
  }
}

function simpanStatusGrup(nilai: StatusGrup) {
  try {
    window.localStorage.setItem(KUNCI_GRUP, JSON.stringify(nilai))
  } catch {
    // Abaikan jika penyimpanan lokal diblokir
  }
}

/**
 * Kerangka aplikasi:
 * - HP: header ringkas + navigasi bawah 5 item (ikon di atas label).
 * - Laptop: sidebar hitam 3 grup + Beranda, bisa dilipat per grup & diciutkan ke 72 px.
 */
export default function Layout() {
  const lokasi = useLocation()
  const qProduk = useQuery({ queryKey: ['produk'], queryFn: ambilProduk })
  const jumlahMenipis = (qProduk.data ?? []).filter(
    (p) => p.aktif && p.stok <= p.stok_minimum,
  ).length

  const nilaiBadge: Record<SumberBadge, number> = {
    stokMenipis: jumlahMenipis,
  }

  const [ciut, setCiut] = useState<boolean>(bacaCiut)
  const [statusGrup, setStatusGrup] = useState<StatusGrup>(bacaStatusGrup)
  const [tutupSementara, setTutupSementara] = useState<StatusGrup>({})
  const [tooltip, setTooltip] = useState<TooltipInfo | null>(null)

  // Saat pindah halaman (atau refresh tautan langsung), reset penutupan sementara
  // agar grup yang memuat halaman aktif selalu terbuka tanpa menimpa localStorage.
  useEffect(() => {
    setTutupSementara({})
  }, [lokasi.pathname])

  // Hilangkan tooltip jika sidebar dilebarkan
  useEffect(() => {
    if (!ciut) setTooltip(null)
  }, [ciut])

  function ubahCiut() {
    setCiut((prev) => {
      const baru = !prev
      simpanCiut(baru)
      return baru
    })
  }

  function toggleGrup(id: string, sedangTerbuka: boolean, adaRuteAktif: boolean) {
    const targetBuka = !sedangTerbuka
    setStatusGrup((prev) => {
      const berikutnya = { ...prev, [id]: targetBuka }
      simpanStatusGrup(berikutnya)
      return berikutnya
    })
    if (adaRuteAktif) {
      setTutupSementara((prev) => ({ ...prev, [id]: !targetBuka }))
    }
  }

  function tampilkanTooltip(el: HTMLElement, teks: string) {
    if (!ciut) return
    const rect = el.getBoundingClientRect()
    setTooltip({
      teks,
      top: rect.top + rect.height / 2,
      left: rect.right + 10,
    })
  }

  function sembunyikanTooltip() {
    setTooltip(null)
  }

  function hitungBadgeItem(item: ItemNav): number {
    return item.sumberBadge ? nilaiBadge[item.sumberBadge] : 0
  }

  function renderItemSidebar(item: ItemNav, tabBisaFokus = true) {
    const Ikon = item.ikon
    const jumlah = hitungBadgeItem(item)
    const labelAkses = jumlah > 0 ? `${item.label} (${jumlah})` : item.label

    return (
      <GradientSlideLink
        key={item.ke}
        to={item.ke}
        colorFrom="#52525B"
        colorTo="#3F3F46"
        tabIndex={tabBisaFokus ? undefined : -1}
        aria-label={ciut ? labelAkses : undefined}
        className={ciut ? 'justify-center px-0' : ''}
        innerClassName={ciut ? 'justify-center gap-0' : ''}
        onMouseEnter={(e) => tampilkanTooltip(e.currentTarget, labelAkses)}
        onMouseLeave={sembunyikanTooltip}
        onFocus={(e) => tampilkanTooltip(e.currentTarget, labelAkses)}
        onBlur={sembunyikanTooltip}
      >
        <span className="relative inline-flex shrink-0 items-center justify-center">
          <Ikon className="h-5 w-5 shrink-0" aria-hidden={true} />
          {ciut && jumlah > 0 && (
            <span
              aria-hidden="true"
              className="absolute -top-1.5 -right-2 min-w-4 rounded-full bg-warn px-1 text-center text-[10px] leading-4 font-bold text-ink"
            >
              {jumlah > 9 ? '9+' : jumlah}
            </span>
          )}
        </span>
        {!ciut && (
          <>
            <span className="flex-1 truncate">{item.label}</span>
            {jumlah > 0 && (
              <span className="rounded-full bg-warn px-2 py-0.5 text-[11px] font-bold text-ink">
                {jumlah}
              </span>
            )}
          </>
        )}
      </GradientSlideLink>
    )
  }

  return (
    <div className="min-h-dvh bg-surface md:flex">
      {/* Menu samping: hanya di laptop, disembunyikan saat cetak */}
      <aside
        className={`sticky top-0 hidden h-dvh shrink-0 flex-col bg-ink transition-[width] duration-200 ease-out motion-reduce:transition-none md:flex print:hidden ${
          ciut ? 'w-[72px]' : 'w-64'
        }`}
      >
        {/* Header atas + tombol ciutkan sidebar (tetap menempel di atas) */}
        <div
          className={`shrink-0 border-b border-white/10 ${
            ciut
              ? 'flex flex-col items-center gap-2 px-2 py-3'
              : 'flex items-center justify-between gap-2 px-4 py-4'
          }`}
        >
          <div className={`flex min-w-0 items-center ${ciut ? 'justify-center' : 'gap-3'}`}>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky text-lg font-bold text-ink">
              W
            </span>
            {!ciut && (
              <div className="min-w-0">
                <p className="truncate text-base font-bold leading-tight text-white">Warung Saya</p>
                <p className="truncate text-xs text-white/50">Warung kelontong</p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={ubahCiut}
            aria-label={ciut ? 'Lebarkan sidebar' : 'Ciutkan sidebar'}
            title={ciut ? 'Lebarkan sidebar' : 'Ciutkan sidebar'}
            className="flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-white/70 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky"
          >
            {ciut ? (
              <PanelLeftOpen className="h-5 w-5" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Daftar menu: area gulir sendiri dengan scrollbar tipis */}
        <nav
          aria-label="Navigasi utama"
          onScroll={sembunyikanTooltip}
          className="sidebar-scroll min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-3"
        >
          {/* Beranda berdiri sendiri paling atas */}
          <div>{renderItemSidebar(BERANDA_ITEM)}</div>

          {GRUP_NAV.map((grup) => {
            const adaRuteAktif = grup.items.some((item) => lokasi.pathname === item.ke)
            const totalBadge = grup.items.reduce((sum, item) => sum + hitungBadgeItem(item), 0)
            const terbuka =
              ciut ||
              !grup.bisaDilipat ||
              Boolean(statusGrup[grup.id]) ||
              (adaRuteAktif && !tutupSementara[grup.id])

            const idPanel = `sidebar-grup-${grup.id}`

            return (
              <div key={grup.id} className="space-y-1">
                {ciut ? (
                  <div
                    role="separator"
                    aria-hidden="true"
                    className="mx-1 my-2 border-t border-white/10"
                  />
                ) : grup.bisaDilipat ? (
                  <button
                    type="button"
                    aria-expanded={terbuka}
                    aria-controls={idPanel}
                    onClick={() => toggleGrup(grup.id, terbuka, adaRuteAktif)}
                    className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-1 text-left text-xs font-semibold tracking-wider text-[#A1A1AA] uppercase hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky"
                  >
                    <span className="truncate">{grup.judul}</span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      {!terbuka && totalBadge > 0 && (
                        <span
                          aria-label={`${totalBadge} perlu diperhatikan`}
                          className="rounded-full bg-warn px-1.5 py-0.5 text-[10px] leading-none font-bold text-ink"
                        >
                          {totalBadge}
                        </span>
                      )}
                      <ChevronDown
                        aria-hidden="true"
                        className={`h-4 w-4 transition-transform duration-200 ease-out motion-reduce:transition-none ${
                          terbuka ? 'rotate-180' : ''
                        }`}
                      />
                    </span>
                  </button>
                ) : (
                  <p className="px-3 py-1 text-xs font-semibold tracking-wider text-[#A1A1AA] uppercase">
                    {grup.judul}
                  </p>
                )}

                {/* Daftar item grup dengan animasi tinggi 200 ms */}
                <div
                  id={idPanel}
                  aria-hidden={!terbuka}
                  className={`grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none ${
                    terbuka ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                  }`}
                >
                  <div
                    className={`min-h-0 space-y-1 overflow-hidden transition-opacity duration-200 motion-reduce:transition-none ${
                      terbuka ? 'visible opacity-100' : 'pointer-events-none invisible opacity-0'
                    }`}
                  >
                    {grup.items.map((item) => renderItemSidebar(item, terbuka))}
                  </div>
                </div>
              </div>
            )
          })}
        </nav>
      </aside>

      {/* Tooltip mengambang saat sidebar ciut agar tidak terpotong area gulir */}
      {ciut && tooltip && (
        <div
          role="tooltip"
          style={{ top: tooltip.top, left: tooltip.left }}
          className="pointer-events-none fixed z-50 -translate-y-1/2 rounded-lg border border-white/15 bg-ink px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap text-white shadow-lg"
        >
          {tooltip.teks}
        </div>
      )}

      <div className="flex min-h-dvh flex-1 flex-col">
        {/* Navbar laptop (tanggal + judul + pencarian + aksi) dan bar HP */}
        <NavbarAtas />
        <BarAtasHp />

        {/* Isi halaman. Ruang bawah = tinggi kapsul nav HP + margin + safe-area */}
        <main className="flex-1 px-4 py-5 pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:px-8 md:py-7 md:pb-8 print:p-0">
          {/* Kunci per alamat: animasi hanya jalan saat pindah halaman */}
          <div key={lokasi.pathname} className="animasi-halaman">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Navigasi bawah HP: kapsul melayang, 5 item */}
      <NavBawahHp />
    </div>
  )
}
