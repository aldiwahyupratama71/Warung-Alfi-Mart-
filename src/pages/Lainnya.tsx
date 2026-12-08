import { Link } from 'react-router-dom'

export default function HalamanLainnya() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-neutral-900">Menu Lainnya</h2>
        <p className="text-xs text-neutral-500">Pengaturan dan catatan operasional tambahan.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Link
          to="/lainnya/pengeluaran"
          className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs transition hover:border-brand-600"
        >
          <div>
            <p className="text-base font-bold text-neutral-900">Catatan Pengeluaran</p>
            <p className="mt-0.5 text-xs text-neutral-500">Listrik, sewa, kemasan, transport, dan biaya toko.</p>
          </div>
          <span className="text-lg font-bold text-brand-600">→</span>
        </Link>
      </div>
    </div>
  )
}
