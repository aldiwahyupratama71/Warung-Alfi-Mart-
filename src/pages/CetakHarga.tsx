import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Printer, ArrowLeft, CheckSquare, Square, FileText } from 'lucide-react'
import { ambilProduk, type Produk } from '../lib/products'
import { formatRupiah } from '../lib/format'

const TANPA_JENIS = '__tanpa_jenis__'

export function CetakHarga() {
  const [pilihSemuaJenis, setPilihSemuaJenis] = useState(true)
  const [jenisTerpilih, setJenisTerpilih] = useState<Record<string, boolean>>({})

  // Ambil hanya produk aktif beserta nama jenisnya
  const qProduk = useQuery({
    queryKey: ['produk'],
    queryFn: ambilProduk,
    staleTime: 60000,
  })

  const produkAktif = useMemo(
    () => (qProduk.data ?? []).filter((p) => p.aktif),
    [qProduk.data],
  )

  // Kelompokkan produk aktif per jenis (kategori)
  const daftarJenis = useMemo(() => {
    const peta = new Map<string, { key: string; nama: string; items: Produk[] }>()
    for (const p of produkAktif) {
      const key = p.category_id ?? TANPA_JENIS
      const nama = p.categories?.nama?.trim() || 'Lainnya'
      let grup = peta.get(key)
      if (!grup) {
        grup = { key, nama, items: [] }
        peta.set(key, grup)
      }
      grup.items.push(p)
    }
    return Array.from(peta.values()).sort((a, b) => a.nama.localeCompare(b.nama, 'id'))
  }, [produkAktif])

  // Jenis yang akan dicetak
  const jenisTampil = useMemo(() => {
    if (pilihSemuaJenis) return daftarJenis
    return daftarJenis.filter((g) => jenisTerpilih[g.key])
  }, [daftarJenis, pilihSemuaJenis, jenisTerpilih])

  const totalProdukTampil = useMemo(
    () => jenisTampil.reduce((acc, g) => acc + g.items.length, 0),
    [jenisTampil],
  )

  const tanggalCetak = new Date().toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  function toggleSemuaJenis() {
    if (pilihSemuaJenis) {
      setPilihSemuaJenis(false)
      setJenisTerpilih({})
    } else {
      setPilihSemuaJenis(true)
      const map: Record<string, boolean> = {}
      for (const g of daftarJenis) map[g.key] = true
      setJenisTerpilih(map)
    }
  }

  function toggleSatuJenis(key: string) {
    if (pilihSemuaJenis) {
      const map: Record<string, boolean> = {}
      for (const g of daftarJenis) map[g.key] = true
      map[key] = false
      setPilihSemuaJenis(false)
      setJenisTerpilih(map)
    } else {
      setJenisTerpilih((prev) => ({
        ...prev,
        [key]: !prev[key],
      }))
    }
  }

  function formatSatuan(satuan: string) {
    const s = (satuan || '').trim().toLowerCase()
    if (s === 'kg' || s === 'kilogram') return 'per kg'
    return satuan || 'pcs'
  }

  return (
    <div className="space-y-6 pb-12 print:space-y-0 print:pb-0">
      {/* Header & Tombol Aksi (Disembunyikan saat cetak) */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3">
          <Link
            to="/lainnya"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-line bg-white text-ink hover:bg-surface"
            aria-label="Kembali"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <p className="text-xs text-muted">
              Pilih jenis barang, periksa pratinjau, lalu cetak atau simpan PDF.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={toggleSemuaJenis}
            className="btn-sekunder"
          >
            {pilihSemuaJenis ? (
              <CheckSquare className="h-4 w-4 text-navy" />
            ) : (
              <Square className="h-4 w-4" />
            )}
            {pilihSemuaJenis ? 'Semua Jenis Terpilih' : 'Pilih Semua Jenis'}
          </button>

          <button
            type="button"
            disabled={totalProdukTampil === 0}
            onClick={() => window.print()}
            className="btn-utama"
          >
            <Printer className="h-4 w-4" />
            Cetak / Simpan PDF
          </button>
        </div>
      </div>

      {/* Pemilih Jenis Produk (Disembunyikan saat cetak) */}
      <div className="kartu space-y-3 print:hidden">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-ink">Pilih Jenis Produk</h3>
          <span className="text-xs font-semibold text-muted">
            {jenisTampil.length} jenis • {totalProdukTampil} produk aktif
          </span>
        </div>

        {qProduk.isPending ? (
          <p className="text-xs text-muted">Memuat daftar produk…</p>
        ) : daftarJenis.length === 0 ? (
          <p className="text-xs text-muted">Belum ada produk aktif.</p>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
            {daftarJenis.map((g) => {
              const aktif = pilihSemuaJenis ? true : !!jenisTerpilih[g.key]
              return (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => toggleSatuJenis(g.key)}
                  className={`flex min-h-11 items-center justify-between rounded-xl border px-3 py-2 text-left text-xs ${
                    aktif
                      ? 'border-sky bg-sky-soft font-semibold text-ink'
                      : 'border-line bg-surface text-muted'
                  }`}
                >
                  <span className="truncate pr-2">
                    {g.nama} ({g.items.length})
                  </span>
                  {aktif ? (
                    <CheckSquare className="h-4 w-4 shrink-0 text-navy" />
                  ) : (
                    <Square className="h-4 w-4 shrink-0 text-muted" />
                  )}
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* Lembar Pratinjau & Cetak A4 (Hitam Putih, Jelas, Tanpa Harga Modal) */}
      <div className="mx-auto max-w-[210mm] rounded-2xl border border-line bg-white p-6 text-black shadow-xs sm:p-8 print:max-w-none print:rounded-none print:border-none print:p-0 print:shadow-none">
        {/* Judul & Nama Warung */}
        <div className="border-b-2 border-black pb-3 text-center">
          {/* Judul lembar cetak: bukan <h1> agar halaman tetap punya satu tingkat-1 (navbar) */}
          <p className="text-2xl font-bold uppercase tracking-wide text-black">
            Daftar Harga
          </p>
          <p className="mt-0.5 text-sm font-semibold text-black">Warung Saya</p>
          <p className="mt-1 text-xs text-neutral-700 print:text-black">
            Tanggal cetak: {tanggalCetak}
          </p>
        </div>

        {/* Tabel per Jenis */}
        <div className="mt-5 space-y-6 print:space-y-4">
          {jenisTampil.length === 0 ? (
            <div className="py-12 text-center text-sm text-neutral-600">
              <FileText className="mx-auto mb-2 h-8 w-8 text-neutral-400" />
              <p>Pilih minimal satu jenis produk untuk melihat pratinjau.</p>
            </div>
          ) : (
            jenisTampil.map((grup) => (
              <section key={grup.key} className="cetak-blok-jenis">
                <h2 className="mb-1.5 border-b border-black pb-1 text-sm font-bold uppercase tracking-wide text-black">
                  {grup.nama}
                </h2>
                <table className="w-full border-collapse text-left text-sm text-black">
                  <thead>
                    <tr className="border-b border-black">
                      <th className="w-10 py-1.5 pr-2 text-center font-bold">No</th>
                      <th className="py-1.5 px-2 font-bold">Nama Barang</th>
                      <th className="w-28 py-1.5 px-2 font-bold">Satuan</th>
                      <th className="w-36 py-1.5 pl-2 text-right font-bold">Harga Jual</th>
                    </tr>
                  </thead>
                  <tbody>
                    {grup.items.map((p, idx) => (
                      <tr
                        key={p.id}
                        className="cetak-baris border-b border-neutral-300 print:border-neutral-400"
                      >
                        <td className="py-1.5 pr-2 text-center text-xs">{idx + 1}</td>
                        <td className="py-1.5 px-2 font-medium">{p.nama}</td>
                        <td className="py-1.5 px-2 text-xs">{formatSatuan(p.satuan)}</td>
                        <td className="py-1.5 pl-2 text-right font-bold tabular-nums">
                          {formatRupiah(p.harga_jual)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            ))
          )}
        </div>

        <p className="mt-6 border-t border-neutral-400 pt-2 text-center text-[11px] text-neutral-700 print:text-black">
          Harga dapat berubah sewaktu-waktu tanpa pemberitahuan sebelumnya.
        </p>
      </div>
    </div>
  )
}
