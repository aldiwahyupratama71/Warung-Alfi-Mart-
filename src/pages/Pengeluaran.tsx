import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { formatRupiah } from '../lib/format'
import { ambilPengeluaran, setAktifPengeluaran, tambahPengeluaran, type Expense } from '../lib/expenses'
import { KATEGORI_PENGELUARAN, ubahPengeluaran, unduhCsvPengeluaran } from '../lib/expensesExtra'

function getBulanSekarang(): string {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' }).substring(0, 7)
}

function getHariIni(): string {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' })
}

export default function HalamanPengeluaran() {
  const qc = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const [filterBulan, setFilterBulan] = useState(getBulanSekarang())
  const [tampilBatal, setTampilBatal] = useState(false)

  // Modal Tambah / Ubah
  const [modalBuka, setModalBuka] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [tanggal, setTanggal] = useState(getHariIni())
  const [kategori, setKategori] = useState<string>(KATEGORI_PENGELUARAN[0])
  const [jumlah, setJumlah] = useState('')
  const [catatan, setCatatan] = useState('')
  const [errorForm, setErrorForm] = useState<string | null>(null)

  // Modal Konfirmasi Batal
  const [batalItem, setBatalItem] = useState<Expense | null>(null)

  const qPengeluaran = useQuery({ queryKey: ['pengeluaran'], queryFn: ambilPengeluaran })
  const semuaData = qPengeluaran.data ?? []

  const dataTerfilter = useMemo(() => {
    return semuaData.filter((e) => {
      const cocokBulan = e.tanggal.startsWith(filterBulan)
      const cocokAktif = tampilBatal ? true : e.aktif
      return cocokBulan && cocokAktif
    })
  }, [semuaData, filterBulan, tampilBatal])

  // Total per kategori (hanya yang aktif di bulan terpilih)
  const ringkasanKategori = useMemo(() => {
    const map: Record<string, number> = {}
    let totalBulan = 0
    for (const e of semuaData) {
      if (e.aktif && e.tanggal.startsWith(filterBulan)) {
        map[e.kategori] = (map[e.kategori] ?? 0) + e.jumlah
        totalBulan += e.jumlah
      }
    }
    return { perKategori: Object.entries(map).sort((a, b) => b[1] - a[1]), totalBulan }
  }, [semuaData, filterBulan])

  const mutSimpan = useMutation({
    mutationFn: async () => {
      const j = parseFloat(jumlah)
      if (isNaN(j) || j <= 0) throw new Error('Jumlah pengeluaran harus lebih dari 0.')
      if (editId) {
        await ubahPengeluaran(editId, { tanggal, kategori, jumlah: j, catatan: catatan.trim() || undefined })
      } else {
        await tambahPengeluaran({ tanggal, kategori, jumlah: j, catatan: catatan.trim() || undefined })
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pengeluaran'] })
      qc.invalidateQueries({ queryKey: ['laporan'] })
      setModalBuka(false)
    },
    onError: (err) => {
      setErrorForm(err instanceof Error ? err.message : 'Gagal menyimpan pengeluaran.')
    },
  })

  const mutBatal = useMutation({
    mutationFn: (id: string) => setAktifPengeluaran(id, false),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pengeluaran'] })
      qc.invalidateQueries({ queryKey: ['laporan'] })
      setBatalItem(null)
    },
  })

  function bukaTambah() {
    setEditId(null)
    setTanggal(getHariIni())
    setKategori(KATEGORI_PENGELUARAN[0])
    setJumlah('')
    setCatatan('')
    setErrorForm(null)
    setModalBuka(true)
  }

  // Aksi cepat navbar: /pengeluaran?tambah=1 membuka form tambah (query dibersihkan, replace)
  useEffect(() => {
    if (searchParams.get('tambah') !== '1') return
    bukaTambah()
    const berikut = new URLSearchParams(searchParams)
    berikut.delete('tambah')
    setSearchParams(berikut, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, setSearchParams])

  function bukaEdit(e: Expense) {
    setEditId(e.id)
    setTanggal(e.tanggal)
    setKategori(e.kategori)
    setJumlah(String(e.jumlah))
    setCatatan(e.catatan ?? '')
    setErrorForm(null)
    setModalBuka(true)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-neutral-500">Biaya operasional warung (listrik, sewa, kemasan, dll).</p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            disabled={dataTerfilter.length === 0}
            onClick={() => unduhCsvPengeluaran(dataTerfilter, filterBulan)}
            className="min-h-11 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
          >
            Ekspor CSV
          </button>
          <button
            type="button"
            onClick={bukaTambah}
            className="min-h-11 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700"
          >
            + Tambah Pengeluaran
          </button>
        </div>
      </div>

      {/* Filter Bulan & Total Bulan Ini */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-sm font-medium text-neutral-700">
            Bulan:
            <input
              type="month"
              value={filterBulan}
              onChange={(e) => setFilterBulan(e.target.value)}
              className="ml-2 min-h-10 rounded-xl border border-neutral-300 px-3 text-sm"
            />
          </label>
          <label className="flex items-center gap-2 text-xs text-neutral-600">
            <input
              type="checkbox"
              checked={tampilBatal}
              onChange={(e) => setTampilBatal(e.target.checked)}
              className="h-4 w-4 rounded"
            />
            Tampilkan yang dibatalkan
          </label>
        </div>

        <div className="text-right">
          <p className="text-xs text-neutral-500">Total Pengeluaran ({filterBulan})</p>
          <p className="text-xl font-bold text-red-600">{formatRupiah(ringkasanKategori.totalBulan)}</p>
        </div>
      </div>

      {/* Ringkasan per Kategori */}
      {ringkasanKategori.perKategori.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {ringkasanKategori.perKategori.map(([kat, tot]) => (
            <div key={kat} className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs shadow-xs">
              <span className="font-semibold text-neutral-700">{kat}:</span>{' '}
              <span className="font-bold text-neutral-900">{formatRupiah(tot)}</span>
            </div>
          ))}
        </div>
      )}

      {/* Daftar Pengeluaran */}
      {qPengeluaran.isPending ? (
        <p className="text-sm text-neutral-500">Memuat pengeluaran…</p>
      ) : dataTerfilter.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-neutral-300 p-8 text-center text-sm text-neutral-500">
          Belum ada catatan pengeluaran pada bulan ini.
        </p>
      ) : (
        <div className="space-y-2">
          {dataTerfilter.map((e) => (
            <div
              key={e.id}
              className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-4 shadow-xs ${
                !e.aktif ? 'border-neutral-200 opacity-50' : 'border-neutral-200'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-neutral-100 px-2 py-0.5 text-xs font-bold text-neutral-700">
                    {e.kategori}
                  </span>
                  <span className="text-xs text-neutral-500">{e.tanggal}</span>
                  {!e.aktif && (
                    <span className="rounded-lg bg-red-50 px-2 py-0.5 text-xs font-bold text-red-600">BATAL</span>
                  )}
                </div>
                <p className="mt-1 text-sm font-medium text-neutral-900">{e.catatan || 'Tanpa catatan'}</p>
              </div>

              <div className="flex items-center gap-3">
                <span className={`text-base font-bold ${!e.aktif ? 'line-through text-neutral-400' : 'text-red-600'}`}>
                  {formatRupiah(e.jumlah)}
                </span>
                {e.aktif && (
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => bukaEdit(e)}
                      className="min-h-10 rounded-xl border border-neutral-300 px-3 text-xs font-semibold text-neutral-700 hover:bg-neutral-50"
                    >
                      Ubah
                    </button>
                    <button
                      type="button"
                      onClick={() => setBatalItem(e)}
                      className="min-h-10 rounded-xl border border-red-200 px-3 text-xs font-semibold text-red-600 hover:bg-red-50"
                    >
                      Batalkan
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Tambah / Ubah */}
      {modalBuka && (
        <div className="animasi-latar fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl">
            <h3 className="text-lg font-bold text-neutral-900">
              {editId ? 'Ubah Pengeluaran' : 'Tambah Pengeluaran'}
            </h3>

            <form
              onSubmit={(ev) => {
                ev.preventDefault()
                setErrorForm(null)
                mutSimpan.mutate()
              }}
              className="mt-4 space-y-4"
            >
              <label className="block">
                <span className="text-sm font-medium text-neutral-700">Tanggal *</span>
                <input
                  type="date"
                  required
                  value={tanggal}
                  onChange={(ev) => setTanggal(ev.target.value)}
                  className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 px-3 text-base outline-none focus:border-brand-600"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-neutral-700">Kategori *</span>
                <select
                  value={kategori}
                  onChange={(ev) => setKategori(ev.target.value)}
                  className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-base outline-none focus:border-brand-600"
                >
                  {KATEGORI_PENGELUARAN.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-sm font-medium text-neutral-700">Jumlah (Rp) *</span>
                <input
                  type="number"
                  min="1"
                  required
                  value={jumlah}
                  onChange={(ev) => setJumlah(ev.target.value)}
                  placeholder="Misal: 50000"
                  className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 px-3 text-base outline-none focus:border-brand-600"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-neutral-700">Catatan</span>
                <input
                  type="text"
                  value={catatan}
                  onChange={(ev) => setCatatan(ev.target.value)}
                  placeholder="Misal: Token listrik warung"
                  className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 px-3 text-base outline-none focus:border-brand-600"
                />
              </label>

              {errorForm && (
                <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
                  {errorForm}
                </p>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalBuka(false)}
                  className="min-h-12 flex-1 rounded-xl border border-neutral-300 font-medium text-neutral-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={mutSimpan.isPending}
                  className="min-h-12 flex-1 rounded-xl bg-brand-600 font-semibold text-white disabled:opacity-60"
                >
                  {mutSimpan.isPending ? 'Menyimpan…' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Batalkan */}
      {batalItem && (
        <div className="animasi-latar fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5">
            <h3 className="text-lg font-bold text-red-700">Batalkan Pengeluaran?</h3>
            <p className="mt-2 text-sm text-neutral-600">
              Catatan <span className="font-bold">{batalItem.kategori}</span> sebesar{' '}
              <span className="font-bold">{formatRupiah(batalItem.jumlah)}</span> akan dinonaktifkan dan tidak
              dihitung di laporan laba bersih.
            </p>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setBatalItem(null)}
                className="min-h-11 flex-1 rounded-xl border border-neutral-300 font-medium text-neutral-700"
              >
                Kembali
              </button>
              <button
                type="button"
                disabled={mutBatal.isPending}
                onClick={() => mutBatal.mutate(batalItem.id)}
                className="min-h-11 flex-1 rounded-xl bg-red-600 font-semibold text-white"
              >
                {mutBatal.isPending ? 'Membatalkan…' : 'Ya, Batalkan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
