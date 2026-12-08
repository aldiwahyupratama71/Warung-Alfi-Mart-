import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { formatRupiah, formatStok } from '../lib/format'
import { ambilProduk } from '../lib/products'
import { ambilRingkasanLaporan, unduhCsvLaporan } from '../lib/reports'

function getTanggalLokal(offsetHari = 0): string {
  const d = new Date()
  d.setDate(d.getDate() + offsetHari)
  return d.toLocaleDateString('sv-SE') // YYYY-MM-DD
}

export default function HalamanLaporan() {
  const [preset, setPreset] = useState<'hari_ini' | '7_hari' | '30_hari' | 'kustom'>('hari_ini')
  const [tglMulai, setTglMulai] = useState(getTanggalLokal(0))
  const [tglSelesai, setTglSelesai] = useState(getTanggalLokal(0))

  function pilihPreset(p: 'hari_ini' | '7_hari' | '30_hari' | 'kustom') {
    setPreset(p)
    const hariIni = getTanggalLokal(0)
    if (p === 'hari_ini') {
      setTglMulai(hariIni)
      setTglSelesai(hariIni)
    } else if (p === '7_hari') {
      setTglMulai(getTanggalLokal(-6))
      setTglSelesai(hariIni)
    } else if (p === '30_hari') {
      setTglMulai(getTanggalLokal(-29))
      setTglSelesai(hariIni)
    }
  }

  const qLaporan = useQuery({
    queryKey: ['laporan', tglMulai, tglSelesai],
    queryFn: () => ambilRingkasanLaporan(tglMulai, tglSelesai),
  })

  const qProduk = useQuery({ queryKey: ['produk'], queryFn: ambilProduk })

  const stokMenipis = useMemo(() => {
    return (qProduk.data ?? []).filter((p) => p.aktif && p.stok <= p.stok_minimum)
  }, [qProduk.data])

  const ringkasan = qLaporan.data?.ringkasan
  const penjualan = qLaporan.data?.penjualan ?? []
  const pengeluaran = qLaporan.data?.pengeluaran ?? []
  const kerugian = qLaporan.data?.kerugian ?? []
  const belanja = qLaporan.data?.belanja ?? []
  const pelanggan = qLaporan.data?.pelanggan ?? []
  const entriHutang = qLaporan.data?.entriHutang ?? []
  const terlaris = qLaporan.data?.terlaris ?? []
  const akunLayanan = qLaporan.data?.akunLayanan ?? []
  const entriLayanan = qLaporan.data?.entriLayanan ?? []
  const itemLayanan = qLaporan.data?.itemLayanan ?? []
  const qrCodes = qLaporan.data?.qrCodes ?? []

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-neutral-900">Laporan & Ringkasan</h2>
          <p className="text-xs text-neutral-500">Pantau omzet, laba kotor, pengeluaran, kerugian barang, dan laba bersih.</p>
        </div>

        <div className="flex flex-col items-end gap-1">
          <button
            type="button"
            disabled={
              penjualan.length === 0 &&
              pengeluaran.length === 0 &&
              kerugian.length === 0 &&
              belanja.length === 0 &&
              pelanggan.length === 0 &&
              entriHutang.length === 0 &&
              entriLayanan.length === 0 &&
              qrCodes.length === 0
            }
            onClick={() =>
              unduhCsvLaporan(
                penjualan,
                pengeluaran,
                kerugian,
                belanja,
                pelanggan,
                entriHutang,
                akunLayanan,
                entriLayanan,
                itemLayanan,
                qrCodes,
                tglMulai,
                tglSelesai,
              )
            }
            className="min-h-11 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-700 shadow-xs hover:bg-neutral-50 disabled:opacity-50"
          >
            Unduh CSV
          </button>
          <p className="text-[11px] text-amber-700">
            CSV berisi nomor rekening Anda — simpan dengan aman.
          </p>
        </div>
      </div>

      {/* Filter Periode */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['hari_ini', 'Hari Ini'],
              ['7_hari', '7 Hari Terakhir'],
              ['30_hari', '30 Hari Terakhir'],
              ['kustom', 'Pilih Tanggal'],
            ] as const
          ).map(([kode, label]) => (
            <button
              key={kode}
              type="button"
              onClick={() => pilihPreset(kode)}
              className={`min-h-10 rounded-xl px-4 text-xs font-semibold ${
                preset === kode
                  ? 'bg-brand-600 text-white'
                  : 'border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {preset === 'kustom' && (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label className="text-xs font-medium text-neutral-600">
              Dari:
              <input
                type="date"
                value={tglMulai}
                onChange={(e) => setTglMulai(e.target.value)}
                className="ml-2 min-h-10 rounded-xl border border-neutral-300 px-3 text-sm"
              />
            </label>
            <label className="text-xs font-medium text-neutral-600">
              Sampai:
              <input
                type="date"
                value={tglSelesai}
                onChange={(e) => setTglSelesai(e.target.value)}
                className="ml-2 min-h-10 rounded-xl border border-neutral-300 px-3 text-sm"
              />
            </label>
          </div>
        )}
      </div>

      {/* Kartu Ringkasan */}
      {qLaporan.isPending ? (
        <p className="text-sm text-neutral-500">Menghitung laporan…</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-medium text-neutral-500">Omzet Barang ({ringkasan?.totalTransaksiPeriode ?? 0} struk)</p>
            <p className="mt-1 text-xl font-bold text-neutral-900">
              {formatRupiah(ringkasan?.totalOmzetPeriode ?? 0)}
            </p>
          </div>

          <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-medium text-neutral-500">Laba Kotor (Barang + Layanan)</p>
            <p className="mt-1 text-xl font-bold text-neutral-900">
              {formatRupiah(ringkasan?.totalLabaKotorPeriode ?? 0)}
            </p>
          </div>

          <div className="rounded-2xl border border-red-200 bg-red-50/40 p-4 shadow-xs">
            <p className="text-xs font-medium text-red-700">Total Pengeluaran</p>
            <p className="mt-1 text-xl font-bold text-red-600">
              -{formatRupiah(ringkasan?.totalPengeluaranPeriode ?? 0)}
            </p>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-4 shadow-xs">
            <p className="text-xs font-medium text-amber-800">Kerugian Barang</p>
            <p className="mt-1 text-xl font-bold text-amber-700">
              -{formatRupiah(ringkasan?.totalKerugianPeriode ?? 0)}
            </p>
          </div>

          <div className="rounded-2xl border border-brand-200 bg-brand-50/40 p-4 shadow-xs">
            <p className="text-xs font-medium text-brand-700">Laba Bersih</p>
            <p
              className={`mt-1 text-xl font-bold ${
                (ringkasan?.totalLabaBersihPeriode ?? 0) < 0 ? 'text-red-600' : 'text-brand-700'
              }`}
            >
              {formatRupiah(ringkasan?.totalLabaBersihPeriode ?? 0)}
            </p>
          </div>
        </div>
      )}

      {/* Penjualan per Metode Bayar & Uang Laci */}
      {!qLaporan.isPending && (
        <div className="kartu">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-sm font-bold text-ink">Penjualan per Metode Bayar</h3>
            <p className="text-xs text-muted">Uang laci hanya menghitung transaksi Tunai</p>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="rounded-xl bg-surface p-3 border border-line">
              <p className="text-xs text-muted">Uang Laci (Tunai)</p>
              <p className="mt-1 text-base font-bold text-ink">
                {formatRupiah(ringkasan?.uangLaciTunaiPeriode ?? 0)}
              </p>
            </div>
            <div className="rounded-xl bg-surface p-3">
              <p className="text-xs text-muted">Tunai</p>
              <p className="mt-1 text-base font-bold text-ink">
                {formatRupiah(ringkasan?.totalTunaiPeriode ?? 0)}
              </p>
            </div>
            <div className="rounded-xl bg-surface p-3">
              <p className="text-xs text-muted">QRIS</p>
              <p className="mt-1 text-base font-bold text-sky-text">
                {formatRupiah(ringkasan?.totalQrisPeriode ?? 0)}
              </p>
            </div>
            <div className="rounded-xl bg-surface p-3">
              <p className="text-xs text-muted">Transfer</p>
              <p className="mt-1 text-base font-bold text-sky-text">
                {formatRupiah(ringkasan?.totalTransferPeriode ?? 0)}
              </p>
            </div>
            <div className="rounded-xl bg-amber-50/60 p-3">
              <p className="text-xs text-amber-800">Kasbon</p>
              <p className="mt-1 text-base font-bold text-amber-700">
                {formatRupiah(ringkasan?.totalKasbonPeriode ?? 0)}
              </p>
            </div>
          </div>

          {(ringkasan?.transferPerBank.length ?? 0) > 0 && (
            <div className="mt-4 border-t border-line pt-3">
              <p className="text-xs font-semibold text-muted">Rincian Transfer per Bank / Rekening</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {ringkasan?.transferPerBank.map((b) => (
                  <div
                    key={b.key}
                    className="flex items-center justify-between rounded-xl border border-line bg-surface px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-ink">
                        {b.nama_bank} {b.nomor_rekening !== '-' ? `• ${b.nomor_rekening}` : ''}
                      </p>
                      <p className="truncate text-[11px] text-muted">
                        {b.atas_nama !== '-' ? `a.n. ${b.atas_nama} • ` : ''}
                        {b.jumlah_transaksi} transaksi
                      </p>
                    </div>
                    <p className="shrink-0 pl-2 text-sm font-bold text-sky-text">
                      {formatRupiah(b.total)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Baris Layanan: uang diterima, modal terpakai, laba layanan */}
      {!qLaporan.isPending && (
        <div className="kartu">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-sm font-bold text-ink">
              Layanan ({ringkasan?.jumlahTransaksiLayananPeriode ?? 0} transaksi)
            </h3>
            <p className="text-xs text-muted">Tidak termasuk omzet barang</p>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-surface p-3">
              <p className="text-xs text-muted">Uang diterima</p>
              <p className="mt-1 text-lg font-bold text-ink">
                {formatRupiah(ringkasan?.totalOmzetLayananPeriode ?? 0)}
              </p>
            </div>
            <div className="rounded-xl bg-surface p-3">
              <p className="text-xs text-muted">Modal terpakai (saldo)</p>
              <p className="mt-1 text-lg font-bold text-ink">
                {formatRupiah(ringkasan?.totalModalLayananPeriode ?? 0)}
              </p>
            </div>
            <div className="rounded-xl bg-surface p-3">
              <p className="text-xs text-muted">Laba layanan</p>
              <p className="mt-1 text-lg font-bold text-ok">
                {formatRupiah(ringkasan?.totalLabaLayananPeriode ?? 0)}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Kartu Total Kasbon Belum Dibayar */}
      {!qLaporan.isPending && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 shadow-xs">
          <p className="text-xs font-medium text-amber-800">Total Kasbon Belum Dibayar (Semua Pelanggan)</p>
          <p className="mt-1 text-xl font-bold text-amber-700">
            {formatRupiah(ringkasan?.totalKasbonBelumDibayar ?? 0)}
          </p>
        </div>
      )}

      {/* Peringatan Stok Menipis */}
      {stokMenipis.length > 0 && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4">
          <h3 className="text-sm font-bold text-red-800">
            Stok Menipis ({stokMenipis.length} barang perlu kulakan)
          </h3>
          <ul className="mt-2 grid gap-1.5 text-xs text-red-700 sm:grid-cols-2 lg:grid-cols-3">
            {stokMenipis.map((p) => (
              <li key={p.id} className="rounded-lg bg-white/80 px-3 py-2 font-medium">
                {p.nama}: <span className="font-bold">{formatStok(p.stok)} {p.satuan}</span> (min {formatStok(p.stok_minimum)})
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Produk Terlaris */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs">
        <h3 className="font-bold text-neutral-900">Barang Terlaris di Periode Ini</h3>
        {terlaris.length === 0 ? (
          <p className="py-6 text-center text-sm text-neutral-400">Belum ada penjualan pada periode ini.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-neutral-200 text-xs font-semibold text-neutral-500">
                <tr>
                  <th className="py-2">Nama Barang</th>
                  <th className="py-2 text-right">Terjual</th>
                  <th className="py-2 text-right">Total Omzet</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {terlaris.slice(0, 15).map((t) => (
                  <tr key={t.product_id}>
                    <td className="py-2.5 font-medium text-neutral-900">{t.nama}</td>
                    <td className="py-2.5 text-right font-semibold text-neutral-800">
                      {formatStok(t.total_terjual)} {t.satuan}
                    </td>
                    <td className="py-2.5 text-right font-semibold text-brand-700">
                      {formatRupiah(t.total_omzet)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
