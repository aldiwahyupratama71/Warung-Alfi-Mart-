import type { LucideIcon } from 'lucide-react'

type Props = {
  label: string
  nilai: string
  sub?: string
  ikon: LucideIcon
  /** 'peringatan' memberi latar kuning lembut (khusus stok menipis/kasbon) */
  aksen?: 'biasa' | 'peringatan'
}

/** Kartu angka ringkas untuk Beranda. Ikon selalu berpasangan dengan label teks. */
export default function KartuStatistik({ label, nilai, sub, ikon: Ikon, aksen = 'biasa' }: Props) {
  return (
    <section
      className={`rounded-2xl border p-4 ${
        aksen === 'peringatan' ? 'border-warn/40 bg-warn-soft' : 'border-line bg-white'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-muted">{label}</p>
        <Ikon className="h-4 w-4 shrink-0 text-navy" aria-hidden="true" />
      </div>
      <p className="mt-2 text-lg font-bold leading-tight tracking-tight sm:text-xl">{nilai}</p>
      {sub && <p className="mt-1 text-[11px] text-muted">{sub}</p>}
    </section>
  )
}
