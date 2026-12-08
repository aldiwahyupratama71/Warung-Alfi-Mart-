import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Archive } from 'lucide-react'
import { arsipkanProduk, type TipeKerugian } from '../lib/products'
import { formatRupiah, formatStok } from '../lib/format'

type TargetProduk = {
  id: string
  nama: string
  stok: number
  satuan: string
  harga_modal: number
}

type Props = {
  produk: TargetProduk
  onTutup: () => void
  onSukses?: (pesan: string) => void
}

const PILIHAN_TIPE: { nilai: TipeKerugian; label: string }[] = [
  { nilai: 'rusak', label: 'Rusak' },
  { nilai: 'kedaluwarsa', label: 'Kedaluwarsa' },
  { nilai: 'hilang', label: 'Hilang' },
]

/**
 * Dialog konfirmasi arsipkan produk.
 * Jika stok > 0, memberi pilihan: catat sisa stok sebagai kerugian atau biarkan.
 */
export default function ArsipProdukModal({ produk, onTutup, onSukses }: Props) {
  const qc = useQueryClient()
  const adaStok = produk.stok > 0
  const [catatKerugian, setCatatKerugian] = useState(false)
  const [tipe, setTipe] = useState<TipeKerugian>('rusak')
  const [error, setError] = useState<string | null>(null)

  const mutArsip = useMutation({
    mutationFn: () => arsipkanProduk(produk.id, adaStok && catatKerugian, tipe),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['produk'] })
      qc.invalidateQueries({ queryKey: ['barang-tidak-laku'] })
      qc.invalidateQueries({ queryKey: ['stok-histori'] })
      qc.invalidateQueries({ queryKey: ['laporan'] })
      onSukses?.(`"${produk.nama}" berhasil diarsipkan.`)
      onTutup()
    },
    onError: (e: Error) => setError(e.message),
  })

  return (
    <div className="animasi-latar fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="my-auto w-full max-w-md rounded-3xl bg-white p-5 shadow-xl">
        <div className="flex items-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-soft text-navy">
            <Archive size={20} strokeWidth={2} />
          </span>
          <div>
            <h3 className="text-lg font-bold text-ink">Arsipkan Produk</h3>
            <p className="text-xs text-muted">{produk.nama}</p>
          </div>
        </div>

        <p className="mt-3 text-sm text-ink">
          Produk arsip tidak muncul di Kasir, pencarian, maupun saran Daftar Belanja, tetapi tetap
          ada di riwayat dan laporan lama.
        </p>

        {adaStok && (
          <div className="mt-4 space-y-2 rounded-2xl border border-line bg-surface p-3.5">
            <p className="text-xs font-semibold text-ink">
              Masih ada sisa stok {formatStok(produk.stok)} {produk.satuan} (nilai modal{' '}
              {formatRupiah(Math.round(produk.stok * produk.harga_modal))}). Pilih perlakuan sisa stok:
            </p>

            <label className="flex cursor-pointer items-start gap-2 rounded-xl bg-white p-2.5 border border-line">
              <input
                type="radio"
                name="perlakuan-stok"
                checked={!catatKerugian}
                onChange={() => setCatatKerugian(false)}
                className="mt-0.5 accent-navy"
              />
              <span className="text-sm text-ink">
                <strong className="block">Biarkan sisa stok</strong>
                <span className="text-xs text-muted">
                  Hanya arsipkan produk tanpa mencatat kerugian.
                </span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-2 rounded-xl bg-white p-2.5 border border-line">
              <input
                type="radio"
                name="perlakuan-stok"
                checked={catatKerugian}
                onChange={() => setCatatKerugian(true)}
                className="mt-0.5 accent-navy"
              />
              <span className="text-sm text-ink">
                <strong className="block">Catat sisa stok sebagai kerugian</strong>
                <span className="text-xs text-muted">
                  Sisa stok dikurangi menjadi 0 dan masuk catatan kerugian.
                </span>
              </span>
            </label>

            {catatKerugian && (
              <div className="pt-1">
                <span className="block text-xs font-medium text-ink">Jenis kerugian</span>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  {PILIHAN_TIPE.map((p) => (
                    <button
                      key={p.nilai}
                      type="button"
                      onClick={() => setTipe(p.nilai)}
                      className={`min-h-10 rounded-xl border text-xs font-semibold ${
                        tipe === p.nilai
                          ? 'border-sky bg-sky text-ink'
                          : 'border-line bg-white text-muted'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {error && <p className="mt-3 rounded-xl bg-red-50 p-2 text-xs text-danger">{error}</p>}

        <div className="mt-5 flex gap-2">
          <button type="button" onClick={onTutup} className="btn-sekunder flex-1">
            Batal
          </button>
          <button
            type="button"
            disabled={mutArsip.isPending}
            onClick={() => mutArsip.mutate()}
            className="btn-utama flex-1"
          >
            {mutArsip.isPending ? 'Mengarsipkan…' : 'Ya, Arsipkan'}
          </button>
        </div>
      </div>
    </div>
  )
}
