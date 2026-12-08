import { useEffect, useId, useRef, useState } from 'react'
import { BarChart3 } from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  LABEL_TINGKAT,
  WARNA_BATANG,
  rupiahRingkas,
  tingkatBatang,
  type TitikHarian,
} from '@/lib/grafik'
import { formatRupiah } from '@/lib/format'
import {
  AnimatedCard,
  CardBody,
  CardDescription,
  CardTitle,
  CardVisual,
} from '@/components/ui/animated-card'

type Mode = 'omzet' | 'laba'

type Props = {
  data: TitikHarian[]
  /** Tampilkan tombol "Lihat Laporan" di bagian bawah kartu */
  tautanLaporan?: boolean
}

/**
 * Latar grid halus + cahaya lembut biru langit (#38BDF8) ala Badtz UI.
 * Menguat tipis saat kursor diarahkan ke kartu (300 ms).
 */
function LatarVisualGrafik() {
  const gradId = useId()
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-t-2xl">
      {/* Cahaya lembut biru langit di tengah visual */}
      <svg
        className="h-full w-full opacity-60 transition-opacity duration-300 group-hover/animated-card:opacity-100"
        viewBox="0 0 600 260"
        preserveAspectRatio="none"
        fill="none"
      >
        <rect width="600" height="260" fill={`url(#${gradId})`} />
        <defs>
          <radialGradient
            id={gradId}
            cx="0"
            cy="0"
            r="1"
            gradientUnits="userSpaceOnUse"
            gradientTransform="translate(300 130) rotate(90) scale(130 280)"
          >
            <stop stopColor="#38BDF8" stopOpacity="0.18" />
            <stop offset="0.45" stopColor="#38BDF8" stopOpacity="0.08" />
            <stop offset="1" stopColor="#38BDF8" stopOpacity="0" />
          </radialGradient>
        </defs>
      </svg>

      {/* Grid halus 20x20 px dengan radial mask */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#0b0b0c0d_1px,transparent_1px),linear-gradient(to_bottom,#0b0b0c0d_1px,transparent_1px)] bg-[size:20px_20px] opacity-65 transition-opacity duration-300 [mask-image:radial-gradient(ellipse_70%_70%_at_50%_50%,#000_55%,transparent_100%)] group-hover/animated-card:opacity-100" />
    </div>
  )
}

/**
 * Komponen visual batang 7 hari asli di dalam CardVisual.
 * Mendukung hover (laptop) & ketuk (HP) tanpa menyembunyikan angka utama.
 */
function VisualOmzetHarian({
  data,
  mode,
  setMode,
}: {
  data: TitikHarian[]
  mode: Mode
  setMode: (m: Mode) => void
}) {
  const [aktifIndex, setAktifIndex] = useState<number | null>(null)
  const areaRef = useRef<HTMLDivElement>(null)

  const nilai = data.map((d) => (mode === 'omzet' ? d.omzet : d.laba))
  const maks = Math.max(1, ...nilai)
  const rataRata = nilai.length > 0 ? nilai.reduce((a, b) => a + b, 0) / nilai.length : 0

  // Sisakan ruang di atas batang untuk angka dan tooltip
  const tinggiBatang = (n: number) => (n <= 0 ? 0 : Math.max(6, Math.round((n / maks) * 76)))

  // Tutup tooltip di HP saat pengguna mengetuk di luar area batang
  useEffect(() => {
    if (aktifIndex === null) return
    function tutupJikaLuar(e: PointerEvent) {
      if (areaRef.current && !areaRef.current.contains(e.target as Node)) {
        setAktifIndex(null)
      }
    }
    document.addEventListener('pointerdown', tutupJikaLuar)
    return () => document.removeEventListener('pointerdown', tutupJikaLuar)
  }, [aktifIndex])

  return (
    <div ref={areaRef} className="relative flex h-full w-full flex-col justify-between p-4 sm:p-5">
      <LatarVisualGrafik />

      {/* Baris kontrol atas: legenda + tombol pilih Omzet/Laba */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
        {/* Legenda teks — warna bukan satu-satunya penanda */}
        <ul className="flex items-center gap-3 text-[11px] font-medium text-muted">
          {(['rendah', 'sedang', 'tinggi'] as const).map((t) => (
            <li key={t} className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="inline-block h-2.5 w-2.5 rounded-[3px]"
                style={{ background: WARNA_BATANG[t] }}
              />
              {LABEL_TINGKAT[t]}
            </li>
          ))}
        </ul>

        <div
          role="group"
          aria-label="Pilih jenis grafik"
          className="flex items-center gap-1 rounded-full border border-line bg-white/90 p-1 backdrop-blur-xs"
        >
          {(['omzet', 'laba'] as Mode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              aria-pressed={mode === m}
              className={`min-h-11 rounded-full px-3.5 text-xs font-bold capitalize transition-colors duration-200 ${
                mode === m ? 'bg-sky text-ink shadow-xs' : 'text-muted hover:text-ink'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Area batang 7 hari */}
      <div className="relative z-10 mt-6 flex h-44 items-end gap-1.5 sm:gap-3.5">
        {data.map((d, i) => {
          const n = nilai[i]
          const tingkat = tingkatBatang(n, rataRata)
          const terbuka = aktifIndex === i

          // Posisi horizontal tooltip agar tidak terpotong di tepi kiri/kanan HP
          const posisiTooltip =
            i === 0
              ? 'left-0'
              : i === data.length - 1
                ? 'right-0'
                : 'left-1/2 -translate-x-1/2'

          return (
            <div key={d.tanggal} className="relative flex h-full flex-1 flex-col justify-end">
              {/* Garis penanda hari ini */}
              {d.hariIni && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-ink"
                />
              )}

              {/* Tooltip detail saat hover (laptop) atau ketuk (HP) */}
              {terbuka && (
                <div
                  role="tooltip"
                  className={`animasi-muncul pointer-events-none absolute -top-2 z-30 w-max max-w-[175px] rounded-xl border border-line bg-ink px-2.5 py-2 text-[11px] leading-snug text-white shadow-md ${posisiTooltip}`}
                >
                  <p className="font-bold">
                    {d.label} ({d.tanggal.slice(8, 10)}/{d.tanggal.slice(5, 7)})
                  </p>
                  <p className="mt-0.5 text-white/90">Omzet: {formatRupiah(d.omzet)}</p>
                  <p className="text-sky">Laba: {formatRupiah(d.laba)}</p>
                </div>
              )}

              {/* Tombol interaktif penuh satu kolom (min-h-11 untuk sentuh HP) */}
              <button
                type="button"
                onMouseEnter={() => setAktifIndex(i)}
                onMouseLeave={() => setAktifIndex((cur) => (cur === i ? null : cur))}
                onFocus={() => setAktifIndex(i)}
                onBlur={() => setAktifIndex((cur) => (cur === i ? null : cur))}
                onClick={() => setAktifIndex((cur) => (cur === i ? null : i))}
                aria-expanded={terbuka}
                aria-label={`${d.label}: ${mode === 'omzet' ? 'Omzet' : 'Laba'} ${formatRupiah(n)} (${LABEL_TINGKAT[tingkat]}). Omzet ${formatRupiah(d.omzet)}, Laba ${formatRupiah(d.laba)}.`}
                className="group/batang relative z-10 flex h-full min-h-11 w-full cursor-pointer flex-col justify-end rounded-t-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky"
              >
                <span
                  className={`mb-1 block w-full text-center text-[10px] font-bold sm:text-[11px] ${
                    d.hariIni ? 'text-ink' : 'text-ink/80'
                  }`}
                >
                  {rupiahRingkas(n)}
                </span>

                <span
                  className="batang-tumbuh block w-full rounded-t-[4px] transition-[height,filter,transform] duration-300 group-hover/batang:brightness-95"
                  style={{
                    height: `${tinggiBatang(n)}%`,
                    background: WARNA_BATANG[tingkat],
                    animationDelay: `${i * 45}ms`,
                  }}
                />
              </button>
            </div>
          )
        })}
      </div>

      {/* Label hari di bawah batang */}
      <div className="relative z-10 mt-2 flex gap-1.5 border-t border-line pt-2 sm:gap-3.5">
        {data.map((d) => (
          <p
            key={d.tanggal}
            className={`flex-1 text-center text-[11px] sm:text-xs ${
              d.hariIni ? 'font-bold text-ink' : 'text-muted'
            }`}
          >
            {d.label}
          </p>
        ))}
      </div>
    </div>
  )
}

/**
 * Kartu grafik Omzet / Laba 7 hari dengan kerangka Badtz UI Animated Card 1.
 * Warna batang dibandingkan rata-rata periode (lihat AMBANG_RENDAH/TINGGI di lib/grafik.ts).
 */
export default function GrafikBatang({ data, tautanLaporan = false }: Props) {
  const [mode, setMode] = useState<Mode>('omzet')

  const nilai = data.map((d) => (mode === 'omzet' ? d.omzet : d.laba))
  const total = nilai.reduce((a, b) => a + b, 0)
  const rataRata = nilai.length > 0 ? total / nilai.length : 0

  // Hitung hari tertinggi & terendah untuk CardDescription
  let idxMaks = 0
  let idxMin = 0
  for (let i = 1; i < nilai.length; i++) {
    if (nilai[i] > nilai[idxMaks]) idxMaks = i
    if (nilai[i] < nilai[idxMin]) idxMin = i
  }

  const adaData = data.length > 0 && nilai.some((n) => n !== 0)
  const ringkasanTeks =
    data.length === 0
      ? 'Belum ada data 7 hari terakhir.'
      : !adaData
        ? `Belum ada penjualan — rata-rata Rp 0, tertinggi — Rp 0, terendah — Rp 0`
        : `Rata-rata ${formatRupiah(rataRata)}, tertinggi ${data[idxMaks].label} ${formatRupiah(nilai[idxMaks])}, terendah ${data[idxMin].label} ${formatRupiah(nilai[idxMin])}`

  return (
    <AnimatedCard className="w-full overflow-visible rounded-2xl border-line bg-white shadow-none dark:border-line dark:bg-white">
      <CardVisual className="h-auto w-full overflow-visible">
        <VisualOmzetHarian data={data} mode={mode} setMode={setMode} />
      </CardVisual>

      <CardBody className="border-line p-4 sm:p-5 dark:border-line">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <CardTitle id="card-title" className="text-base font-bold text-ink dark:text-ink">
              {mode === 'omzet' ? 'Omzet 7 hari' : 'Laba 7 hari'}
            </CardTitle>
            <CardDescription
              id="card-description"
              className="text-xs leading-relaxed text-muted dark:text-muted"
            >
              {ringkasanTeks}
            </CardDescription>
          </div>

          {tautanLaporan && (
            <Link
              to="/laporan"
              className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-ink px-3.5 text-xs font-bold text-white hover:opacity-90"
            >
              <BarChart3 className="h-4 w-4" aria-hidden="true" />
              Lihat Laporan
            </Link>
          )}
        </div>

        {/* Tabel tersembunyi untuk pembaca layar (aksesibilitas non-visual) */}
        <table className="sr-only">
          <caption>Ringkasan {mode === 'omzet' ? 'omzet' : 'laba'} 7 hari terakhir</caption>
          <thead>
            <tr>
              <th>Hari</th>
              <th>Omzet</th>
              <th>Laba</th>
              <th>Kategori</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d, i) => (
              <tr key={d.tanggal}>
                <td>{d.label}</td>
                <td>{formatRupiah(d.omzet)}</td>
                <td>{formatRupiah(d.laba)}</td>
                <td>{LABEL_TINGKAT[tingkatBatang(nilai[i], rataRata)]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardBody>
    </AnimatedCard>
  )
}
