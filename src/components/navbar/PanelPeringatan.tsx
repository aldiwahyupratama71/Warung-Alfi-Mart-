import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, ChevronRight } from 'lucide-react'
import { usePeringatan } from '../../lib/peringatan'

type Props = {
  onTutup: () => void
}

/** Panel lonceng: ringkasan peringatan dari data yang sudah ada. */
export default function PanelPeringatan({ onTutup }: Props) {
  const { status, baris } = usePeringatan()

  return (
    <div className="w-[min(92vw,22rem)] overflow-hidden rounded-2xl border border-line bg-white shadow-xl">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <p className="text-sm font-bold text-ink">Peringatan</p>
        {status === 'siap' && baris.length > 0 && (
          <span className="rounded-full bg-warn px-2 py-0.5 text-[11px] font-bold text-ink">
            {baris.length}
          </span>
        )}
      </div>

      {status === 'memuat' && (
        <p className="px-4 py-4 text-sm text-muted">Memuat peringatan…</p>
      )}

      {status === 'gagal' && (
        <div className="flex gap-2 px-4 py-4 text-sm text-danger">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>Peringatan gagal dimuat. Periksa koneksi lalu buka lagi.</p>
        </div>
      )}

      {status === 'siap' && baris.length === 0 && (
        <div className="flex gap-2 px-4 py-5 text-sm text-ink">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ok" aria-hidden="true" />
          <p>Semua aman.</p>
        </div>
      )}

      {baris.length > 0 && (
        <ul className="divide-y divide-line">
          {baris.map((b) => {
            const Ikon = b.ikon
            return (
              <li key={b.id}>
                <Link
                  to={b.ke}
                  onClick={onTutup}
                  className="flex min-h-14 items-center gap-3 px-4 py-2.5 hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-soft text-navy">
                    <Ikon className="h-4 w-4" aria-hidden={true} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-ink">{b.judul}</span>
                    <span className="block truncate text-xs text-muted">{b.ket}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                </Link>
              </li>
            )
          })}
        </ul>
      )}

      {status === 'sebagian' && (
        <p className="border-t border-line px-4 py-2 text-[11px] text-muted">
          Sebagian data gagal dimuat, jadi daftar ini mungkin belum lengkap.
        </p>
      )}
    </div>
  )
}
