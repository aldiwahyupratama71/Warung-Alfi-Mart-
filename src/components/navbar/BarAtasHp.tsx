import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Bell, ChevronDown, Search } from 'lucide-react'
import { judulHalaman } from '../../config/nav'
import { useKoneksi } from '../../lib/koneksi'
import { usePeringatan } from '../../lib/peringatan'
import { usePanelMelayang } from '../../lib/usePanelMelayang'
import { tanggalHariIni } from '../../lib/tanggal'
import PencarianGlobal from './PencarianGlobal'
import PanelPeringatan from './PanelPeringatan'
import PanelAkun from './PanelAkun'

/** Bar atas HP: tanggal + judul, pencarian, lonceng, avatar. */
export default function BarAtasHp() {
  const lokasi = useLocation()
  const diKasir = lokasi.pathname === '/kasir'
  const status = useKoneksi()
  const { jumlahBadge } = usePeringatan()

  const [cariBuka, setCariBuka] = useState(false)
  const lonceng = usePanelMelayang()
  const akun = usePanelMelayang()

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white md:hidden print:hidden">
      <div className="flex items-center gap-2 px-3 py-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[10px] font-medium tracking-wide text-muted">
            {tanggalHariIni()}
          </p>
          {/* Satu-satunya tingkat-1 di HP. h1 asli dipegang NavbarAtas (versi laptop)
              supaya dokumen tetap punya tepat satu <h1>. */}
          <p
            role="heading"
            aria-level={1}
            className="truncate text-base leading-tight font-bold text-ink"
          >
            {judulHalaman(lokasi.pathname)}
          </p>
        </div>

        {!diKasir && (
          <button
            type="button"
            onClick={() => setCariBuka(true)}
            aria-label="Cari barang"
            aria-haspopup="dialog"
            aria-expanded={cariBuka}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky"
          >
            <Search className="h-5 w-5" aria-hidden="true" />
          </button>
        )}

        <div className="relative shrink-0">
          <button
            ref={lonceng.refPemicu}
            type="button"
            onClick={lonceng.alihkan}
            aria-label={jumlahBadge > 0 ? `Peringatan (${jumlahBadge})` : 'Peringatan'}
            aria-haspopup="dialog"
            aria-expanded={lonceng.buka}
            aria-controls="panel-peringatan-hp"
            className="relative flex h-11 w-11 items-center justify-center rounded-xl text-ink hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky"
          >
            <Bell className="h-5 w-5" aria-hidden="true" />
            {jumlahBadge > 0 && (
              <span
                aria-hidden="true"
                className="absolute top-1 right-1 min-w-4 rounded-full bg-danger px-1 text-center text-[10px] leading-4 font-bold text-white"
              >
                {jumlahBadge > 9 ? '9+' : jumlahBadge}
              </span>
            )}
          </button>
          {lonceng.buka && (
            <div ref={lonceng.refPanel} id="panel-peringatan-hp" className="panel-muncul absolute top-full right-0 z-40 mt-2">
              <PanelPeringatan onTutup={() => lonceng.tutup(true)} />
            </div>
          )}
        </div>

        <div className="relative shrink-0">
          <button
            ref={akun.refPemicu}
            type="button"
            onClick={akun.alihkan}
            aria-label="Menu akun"
            aria-haspopup="dialog"
            aria-expanded={akun.buka}
            aria-controls="panel-akun-hp"
            className="flex h-11 items-center gap-0.5 rounded-xl pl-0.5 hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky text-sm font-bold text-ink">
              W
            </span>
            <ChevronDown className="h-4 w-4 text-muted" aria-hidden="true" />
          </button>
          {akun.buka && (
            <div ref={akun.refPanel} id="panel-akun-hp" className="panel-muncul absolute top-full right-0 z-40 mt-2">
              <PanelAkun onTutup={() => akun.tutup(true)} />
            </div>
          )}
        </div>
      </div>

      {status !== 'terhubung' && (
        <p
          role="status"
          className={`border-t px-3 py-1.5 text-[11px] font-semibold ${
            status === 'terputus' ? 'border-danger/20 bg-danger/5 text-danger' : 'border-warn/30 bg-warn-soft text-ink'
          }`}
        >
          {status === 'terputus'
            ? 'Tidak ada koneksi. Transaksi belum tersimpan sampai tersambung kembali.'
            : 'Koneksi bermasalah. Data mungkin belum terbaru; transaksi bisa gagal tersimpan.'}
        </p>
      )}

      {cariBuka && <PencarianGlobal varian="hp" onTutup={() => setCariBuka(false)} />}
    </header>
  )
}
