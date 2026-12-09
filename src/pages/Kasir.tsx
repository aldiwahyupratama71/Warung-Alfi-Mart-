import { useEffect, useMemo, useState } from 'react'
import { useAutoAnimate } from '@formkit/auto-animate/react'
import { AlertTriangle, Building2, Check, CheckCircle2, Copy, QrCode as QrIcon, Smartphone } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { formatRupiah, formatStok } from '../lib/format'
import { ambilProduk, type Produk } from '../lib/products'
import {
  ambilRiwayatPenjualan,
  batalkanPenjualan,
  simpanPenjualan,
  type ItemKeranjang,
  type Sale,
} from '../lib/sales'
import { ambilPelanggan, tambahPelanggan, type Customer } from '../lib/debt'
import { ambilAkunLayanan } from '../lib/services'
import { ambilDaftarQr } from '../lib/api'
import ProductSearch from '../components/ProductSearch'
import FotoProduk from '../components/FotoProduk'
import LayananForm from '../components/LayananForm'
import QrGambar from '../components/QrGambar'

export default function HalamanKasir() {
  const qc = useQueryClient()
  const [tab, setTab] = useState<'kasir' | 'riwayat'>('kasir')

  // Animasi halus untuk item keranjang yang masuk/keluar (180 ms, tetap cepat)
  const [refKeranjang] = useAutoAnimate<HTMLDivElement>({ duration: 180 })

  // State Kasir
  const [keranjang, setKeranjang] = useState<ItemKeranjang[]>([])
  const [metodeBayar, setMetodeBayar] = useState<'tunai' | 'qris' | 'transfer' | 'kasbon'>('tunai')
  const [qrTerpilihId, setQrTerpilihId] = useState<string>('')
  const [rekeningTerpilihId, setRekeningTerpilihId] = useState<string>('')
  const [salinRekId, setSalinRekId] = useState<string | null>(null)
  const [customerId, setCustomerId] = useState<string>('')
  const [cariPelanggan, setCariPelanggan] = useState('')
  const [uangDiterima, setUangDiterima] = useState('')
  const [errorKasir, setErrorKasir] = useState<string | null>(null)
  const [suksesBayar, setSuksesBayar] = useState<{
    total: number
    kembalian: number
    metode: 'tunai' | 'qris' | 'transfer' | 'kasbon'
    sisaHutang: number
  } | null>(null)

  // Notifikasi "Transaksi tersimpan" hilang sendiri setelah 2 detik
  useEffect(() => {
    if (!suksesBayar) return
    const timer = setTimeout(() => setSuksesBayar(null), 2000)
    return () => clearTimeout(timer)
  }, [suksesBayar])

  // Modal Tambah Pelanggan Cepat
  const [modalPelanggan, setModalPelanggan] = useState(false)
  const [namaPelangganBaru, setNamaPelangganBaru] = useState('')
  const [telpPelangganBaru, setTelpPelangganBaru] = useState('')
  const [errPelangganBaru, setErrPelangganBaru] = useState<string | null>(null)

  // Modal Konfirmasi Stok Minus
  const [konfirmasiMinus, setKonfirmasiMinus] = useState<string | null>(null)

  // Transaksi layanan (terpisah dari keranjang barang)
  const [modalLayanan, setModalLayanan] = useState(false)
  const [suksesLayanan, setSuksesLayanan] = useState<string | null>(null)

  // Aksi cepat navbar: /kasir?layanan=1 membuka form Layanan lalu membersihkan query
  const [searchParams, setSearchParams] = useSearchParams()
  useEffect(() => {
    if (searchParams.get('layanan') !== '1') return
    setTab('kasir')
    setModalLayanan(true)
    const berikut = new URLSearchParams(searchParams)
    berikut.delete('layanan')
    setSearchParams(berikut, { replace: true })
  }, [searchParams, setSearchParams])

  useEffect(() => {
    if (!suksesLayanan) return
    const timer = setTimeout(() => setSuksesLayanan(null), 2000)
    return () => clearTimeout(timer)
  }, [suksesLayanan])

  // State Riwayat
  const [bukaDetailId, setBukaDetailId] = useState<string | null>(null)
  const [batalItem, setBatalItem] = useState<Sale | null>(null)
  const [errorBatal, setErrorBatal] = useState<string | null>(null)

  const qProduk = useQuery({ queryKey: ['produk'], queryFn: ambilProduk })
  const qRiwayat = useQuery({ queryKey: ['riwayat-penjualan'], queryFn: ambilRiwayatPenjualan })
  const qPelanggan = useQuery({ queryKey: ['pelanggan'], queryFn: () => ambilPelanggan(true) })
  const qAkunLayanan = useQuery({ queryKey: ['layanan-akun'], queryFn: ambilAkunLayanan })
  const qQr = useQuery({ queryKey: ['qr-codes-aktif'], queryFn: () => ambilDaftarQr(true) })

  const produkList = qProduk.data ?? []
  const riwayatList = qRiwayat.data ?? []
  const pelangganList = qPelanggan.data ?? []
  const qrList = qQr.data ?? []

  const qrisList = useMemo(() => qrList.filter((q) => q.jenis === 'qris'), [qrList])
  const rekeningList = useMemo(() => qrList.filter((q) => q.jenis === 'rekening'), [qrList])

  // Pilih otomatis QRIS pertama jika belum memilih
  const qrisAktif = useMemo(() => {
    if (qrisList.length === 0) return null
    return qrisList.find((q) => q.id === qrTerpilihId) ?? qrisList[0]
  }, [qrisList, qrTerpilihId])

  // Untuk Transfer, kasir wajib memilih bank/rekening secara eksplisit
  const rekeningAktif = useMemo(() => {
    if (!rekeningTerpilihId) return null
    return rekeningList.find((r) => r.id === rekeningTerpilihId) ?? null
  }, [rekeningList, rekeningTerpilihId])

  const pelangganTersaring = useMemo(() => {
    const q = cariPelanggan.trim().toLowerCase()
    if (!q) return pelangganList
    return pelangganList.filter(
      (c) => c.nama.toLowerCase().includes(q) || (c.telepon ?? '').includes(q),
    )
  }, [pelangganList, cariPelanggan])

  // Hitung total belanja (subtotal tiap item dibulatkan ke rupiah terdekat)
  const totalBelanja = useMemo(() => {
    return keranjang.reduce((sum, item) => sum + Math.round(item.harga_jual * item.jumlah), 0)
  }, [keranjang])

  const adalahNonTunai = metodeBayar === 'qris' || metodeBayar === 'transfer'
  const uangAngka = adalahNonTunai ? totalBelanja : parseFloat(uangDiterima || '0') || 0
  const kembalian = Math.max(0, Math.round(uangAngka - totalBelanja))
  const sisaHutang = metodeBayar === 'kasbon' ? Math.max(0, Math.round(totalBelanja - uangAngka)) : 0
  const uangKurang = metodeBayar === 'tunai' && totalBelanja > 0 && uangAngka < totalBelanja

  function tambahKeKeranjang(p: Produk) {
    setSuksesBayar(null)
    setErrorKasir(null)
    setKeranjang((prev) => {
      const ada = prev.find((x) => x.product_id === p.id)
      if (ada) {
        return prev.map((x) =>
          x.product_id === p.id ? { ...x, jumlah: Number((x.jumlah + 1).toFixed(3)) } : x,
        )
      }
      return [
        ...prev,
        {
          product_id: p.id,
          nama: p.nama,
          satuan: p.satuan,
          harga_jual: p.harga_jual,
          stok_saat_ini: p.stok,
          jumlah: 1,
          foto_path: p.foto_path,
        },
      ]
    })
  }

  function ubahJumlah(product_id: string, jumlahBaru: number) {
    if (jumlahBaru <= 0) {
      setKeranjang((prev) => prev.filter((x) => x.product_id !== product_id))
      return
    }
    setKeranjang((prev) =>
      prev.map((x) =>
        x.product_id === product_id ? { ...x, jumlah: Number(jumlahBaru.toFixed(3)) } : x,
      ),
    )
  }

  const mutSimpan = useMutation({
    mutationFn: async (izinkanStokMinus: boolean) => {
      const items = keranjang.map((k) => ({
        product_id: k.product_id,
        jumlah: k.jumlah,
        izinkan_stok_minus: izinkanStokMinus,
      }))
      const pembayaranRefId =
        metodeBayar === 'qris'
          ? (qrisAktif?.id ?? null)
          : metodeBayar === 'transfer'
            ? (rekeningAktif?.id ?? null)
            : null

      await simpanPenjualan(
        items,
        uangAngka,
        metodeBayar,
        metodeBayar === 'kasbon' ? customerId : null,
        pembayaranRefId,
      )
    },
    onSuccess: () => {
      setSuksesBayar({ total: totalBelanja, kembalian, metode: metodeBayar, sisaHutang })
      setKeranjang([])
      setUangDiterima('')
      setMetodeBayar('tunai')
      setRekeningTerpilihId('')
      setCustomerId('')
      setCariPelanggan('')
      setKonfirmasiMinus(null)
      setErrorKasir(null)
      qc.invalidateQueries({ queryKey: ['produk'] })
      qc.invalidateQueries({ queryKey: ['riwayat-penjualan'] })
      qc.invalidateQueries({ queryKey: ['riwayat-stok'] })
      qc.invalidateQueries({ queryKey: ['kasbon'] })
      qc.invalidateQueries({ queryKey: ['laporan'] })
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan transaksi.'
      if (msg.toLowerCase().includes('stok') && msg.toLowerCase().includes('tidak cukup')) {
        setKonfirmasiMinus(msg)
      } else {
        setErrorKasir(msg)
      }
    },
  })

  const mutPelangganBaru = useMutation({
    mutationFn: async () => {
      if (!namaPelangganBaru.trim()) throw new Error('Nama pelanggan wajib diisi.')
      return await tambahPelanggan({ nama: namaPelangganBaru, telepon: telpPelangganBaru })
    },
    onSuccess: (baru: Customer) => {
      qc.invalidateQueries({ queryKey: ['pelanggan'] })
      qc.invalidateQueries({ queryKey: ['kasbon'] })
      setCustomerId(baru.id)
      setModalPelanggan(false)
      setNamaPelangganBaru('')
      setTelpPelangganBaru('')
      setErrPelangganBaru(null)
    },
    onError: (err) => setErrPelangganBaru(err instanceof Error ? err.message : 'Gagal menambah pelanggan.'),
  })

  const mutBatal = useMutation({
    mutationFn: (sale_id: string) => batalkanPenjualan(sale_id),
    onSuccess: () => {
      setBatalItem(null)
      setErrorBatal(null)
      qc.invalidateQueries({ queryKey: ['produk'] })
      qc.invalidateQueries({ queryKey: ['riwayat-penjualan'] })
      qc.invalidateQueries({ queryKey: ['riwayat-stok'] })
      qc.invalidateQueries({ queryKey: ['kasbon'] })
      qc.invalidateQueries({ queryKey: ['laporan'] })
    },
    onError: (err) => {
      setErrorBatal(err instanceof Error ? err.message : 'Gagal membatalkan transaksi.')
    },
  })

  // Kelompokkan riwayat penjualan per hari (zona Asia/Jakarta)
  const riwayatPerHari = useMemo(() => {
    const grup: Record<string, Sale[]> = {}
    for (const s of riwayatList) {
      const tgl = new Date(s.waktu).toLocaleDateString('id-ID', {
        timeZone: 'Asia/Jakarta',
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
      if (!grup[tgl]) grup[tgl] = []
      grup[tgl].push(s)
    }
    return Object.entries(grup)
  }, [riwayatList])

  function formatJam(iso: string) {
    return new Date(iso).toLocaleTimeString('id-ID', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  return (
    <div className="space-y-4">
      {/* Header + Tab Kasir / Riwayat */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex rounded-xl bg-neutral-200 p-1">
          <button
            type="button"
            onClick={() => setTab('kasir')}
            className={`min-h-10 rounded-lg px-4 text-xs font-semibold ${
              tab === 'kasir' ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-600'
            }`}
          >
            Kasir
          </button>
          <button
            type="button"
            onClick={() => setTab('riwayat')}
            className={`min-h-10 rounded-lg px-4 text-xs font-semibold ${
              tab === 'riwayat' ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-600'
            }`}
          >
            Riwayat Penjualan
          </button>
        </div>
      </div>

      {tab === 'kasir' && (
        <div className="space-y-4 lg:grid lg:grid-cols-12 lg:gap-6 lg:space-y-0">
          {/* Kolom Kiri (HP: atas) = Pencarian & Keranjang */}
          <div className="space-y-4 lg:col-span-7">
            {/* Transaksi layanan: terpisah dari keranjang barang */}
            <button
              type="button"
              onClick={() => setModalLayanan(true)}
              className="btn-utama w-full"
            >
              <Smartphone size={18} strokeWidth={2} aria-hidden="true" />
              Layanan — Pulsa / Token Listrik / DANA
            </button>

            <ProductSearch
              produkList={produkList.filter((p) => p.aktif)}
              onPilih={tambahKeKeranjang}
              placeholder="Ketik nama barang untuk masuk keranjang..."
            />

            {/* Notifikasi Sukses Bayar — hilang sendiri setelah 2 detik */}
            {suksesBayar && (
              <div className="animasi-muncul flex gap-3 rounded-2xl border border-brand-200 bg-brand-50 p-4 text-brand-900">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-ok" aria-hidden="true" />
                <div className="min-w-0">
                <p className="font-bold">Transaksi tersimpan</p>
                {suksesBayar.metode === 'tunai' ? (
                  <p className="mt-1 text-sm">
                    Total: <span className="font-semibold">{formatRupiah(suksesBayar.total)}</span> • Kembalian:{' '}
                    <span className="text-lg font-bold text-brand-700">{formatRupiah(suksesBayar.kembalian)}</span>
                  </p>
                ) : suksesBayar.metode === 'qris' || suksesBayar.metode === 'transfer' ? (
                  <p className="mt-1 text-sm">
                    Total: <span className="font-semibold">{formatRupiah(suksesBayar.total)}</span> • Metode:{' '}
                    <span className="font-bold text-sky-text">
                      {suksesBayar.metode === 'qris' ? 'QRIS' : 'Transfer Bank'}
                    </span>
                  </p>
                ) : (
                  <p className="mt-1 text-sm">
                    Total: <span className="font-semibold">{formatRupiah(suksesBayar.total)}</span> • Masuk Kasbon:{' '}
                    <span className="text-lg font-bold text-amber-700">{formatRupiah(suksesBayar.sisaHutang)}</span>
                  </p>
                )}
                </div>
              </div>
            )}

            {/* Notifikasi layanan tersimpan — hilang sendiri setelah 2 detik */}
            {suksesLayanan && (
              <div className="animasi-muncul flex gap-3 rounded-2xl border border-sky/40 bg-sky-soft p-4 text-ink">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-ok" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="font-bold">{suksesLayanan}</p>
                  <p className="mt-1 text-sm">Saldo akun sudah dikurangi modal layanan.</p>
                </div>
              </div>
            )}

            {/* Keranjang Belanja */}
            <div ref={refKeranjang} className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
                <h3 className="font-bold text-neutral-900">Keranjang ({keranjang.length} item)</h3>
                {keranjang.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setKeranjang([])}
                    className="text-xs font-medium text-red-600 hover:underline"
                  >
                    Kosongkan
                  </button>
                )}
              </div>

              {keranjang.length === 0 ? (
                <p className="py-8 text-center text-sm text-neutral-400">
                  Keranjang kosong. Cari dan ketuk barang di atas.
                </p>
              ) : (
                <ul className="divide-y divide-neutral-100">
                  {keranjang.map((item) => {
                    const subtotal = Math.round(item.harga_jual * item.jumlah)
                    const stokKurang = item.jumlah > item.stok_saat_ini
                    return (
                      <li key={item.product_id} className="py-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 items-start gap-2.5">
                            <FotoProduk nama={item.nama} fotoPath={item.foto_path} ukuran={36} />
                            <div>
                              <p className="font-semibold text-neutral-900">{item.nama}</p>
                              <p className="text-xs text-neutral-500">
                                {formatRupiah(item.harga_jual)} / {item.satuan}
                                {stokKurang && (
                                  <span className="ml-2 font-semibold text-red-600">
                                    (Stok sisa {formatStok(item.stok_saat_ini)})
                                  </span>
                                )}
                              </p>
                            </div>
                          </div>
                          <p className="shrink-0 font-bold text-neutral-900">{formatRupiah(subtotal)}</p>
                        </div>

                        <div className="mt-2 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => ubahJumlah(item.product_id, item.jumlah - 1)}
                              className="flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-300 text-lg font-bold text-neutral-700 hover:bg-neutral-100"
                            >
                              -
                            </button>
                            <input
                              type="number"
                              step="0.001"
                              min="0.001"
                              value={item.jumlah}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value)
                                if (!isNaN(val) && val >= 0) ubahJumlah(item.product_id, val)
                              }}
                              className="h-10 w-20 rounded-xl border border-neutral-300 text-center text-base font-semibold outline-none focus:border-brand-600"
                            />
                            <button
                              type="button"
                              onClick={() => ubahJumlah(item.product_id, item.jumlah + 1)}
                              className="flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-300 text-lg font-bold text-neutral-700 hover:bg-neutral-100"
                            >
                              +
                            </button>
                            <span className="ml-1 text-xs text-neutral-500">{item.satuan}</span>
                          </div>

                          <button
                            type="button"
                            onClick={() => ubahJumlah(item.product_id, 0)}
                            className="min-h-10 px-2 text-xs font-medium text-red-600"
                          >
                            Hapus
                          </button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </div>

          {/* Kolom Kanan (HP: bawah) = Pembayaran */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs">
              <div className="flex items-baseline justify-between border-b border-neutral-100 pb-3">
                <span className="text-sm font-medium text-neutral-600">Total Belanja</span>
                <span className="text-2xl font-bold text-brand-700">{formatRupiah(totalBelanja)}</span>
              </div>

              <div className="mt-4 space-y-3">
                {/* Pilihan Metode Bayar: Tunai / QRIS / Transfer / Kasbon */}
                <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-neutral-100 p-1">
                  <button
                    type="button"
                    onClick={() => setMetodeBayar('tunai')}
                    className={`min-h-10 rounded-lg text-xs sm:text-sm font-bold ${
                      metodeBayar === 'tunai' ? 'bg-white text-brand-700 shadow-xs' : 'text-neutral-600'
                    }`}
                  >
                    Tunai
                  </button>
                  <button
                    type="button"
                    onClick={() => setMetodeBayar('qris')}
                    className={`min-h-10 rounded-lg text-xs sm:text-sm font-bold ${
                      metodeBayar === 'qris' ? 'bg-sky text-ink shadow-xs' : 'text-neutral-600'
                    }`}
                  >
                    QRIS
                  </button>
                  <button
                    type="button"
                    onClick={() => setMetodeBayar('transfer')}
                    className={`min-h-10 rounded-lg text-xs sm:text-sm font-bold ${
                      metodeBayar === 'transfer' ? 'bg-sky text-ink shadow-xs' : 'text-neutral-600'
                    }`}
                  >
                    Transfer
                  </button>
                  <button
                    type="button"
                    onClick={() => setMetodeBayar('kasbon')}
                    className={`min-h-10 rounded-lg text-xs sm:text-sm font-bold ${
                      metodeBayar === 'kasbon' ? 'bg-amber-500 text-white shadow-xs' : 'text-neutral-600'
                    }`}
                  >
                    Kasbon
                  </button>
                </div>

                {/* Pemilih Pelanggan saat Kasbon */}
                {metodeBayar === 'kasbon' && (
                  <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/50 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-amber-900">Pilih Pelanggan *</span>
                      <button
                        type="button"
                        onClick={() => {
                          setErrPelangganBaru(null)
                          setModalPelanggan(true)
                        }}
                        className="text-xs font-bold text-brand-700 hover:underline"
                      >
                        + Pelanggan Baru
                      </button>
                    </div>
                    <input
                      type="search"
                      value={cariPelanggan}
                      onChange={(e) => setCariPelanggan(e.target.value)}
                      placeholder="Cari nama pelanggan..."
                      className="min-h-10 w-full rounded-lg border border-amber-200 bg-white px-2.5 text-sm outline-none focus:border-amber-500"
                    />
                    <select
                      value={customerId}
                      onChange={(e) => setCustomerId(e.target.value)}
                      className="min-h-11 w-full rounded-lg border border-amber-300 bg-white px-2.5 text-sm font-medium outline-none focus:border-amber-600"
                    >
                      <option value="">-- Pilih Pelanggan --</option>
                      {pelangganTersaring.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nama} {c.telepon ? `(${c.telepon})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {metodeBayar === 'qris' ? (
                  <div className="space-y-3">
                    {qrisList.length === 0 ? (
                      <div className="rounded-xl border border-line bg-page p-4 text-center text-sm text-muted space-y-2">
                        <QrIcon className="mx-auto h-7 w-7 text-muted" aria-hidden="true" />
                        <p>Belum ada gambar QRIS yang diunggah.</p>
                        <Link
                          to="/qr-bayar"
                          className="inline-flex min-h-10 items-center rounded-xl bg-sky px-4 text-xs font-semibold text-ink"
                        >
                          Tambah QRIS
                        </Link>
                      </div>
                    ) : (
                      <div className="space-y-3 rounded-2xl border border-line bg-page p-3">
                        {/* Pemilih QRIS */}
                        {qrisList.length > 1 && (
                          <div className="flex flex-wrap gap-1.5">
                            {qrisList.map((q) => (
                              <button
                                key={q.id}
                                type="button"
                                onClick={() => setQrTerpilihId(q.id)}
                                className={`min-h-9 rounded-lg px-3 text-xs font-semibold ${
                                  qrisAktif?.id === q.id
                                    ? 'bg-sky text-ink'
                                    : 'border border-line bg-white text-muted hover:text-ink'
                                }`}
                              >
                                {q.label}
                              </button>
                            ))}
                          </div>
                        )}

                        {qrisAktif && (
                          <div className="flex flex-col items-center gap-2 rounded-xl bg-white p-3 border border-line">
                            <span className="text-xs font-semibold text-muted">
                              {qrisAktif.label}
                            </span>
                            <QrGambar
                              filePath={qrisAktif.file_path}
                              alt={qrisAktif.label}
                              className="w-full max-w-[280px] aspect-square"
                            />
                            <div className="mt-1 text-center">
                              <p className="text-xs font-medium text-muted">Total yang harus dibayar</p>
                              <p className="text-3xl font-extrabold tracking-tight text-ink">
                                {formatRupiah(totalBelanja)}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-between rounded-xl bg-page px-3 py-2 text-xs text-muted">
                      <span>Uang diterima (otomatis sama total)</span>
                      <span className="font-bold text-ink">{formatRupiah(totalBelanja)}</span>
                    </div>

                    <div className="flex items-start gap-2 rounded-xl border border-warn/40 bg-amber-50 p-3 text-xs font-medium text-amber-900">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warn" aria-hidden="true" />
                      <span>
                        Cek notifikasi atau mutasi bank sebelum menyimpan. Aplikasi tidak memverifikasi pembayaran secara otomatis.
                      </span>
                    </div>
                  </div>
                ) : metodeBayar === 'transfer' ? (
                  <div className="space-y-3">
                    {rekeningList.length === 0 ? (
                      <div className="rounded-xl border border-line bg-page p-4 text-center text-sm text-muted space-y-2">
                        <Building2 className="mx-auto h-7 w-7 text-muted" aria-hidden="true" />
                        <p>Belum ada rekening bank / dompet digital yang disimpan.</p>
                        <Link
                          to="/qr-bayar"
                          className="inline-flex min-h-10 items-center rounded-xl bg-sky px-4 text-xs font-semibold text-ink"
                        >
                          Tambah Rekening
                        </Link>
                      </div>
                    ) : (
                      <div className="space-y-3 rounded-2xl border border-line bg-page p-3">
                        <div className="space-y-1.5">
                          <p className="text-xs font-semibold text-ink">
                            Pilih Bank / Rekening Tujuan *
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {rekeningList.map((r) => (
                              <button
                                key={r.id}
                                type="button"
                                onClick={() => setRekeningTerpilihId(r.id)}
                                className={`min-h-10 rounded-xl px-3 text-xs font-semibold ${
                                  rekeningAktif?.id === r.id
                                    ? 'bg-ink text-white shadow-xs'
                                    : 'border border-line bg-white text-ink hover:bg-page'
                                }`}
                              >
                                {r.nama_bank} {r.atas_nama ? `• ${r.atas_nama}` : ''}
                              </button>
                            ))}
                          </div>
                        </div>

                        {!rekeningAktif ? (
                          <div className="rounded-xl border border-dashed border-line bg-white p-4 text-center text-xs text-muted">
                            Ketuk salah satu bank / dompet digital di atas untuk melihat nomor rekening.
                          </div>
                        ) : (
                          <div className="flex flex-col items-center gap-2 rounded-xl border border-line bg-white p-4 text-center">
                            <span className="rounded-md bg-sky/30 px-2.5 py-0.5 text-xs font-bold text-ink">
                              {rekeningAktif.nama_bank}
                            </span>
                            <p className="font-mono text-2xl font-extrabold tracking-wider text-ink">
                              {rekeningAktif.nomor_rekening}
                            </p>
                            <p className="text-xs text-muted">
                              a.n. <strong className="text-ink">{rekeningAktif.atas_nama}</strong>
                            </p>

                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await navigator.clipboard.writeText(rekeningAktif.nomor_rekening ?? '')
                                  setSalinRekId(rekeningAktif.id)
                                  setTimeout(
                                    () => setSalinRekId((curr) => (curr === rekeningAktif.id ? null : curr)),
                                    1800,
                                  )
                                } catch {
                                  setErrorKasir('Gagal menyalin nomor rekening.')
                                }
                              }}
                              className="min-h-9 inline-flex items-center gap-1.5 rounded-lg border border-line bg-page px-3 text-xs font-semibold text-ink hover:bg-white"
                            >
                              {salinRekId === rekeningAktif.id ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-ok" aria-hidden="true" />
                                  <span className="text-ok">Nomor Tersalin</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Salin nomor</span>
                                </>
                              )}
                            </button>

                            {rekeningAktif.file_path && (
                              <QrGambar
                                filePath={rekeningAktif.file_path}
                                alt={rekeningAktif.label}
                                className="mt-1 w-full max-w-[200px] aspect-square"
                              />
                            )}

                            <div className="mt-2 border-t border-line pt-2 w-full">
                              <p className="text-xs font-medium text-muted">Total yang harus dibayar</p>
                              <p className="text-3xl font-extrabold tracking-tight text-ink">
                                {formatRupiah(totalBelanja)}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-between rounded-xl bg-page px-3 py-2 text-xs text-muted">
                      <span>Uang diterima (otomatis sama total)</span>
                      <span className="font-bold text-ink">{formatRupiah(totalBelanja)}</span>
                    </div>

                    <div className="flex items-start gap-2 rounded-xl border border-warn/40 bg-amber-50 p-3 text-xs font-medium text-amber-900">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warn" aria-hidden="true" />
                      <span>
                        Cek mutasi bank sebelum menyimpan. Aplikasi tidak memverifikasi transfer secara otomatis.
                      </span>
                    </div>
                  </div>
                ) : (
                  <>
                    <label className="block">
                      <span className="text-sm font-medium text-neutral-700">
                        {metodeBayar === 'kasbon' ? 'Uang Muka / Bayar Sebagian (Rp)' : 'Uang Diterima (Rp)'}
                      </span>
                      <input
                        type="number"
                        min="0"
                        value={uangDiterima}
                        onChange={(e) => setUangDiterima(e.target.value)}
                        placeholder="0"
                        className="mt-1 min-h-12 w-full rounded-xl border border-neutral-300 px-3 text-lg font-bold outline-none focus:border-brand-600"
                      />
                    </label>

                    {/* Tombol cepat uang pas & pecahan */}
                    <div className="flex flex-wrap gap-2">
                      {metodeBayar === 'kasbon' ? (
                        <button
                          type="button"
                          onClick={() => setUangDiterima('0')}
                          className="min-h-10 rounded-xl bg-amber-100 px-3 text-xs font-bold text-amber-800 hover:bg-amber-200"
                        >
                          Rp 0 (Kasbon Penuh)
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={totalBelanja === 0}
                          onClick={() => setUangDiterima(String(totalBelanja))}
                          className="min-h-10 rounded-xl bg-brand-50 px-3 text-xs font-bold text-brand-700 hover:bg-brand-100 disabled:opacity-40"
                        >
                          Uang Pas
                        </button>
                      )}
                      {[10000, 20000, 50000, 100000].map((nom) => (
                        <button
                          key={nom}
                          type="button"
                          onClick={() => setUangDiterima(String(nom))}
                          className="min-h-10 rounded-xl border border-neutral-300 px-3 text-xs font-semibold text-neutral-700 hover:bg-neutral-50"
                        >
                          {formatRupiah(nom)}
                        </button>
                      ))}
                    </div>

                    {metodeBayar === 'tunai' ? (
                      <div className="flex items-center justify-between rounded-xl bg-neutral-50 px-3 py-2.5">
                        <span className="text-sm font-medium text-neutral-600">Kembalian</span>
                        <span className={`text-lg font-bold ${uangKurang ? 'text-red-600' : 'text-neutral-900'}`}>
                          {uangKurang ? `Kurang ${formatRupiah(totalBelanja - uangAngka)}` : formatRupiah(kembalian)}
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between rounded-xl bg-amber-50 px-3 py-2.5">
                        <span className="text-sm font-medium text-amber-800">Dicatat ke Kasbon</span>
                        <span className="text-lg font-bold text-amber-700">{formatRupiah(sisaHutang)}</span>
                      </div>
                    )}
                  </>
                )}

                {errorKasir && (
                  <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
                    {errorKasir}
                  </p>
                )}

                <button
                  type="button"
                  disabled={
                    keranjang.length === 0 ||
                    uangKurang ||
                    (metodeBayar === 'kasbon' && !customerId) ||
                    (metodeBayar === 'transfer' && !rekeningAktif) ||
                    mutSimpan.isPending
                  }
                  onClick={() => {
                    setErrorKasir(null)
                    mutSimpan.mutate(false)
                  }}
                  className={`min-h-14 w-full rounded-2xl text-base font-bold text-white shadow-sm disabled:opacity-50 ${
                    metodeBayar === 'kasbon'
                      ? 'bg-amber-600 hover:bg-amber-700'
                      : 'bg-brand-600 hover:bg-brand-700'
                  }`}
                >
                  {mutSimpan.isPending
                    ? 'Menyimpan…'
                    : metodeBayar === 'kasbon'
                      ? 'Simpan Kasbon'
                      : 'Simpan Transaksi'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB RIWAYAT PENJUALAN */}
      {tab === 'riwayat' && (
        <div className="space-y-4">
          {qRiwayat.isPending && <p className="text-sm text-neutral-500">Memuat riwayat penjualan…</p>}
          {!qRiwayat.isPending && riwayatList.length === 0 && (
            <p className="rounded-2xl border border-dashed border-neutral-300 p-8 text-center text-sm text-neutral-500">
              Belum ada transaksi penjualan.
            </p>
          )}

          {riwayatPerHari.map(([tanggal, sales]) => (
            <div key={tanggal} className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500">{tanggal}</h3>
              <div className="space-y-2">
                {sales.map((s) => {
                  const buka = bukaDetailId === s.id
                  const batal = s.status === 'batal'
                  return (
                    <div
                      key={s.id}
                      className={`rounded-2xl border bg-white p-4 shadow-xs ${
                        batal ? 'border-neutral-200 opacity-60' : 'border-neutral-200'
                      }`}
                    >
                      <div
                        onClick={() => setBukaDetailId(buka ? null : s.id)}
                        className="flex cursor-pointer items-center justify-between gap-2"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-neutral-900">{formatJam(s.waktu)}</span>
                            {batal ? (
                              <span className="rounded-lg bg-red-50 px-2 py-0.5 text-xs font-bold text-red-600">
                                BATAL
                              </span>
                            ) : (
                              <span className="rounded-lg bg-green-50 px-2 py-0.5 text-xs font-bold text-green-700">
                                SELESAI
                              </span>
                            )}
                            {s.jenis === 'layanan' && (
                              <span className="rounded-lg bg-sky-soft px-2 py-0.5 text-xs font-bold text-navy">
                                LAYANAN
                              </span>
                            )}
                            {s.metode_bayar === 'kasbon' && (
                              <span className="rounded-lg bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-700">
                                KASBON {s.customers?.nama ? `• ${s.customers.nama}` : ''}
                              </span>
                            )}
                            {s.metode_bayar === 'qris' && (
                              <span className="rounded-lg bg-sky-soft px-2 py-0.5 text-xs font-bold text-sky-text">
                                QRIS{s.qr_codes?.label ? ` • ${s.qr_codes.label}` : ''}
                              </span>
                            )}
                            {s.metode_bayar === 'transfer' && (
                              <span className="rounded-lg bg-sky-soft px-2 py-0.5 text-xs font-bold text-sky-text">
                                TRANSFER
                                {s.qr_codes?.nama_bank
                                  ? ` • ${s.qr_codes.nama_bank}`
                                  : s.qr_codes?.label
                                    ? ` • ${s.qr_codes.label}`
                                    : ''}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-neutral-500">
                            {s.jenis === 'layanan'
                              ? 'Transaksi layanan tanpa barang'
                              : `${s.sale_items?.length ?? 0} jenis barang`}{' '}
                            • Laba: {formatRupiah(s.total_laba)}
                          </p>
                        </div>

                        <div className="text-right">
                          <p className={`text-base font-bold ${batal ? 'line-through text-neutral-400' : 'text-brand-700'}`}>
                            {formatRupiah(s.total)}
                          </p>
                          <p className="text-xs text-neutral-400">{buka ? 'Tutup ▲' : 'Detail ▼'}</p>
                        </div>
                      </div>

                      {buka && (
                        <div className="mt-3 border-t border-neutral-100 pt-3 text-sm">
                          <ul className="space-y-1.5 text-xs">
                            {s.sale_items?.map((it) => (
                              <li key={it.id} className="flex justify-between">
                                <span>
                                  {it.products?.nama ?? 'Produk'} ({formatStok(it.jumlah)} {it.products?.satuan})
                                </span>
                                <span className="font-medium">{formatRupiah(it.subtotal)}</span>
                              </li>
                            ))}
                          </ul>

                          <div className="mt-3 flex items-center justify-between border-t border-neutral-100 pt-2 text-xs text-neutral-500">
                            <span>
                              Bayar: {formatRupiah(s.uang_diterima)} • Kembali: {formatRupiah(s.kembalian)}
                            </span>
                            {!batal && (
                              <button
                                type="button"
                                onClick={() => {
                                  setErrorBatal(null)
                                  setBatalItem(s)
                                }}
                                className="min-h-9 rounded-lg border border-red-200 px-3 font-semibold text-red-600 hover:bg-red-50"
                              >
                                Batalkan Transaksi
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Peringatan Stok Tidak Cukup */}
      {konfirmasiMinus && (
        <div className="animasi-latar fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5">
            <h3 className="text-lg font-bold text-red-700">Stok Tidak Cukup</h3>
            <p className="mt-2 text-sm text-neutral-700">{konfirmasiMinus}</p>
            <p className="mt-2 text-xs text-neutral-500">
              Apakah barang fisiknya memang ada di toko (stok belum sempat dicatat)? Jika lanjut, stok di
              aplikasi akan menjadi minus.
            </p>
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
                disabled={mutSimpan.isPending}
                onClick={() => mutSimpan.mutate(true)}
                className="min-h-11 flex-1 rounded-xl bg-red-600 font-semibold text-white"
              >
                {mutSimpan.isPending ? 'Menyimpan…' : 'Tetap Lanjut'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tambah Pelanggan Cepat */}
      {modalPelanggan && (
        <div className="animasi-latar fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5">
            <h3 className="text-lg font-bold text-neutral-900">Pelanggan Baru</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                mutPelangganBaru.mutate()
              }}
              className="mt-4 space-y-3"
            >
              <label className="block">
                <span className="text-sm font-medium text-neutral-700">Nama Pelanggan *</span>
                <input
                  type="text"
                  required
                  value={namaPelangganBaru}
                  onChange={(e) => setNamaPelangganBaru(e.target.value)}
                  placeholder="Misal: Pak Budi"
                  className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 px-3 text-base outline-none focus:border-brand-600"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-neutral-700">No. HP / WhatsApp</span>
                <input
                  type="tel"
                  value={telpPelangganBaru}
                  onChange={(e) => setTelpPelangganBaru(e.target.value)}
                  placeholder="08..."
                  className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 px-3 text-base outline-none focus:border-brand-600"
                />
              </label>
              {errPelangganBaru && (
                <p className="rounded-xl bg-red-50 p-2 text-xs text-red-700">{errPelangganBaru}</p>
              )}
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalPelanggan(false)}
                  className="min-h-11 flex-1 rounded-xl border border-neutral-300 font-medium text-neutral-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={mutPelangganBaru.isPending}
                  className="min-h-11 flex-1 rounded-xl bg-brand-600 font-semibold text-white"
                >
                  {mutPelangganBaru.isPending ? 'Menyimpan…' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Batalkan Penjualan */}
      {batalItem && (
        <div className="animasi-latar fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5">
            <h3 className="text-lg font-bold text-red-700">Batalkan Transaksi?</h3>
            <p className="mt-2 text-sm text-neutral-600">
              Transaksi senilai <span className="font-bold">{formatRupiah(batalItem.total)}</span> akan dibatalkan
              {batalItem.jenis === 'layanan'
                ? ' dan saldo layanan dikembalikan sebesar modal.'
                : ' dan stok semua barang akan dikembalikan.'}
            </p>
            {errorBatal && (
              <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
                {errorBatal}
              </p>
            )}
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
      {/* Form transaksi layanan (pulsa / token / DANA) */}
      {modalLayanan && (
        <LayananForm
          akun={qAkunLayanan.data ?? []}
          pelanggan={pelangganList}
          qrList={qrList}
          onTutup={() => setModalLayanan(false)}
          onSukses={(pesan) => {
            setModalLayanan(false)
            setSuksesLayanan(pesan)
          }}
        />
      )}
    </div>
  )
}
