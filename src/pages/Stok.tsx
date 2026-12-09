import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { formatStok } from '../lib/format'
import { ambilProduk, type Produk } from '../lib/products'
import { ambilRiwayatStok, barangMasuk, koreksiStok } from '../lib/stock'
import ProductSearch from '../components/ProductSearch'

export default function HalamanStok() {
  const qc = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const [tab, setTab] = useState<'daftar' | 'riwayat'>('daftar')

  // Modal Barang Masuk
  const [masukBuka, setMasukBuka] = useState(false)
  const [pilihProdukMasuk, setPilihProdukMasuk] = useState<Produk | null>(null)
  const [jumlahMasuk, setJumlahMasuk] = useState('')
  const [hargaModalBaru, setHargaModalBaru] = useState('')
  const [catatanMasuk, setCatatanMasuk] = useState('')
  const [errorMasuk, setErrorMasuk] = useState<string | null>(null)

  // Modal Koreksi Stok
  const [koreksiBuka, setKoreksiBuka] = useState(false)
  const [pilihProdukKoreksi, setPilihProdukKoreksi] = useState<Produk | null>(null)
  const [stokSebenarnya, setStokSebenarnya] = useState('')
  const [catatanKoreksi, setCatatanKoreksi] = useState('')
  const [errorKoreksi, setErrorKoreksi] = useState<string | null>(null)

  const qProduk = useQuery({ queryKey: ['produk'], queryFn: ambilProduk })
  const qRiwayat = useQuery({ queryKey: ['riwayat-stok'], queryFn: ambilRiwayatStok })

  const produkList = qProduk.data ?? []
  const riwayatList = qRiwayat.data ?? []

  // Jika dibuka dari Daftar Belanja ("Catat Barang Masuk"), isi otomatis modal
  useEffect(() => {
    const pid = searchParams.get('masuk_product_id')
    const jml = searchParams.get('masuk_jumlah')
    if (pid && produkList.length > 0) {
      const target = produkList.find((p) => p.id === pid)
      if (target) {
        setPilihProdukMasuk(target)
        setJumlahMasuk(jml || '1')
        setHargaModalBaru('')
        setCatatanMasuk('Dari daftar belanja')
        setErrorMasuk(null)
        setMasukBuka(true)
        setSearchParams({}, { replace: true })
      }
    }
  }, [searchParams, produkList, setSearchParams])

  // Aksi cepat navbar: /stok?barang_masuk=1 membuka form tanpa produk terpilih.
  // Param dihapus dengan replace agar tombol Kembali tidak membuka form lagi.
  useEffect(() => {
    if (searchParams.get('barang_masuk') !== '1') return
    setPilihProdukMasuk(null)
    setJumlahMasuk('')
    setHargaModalBaru('')
    setCatatanMasuk('')
    setErrorMasuk(null)
    setMasukBuka(true)
    const berikut = new URLSearchParams(searchParams)
    berikut.delete('barang_masuk')
    setSearchParams(berikut, { replace: true })
  }, [searchParams, setSearchParams])

  // Produk dengan stok menipis (stok <= stok_minimum dan aktif)
  const stokMenipisList = useMemo(() => {
    return produkList.filter((p) => p.aktif && p.stok <= p.stok_minimum)
  }, [produkList])

  const mutMasuk = useMutation({
    mutationFn: async () => {
      if (!pilihProdukMasuk) throw new Error('Pilih produk terlebih dahulu.')
      const j = parseFloat(jumlahMasuk)
      if (isNaN(j) || j <= 0) throw new Error('Jumlah masuk harus lebih besar dari 0.')
      const hm = hargaModalBaru ? parseFloat(hargaModalBaru) : null
      if (hm !== null && (isNaN(hm) || hm < 0)) throw new Error('Harga modal tidak valid.')

      await barangMasuk(pilihProdukMasuk.id, j, hm, catatanMasuk)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['produk'] })
      qc.invalidateQueries({ queryKey: ['riwayat-stok'] })
      setMasukBuka(false)
    },
    onError: (err) => {
      setErrorMasuk(err instanceof Error ? err.message : 'Gagal mencatat barang masuk.')
    },
  })

  const mutKoreksi = useMutation({
    mutationFn: async () => {
      if (!pilihProdukKoreksi) throw new Error('Pilih produk terlebih dahulu.')
      const ss = parseFloat(stokSebenarnya)
      if (isNaN(ss) || ss < 0) throw new Error('Stok sebenarnya tidak valid.')

      await koreksiStok(pilihProdukKoreksi.id, ss, catatanKoreksi)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['produk'] })
      qc.invalidateQueries({ queryKey: ['riwayat-stok'] })
      setKoreksiBuka(false)
    },
    onError: (err) => {
      setErrorKoreksi(err instanceof Error ? err.message : 'Gagal mengoreksi stok.')
    },
  })

  function bukaMasuk(p: Produk) {
    setPilihProdukMasuk(p)
    setJumlahMasuk('')
    setHargaModalBaru(String(p.harga_modal))
    setCatatanMasuk('')
    setErrorMasuk(null)
    setMasukBuka(true)
  }

  function bukaKoreksi(p: Produk) {
    setPilihProdukKoreksi(p)
    setStokSebenarnya(String(p.stok))
    setCatatanKoreksi('')
    setErrorKoreksi(null)
    setKoreksiBuka(true)
  }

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
          <p className="text-xs text-neutral-500">Kelola barang masuk dan koreksi stok fisik.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/daftar-belanja"
            className="inline-flex min-h-10 items-center rounded-xl border border-brand-200 bg-brand-50 px-3 text-xs font-semibold text-brand-700 hover:bg-brand-100"
          >
            Daftar Belanja {stokMenipisList.length > 0 && `(${stokMenipisList.length})`}
          </Link>
          <Link
            to="/barang-rusak"
            className="inline-flex min-h-10 items-center rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 hover:bg-red-100"
          >
            Catat Rusak/Hilang
          </Link>

          <div className="flex rounded-xl bg-neutral-200 p-1">
          <button
            type="button"
            onClick={() => setTab('daftar')}
            className={`min-h-10 rounded-lg px-4 text-xs font-semibold ${
              tab === 'daftar' ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-600'
            }`}
          >
            Daftar Stok {stokMenipisList.length > 0 && `(${stokMenipisList.length} Menipis)`}
          </button>
          <button
            type="button"
            onClick={() => setTab('riwayat')}
            className={`min-h-10 rounded-lg px-4 text-xs font-semibold ${
              tab === 'riwayat' ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-600'
            }`}
          >
            Riwayat Pergerakan
          </button>
          </div>
        </div>
      </div>

      {tab === 'daftar' && (
        <div className="space-y-4">
          {/* Peringatan stok menipis */}
          {stokMenipisList.length > 0 && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-4">
              <h3 className="text-sm font-bold text-red-800">
                Perhatian: {stokMenipisList.length} barang stoknya menipis!
              </h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {stokMenipisList.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => bukaMasuk(p)}
                    className="flex items-center gap-2 rounded-xl bg-white px-3 py-1.5 text-xs font-medium text-red-700 shadow-xs hover:bg-red-100"
                  >
                    <span>{p.nama}</span>
                    <span className="font-bold">
                      ({formatStok(p.stok)} {p.satuan})
                    </span>
                    <span className="text-brand-700">+ Masuk</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <ProductSearch
            produkList={produkList}
            onPilih={(p) => bukaMasuk(p)}
            placeholder="Cari produk untuk catat barang masuk..."
          />

          {qProduk.isPending && <p className="text-sm text-neutral-500">Memuat stok…</p>}

          {!qProduk.isPending && (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {produkList
                .filter((p) => p.aktif)
                .map((p) => {
                  const menipis = p.stok <= p.stok_minimum
                  return (
                    <div
                      key={p.id}
                      className={`flex flex-col justify-between rounded-2xl border bg-white p-4 shadow-xs ${
                        menipis ? 'border-red-300 bg-red-50/30' : 'border-neutral-200'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between">
                          <span className="text-xs font-medium text-neutral-500">
                            {p.categories?.nama ?? 'Tanpa jenis'}
                          </span>
                          <span className="text-xs text-neutral-400">Min: {formatStok(p.stok_minimum)}</span>
                        </div>
                        <h3 className="mt-1 text-base font-bold text-neutral-900">{p.nama}</h3>
                        <p className={`mt-2 text-lg font-bold ${menipis ? 'text-red-600' : 'text-neutral-900'}`}>
                          {formatStok(p.stok)} <span className="text-sm font-normal">{p.satuan}</span>
                          {menipis && <span className="ml-2 text-xs font-semibold text-red-600">Menipis</span>}
                        </p>
                      </div>

                      <div className="mt-4 flex gap-2 border-t border-neutral-100 pt-3">
                        <button
                          type="button"
                          onClick={() => bukaMasuk(p)}
                          className="min-h-11 flex-1 rounded-xl bg-brand-600 text-sm font-semibold text-white hover:bg-brand-700"
                        >
                          + Barang Masuk
                        </button>
                        <button
                          type="button"
                          onClick={() => bukaKoreksi(p)}
                          className="min-h-11 flex-1 rounded-xl border border-neutral-300 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
                        >
                          Koreksi Stok
                        </button>
                      </div>
                    </div>
                  )
                })}
            </div>
          )}
        </div>
      )}

      {tab === 'riwayat' && (
        <div className="space-y-3">
          {qRiwayat.isPending && <p className="text-sm text-neutral-500">Memuat riwayat…</p>}
          {!qRiwayat.isPending && riwayatList.length === 0 && (
            <p className="rounded-2xl border border-dashed border-neutral-300 p-8 text-center text-sm text-neutral-500">
              Belum ada pergerakan stok.
            </p>
          )}
          {!qRiwayat.isPending && riwayatList.length > 0 && (
            <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-neutral-200 bg-neutral-50 text-xs font-semibold text-neutral-600">
                    <tr className="border-b border-neutral-200 bg-neutral-50 text-xs font-semibold text-neutral-600">
                      <th className="p-3">Waktu</th>
                      <th className="p-3">Barang</th>
                      <th className="p-3">Jenis</th>
                      <th className="p-3 text-right">Jumlah</th>
                      <th className="p-3">Catatan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {riwayatList.map((r) => {
                      const warnaJenis =
                        r.tipe === 'masuk'
                          ? 'bg-green-50 text-green-700'
                          : r.tipe === 'keluar'
                            ? 'bg-neutral-100 text-neutral-700'
                            : r.tipe === 'rusak'
                              ? 'bg-amber-50 text-amber-800'
                              : r.tipe === 'hilang'
                                ? 'bg-red-50 text-red-700'
                                : r.tipe === 'kedaluwarsa'
                                  ? 'bg-purple-50 text-purple-800'
                                  : 'bg-amber-50 text-amber-800'
                      return (
                        <tr key={r.id} className="hover:bg-neutral-50/50">
                          <td className="p-3 text-xs text-neutral-500">{formatWaktu(r.dibuat_pada)}</td>
                          <td className="p-3 font-medium text-neutral-900">{r.products?.nama ?? 'Produk dihapus'}</td>
                          <td className="p-3">
                            <span className={`inline-block rounded-lg px-2 py-0.5 text-xs font-bold uppercase ${warnaJenis}`}>
                              {r.tipe}
                            </span>
                          </td>
                          <td
                            className={`p-3 text-right font-semibold ${
                              r.jumlah > 0 ? 'text-green-700' : 'text-neutral-800'
                            }`}
                          >
                            {r.jumlah > 0 ? `+${formatStok(r.jumlah)}` : formatStok(r.jumlah)} {r.products?.satuan}
                          </td>
                          <td className="p-3 text-xs text-neutral-600">{r.catatan || '-'}</td>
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

      {/* Modal Barang Masuk */}
      {masukBuka && (
        <div className="animasi-latar fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl">
            <h3 className="text-lg font-bold text-neutral-900">Barang Masuk (Kulakan)</h3>

            {pilihProdukMasuk ? (
              <p className="mt-1 text-sm text-neutral-600">
                Barang: <span className="font-semibold text-neutral-900">{pilihProdukMasuk.nama}</span>
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                <p className="text-sm text-neutral-600">
                  Ketik nama barang yang datang, lalu pilih dari daftar:
                </p>
                <ProductSearch
                  produkList={produkList}
                  autoFocus
                  onPilih={(p) => {
                    setPilihProdukMasuk(p)
                    setJumlahMasuk('1')
                    setHargaModalBaru('')
                    setErrorMasuk(null)
                  }}
                />
                <button
                  type="button"
                  onClick={() => setMasukBuka(false)}
                  className="min-h-11 w-full rounded-xl border border-neutral-300 font-medium text-neutral-700"
                >
                  Batal
                </button>
              </div>
            )}

            {pilihProdukMasuk && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                setErrorMasuk(null)
                mutMasuk.mutate()
              }}
              className="mt-4 space-y-4"
            >
              <label className="block">
                <span className="text-sm font-medium text-neutral-700">
                  Jumlah Masuk ({pilihProdukMasuk.satuan}) *
                </span>
                <input
                  type="number"
                  step="0.001"
                  min="0.001"
                  required
                  autoFocus
                  value={jumlahMasuk}
                  onChange={(e) => setJumlahMasuk(e.target.value)}
                  placeholder="Misal: 10"
                  className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 px-3 text-base outline-none focus:border-brand-600"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-neutral-700">
                  Harga Modal Baru per {pilihProdukMasuk.satuan} (Rp)
                </span>
                <input
                  type="number"
                  min="0"
                  value={hargaModalBaru}
                  onChange={(e) => setHargaModalBaru(e.target.value)}
                  className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 px-3 text-base outline-none focus:border-brand-600"
                />
                <span className="mt-1 block text-xs text-neutral-500">
                  Jika diisi, harga modal produk akan diperbarui. Kosongkan jika tetap.
                </span>
              </label>

              <label className="block">
                <span className="text-sm font-medium text-neutral-700">Catatan / Toko Supplier</span>
                <input
                  type="text"
                  value={catatanMasuk}
                  onChange={(e) => setCatatanMasuk(e.target.value)}
                  placeholder="Misal: Belanja di Toko Berkah"
                  className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 px-3 text-base outline-none focus:border-brand-600"
                />
              </label>

              {errorMasuk && (
                <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
                  {errorMasuk}
                </p>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMasukBuka(false)}
                  className="min-h-12 flex-1 rounded-xl border border-neutral-300 font-medium text-neutral-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={mutMasuk.isPending}
                  className="min-h-12 flex-1 rounded-xl bg-brand-600 font-semibold text-white disabled:opacity-60"
                >
                  {mutMasuk.isPending ? 'Menyimpan…' : 'Simpan Barang Masuk'}
                </button>
              </div>
            </form>
            )}
          </div>
        </div>
      )}

      {/* Modal Koreksi Stok */}
      {koreksiBuka && pilihProdukKoreksi && (
        <div className="animasi-latar fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl">
            <h3 className="text-lg font-bold text-neutral-900">Koreksi Stok Fisik</h3>
            <p className="mt-1 text-sm text-neutral-600">
              Barang: <span className="font-semibold text-neutral-900">{pilihProdukKoreksi.nama}</span>
              <br />
              Stok di aplikasi saat ini:{' '}
              <span className="font-semibold text-neutral-800">
                {formatStok(pilihProdukKoreksi.stok)} {pilihProdukKoreksi.satuan}
              </span>
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                setErrorKoreksi(null)
                mutKoreksi.mutate()
              }}
              className="mt-4 space-y-4"
            >
              <label className="block">
                <span className="text-sm font-medium text-neutral-700">
                  Jumlah Stok Sebenarnya di Toko ({pilihProdukKoreksi.satuan}) *
                </span>
                <input
                  type="number"
                  step="0.001"
                  min="0"
                  required
                  autoFocus
                  value={stokSebenarnya}
                  onChange={(e) => setStokSebenarnya(e.target.value)}
                  className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 px-3 text-base outline-none focus:border-brand-600"
                />
                <span className="mt-1 block text-xs text-neutral-500">
                  Sistem otomatis menghitung selisih (susut/rusak atau selisih hitung).
                </span>
              </label>

              <label className="block">
                <span className="text-sm font-medium text-neutral-700">Alasan Koreksi *</span>
                <input
                  type="text"
                  required
                  value={catatanKoreksi}
                  onChange={(e) => setCatatanKoreksi(e.target.value)}
                  placeholder="Misal: Barang rusak / selisih stock opname"
                  className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 px-3 text-base outline-none focus:border-brand-600"
                />
              </label>

              {errorKoreksi && (
                <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
                  {errorKoreksi}
                </p>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setKoreksiBuka(false)}
                  className="min-h-12 flex-1 rounded-xl border border-neutral-300 font-medium text-neutral-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={mutKoreksi.isPending}
                  className="min-h-12 flex-1 rounded-xl bg-brand-600 font-semibold text-white disabled:opacity-60"
                >
                  {mutKoreksi.isPending ? 'Menyimpan…' : 'Simpan Koreksi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
