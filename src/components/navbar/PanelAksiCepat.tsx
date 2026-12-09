import { useNavigate } from 'react-router-dom'
import { PackagePlus, Receipt, Smartphone, Wallet } from 'lucide-react'
import type { IkonNav } from '../../config/nav'

type Props = {
  onTutup: () => void
  /** Di halaman Kasir, "Transaksi baru" tidak perlu ditampilkan */
  diKasir: boolean
}

type ItemAksi = {
  id: string
  label: string
  ket: string
  ikon: IkonNav
  ke: string
}

/** Menu "Aksi cepat": jalan pintas ke form yang sudah ada. */
export default function PanelAksiCepat({ onTutup, diKasir }: Props) {
  const navigate = useNavigate()

  const item: ItemAksi[] = [
    ...(diKasir
      ? []
      : [
          {
            id: 'transaksi',
            label: 'Transaksi baru',
            ket: 'Buka layar Kasir',
            ikon: Receipt,
            ke: '/kasir',
          },
        ]),
    {
      id: 'layanan',
      label: 'Layanan (pulsa/token/DANA)',
      ket: 'Jual layanan di Kasir',
      ikon: Smartphone,
      ke: '/kasir?layanan=1',
    },
    {
      id: 'barang-masuk',
      label: 'Barang masuk',
      ket: 'Catat kulakan di Stok',
      ikon: PackagePlus,
      ke: '/stok?barang_masuk=1',
    },
    {
      id: 'pengeluaran',
      label: 'Catat pengeluaran',
      ket: 'Tambah pengeluaran warung',
      ikon: Wallet,
      ke: '/pengeluaran?tambah=1',
    },
  ]

  return (
    <div className="w-72 overflow-hidden rounded-2xl border border-line bg-white shadow-xl">
      <p className="border-b border-line px-4 py-3 text-sm font-bold text-ink">Aksi cepat</p>
      <div className="p-1">
        {item.map((m) => {
          const Ikon = m.ikon
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                onTutup()
                navigate(m.ke)
              }}
              className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-soft text-navy">
                <Ikon className="h-4 w-4" aria-hidden={true} />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-ink">{m.label}</span>
                <span className="block truncate text-xs text-muted">{m.ket}</span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
