import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { formatRupiah } from '../lib/format'
import {
  ambilEntriHutang,
  ambilRingkasanKasbon,
  bayarKasbon,
  tambahPelanggan,
  type RingkasanPelanggan,
} from '../lib/debt'

export default function HalamanKasbon() {
  const qc = useQueryClient()
  const [cari, setCari] = useState('')
  const [tampilLunas, setTampilLunas] = useState(false)
  const [salinId, setSalinId] = useState<string | null>(null)

  // Modal tambah pelanggan
  const [tambahBuka, setTambahBuka] = useState(false)
  const [namaBaru, setNamaBaru] = useState('')
  const [telpBaru, setTelpBaru] = useState('')
  const [catatanBaru, setCatatanBaru] = useState('')
  const [errTambah, setErrTambah] = useState<string | null>(null)

  // Modal bayar kasbon
  const [pelangganBayar, setPelangganBayar] = useState<RingkasanPelanggan | null>(null)
  const [jumlahBayar, setJumlahBayar] = useState('')
  const [catatanBayar, setCatatanBayar] = useState('')
  const [errBayar, setErrBayar] = useState<string | null>(null)

  // Modal detail riwayat
  const [pelangganDetail, setPelangganDetail] = useState<RingkasanPelanggan | null>(null)

  const qKasbon = useQuery({ queryKey: ['kasbon'], queryFn: ambilRingkasanKasbon })
  const qDetail = useQuery({
    queryKey: ['kasbon-detail', pelangganDetail?.id],
    queryFn: () => ambilEntriHutang(pelangganDetail!.id),
    enabled: !!pelangganDetail,
  })

  const daftar = qKasbon.data ?? []

  const totalSemuaKasbon = useMemo(
    () => daftar.reduce((s, c) => s + Math.max(0, c.saldo), 0),
    [daftar],
  )

  const daftarTersaring = useMemo(() => {
    const q = cari.trim().toLowerCase()
    return daftar.filter((c) => {
      if (!tampilLunas && c.saldo <= 0) return false
      if (q && !c.nama.toLowerCase().includes(q) && !(c.telepon ?? '').includes(q)) return false
      return true
    })
  }, [daftar, cari, tampilLunas])

  const mutTambah = useMutation({
    mutationFn: async () => {
      if (!namaBaru.trim()) throw new Error('Nama pelanggan wajib diisi.')
      await tambahPelanggan({ nama: namaBaru, telepon: telpBaru, catatan: catatanBaru })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['kasbon'] })
      qc.invalidateQueries({ queryKey: ['pelanggan'] })
      setTambahBuka(false)
      setNamaBaru('')
      setTelpBaru('')
      setCatatanBaru('')
      setErrTambah(null)
    },
    onError: (e) => setErrTambah(e instanceof Error ? e.message : 'Gagal menambah pelanggan.'),
  })

  const mutBayar = useMutation({
    mutationFn: async () => {
      if (!pelangganBayar) return
      const jml = parseFloat(jumlahBayar)
      if (isNaN(jml) || jml <= 0) throw new Error('Jumlah pembayaran harus lebih dari 0.')
      await bayarKasbon(pelangganBayar.id, jml, catatanBayar.trim() || undefined)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['kasbon'] })
      qc.invalidateQueries({ queryKey: ['kasbon-detail'] })
      qc.invalidateQueries({ queryKey: ['laporan'] })
      setPelangganBayar(null)
      setJumlahBayar('')
      setCatatanBayar('')
      setErrBayar(null)
    },
    onError: (e) => setErrBayar(e instanceof Error ? e.message : 'Gagal mencatat pembayaran.'),
  })

  async function salinPengingat(c: RingkasanPelanggan) {
    const teks = `Halo ${c.nama}, sekadar mengingatkan total catatan kasbon di Warung saat ini sebesar *${formatRupiah(c.saldo)}*. Terima kasih.`
    try {
      await navigator.clipboard.writeText(teks)
      setSalinId(c.id)
      setTimeout(() => setSalinId(null), 2500)
    } catch {
      // Abaikan jika clipboard ditolak
    }
  }

  function formatWaktu(iso: string) {
    try {
      return new Date(iso).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
    } catch {
      return iso
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-neutral-900">Kasbon Pelanggan</h2>
          <p className="text-xs text-neutral-500">Kelola hutang belanja pelanggan dan catat cicilan pembayaran.</p>
        </div>

        <button
          type="button"
          onClick={() => {
            setErrTambah(null)
            setTambahBuka(true)
          }}
          className="min-h-11 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white shadow-xs hover:bg-brand-700"
        >
          + Pelanggan Baru
        </button>
      </div>

      {/* Kartu Total Kasbon */}
      <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 shadow-xs">
        <p className="text-xs font-medium text-amber-800">Total Kasbon Belum Dibayar</p>
        <p className="mt-1 text-2xl font-bold text-amber-700">{formatRupiah(totalSemuaKasbon)}</p>
      </div>

      {/* Filter & Cari */}
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={cari}
          onChange={(e) => setCari(e.target.value)}
          placeholder="Cari nama atau nomor HP pelanggan..."
          className="min-h-11 flex-1 rounded-xl border border-neutral-300 bg-white px-3 text-sm outline-none focus:border-brand-600"
        />
        <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-xs font-medium text-neutral-700">
          <input
            type="checkbox"
            checked={tampilLunas}
            onChange={(e) => setTampilLunas(e.target.checked)}
            className="h-4 w-4 accent-brand-600"
          />
          Tampilkan yang lunas (Rp 0)
        </label>
      </div>

      {/* Daftar Pelanggan */}
      {qKasbon.isPending ? (
        <p className="text-sm text-neutral-500">Memuat data kasbon…</p>
      ) : daftarTersaring.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-neutral-300 p-8 text-center text-sm text-neutral-500">
          {tampilLunas ? 'Belum ada pelanggan.' : 'Tidak ada pelanggan yang memiliki kasbon aktif.'}
        </p>
      ) : (
        <div className="space-y-3">
          {daftarTersaring.map((c) => (
            <div
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs"
            >
              <div>
                <p className="font-bold text-neutral-900">{c.nama}</p>
                <p className="text-xs text-neutral-500">
                  {c.telepon || 'Tanpa No. HP'} {c.catatan ? `• ${c.catatan}` : ''}
                </p>
                <p className="mt-1 text-xs text-neutral-500">
                  Hutang: {formatRupiah(c.total_hutang)} • Dibayar: {formatRupiah(c.total_bayar)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="mr-2 text-right">
                  <p className="text-[11px] font-medium text-neutral-500">Sisa Saldo</p>
                  <p className={`text-lg font-bold ${c.saldo > 0 ? 'text-red-600' : 'text-brand-700'}`}>
                    {formatRupiah(c.saldo)}
                  </p>
                </div>

                {c.saldo > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setPelangganBayar(c)
                        setJumlahBayar(String(c.saldo))
                        setCatatanBayar('')
                        setErrBayar(null)
                      }}
                      className="min-h-10 rounded-xl bg-brand-600 px-3 text-xs font-semibold text-white hover:bg-brand-700"
                    >
                      Catat Pembayaran
                    </button>
                    <button
                      type="button"
                      onClick={() => salinPengingat(c)}
                      className="min-h-10 rounded-xl border border-neutral-300 bg-white px-3 text-xs font-semibold text-neutral-700 hover:bg-neutral-50"
                    >
                      {salinId === c.id ? 'Disalin!' : 'Salin WA'}
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setPelangganDetail(c)}
                  className="min-h-10 rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs font-semibold text-neutral-700 hover:bg-neutral-100"
                >
                  Riwayat
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Tambah Pelanggan */}
      {tambahBuka && (
        <div className="animasi-latar fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-5">
            <h3 className="text-lg font-bold text-neutral-900">Tambah Pelanggan Baru</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                mutTambah.mutate()
              }}
              className="mt-4 space-y-3"
            >
              <label className="block">
                <span className="text-sm font-medium text-neutral-700">Nama Pelanggan *</span>
                <input
                  type="text"
                  required
                  value={namaBaru}
                  onChange={(e) => setNamaBaru(e.target.value)}
                  placeholder="Misal: Ibu Siti"
                  className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 px-3 text-base outline-none focus:border-brand-600"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-neutral-700">No. Telepon / WhatsApp</span>
                <input
                  type="tel"
                  value={telpBaru}
                  onChange={(e) => setTelpBaru(e.target.value)}
                  placeholder="08..."
                  className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 px-3 text-base outline-none focus:border-brand-600"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-neutral-700">Catatan</span>
                <input
                  type="text"
                  value={catatanBaru}
                  onChange={(e) => setCatatanBaru(e.target.value)}
                  placeholder="Misal: Tetangga blok C"
                  className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 px-3 text-base outline-none focus:border-brand-600"
                />
              </label>

              {errTambah && <p className="rounded-xl bg-red-50 p-2 text-xs text-red-700">{errTambah}</p>}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTambahBuka(false)}
                  className="min-h-11 flex-1 rounded-xl border border-neutral-300 font-medium text-neutral-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={mutTambah.isPending}
                  className="min-h-11 flex-1 rounded-xl bg-brand-600 font-semibold text-white"
                >
                  {mutTambah.isPending ? 'Menyimpan…' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Catat Pembayaran */}
      {pelangganBayar && (
        <div className="animasi-latar fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-5">
            <h3 className="text-lg font-bold text-neutral-900">Catat Pembayaran Kasbon</h3>
            <p className="mt-1 text-sm text-neutral-600">
              Pelanggan: <span className="font-bold text-neutral-900">{pelangganBayar.nama}</span> • Sisa:{' '}
              <span className="font-bold text-red-600">{formatRupiah(pelangganBayar.saldo)}</span>
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                mutBayar.mutate()
              }}
              className="mt-4 space-y-3"
            >
              <label className="block">
                <span className="text-sm font-medium text-neutral-700">Jumlah Bayar (Rp) *</span>
                <input
                  type="number"
                  min="1"
                  max={pelangganBayar.saldo}
                  required
                  value={jumlahBayar}
                  onChange={(e) => setJumlahBayar(e.target.value)}
                  className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 px-3 text-base font-bold outline-none focus:border-brand-600"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-neutral-700">Catatan</span>
                <input
                  type="text"
                  value={catatanBayar}
                  onChange={(e) => setCatatanBayar(e.target.value)}
                  placeholder="Misal: Cicil setengah / Lunas"
                  className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 px-3 text-base outline-none focus:border-brand-600"
                />
              </label>

              {errBayar && <p className="rounded-xl bg-red-50 p-2 text-xs text-red-700">{errBayar}</p>}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPelangganBayar(null)}
                  className="min-h-11 flex-1 rounded-xl border border-neutral-300 font-medium text-neutral-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={mutBayar.isPending}
                  className="min-h-11 flex-1 rounded-xl bg-brand-600 font-semibold text-white"
                >
                  {mutBayar.isPending ? 'Menyimpan…' : 'Simpan Pembayaran'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Detail Riwayat */}
      {pelangganDetail && (
        <div className="animasi-latar fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-3xl bg-white p-5">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-neutral-900">Riwayat Kasbon: {pelangganDetail.nama}</h3>
                <p className="text-xs text-neutral-500">
                  Saldo saat ini: <span className="font-bold text-red-600">{formatRupiah(pelangganDetail.saldo)}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPelangganDetail(null)}
                className="rounded-lg px-2 py-1 text-sm font-bold text-neutral-500 hover:bg-neutral-100"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 flex-1 overflow-y-auto divide-y divide-neutral-100">
              {qDetail.isPending ? (
                <p className="py-4 text-sm text-neutral-500">Memuat riwayat…</p>
              ) : (qDetail.data ?? []).length === 0 ? (
                <p className="py-4 text-sm text-neutral-500">Belum ada catatan hutang/pembayaran.</p>
              ) : (
                (qDetail.data ?? []).map((e) => (
                  <div key={e.id} className="flex items-center justify-between py-2.5 text-sm">
                    <div>
                      <span
                        className={`inline-block rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                          e.tipe === 'hutang' ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'
                        }`}
                      >
                        {e.tipe}
                      </span>
                      <p className="mt-0.5 text-xs text-neutral-700">{e.catatan || '-'}</p>
                      <p className="text-[11px] text-neutral-400">{formatWaktu(e.waktu)}</p>
                    </div>
                    <p className={`font-bold ${e.tipe === 'hutang' ? 'text-red-600' : 'text-green-700'}`}>
                      {e.tipe === 'hutang' ? '+' : '-'}
                      {formatRupiah(e.jumlah)}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
