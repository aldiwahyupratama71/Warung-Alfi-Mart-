import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowUpRight, HandCoins, Receipt, ShoppingBasket, TrendingUp } from 'lucide-react'
import { ambilRingkasanLaporan } from '../lib/reports'
import { ambilRingkasanKasbon } from '../lib/debt'
import { ambilProduk } from '../lib/products'
import { deretHarian, rentangTanggal, tanggalJakarta } from '../lib/grafik'
import { formatRupiah, formatStok } from '../lib/format'
import GrafikBatang from '../components/GrafikBatang'
import KartuStatistik from '../components/KartuStatistik'
import FotoProduk from '../components/FotoProduk'

/**
 * Beranda: ringkasan hari ini, grafik 7 hari, produk terlaris,
 * transaksi terakhir, dan stok menipis.
 * Semua data dibaca lewat fungsi yang sudah ada — tidak ada perubahan backend.
 */
export default function Beranda() {
  const hariIni = tanggalJakarta()
  const mulai = rentangTanggal(7)[0]

  const qLaporan = useQuery({
    queryKey: ['beranda', mulai, hariIni],
    queryFn: () => ambilRingkasanLaporan(mulai, hariIni),
  })
  const qKasbon = useQuery({ queryKey: ['kasbon-ringkasan'], queryFn: ambilRingkasanKasbon })
  const qProduk = useQuery({ queryKey: ['produk'], queryFn: ambilProduk })

  const penjualan = qLaporan.data?.penjualan ?? []
  const deret = deretHarian(penjualan, 7)
  const hari = deret[deret.length - 1]
  const kemarin = deret[deret.length - 2]

  // Pengeluaran & kerugian hari ini dipakai untuk menghitung laba bersih
  const pengeluaranHariIni = (qLaporan.data?.pengeluaran ?? [])
    .filter((e) => e.tanggal === hariIni)
    .reduce((total, e) => total + Number(e.jumlah), 0)

  const kerugianHariIni = (qLaporan.data?.kerugian ?? [])
    .filter((l) => tanggalJakarta(new Date(l.dibuat_pada)) === hariIni)
    .reduce(
      (total, l) =>
        total +
        Math.abs(Number(l.jumlah)) * Number(l.harga_modal ?? l.products?.harga_modal ?? 0),
      0,
    )

  const labaBersih = hari.laba - pengeluaranHariIni - kerugianHariIni
  const selisih = hari.omzet - kemarin.omzet
  const persenSelisih = kemarin.omzet > 0 ? Math.round((selisih / kemarin.omzet) * 100) : 0

  const kasbon = qKasbon.data ?? []
  const kasbonAktif = kasbon.filter((k) => k.saldo > 0)
  const totalKasbon = kasbonAktif.reduce((total, k) => total + k.saldo, 0)

  const produk = qProduk.data ?? []
  const fotoProduk = new Map(produk.map((p) => [p.id, p.foto_path]))
  const terlaris = (qLaporan.data?.terlaris ?? []).slice(0, 4)
  const transaksiTerakhir = penjualan.slice(0, 4)

  const stokMenipis = produk
    .filter((p) => p.aktif && p.stok <= p.stok_minimum)
    .sort((a, b) => a.stok / Math.max(a.stok_minimum, 1) - b.stok / Math.max(b.stok_minimum, 1))
    .slice(0, 4)

  // Saldo layanan yang sudah menyentuh batas minimum
  const saldoMenipis = (qLaporan.data?.akunLayanan ?? []).filter(
    (a) => a.aktif && a.saldo <= a.saldo_minimum,
  )

  if (qLaporan.isPending) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-bold">Beranda</h1>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl border border-line bg-white" />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-2xl border border-line bg-white" />
      </div>
    )
  }

  if (qLaporan.isError) {
    return (
      <div className="kartu">
        <p className="font-bold">Gagal memuat Beranda</p>
        <p className="mt-1 text-sm text-muted">{(qLaporan.error as Error).message}</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">Beranda</h1>
          <p className="text-xs text-muted">Ringkasan warung hari ini.</p>
        </div>
        <Link
          to="/laporan"
          className="flex min-h-11 items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-xs font-semibold"
        >
          Laporan lengkap
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </header>

      {/* 4 kartu: laptop 4 kolom, HP 2 kolom */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KartuStatistik
          label="Omzet hari ini"
          nilai={formatRupiah(hari.omzet)}
          sub={
            kemarin.omzet > 0
              ? `${selisih >= 0 ? '+' : '−'}${Math.abs(persenSelisih)}% vs kemarin`
              : 'Belum ada omzet kemarin'
          }
          ikon={TrendingUp}
        />
        <KartuStatistik
          label="Laba bersih"
          nilai={formatRupiah(labaBersih)}
          sub="Setelah pengeluaran & kerugian"
          ikon={ShoppingBasket}
        />
        <KartuStatistik
          label="Transaksi"
          nilai={String(hari.transaksi)}
          sub="Transaksi selesai hari ini"
          ikon={Receipt}
        />
        <KartuStatistik
          label="Kasbon belum dibayar"
          nilai={formatRupiah(totalKasbon)}
          sub={`${kasbonAktif.length} pelanggan`}
          ikon={HandCoins}
          aksen={totalKasbon > 0 ? 'peringatan' : 'biasa'}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <GrafikBatang data={deret} tautanLaporan />

          {/* Transaksi terakhir */}
          <section className="kartu">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold">Transaksi terakhir</h2>
              <Link to="/kasir" className="flex min-h-11 items-center text-xs font-semibold text-navy">
                Buka Kasir
              </Link>
            </div>

            {transaksiTerakhir.length === 0 ? (
              <p className="mt-3 text-sm text-muted">Belum ada transaksi 7 hari terakhir.</p>
            ) : (
              <ul className="mt-2 divide-y divide-line">
                {transaksiTerakhir.map((s) => {
                  const namaItem = (s.sale_items ?? [])
                    .map((i) => i.products?.nama)
                    .filter(Boolean)
                    .slice(0, 2)
                    .join(', ')
                  const jumlahItem = (s.sale_items ?? []).length
                  const jam = new Date(s.waktu).toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit',
                    timeZone: 'Asia/Jakarta',
                  })
                  return (
                    <li key={s.id} className="flex items-center gap-3 py-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-soft text-navy">
                        <Receipt className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">
                          {namaItem || (s.jenis === 'layanan' ? 'Layanan' : 'Transaksi')}
                          {jumlahItem > 2 ? ` +${jumlahItem - 2}` : ''}
                        </p>
                        <p className="text-[11px] text-muted">
                          {jam} • {s.metode_bayar === 'kasbon' ? 'Kasbon' : 'Tunai'}
                          {s.customers?.nama ? ` • ${s.customers.nama}` : ''}
                        </p>
                      </div>
                      <p className="shrink-0 text-sm font-bold">{formatRupiah(s.total)}</p>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-4">
          {/* Produk terlaris */}
          <section className="kartu">
            <h2 className="text-base font-bold">Produk terlaris</h2>
            <p className="text-[11px] text-muted">7 hari terakhir</p>

            {terlaris.length === 0 ? (
              <p className="mt-3 text-sm text-muted">Belum ada penjualan.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {terlaris.map((p) => (
                  <li key={p.product_id} className="flex items-center gap-3">
                    <FotoProduk nama={p.nama} fotoPath={fotoProduk.get(p.product_id) ?? null} ukuran={40} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{p.nama}</p>
                      <p className="text-[11px] text-muted">
                        {formatStok(p.total_terjual)} {p.satuan}
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-bold">{formatRupiah(p.total_omzet)}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Stok menipis */}
          <section className="rounded-2xl border border-warn/40 bg-warn-soft p-5">
            <h2 className="text-base font-bold">Stok menipis</h2>

            {stokMenipis.length === 0 ? (
              <p className="mt-2 text-sm text-muted">Semua stok masih aman.</p>
            ) : (
              <>
                <ul className="mt-2 space-y-1.5">
                  {stokMenipis.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-2 text-sm">
                      <span className="truncate">{p.nama}</span>
                      <span className="shrink-0 font-bold">
                        {formatStok(p.stok)} {p.satuan}
                      </span>
                    </li>
                  ))}
                </ul>
                <Link to="/daftar-belanja" className="btn-utama mt-4 w-full">
                  Buka Daftar Belanja
                </Link>
              </>
            )}
          </section>

          {/* Saldo layanan menipis */}
          <section className="rounded-2xl border border-warn/40 bg-warn-soft p-5">
            <h2 className="text-base font-bold">Saldo layanan menipis</h2>

            {saldoMenipis.length === 0 ? (
              <p className="mt-2 text-sm text-muted">Saldo pulsa, token, dan DANA masih aman.</p>
            ) : (
              <>
                <ul className="mt-2 space-y-1.5">
                  {saldoMenipis.map((a) => (
                    <li key={a.account_id} className="flex items-center justify-between gap-2 text-sm">
                      <span className="truncate">{a.nama}</span>
                      <span className="shrink-0 font-bold">{formatRupiah(a.saldo)}</span>
                    </li>
                  ))}
                </ul>
                <Link to="/saldo-layanan" className="btn-utama mt-4 w-full">
                  Isi Saldo Layanan
                </Link>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
