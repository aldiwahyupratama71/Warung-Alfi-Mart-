import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { formatRupiah, formatStok } from '../lib/format'
import { ambilProduk, type Produk } from '../lib/products'
import { ambilRiwayatLoss, catatBarangRusakHilang } from '../lib/loss'
import ProductSearch from '../components/ProductSearch'

export default function HalamanBarangRusak() {
  const qc = useQueryClient()
  const [tab, setTab] = useState<'catat' | 'riwayat'>('catat')

  // Form state
  const [pilihProduk, setPilihProduk] = useState<Produk | null>(null)
  const [jumlah, setJumlah] = useState('')
  const [tipe, setTipe] = useState<'rusak' | 'hilang' | 'kedaluwarsa'>('rusak')
  const [catatan, setCatatan] = useState('')
  const [errorForm, setErrorForm] = useState<string | null>(null)
  const [konfirmasiMinus, setKonfirmasiMinus] = useState<string | null>(null)
  const [suksesMsg, setSuksesMsg] = useState<string | null>(null)

  const qProduk = useQuery({ queryKey: ['produk'], queryFn: ambilProduk })
  const qLoss = useQuery({ queryKey: ['riwayat-loss'], queryFn: ambilRiwayatLoss })

  const produkList = qProduk.data ?? []
  const lossList = qLoss.data ?? []

  // Total kerugian di riwayat
  const totalKerugian = useMemo(() => {
    return lossList.reduce((sum, item) => {
      const modal = item.harga_modal ?? item.products?.harga_modal ?? 0
      const jml = Math.abs(item.jumlah)
      return sum + modal * jml
    }, 0)
  }, [lossList])

  const mutCatat = useMutation({
    mutationFn: async (izinkanMinus: boolean) => {
      if (!pilihProduk) throw new Error('Pilih produk terlebih dahulu.')
      const j = parseFloat(jumlah)
      if (isNaN(j) || j <= 0) throw new Error('Jumlah harus lebih besar dari 0.')
      await catatBarangRusakHilang(pilihProduk.id, j, tipe, catatan.trim() || undefined, izinkanMinus)
    },
    onSuccess: () => {
      setSuksesMsg('Berhasil mencatat kerugian barang.')
      setJumlah('')
      setCatatan('')
      setPilihProduk(null)
      setKonfirmasiMinus(null)
      setErrorForm(null)
      qc.invalidateQueries({ queryKey: ['produk'] })
      qc.invalidateQueries({ queryKey: ['riwayat-loss'] })
      qc.invalidateQueries({ queryKey: ['riwayat-stok'] })
      qc.invalidateQueries({ queryKey: ['laporan'] })
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : 'Gagal mencatat barang.'
      if (msg.toLowerCase().includes('stok') && msg.toLowerCase().includes('tidak cukup')) {
        setKonfirmasiMinus(msg)
      } else {
        setErrorForm(msg)
      }
    },
  })

  function formatWaktu(iso: string) {
    try {
      return new Date(iso).toLocaleString('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    } catch {
      return iso
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-neutral-900">Barang Rusak / Hilang / Kedaluwarsa</h2>
          <p className="text-xs text-neutral-500">Catat penyusutan stok dan hitung nilai kerugian modal.</p>
        </div>

        <div className="flex rounded-xl bg-neutral-200 p-1">
          <button
            type="button"
            onClick={() => setTab('catat')}
            className={`min-h-10 rounded-lg px-4 text-xs font-semibold ${
              tab === 'catat' ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-600'
            }`}
          >
            Catat Kejadian
          </button>
          <button
            type="button"
            onClick={() => setTab('riwayat')}
            className={`min-h-10 rounded-lg px-4 text-xs font-semibold ${
              tab === 'riwayat' ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-600'
            }`}
          >
            Riwayat & Kerugian
          </button>
        </div>
      </div>

      {tab === 'catat' && (
        <div className="mx-auto max-w-xl rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs">
          <h3 className="text-base font-bold text-neutral-900">Form Catat Barang Penyusutan</h3>
          <p className="mt-0.5 text-xs text-neutral-500">Stok akan dikurangi dan dihitung sebagai kerugian modal.</p>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              setErrorForm(null)
              setSuksesMsg(null)
              mutCatat.mutate(false)
            }}
            className="mt-4 space-y-4"
          >
            <div>
              <span className="mb-1 block text-sm font-medium text-neutral-700">Pilih Barang *</span>
              {pilihProduk ? (
                <div className="flex items-center justify-between rounded-xl border border-brand-300 bg-brand-50/50 p-3">
                  <div>
                    <p className="font-bold text-neutral-900">{pilihProduk.nama}</p>
                    <p className="text-xs text-neutral-600">
                      Sisa stok: <span className="font-semibold">{formatStok(pilihProduk.stok)} {pilihProduk.satuan}</span> • Modal: {formatRupiah(pilihProduk.harga_modal)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPilihProduk(null)}
                    className="text-xs font-semibold text-brand-700 hover:underline"
                  >
                    Ganti
                  </button>
                </div>
              ) : (
                <ProductSearch
                  produkList={produkList}
                  onPilih={(p) => setPilihProduk(p)}
                  placeholder="Ketik nama barang yang rusak/hilang..."
                />
              )}
            </div>

            <label className="block">
              <span className="text-sm font-medium text-neutral-700">Jenis Kerugian *</span>
              <select
                value={tipe}
                onChange={(e) => setTipe(e.target.value as any)}
                className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-base outline-none focus:border-brand-600"
              >
                <option value="rusak">Rusak (Pecah/Sobek/Bocor)</option>
                <option value="hilang">Hilang (Selisih/Pencurian)</option>
                <option value="kedaluwarsa">Kedaluwarsa (Expired)</option>
              </select>
            </label>

            <label className="block">
              <span className="text-sm font-medium text-neutral-700">
                Jumlah ({pilihProduk?.satuan ?? 'satuan'}) *
              </span>
              <input
                type="number"
                step="0.001"
                min="0.001"
                required
                value={jumlah}
                onChange={(e) => setJumlah(e.target.value)}
                placeholder="Misal: 1"
                className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 px-3 text-base outline-none focus:border-brand-600"
              />
            </label>

            <label className="block">
              <span className="text-sm font-medium text-neutral-700">Catatan / Keterangan</span>
              <input
                type="text"
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Misal: Kemasan botol pecah saat ditata"
                className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 px-3 text-base outline-none focus:border-brand-600"
              />
            </label>

            {errorForm && (
              <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
                {errorForm}
              </p>
            )}

            {suksesMsg && (
              <p className="rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-800 font-medium">
                {suksesMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={!pilihProduk || mutCatat.isPending}
              className="min-h-12 w-full rounded-xl bg-brand-600 font-bold text-white shadow-sm hover:bg-brand-700 disabled:opacity-50"
            >
              {mutCatat.isPending ? 'Menyimpan…' : 'Catat & Kurangi Stok'}
            </button>
          </form>
        </div>
      )}

      {tab === 'riwayat' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-red-200 bg-red-50/50 p-4 shadow-xs">
            <p className="text-xs font-medium text-red-700">Total Nilai Kerugian (Modal Barang)</p>
            <p className="mt-1 text-2xl font-bold text-red-600">{formatRupiah(totalKerugian)}</p>
          </div>

          {qLoss.isPending && <p className="text-sm text-neutral-500">Memuat riwayat…</p>}
          {!qLoss.isPending && lossList.length === 0 && (
            <p className="rounded-2xl border border-dashed border-neutral-300 p-8 text-center text-sm text-neutral-500">
              Belum ada catatan barang rusak atau hilang.
            </p>
          )}

          {!qLoss.isPending && lossList.length > 0 && (
            <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-neutral-200 bg-neutral-50 text-xs font-semibold text-neutral-600">
                    <tr>
                      <th className="p-3">Waktu</th>
                      <th className="p-3">Barang</th>
                      <th className="p-3">Jenis</th>
                      <th className="p-3 text-right">Jumlah</th>
                      <th className="p-3 text-right">Kerugian (Modal)</th>
                      <th className="p-3">Catatan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {lossList.map((item) => {
                      const modal = item.harga_modal ?? item.products?.harga_modal ?? 0
                      const jml = Math.abs(item.jumlah)
                      const rugi = modal * jml
                      const warnaJenis =
                        item.tipe === 'rusak'
                          ? 'bg-amber-50 text-amber-800'
                          : item.tipe === 'hilang'
                            ? 'bg-red-50 text-red-700'
                            : 'bg-purple-50 text-purple-800'
                      return (
                        <tr key={item.id} className="hover:bg-neutral-50/50">
                          <td className="p-3 text-xs text-neutral-500">{formatWaktu(item.dibuat_pada)}</td>
                          <td className="p-3 font-medium text-neutral-900">
                            {item.products?.nama ?? 'Produk dihapus'}
                          </td>
                          <td className="p-3">
                            <span className={`inline-block rounded-lg px-2 py-0.5 text-xs font-bold uppercase ${warnaJenis}`}>
                              {item.tipe}
                            </span>
                          </td>
                          <td className="p-3 text-right font-semibold text-neutral-800">
                            {formatStok(jml)} {item.products?.satuan}
                          </td>
                          <td className="p-3 text-right font-bold text-red-600">{formatRupiah(rugi)}</td>
                          <td className="p-3 text-xs text-neutral-600">{item.catatan || '-'}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modal Konfirmasi Stok Minus */}
      {konfirmasiMinus && (
        <div className="animasi-latar fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5">
            <h3 className="text-lg font-bold text-red-700">Stok Tidak Cukup</h3>
            <p className="mt-2 text-sm text-neutral-700">{konfirmasiMinus}</p>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setKonfirmasiMinus(null)}
                className="min-h-11 flex-1 rounded-xl border border-neutral-300 font-medium text-neutral-700"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={mutCatat.isPending}
                onClick={() => mutCatat.mutate(true)}
                className="min-h-11 flex-1 rounded-xl bg-red-600 font-semibold text-white"
              >
                {mutCatat.isPending ? 'Menyimpan…' : 'Tetap Lanjut'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
