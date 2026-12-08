import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Archive, CalendarClock, Info } from 'lucide-react'
import { ambilBarangTidakLaku, type BarangTidakLaku } from '../lib/products'
import { formatRupiah, formatStok } from '../lib/format'
import ArsipProdukModal from '../components/ArsipProdukModal'

function formatTanggal(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso))
}

const PILIHAN_PERIODE: (30 | 60 | 90)[] = [30, 60, 90]

export default function BarangTidakLakuPage() {
  const [periode, setPeriode] = useState<30 | 60 | 90>(30)
  const [targetArsip, setTargetArsip] = useState<BarangTidakLaku | null>(null)
  const [pesanSukses, setPesanSukses] = useState<string | null>(null)

  const qDaftar = useQuery({
    queryKey: ['barang-tidak-laku', periode],
    queryFn: () => ambilBarangTidakLaku(periode),
  })

  const daftar = qDaftar.data ?? []

  const totalModalTertahan = useMemo(
    () => daftar.reduce((acc, item) => acc + item.nilai_modal, 0),
    [daftar],
  )

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-ink">Barang Tidak Laku</h1>
          <p className="text-xs text-muted">
            Produk aktif yang tidak terjual selama {periode} hari terakhir, urut dari modal tertahan terbesar.
          </p>
        </div>

        {/* Pilihan Periode 30 / 60 / 90 hari */}
        <div className="flex gap-1.5 rounded-2xl border border-line bg-white p-1">
          {PILIHAN_PERIODE.map((h) => (
            <button
              key={h}
              type="button"
              onClick={() => setPeriode(h)}
              className={`min-h-10 rounded-xl px-3.5 text-sm font-semibold ${
                periode === h ? 'bg-sky text-ink' : 'text-muted hover:text-ink'
              }`}
            >
              {h} hari
            </button>
          ))}
        </div>
      </div>

      {/* Catatan barang musiman */}
      <div className="flex items-start gap-3 rounded-2xl border border-sky/40 bg-sky-soft p-3.5 text-sm text-ink">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-navy" aria-hidden="true" />
        <p className="text-xs leading-relaxed">
          <strong>Catatan:</strong> Barang musiman (misalnya bahan kue lebaran, perlengkapan sekolah,
          atau jas hujan) bisa terlihat tidak laku di luar musimnya. Pertimbangkan musim sebelum
          mengarsipkan.
        </p>
      </div>

      {pesanSukses && (
        <div className="animasi-muncul rounded-2xl border border-ok/30 bg-green-50 p-3 text-sm font-medium text-ok">
          {pesanSukses}
        </div>
      )}

      {/* Ringkasan */}
      <div className="grid grid-cols-2 gap-3">
        <div className="kartu">
          <p className="text-xs text-muted">Jumlah barang</p>
          <p className="mt-1 text-xl font-bold text-ink">{daftar.length} produk</p>
        </div>
        <div className="kartu">
          <p className="text-xs text-muted">Modal tertahan</p>
          <p className="mt-1 text-xl font-bold text-navy">{formatRupiah(totalModalTertahan)}</p>
        </div>
      </div>

      {/* Status muat / error */}
      {qDaftar.isPending && <p className="text-sm text-muted">Memuat data barang tidak laku…</p>}
      {qDaftar.isError && (
        <div className="rounded-2xl bg-red-50 p-4 text-sm text-danger">
          Gagal memuat: {qDaftar.error.message}
        </div>
      )}

      {/* Daftar */}
      {!qDaftar.isPending && !qDaftar.isError && (
        <div className="space-y-2.5">
          {daftar.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-white p-8 text-center text-sm text-muted">
              Tidak ada barang yang mandek selama {periode} hari terakhir.
            </div>
          ) : (
            daftar.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-surface px-2 py-0.5 text-xs font-medium text-muted">
                      {item.kategori ?? 'Tanpa jenis'}
                    </span>
                    <h2 className="text-base font-bold text-ink">{item.nama}</h2>
                  </div>

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                    <span>
                      Stok:{' '}
                      <strong className="text-ink">
                        {formatStok(item.stok)} {item.satuan}
                      </strong>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                      Terakhir terjual:{' '}
                      <strong className="text-ink">
                        {item.terakhir_terjual
                          ? formatTanggal(item.terakhir_terjual)
                          : 'Belum pernah terjual'}
                      </strong>
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-line pt-3 sm:border-t-0 sm:pt-0">
                  <div className="text-left sm:text-right">
                    <p className="text-xs text-muted">Modal tertahan</p>
                    <p className="text-base font-bold text-navy">{formatRupiah(item.nilai_modal)}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setPesanSukses(null)
                      setTargetArsip(item)
                    }}
                    className="btn-sekunder inline-flex items-center gap-1.5 border-red-200 text-danger hover:bg-red-50"
                  >
                    <Archive className="h-4 w-4" aria-hidden="true" />
                    <span>Arsipkan</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {targetArsip && (
        <ArsipProdukModal
          produk={targetArsip}
          onTutup={() => setTargetArsip(null)}
          onSukses={(pesan) => setPesanSukses(pesan)}
        />
      )}
    </div>
  )
}
