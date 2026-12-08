import { useState } from 'react'
import { BarChart3 } from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  LABEL_TINGKAT,
  WARNA_BATANG,
  rupiahRingkas,
  tingkatBatang,
  type TitikHarian,
} from '../lib/grafik'
import { formatRupiah } from '../lib/format'

type Mode = 'omzet' | 'laba'

type Props = {
  data: TitikHarian[]
  /** Tampilkan tombol "Lihat Laporan" di kanan atas */
  tautanLaporan?: boolean
}

/**
 * Grafik batang omzet/laba per hari.
 * Warna batang dibandingkan rata-rata periode (lihat AMBANG_RENDAH/TINGGI).
 * Angka & legenda selalu ditampilkan supaya tidak bergantung pada warna saja.
 */
export default function GrafikBatang({ data, tautanLaporan = false }: Props) {
  const [mode, setMode] = useState<Mode>('omzet')

  const nilai = data.map((d) => (mode === 'omzet' ? d.omzet : d.laba))
  const maks = Math.max(1, ...nilai)
  const rataRata = nilai.length > 0 ? nilai.reduce((a, b) => a + b, 0) / nilai.length : 0
  // Sisakan ruang untuk label angka di atas batang
  const tinggiBatang = (n: number) => (n <= 0 ? 0 : Math.max(4, Math.round((n / maks) * 82)))

  return (
    <section className="kartu">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold leading-tight">
            {mode === 'omzet' ? 'Omzet' : 'Laba'}
            <br />
            7 hari
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Legenda teks — warna bukan satu-satunya penanda */}
          <ul className="flex items-center gap-3 text-[11px] text-muted">
            {(['rendah', 'sedang', 'tinggi'] as const).map((t) => (
              <li key={t} className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="inline-block h-2 w-2 rounded-[2px]"
                  style={{ background: WARNA_BATANG[t] }}
                />
                {LABEL_TINGKAT[t]}
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-1 rounded-full bg-surface p-1">
            {(['omzet', 'laba'] as Mode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                aria-pressed={mode === m}
                className={`min-h-11 rounded-full px-3 text-xs font-bold capitalize ${
                  mode === m ? 'bg-sky text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          {tautanLaporan && (
            <Link
              to="/laporan"
              className="flex min-h-11 items-center gap-1.5 rounded-lg bg-ink px-3 text-[11px] font-bold text-white"
            >
              <BarChart3 className="h-4 w-4" aria-hidden="true" />
              Lihat Laporan
            </Link>
          )}
        </div>
      </div>

      {/* Area grafik */}
      <div className="mt-6 flex h-56 items-end gap-2 sm:gap-4">
        {data.map((d, i) => {
          const n = nilai[i]
          const tingkat = tingkatBatang(n, rataRata)
          return (
            <div key={d.tanggal} className="relative flex h-full flex-1 flex-col justify-end">
              {/* Garis penanda hari ini */}
              {d.hariIni && (
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-ink"
                />
              )}

              <p
                className={`relative z-10 mb-1 text-center text-[11px] font-bold ${d.hariIni ? 'text-ink' : 'text-ink/80'}`}
              >
                {rupiahRingkas(n)}
              </p>

              <div
                role="img"
                aria-label={`${d.label}: ${formatRupiah(n)} (${LABEL_TINGKAT[tingkat]})`}
                className="batang-tumbuh relative z-10 w-full rounded-t-[3px]"
                style={{ height: `${tinggiBatang(n)}%`, background: WARNA_BATANG[tingkat] }}
              />
            </div>
          )
        })}
      </div>

      {/* Label tanggal */}
      <div className="mt-2 flex gap-2 border-t border-line pt-2 sm:gap-4">
        {data.map((d) => (
          <p
            key={d.tanggal}
            className={`flex-1 text-center text-xs ${d.hariIni ? 'font-bold text-ink' : 'text-muted'}`}
          >
            {d.label}
          </p>
        ))}
      </div>

      <p className="mt-4 text-xs text-muted">
        Warna dibandingkan rata-rata 7 hari: <span className="font-semibold text-ink">{formatRupiah(rataRata)}</span>.
        Merah di bawah 80%, kuning 80–110%, hijau di atas 110%.
      </p>
    </section>
  )
}
