import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Bell, ChevronDown, Search, Zap } from 'lucide-react'
import { judulHalaman } from '../../config/nav'
import { useKoneksi, type StatusKoneksi } from '../../lib/koneksi'
import { usePeringatan } from '../../lib/peringatan'
import { usePanelMelayang, adaModalTerbuka, sedangMengetik } from '../../lib/usePanelMelayang'
import { tanggalHariIni } from '../../lib/tanggal'
import PencarianGlobal from './PencarianGlobal'
import PanelPeringatan from './PanelPeringatan'
import PanelAkun from './PanelAkun'
import PanelAksiCepat from './PanelAksiCepat'

const LABEL_KONEKSI: Record<StatusKoneksi, string> = {
  terhubung: 'Terhubung',
  terputus: 'Tidak ada koneksi',
  bermasalah: 'Koneksi bermasalah',
}

const WARNA_KONEKSI: Record<StatusKoneksi, string> = {
  terhubung: 'bg-ok',
  terputus: 'bg-danger',
  bermasalah: 'bg-warn',
}

/** Navbar laptop: tanggal + judul, pencarian, aksi cepat, lonceng, koneksi, akun. */
export default function NavbarAtas() {
  const lokasi = useLocation()
  const diKasir = lokasi.pathname === '/kasir'
  const status = useKoneksi()
  const { jumlahBadge } = usePeringatan()

  const akun = usePanelMelayang()
  const lonceng = usePanelMelayang()
  const cepat = usePanelMelayang()

  const [cariBuka, setCariBuka] = useState(false)
  const refCari = useRef<HTMLButtonElement>(null)

  const tutupCari = useCallback((kembalikanFokus = false) => {
    setCariBuka(false)
    if (kembalikanFokus) refCari.current?.focus()
  }, [])

  // Pintasan '/' dan Ctrl/Cmd+K: tidak aktif saat mengetik, saat modal terbuka,
  // atau saat layar sedang memakai bar HP.
  useEffect(() => {
    function tekan(e: KeyboardEvent) {
      if (sedangMengetik(document.activeElement) || adaModalTerbuka()) return
      if (!window.matchMedia('(min-width: 768px)').matches) return

      const garisMiring = e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey
      const ctrlK = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k'
      if (!garisMiring && !ctrlK) return

      e.preventDefault()
      setCariBuka(true)
    }
    window.addEventListener('keydown', tekan)
    return () => window.removeEventListener('keydown', tekan)
  }, [])

  // Escape menutup panel pencarian walau fokus sudah pindah ke tombol hasil
  useEffect(() => {
    if (!cariBuka) return
    function tekan(e: KeyboardEvent) {
      if (e.key !== 'Escape') return
      tutupCari(true)
    }
    window.addEventListener('keydown', tekan)
    return () => window.removeEventListener('keydown', tekan)
  }, [cariBuka, tutupCari])

  return (
    <header
      className={`sticky top-0 z-30 hidden border-b border-line bg-white md:block print:hidden ${
        diKasir ? 'h-14' : ''
      }`}
    >
      <div className={`flex items-center gap-4 px-6 ${diKasir ? 'h-14' : 'h-[72px]'}`}>
        {/* Kiri: tanggal hari ini + judul halaman */}
        <div className="min-w-0 max-w-[15rem] shrink-0">
          <p className="truncate text-[11px] font-medium tracking-wide text-muted">
            {tanggalHariIni()}
          </p>
          <h1 className="truncate text-lg leading-tight font-bold text-ink">
            {judulHalaman(lokasi.pathname)}
          </h1>
        </div>

        {/* Tengah: pencarian cepat. Di Kasir disembunyikan karena Kasir punya pencarian sendiri. */}
        <div className="flex min-w-0 flex-1 justify-center">
          {!diKasir && (
            <button
              ref={refCari}
              type="button"
              onClick={() => setCariBuka(true)}
              aria-haspopup="dialog"
              aria-expanded={cariBuka}
              className="flex h-10 w-full max-w-xl cursor-text items-center gap-2 rounded-xl border border-line bg-surface px-3 text-sm text-muted hover:border-sky/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky"
            >
              <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="flex-1 truncate text-left">Cari barang cepat…</span>
              <kbd className="hidden shrink-0 rounded-md border border-line bg-white px-1.5 py-0.5 text-[11px] font-semibold text-muted lg:inline">
                /
              </kbd>
            </button>
          )}
        </div>

        {/* Kanan: aksi cepat, lonceng, koneksi, akun */}
        <div className="flex shrink-0 items-center gap-1">
          <div className="relative">
            <button
              ref={cepat.refPemicu}
              type="button"
              onClick={cepat.alihkan}
              aria-haspopup="dialog"
              aria-expanded={cepat.buka}
              aria-controls="panel-aksi-cepat"
              className="flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-sky px-3 text-sm font-bold text-ink hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              <Zap className="h-4 w-4" aria-hidden="true" />
              <span className="hidden xl:inline">Aksi cepat</span>
            </button>
            {cepat.buka && (
              <div ref={cepat.refPanel} id="panel-aksi-cepat" className="panel-muncul absolute top-full right-0 z-40 mt-2">
                <PanelAksiCepat onTutup={() => cepat.tutup(true)} diKasir={diKasir} />
              </div>
            )}
          </div>

          <div className="relative">
            <button
              ref={lonceng.refPemicu}
              type="button"
              onClick={lonceng.alihkan}
              aria-label={jumlahBadge > 0 ? `Peringatan (${jumlahBadge})` : 'Peringatan'}
              aria-haspopup="dialog"
              aria-expanded={lonceng.buka}
              aria-controls="panel-peringatan"
              className="relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-ink hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky"
            >
              <Bell className="h-5 w-5" aria-hidden="true" />
              {jumlahBadge > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute top-0.5 right-0.5 min-w-4 rounded-full bg-danger px-1 text-center text-[10px] leading-4 font-bold text-white"
                >
                  {jumlahBadge > 9 ? '9+' : jumlahBadge}
                </span>
              )}
            </button>
            {lonceng.buka && (
              <div ref={lonceng.refPanel} id="panel-peringatan" className="panel-muncul absolute top-full right-0 z-40 mt-2">
                <PanelPeringatan onTutup={() => lonceng.tutup(true)} />
              </div>
            )}
          </div>

          <span
            className="ml-1 flex items-center gap-1.5 text-xs font-semibold text-muted"
            title={LABEL_KONEKSI[status]}
          >
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${WARNA_KONEKSI[status]}`}
            />
            <span className="hidden 2xl:inline">{LABEL_KONEKSI[status]}</span>
          </span>

          <div className="relative ml-1">
            <button
              ref={akun.refPemicu}
              type="button"
              onClick={akun.alihkan}
              aria-label="Menu akun"
              aria-haspopup="dialog"
              aria-expanded={akun.buka}
              aria-controls="panel-akun"
              className="flex h-10 cursor-pointer items-center gap-1 rounded-xl pl-1 hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky text-sm font-bold text-ink">
                W
              </span>
              <ChevronDown className="h-4 w-4 text-muted" aria-hidden="true" />
            </button>
            {akun.buka && (
              <div ref={akun.refPanel} id="panel-akun" className="panel-muncul absolute top-full right-0 z-40 mt-2">
                <PanelAkun onTutup={() => akun.tutup(true)} />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Pita koneksi: hanya muncul saat ada masalah */}
      {status !== 'terhubung' && (
        <p
          role="status"
          className={`border-t px-6 py-1.5 text-xs font-semibold ${
            status === 'terputus'
              ? 'border-danger/20 bg-danger/5 text-danger'
              : 'border-warn/30 bg-warn-soft text-ink'
          }`}
        >
          {status === 'terputus'
            ? 'Tidak ada koneksi. Transaksi belum tersimpan sampai tersambung kembali.'
            : 'Koneksi bermasalah. Data mungkin belum terbaru; transaksi bisa gagal tersimpan. Coba muat ulang.'}
        </p>
      )}

      {cariBuka && <PencarianGlobal varian="laptop" onTutup={() => tutupCari(true)} />}
    </header>
  )
}
