import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { formatRupiah } from '../lib/format'
import type { Customer } from '../lib/debt'
import type { QrCode } from '../lib/api'
import {
  errorSaldoKurang,
  simpanPenjualanLayanan,
  type ServiceAccount,
} from '../lib/services'
import { Smartphone } from 'lucide-react'

const PILIHAN_JENIS = ['Pulsa', 'Token Listrik', 'DANA', 'Paket Data', 'E-Wallet Lainnya'] as const
const OPSI_LAINNYA = '__lainnya__'

function jenisDariNamaAkun(nama?: string): string {
  const n = (nama ?? '').toLowerCase()
  if (n.includes('pulsa')) return 'Pulsa'
  if (n.includes('token')) return 'Token Listrik'
  if (n.includes('dana')) return 'DANA'
  return 'Pulsa'
}

type Props = {
  akun: ServiceAccount[]
  pelanggan: Customer[]
  qrList?: QrCode[]
  onTutup: () => void
  onSukses: (pesan: string) => void
}

/**
 * Form singkat transaksi layanan (pulsa / token listrik / DANA).
 * Transaksi ini TERPISAH dari keranjang barang, jadi tidak menyentuh stok.
 */
export default function LayananForm({ akun, pelanggan, qrList = [], onTutup, onSukses }: Props) {
  const qc = useQueryClient()

  const [accountId, setAccountId] = useState(akun[0]?.account_id ?? '')
  const [jenisPilihan, setJenisPilihan] = useState(() => jenisDariNamaAkun(akun[0]?.nama))
  const [jenisLainnya, setJenisLainnya] = useState('')
  const [nominal, setNominal] = useState('')
  const [hargaJual, setHargaJual] = useState('')
  const [modal, setModal] = useState('')
  const [catatan, setCatatan] = useState('')
  const [metode, setMetode] = useState<'tunai' | 'qris' | 'transfer' | 'kasbon'>('tunai')
  const [qrisId, setQrisId] = useState('')
  const [rekeningId, setRekeningId] = useState('')
  const [customerId, setCustomerId] = useState('')
  const [uangDiterima, setUangDiterima] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [konfirmasiSaldo, setKonfirmasiSaldo] = useState<string | null>(null)

  const qrisList = useMemo(() => qrList.filter((q) => q.jenis === 'qris'), [qrList])
  const rekeningList = useMemo(() => qrList.filter((q) => q.jenis === 'rekening'), [qrList])
  const qrisAktif = useMemo(
    () => qrisList.find((q) => q.id === qrisId) ?? qrisList[0] ?? null,
    [qrisList, qrisId],
  )
  const rekeningAktif = useMemo(
    () => rekeningList.find((r) => r.id === rekeningId) ?? null,
    [rekeningList, rekeningId],
  )

  const akunDipilih = akun.find((a) => a.account_id === accountId)

  // Data akun bisa datang setelah modal terbuka: pilih akun pertama & jenis otomatis
  useEffect(() => {
    if (!accountId && akun.length > 0) {
      setAccountId(akun[0].account_id)
      setJenisPilihan(jenisDariNamaAkun(akun[0].nama))
    }
  }, [akun, accountId])

  const jenis = jenisPilihan === OPSI_LAINNYA ? jenisLainnya : jenisPilihan

  const angka = (v: string) => parseFloat(v || '0') || 0
  const total = Math.round(angka(hargaJual))
  const nonTunai = metode === 'qris' || metode === 'transfer'
  const uang = nonTunai ? total : angka(uangDiterima)
  const kembalian =
    metode === 'tunai'
      ? Math.max(0, Math.round(uang - total))
      : uang > total
        ? Math.round(uang - total)
        : 0
  const sisaHutang = metode === 'kasbon' ? Math.max(0, Math.round(total - uang)) : 0
  const uangKurang = metode === 'tunai' && total > 0 && uang < total
  const saldoKurang = akunDipilih ? akunDipilih.saldo < angka(modal) : false

  const mutSimpan = useMutation({
    mutationFn: (izinkanSaldoMinus: boolean) => {
      const pembayaran_ref_id =
        metode === 'qris'
          ? (qrisAktif?.id ?? null)
          : metode === 'transfer'
            ? (rekeningAktif?.id ?? null)
            : null

      return simpanPenjualanLayanan({
        account_id: accountId,
        jenis,
        nominal: angka(nominal),
        harga_jual: angka(hargaJual),
        modal: angka(modal),
        catatan,
        metode_bayar: metode,
        customer_id: customerId || null,
        uang_diterima: uang,
        izinkan_saldo_minus: izinkanSaldoMinus,
        pembayaran_ref_id,
      })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['riwayat-penjualan'] })
      qc.invalidateQueries({ queryKey: ['layanan-akun'] })
      qc.invalidateQueries({ queryKey: ['layanan-entri'] })
      qc.invalidateQueries({ queryKey: ['laporan'] })
      qc.invalidateQueries({ queryKey: ['kasbon'] })
      onSukses('Transaksi layanan tersimpan')
    },
    onError: (err) => {
      const pesan = err instanceof Error ? err.message : 'Gagal menyimpan transaksi layanan.'
      if (errorSaldoKurang(pesan)) setKonfirmasiSaldo(pesan)
      else setError(pesan)
    },
  })

  function kirim(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!accountId) return setError('Pilih akun layanan dulu.')
    if (!jenis.trim()) return setError('Jenis layanan wajib diisi (misal: Pulsa).')
    if (angka(nominal) <= 0) return setError('Nominal harus lebih besar dari 0.')
    if (angka(hargaJual) < 0 || angka(modal) < 0) return setError('Harga jual dan modal tidak boleh negatif.')
    if (metode === 'kasbon' && !customerId) return setError('Pelanggan wajib dipilih untuk kasbon.')
    if (metode === 'transfer' && !rekeningAktif) return setError('Pilih bank / rekening tujuan terlebih dahulu.')
    if (uangKurang) return setError('Uang diterima kurang dari total.')
    mutSimpan.mutate(false)
  }

  return (
    <div className="animasi-latar fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="my-auto flex max-h-[90vh] w-full max-w-md flex-col rounded-3xl bg-white p-5 shadow-2xl">
        <div className="flex items-center gap-2 shrink-0">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-soft text-navy">
            <Smartphone size={20} strokeWidth={2} />
          </span>
          <div>
            <h3 className="text-lg font-bold text-ink">Transaksi Layanan</h3>
            <p className="text-xs text-muted">Pulsa, token listrik, atau DANA — di luar keranjang barang.</p>
          </div>
        </div>

        <form onSubmit={kirim} className="mt-4 flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
          {akun.length === 0 && (
            <p className="rounded-xl bg-red-50 p-2 text-xs text-danger">
              Akun saldo belum ada. Jalankan migrasi 009_service.sql lalu muat ulang halaman.
            </p>
          )}
          <label className="block">
            <span className="text-sm font-medium text-ink">Akun saldo *</span>
            <select
              value={accountId}
              onChange={(e) => {
                const idBaru = e.target.value
                setAccountId(idBaru)
                const akunBaru = akun.find((a) => a.account_id === idBaru)
                if (akunBaru) setJenisPilihan(jenisDariNamaAkun(akunBaru.nama))
              }}
              className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3 text-base text-ink outline-none focus:border-navy"
            >
              {akun.map((a) => (
                <option key={a.account_id} value={a.account_id}>
                  {a.nama} — {formatRupiah(a.saldo)}
                </option>
              ))}
            </select>
            {akunDipilih && saldoKurang && (
              <span className="mt-1 block text-xs font-semibold text-danger">
                Saldo akun kurang dari modal. Simpan akan meminta konfirmasi.
              </span>
            )}
          </label>

          <label className="block">
            <span className="text-sm font-medium text-ink">Jenis *</span>
            <select
              value={jenisPilihan}
              onChange={(e) => setJenisPilihan(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3 text-base text-ink outline-none focus:border-navy"
            >
              {PILIHAN_JENIS.map((j) => (
                <option key={j} value={j}>
                  {j}
                </option>
              ))}
              <option value={OPSI_LAINNYA}>Lainnya…</option>
            </select>
            {jenisPilihan === OPSI_LAINNYA && (
              <input
                type="text"
                value={jenisLainnya}
                onChange={(e) => setJenisLainnya(e.target.value)}
                placeholder="Tulis jenis layanan"
                className="mt-2 min-h-11 w-full rounded-xl border border-line px-3 text-base text-ink outline-none focus:border-navy"
              />
            )}
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-sm font-medium text-ink">Nominal *</span>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                value={nominal}
                onChange={(e) => setNominal(e.target.value)}
                placeholder="20000"
                className="mt-1 min-h-11 w-full rounded-xl border border-line px-3 text-base text-ink outline-none focus:border-navy"
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-ink">Harga jual *</span>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                value={hargaJual}
                onChange={(e) => setHargaJual(e.target.value)}
                placeholder="22000"
                className="mt-1 min-h-11 w-full rounded-xl border border-line px-3 text-base text-ink outline-none focus:border-navy"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-sm font-medium text-ink">Modal (harga dari agen) *</span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              value={modal}
              onChange={(e) => setModal(e.target.value)}
              placeholder="20500"
              className="mt-1 min-h-11 w-full rounded-xl border border-line px-3 text-base text-ink outline-none focus:border-navy"
            />
            <span className="mt-1 block text-xs text-muted">
              Modal dipotong dari saldo akun. Laba = harga jual − modal.
            </span>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-ink">Catatan / nomor tujuan</span>
            <input
              type="text"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="0812… atau ID pelanggan (opsional)"
              className="mt-1 min-h-11 w-full rounded-xl border border-line px-3 text-base text-ink outline-none focus:border-navy"
            />
          </label>

          <div>
            <span className="text-sm font-medium text-ink">Metode bayar</span>
            <div className="mt-1 grid grid-cols-4 gap-1 rounded-xl bg-surface p-1">
              {(['tunai', 'qris', 'transfer', 'kasbon'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMetode(m)}
                  className={`min-h-10 rounded-lg text-xs sm:text-sm font-semibold capitalize ${
                    metode === m ? 'bg-sky text-ink' : 'text-muted'
                  }`}
                >
                  {m === 'qris' ? 'QRIS' : m}
                </button>
              ))}
            </div>
          </div>

          {metode === 'qris' && qrisList.length > 0 && (
            <label className="block">
              <span className="text-sm font-medium text-ink">QRIS Tujuan</span>
              <select
                value={qrisAktif?.id ?? ''}
                onChange={(e) => setQrisId(e.target.value)}
                className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3 text-base text-ink outline-none focus:border-navy"
              >
                {qrisList.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.label}
                  </option>
                ))}
              </select>
            </label>
          )}

          {metode === 'transfer' && (
            <div className="space-y-2 rounded-xl border border-line bg-surface p-3">
              <label className="block">
                <span className="text-xs font-semibold text-ink">Bank / Rekening Tujuan *</span>
                <select
                  value={rekeningId}
                  onChange={(e) => setRekeningId(e.target.value)}
                  className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink outline-none focus:border-navy"
                >
                  <option value="">— pilih bank / rekening —</option>
                  {rekeningList.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.nama_bank} • {r.nomor_rekening} (a.n. {r.atas_nama})
                    </option>
                  ))}
                </select>
              </label>
              {rekeningAktif && (
                <div className="rounded-lg bg-white p-2.5 text-xs border border-line">
                  <p className="font-bold text-ink">{rekeningAktif.nama_bank}</p>
                  <p className="font-mono text-base font-bold text-ink">{rekeningAktif.nomor_rekening}</p>
                  <p className="text-muted">a.n. {rekeningAktif.atas_nama}</p>
                </div>
              )}
            </div>
          )}

          {metode === 'kasbon' && (
            <label className="block">
              <span className="text-sm font-medium text-ink">Pelanggan *</span>
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3 text-base text-ink outline-none focus:border-navy"
              >
                <option value="">— pilih pelanggan —</option>
                {pelanggan.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nama}
                  </option>
                ))}
              </select>
            </label>
          )}

          {!nonTunai && (
            <>
              <label className="block">
                <span className="text-sm font-medium text-ink">
                  Uang diterima {metode === 'tunai' ? '*' : '(opsional)'}
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  value={uangDiterima}
                  onChange={(e) => setUangDiterima(e.target.value)}
                  placeholder={metode === 'tunai' ? String(total || '') : '0 bila belum bayar'}
                  className="mt-1 min-h-11 w-full rounded-xl border border-line px-3 text-base text-ink outline-none focus:border-navy"
                />
                {metode === 'kasbon' && sisaHutang > 0 && (
                  <span className="mt-1 block text-xs font-semibold text-warn">
                    Sisa jadi kasbon {formatRupiah(sisaHutang)}
                  </span>
                )}
              </label>

              {/* Kolom kembalian otomatis dari hitungan uang diterima − harga jual */}
              <label className="block">
                <span className="text-sm font-medium text-ink">Kembalian</span>
                <input
                  type="text"
                  readOnly
                  tabIndex={-1}
                  value={formatRupiah(kembalian)}
                  className="mt-1 min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-base font-bold text-ink outline-none"
                />
              </label>
            </>
          )}

          <div className="rounded-xl bg-surface p-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted">Total dibayar pelanggan</span>
              <span className="font-bold text-ink">{formatRupiah(total)}</span>
            </div>
            <div className="mt-1 flex justify-between">
              <span className="text-muted">Laba</span>
              <span className="font-semibold text-ok">
                {formatRupiah(Math.round(angka(hargaJual) - angka(modal)))}
              </span>
            </div>
          </div>

          {error && <p className="rounded-xl bg-red-50 p-2 text-xs text-danger">{error}</p>}
          </div>

          <div className="mt-3 flex gap-2 pt-1 shrink-0 border-t border-line/50">
            <button type="button" onClick={onTutup} className="btn-sekunder flex-1">
              Batal
            </button>
            <button
              type="submit"
              disabled={mutSimpan.isPending || (metode === 'transfer' && !rekeningAktif)}
              className="btn-utama flex-1"
            >
              {mutSimpan.isPending ? 'Menyimpan…' : 'Simpan Layanan'}
            </button>
          </div>
        </form>
      </div>

      {/* Konfirmasi saldo akun tidak cukup */}
      {konfirmasiSaldo && (
        <div className="animasi-latar fixed inset-0 z-60 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5">
            <h3 className="text-lg font-bold text-danger">Saldo Tidak Cukup</h3>
            <p className="mt-2 text-sm text-ink">{konfirmasiSaldo}</p>
            <p className="mt-2 text-xs text-muted">
              Apakah saldo fisik di aplikasi agen memang masih ada? Jika lanjut, saldo akun akan menjadi
              minus dan perlu dikoreksi lewat menu Saldo Layanan.
            </p>
            <div className="mt-5 flex gap-2">
              <button type="button" onClick={() => setKonfirmasiSaldo(null)} className="btn-sekunder flex-1">
                Batal
              </button>
              <button
                type="button"
                disabled={mutSimpan.isPending}
                onClick={() => {
                  setKonfirmasiSaldo(null)
                  mutSimpan.mutate(true)
                }}
                className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-danger px-4 text-sm font-bold text-white disabled:opacity-60"
              >
                {mutSimpan.isPending ? 'Menyimpan…' : 'Tetap Lanjut'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
