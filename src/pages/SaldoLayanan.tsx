import { useMemo, useState } from 'react'
import { useAutoAnimate } from '@formkit/auto-animate/react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Coins, PlusCircle, Scale } from 'lucide-react'
import { formatRupiah } from '../lib/format'
import {
  ambilAkunLayanan,
  ambilEntriLayanan,
  isiSaldo,
  koreksiSaldo,
  labelEntri,
  type ServiceAccount,
} from '../lib/services'

export default function HalamanSaldoLayanan() {
  const qc = useQueryClient()
  const [refRiwayat] = useAutoAnimate<HTMLDivElement>({ duration: 180 })

  const [modal, setModal] = useState<{ mode: 'isi' | 'koreksi'; akun: ServiceAccount } | null>(null)
  const [jumlah, setJumlah] = useState('')
  const [catatan, setCatatan] = useState('')
  const [error, setError] = useState<string | null>(null)

  const qAkun = useQuery({ queryKey: ['layanan-akun'], queryFn: ambilAkunLayanan })
  const qEntri = useQuery({ queryKey: ['layanan-entri'], queryFn: () => ambilEntriLayanan() })

  const akunList = qAkun.data ?? []
  const entriList = qEntri.data ?? []
  const namaAkun = useMemo(
    () => new Map(akunList.map((a) => [a.account_id, a.nama])),
    [akunList],
  )

  function bukaModal(mode: 'isi' | 'koreksi', akun: ServiceAccount) {
    setModal({ mode, akun })
    setJumlah(mode === 'koreksi' ? String(akun.saldo) : '')
    setCatatan('')
    setError(null)
  }

  const mutSimpan = useMutation({
    mutationFn: async () => {
      if (!modal) return
      const nilai = parseFloat(jumlah || '0') || 0
      if (modal.mode === 'isi') {
        if (nilai <= 0) throw new Error('Jumlah isi saldo harus lebih besar dari 0.')
        await isiSaldo(modal.akun.account_id, nilai, catatan)
      } else {
        if (nilai < 0) throw new Error('Saldo sebenarnya tidak boleh negatif.')
        await koreksiSaldo(modal.akun.account_id, nilai, catatan)
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['layanan-akun'] })
      qc.invalidateQueries({ queryKey: ['layanan-entri'] })
      qc.invalidateQueries({ queryKey: ['laporan'] })
      setModal(null)
      setJumlah('')
      setCatatan('')
      setError(null)
    },
    onError: (err) => setError(err instanceof Error ? err.message : 'Gagal menyimpan.'),
  })

  function formatWaktu(iso: string) {
    return new Date(iso).toLocaleString('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-ink">Saldo Layanan</h2>
        <p className="text-sm text-muted">
          Saldo = jumlah semua entri. Isi saldo saat deposit ke agen, koreksi bila saldo fisik beda.
        </p>
      </div>

      {/* Kartu akun */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {akunList.map((a) => {
          const menipis = a.saldo <= a.saldo_minimum
          return (
            <div key={a.account_id} className="kartu space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-soft text-navy">
                    <Coins size={20} strokeWidth={2} />
                  </span>
                  <p className="text-sm font-bold text-ink">{a.nama}</p>
                </div>
                {menipis && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-warn-soft px-2 py-1 text-xs font-bold text-warn">
                    <AlertTriangle size={14} strokeWidth={2} /> Menipis
                  </span>
                )}
              </div>

              <div>
                <p className="text-2xl font-bold text-ink">{formatRupiah(a.saldo)}</p>
                <p className="text-xs text-muted">Batas minimum {formatRupiah(a.saldo_minimum)}</p>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => bukaModal('isi', a)}
                  className="btn-utama flex-1 !text-xs"
                >
                  <PlusCircle size={16} strokeWidth={2} /> Isi Saldo
                </button>
                <button
                  type="button"
                  onClick={() => bukaModal('koreksi', a)}
                  className="btn-sekunder flex-1 !text-xs"
                >
                  <Scale size={16} strokeWidth={2} /> Koreksi
                </button>
              </div>
            </div>
          )
        })}
      </div>

      {akunList.length === 0 && !qAkun.isLoading && (
        <p className="kartu text-sm text-muted">Belum ada akun layanan. Jalankan migrasi 009 dulu.</p>
      )}

      {/* Riwayat entri saldo */}
      <div className="kartu space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-ink">Riwayat Entri Saldo</h3>
          <span className="text-xs text-muted">100 entri terakhir</span>
        </div>

        {qEntri.isLoading && <p className="text-sm text-muted">Memuat…</p>}
        {!qEntri.isLoading && entriList.length === 0 && (
          <p className="text-sm text-muted">Belum ada entri. Mulai dari tombol Isi Saldo.</p>
        )}

        <div ref={refRiwayat} className="divide-y divide-line">
          {entriList.map((e) => (
            <div key={e.id} className="flex items-start justify-between gap-3 py-2.5">
              <div>
                <p className="text-sm font-semibold text-ink">
                  {namaAkun.get(e.account_id) ?? 'Akun'} • {labelEntri(e.tipe)}
                </p>
                <p className="text-xs text-muted">
                  {formatWaktu(e.waktu)}
                  {e.catatan ? ` • ${e.catatan}` : ''}
                </p>
              </div>
              <p
                className={`shrink-0 text-sm font-bold ${
                  Number(e.jumlah) < 0 ? 'text-danger' : 'text-ok'
                }`}
              >
                {Number(e.jumlah) > 0 ? '+' : ''}
                {formatRupiah(e.jumlah)}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Dialog Isi Saldo / Koreksi */}
      {modal && (
        <div className="animasi-latar fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
          <div className="w-full max-w-sm rounded-t-3xl bg-white p-5 sm:rounded-3xl">
            <h3 className="text-lg font-bold text-ink">
              {modal.mode === 'isi' ? 'Isi Saldo' : 'Koreksi Saldo'} — {modal.akun.nama}
            </h3>
            <p className="mt-1 text-xs text-muted">
              {modal.mode === 'isi'
                ? 'Catat uang yang disetor ke agen. Saldo bertambah sejumlah ini.'
                : 'Masukkan saldo fisik yang sebenarnya. Selisih dicatat sebagai koreksi.'}
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                mutSimpan.mutate()
              }}
              className="mt-4 space-y-3"
            >
              <div className="rounded-xl bg-surface p-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted">Saldo tercatat</span>
                  <span className="font-bold text-ink">{formatRupiah(modal.akun.saldo)}</span>
                </div>
              </div>

              <label className="block">
                <span className="text-sm font-medium text-ink">
                  {modal.mode === 'isi' ? 'Jumlah disetor *' : 'Saldo sebenarnya *'}
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  autoFocus
                  value={jumlah}
                  onChange={(e) => setJumlah(e.target.value)}
                  className="mt-1 min-h-11 w-full rounded-xl border border-line px-3 text-base text-ink outline-none focus:border-navy"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-ink">Catatan</span>
                <input
                  type="text"
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  placeholder={modal.mode === 'isi' ? 'Misal: setor tunai ke agen' : 'Misal: salah hitung'}
                  className="mt-1 min-h-11 w-full rounded-xl border border-line px-3 text-base text-ink outline-none focus:border-navy"
                />
              </label>

              {error && <p className="rounded-xl bg-red-50 p-2 text-xs text-danger">{error}</p>}

              <div className="flex gap-2 pt-1">
                <button type="button" onClick={() => setModal(null)} className="btn-sekunder flex-1">
                  Batal
                </button>
                <button type="submit" disabled={mutSimpan.isPending} className="btn-utama flex-1">
                  {mutSimpan.isPending ? 'Menyimpan…' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
