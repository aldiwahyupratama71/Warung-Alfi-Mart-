import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight } from 'lucide-react'
import { GRUP_LAINNYA, type SumberBadge } from '../config/nav'
import { ambilProduk } from '../lib/products'

export default function HalamanLainnya() {
  const qProduk = useQuery({ queryKey: ['produk'], queryFn: ambilProduk })
  const jumlahMenipis = (qProduk.data ?? []).filter(
    (p) => p.aktif && p.stok <= p.stok_minimum,
  ).length

  const nilaiBadge: Record<SumberBadge, number> = {
    stokMenipis: jumlahMenipis,
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold">Menu Lainnya</h1>
        <p className="text-xs text-muted">Semua halaman di luar menu utama.</p>
      </div>

      {GRUP_LAINNYA.map((grup) => (
        <section key={grup.id} aria-labelledby={`lainnya-grup-${grup.id}`} className="space-y-2.5">
          <h2
            id={`lainnya-grup-${grup.id}`}
            className="text-xs font-semibold tracking-wider text-muted uppercase"
          >
            {grup.judul}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {grup.items.map(({ ke, label, ket, ikon: Ikon, sumberBadge }) => {
              const jumlah = sumberBadge ? nilaiBadge[sumberBadge] : 0
              return (
                <Link
                  key={ke}
                  to={ke}
                  className="flex min-h-16 items-center gap-3 rounded-2xl border border-line bg-white p-4 hover:border-sky focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-soft text-navy">
                    <Ikon className="h-5 w-5" aria-hidden={true} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-ink">{label}</span>
                    {ket && <span className="block text-xs text-muted">{ket}</span>}
                  </span>
                  {jumlah > 0 && (
                    <span
                      aria-label={`${jumlah} perlu diperhatikan`}
                      className="shrink-0 rounded-full bg-warn px-2 py-0.5 text-xs font-bold text-ink"
                    >
                      {jumlah}
                    </span>
                  )}
                  <ChevronRight className="h-5 w-5 shrink-0 text-muted" aria-hidden={true} />
                </Link>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
