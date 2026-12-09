import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Archive, RotateCcw } from 'lucide-react'
import { formatRupiah, formatStok } from '../lib/format'
import {
  ambilKategori,
  ambilProduk,
  pulihkanProduk,
  tambahProduk,
  ubahProduk,
  type Produk,
} from '../lib/products'
import { imporProdukCsv, unduhTemplateCsv, type BarisCsv } from '../lib/csv'
import { kompresGambar, simpanFotoProduk, hapusFotoProduk, urlFoto } from '../lib/api'
import ProductSearch from '../components/ProductSearch'
import FotoProduk from '../components/FotoProduk'
import ArsipProdukModal from '../components/ArsipProdukModal'

export default function HalamanProduk() {
  const qc = useQueryClient()
  const [tab, setTab] = useState<'aktif' | 'arsip'>('aktif')
  const [filterKategori, setFilterKategori] = useState<string>('semua')
  const [targetArsip, setTargetArsip] = useState<Produk | null>(null)
  const [pesanSukses, setPesanSukses] = useState<string | null>(null)

  // Modal Tambah / Ubah
  const [formBuka, setFormBuka] = useState(false)
  const [editItem, setEditItem] = useState<Produk | null>(null)

  // State form
  const [nama, setNama] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [kategoriBaru, setKategoriBaru] = useState('')
  const [pakaiKategoriBaru, setPakaiKategoriBaru] = useState(false)
  const [satuan, setSatuan] = useState('pcs')
  const [hargaModal, setHargaModal] = useState('')
  const [hargaJual, setHargaJual] = useState('')
  const [stokAwal, setStokAwal] = useState('0')
  const [stokMin, setStokMin] = useState('0')
  const [formError, setFormError] = useState<string | null>(null)

  // Foto produk (pratinjau & berkas hasil pengecilan)
  const [fotoBlob, setFotoBlob] = useState<Blob | null>(null)
  const [fotoUrlLokal, setFotoUrlLokal] = useState<string | null>(null)
  const [fotoDihapus, setFotoDihapus] = useState(false)
  const [fotoError, setFotoError] = useState<string | null>(null)
  const [fotoMemproses, setFotoMemproses] = useState(false)

  // Modal Impor CSV
  const [csvBuka, setCsvBuka] = useState(false)
  const [csvLoading, setCsvLoading] = useState(false)
  const [csvError, setCsvError] = useState<string | null>(null)
  const [csvLaporan, setCsvLaporan] = useState<BarisCsv[] | null>(null)

  const qProduk = useQuery({ queryKey: ['produk'], queryFn: ambilProduk })
  const qKategori = useQuery({ queryKey: ['kategori'], queryFn: ambilKategori })

  const produkList = qProduk.data ?? []
  const kategoriList = qKategori.data ?? []

  // Sorotan produk dari pencarian navbar (?sorot=<id>)
  const [searchParams, setSearchParams] = useSearchParams()
  const [sorotId, setSorotId] = useState<string | null>(null)
  const [pesanSorot, setPesanSorot] = useState<string | null>(null)

  const produkAktif = useMemo(() => produkList.filter((p) => p.aktif), [produkList])
  const produkArsip = useMemo(() => produkList.filter((p) => !p.aktif), [produkList])

  const produkTampil = useMemo(() => {
    const sumber = tab === 'aktif' ? produkAktif : produkArsip
    return sumber.filter((p) => {
      if (filterKategori === 'semua') return true
      if (filterKategori === 'tanpa') return !p.category_id
      return p.category_id === filterKategori
    })
  }, [tab, produkAktif, produkArsip, filterKategori])

  /** ?sorot=<id> dari pencarian navbar: pilih tab yang tepat, lepas filter, lalu sorot */
  useEffect(() => {
    const id = searchParams.get('sorot')
    if (!id || qProduk.isPending) return
    const produk = produkList.find((p) => p.id === id)
    if (produk) {
      setTab(produk.aktif ? 'aktif' : 'arsip')
      setFilterKategori('semua')
      setPesanSorot(null)
      setSorotId(id)
      // Sorotan hanya sebentar supaya tidak mengganggu
      window.setTimeout(() => setSorotId(null), 2400)
    } else {
      setPesanSorot('Produk yang dicari tidak ditemukan. Mungkin sudah dihapus dari daftar.')
    }
    const berikut = new URLSearchParams(searchParams)
    berikut.delete('sorot')
    setSearchParams(berikut, { replace: true })
  }, [searchParams, qProduk.isPending, produkList, setSearchParams])

  /** Gulir ke kartu yang disorot setelah tab/filter diterapkan */
  useEffect(() => {
    if (!sorotId) return
    const waktu = window.setTimeout(() => {
      document
        .getElementById(`produk-${sorotId}`)
        ?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }, 80)
    return () => window.clearTimeout(waktu)
  }, [sorotId])

  function bukaTambah() {
    setEditItem(null)
    setNama('')
    setCategoryId(kategoriList[0]?.id ?? '')
    setKategoriBaru('')
    setPakaiKategoriBaru(false)
    setSatuan('pcs')
    setHargaModal('')
    setHargaJual('')
    setStokAwal('0')
    setStokMin('5')
    setFormError(null)
    bersihkanFoto()
    setFormBuka(true)
  }

  function bukaUbah(p: Produk) {
    setEditItem(p)
    setNama(p.nama)
    setCategoryId(p.category_id ?? '')
    setKategoriBaru('')
    setPakaiKategoriBaru(false)
    setSatuan(p.satuan)
    setHargaModal(String(p.harga_modal))
    setHargaJual(String(p.harga_jual))
    setStokAwal(String(p.stok))
    setStokMin(String(p.stok_minimum))
    setFormError(null)
    bersihkanFoto()
    setFormBuka(true)
  }

  /** Kosongkan state foto & lepas memori pratinjau */
  function bersihkanFoto() {
    if (fotoUrlLokal) URL.revokeObjectURL(fotoUrlLokal)
    setFotoBlob(null)
    setFotoUrlLokal(null)
    setFotoDihapus(false)
    setFotoError(null)
    setFotoMemproses(false)
  }

  /** Kecilkan foto di browser lalu tampilkan pratinjau */
  async function tanganiPilihFoto(file: File | undefined) {
    if (!file) return
    setFotoError(null)
    setFotoMemproses(true)
    try {
      const blob = await kompresGambar(file)
      if (fotoUrlLokal) URL.revokeObjectURL(fotoUrlLokal)
      setFotoBlob(blob)
      setFotoUrlLokal(URL.createObjectURL(blob))
      setFotoDihapus(false)
    } catch (err) {
      setFotoError(err instanceof Error ? err.message : 'Foto gagal diproses.')
    } finally {
      setFotoMemproses(false)
    }
  }

  function tandaiHapusFoto() {
    if (fotoUrlLokal) URL.revokeObjectURL(fotoUrlLokal)
    setFotoBlob(null)
    setFotoUrlLokal(null)
    setFotoDihapus(true)
    setFotoError(null)
  }

  const mutSimpan = useMutation({
    mutationFn: async () => {
      const m = parseFloat(hargaModal || '0')
      const j = parseFloat(hargaJual || '0')
      const sa = parseFloat(stokAwal || '0')
      const sm = parseFloat(stokMin || '0')

      if (!nama.trim()) throw new Error('Nama barang wajib diisi.')
      if (isNaN(m) || m < 0) throw new Error('Harga modal tidak boleh negatif.')
      if (isNaN(j) || j < 0) throw new Error('Harga jual tidak boleh negatif.')
      if (isNaN(sm) || sm < 0) throw new Error('Stok minimum tidak boleh negatif.')

      if (editItem) {
        await ubahProduk(editItem.id, {
          nama,
          category_id: categoryId || null,
          kategori_baru: pakaiKategoriBaru ? kategoriBaru : undefined,
          satuan: satuan || 'pcs',
          harga_modal: m,
          harga_jual: j,
          stok_minimum: sm,
        })

        // Foto: hapus dulu, atau unggah pengganti
        if (fotoDihapus && editItem.foto_path) {
          await hapusFotoProduk(editItem.id, editItem.foto_path)
        } else if (fotoBlob) {
          await simpanFotoProduk(editItem.id, fotoBlob, editItem.foto_path)
        }
      } else {
        if (isNaN(sa) || sa < 0) throw new Error('Stok awal tidak boleh negatif.')
        const idBaru = await tambahProduk({
          nama,
          category_id: categoryId || null,
          kategori_baru: pakaiKategoriBaru ? kategoriBaru : undefined,
          satuan: satuan || 'pcs',
          harga_modal: m,
          harga_jual: j,
          stok_awal: sa,
          stok_minimum: sm,
        })
        if (fotoBlob) await simpanFotoProduk(idBaru, fotoBlob, null)
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['produk'] })
      qc.invalidateQueries({ queryKey: ['kategori'] })
      bersihkanFoto()
      setFormBuka(false)
    },
    onError: (err) => {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan.')
    },
  })

  const mutPulihkan = useMutation({
    mutationFn: (id: string) => pulihkanProduk(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['produk'] })
      qc.invalidateQueries({ queryKey: ['barang-tidak-laku'] })
      setPesanSukses('Produk berhasil dipulihkan ke daftar aktif.')
    },
  })

  async function tanganiUploadCsv(file: File | undefined) {
    if (!file) return
    setCsvLoading(true)
    setCsvError(null)
    setCsvLaporan(null)
    try {
      const teks = await file.text()
      const hasil = await imporProdukCsv(teks)
      setCsvLaporan(hasil)
      qc.invalidateQueries({ queryKey: ['produk'] })
      qc.invalidateQueries({ queryKey: ['kategori'] })
    } catch (err) {
      setCsvError(err instanceof Error ? err.message : 'Gagal membaca file CSV.')
    } finally {
      setCsvLoading(false)
    }
  }

  function kirimForm(e: FormEvent) {
    e.preventDefault()
    setFormError(null)
    mutSimpan.mutate()
  }

  return (
    <div className="space-y-5">
      {/* Header + Tombol Aksi */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <Link
            to="/barang-tidak-laku"
            className="min-h-11 inline-flex items-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
          >
            Barang Tidak Laku
          </Link>
          <button
            type="button"
            onClick={() => {
              setCsvError(null)
              setCsvLaporan(null)
              setCsvBuka(true)
            }}
            className="min-h-11 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
          >
            Impor CSV
          </button>
          <button
            type="button"
            onClick={bukaTambah}
            className="min-h-11 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700"
          >
            + Tambah Produk
          </button>
        </div>
      </div>

      {pesanSukses && (
        <div className="animasi-muncul rounded-2xl border border-ok/30 bg-green-50 p-3 text-sm font-medium text-ok">
          {pesanSukses}
        </div>
      )}

      {pesanSorot && (
        <div className="animasi-muncul flex items-start gap-2 rounded-2xl border border-warn/40 bg-amber-50 p-3 text-sm font-medium text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{pesanSorot}</span>
        </div>
      )}

      {/* Tab Aktif / Arsip */}
      <div className="flex gap-2 rounded-2xl border border-line bg-white p-1 w-fit">
        <button
          type="button"
          onClick={() => setTab('aktif')}
          className={`min-h-10 rounded-xl px-4 text-sm font-semibold ${
            tab === 'aktif' ? 'bg-sky text-ink' : 'text-muted hover:text-ink'
          }`}
        >
          Aktif ({produkAktif.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('arsip')}
          className={`min-h-10 inline-flex items-center gap-1.5 rounded-xl px-4 text-sm font-semibold ${
            tab === 'arsip' ? 'bg-sky text-ink' : 'text-muted hover:text-ink'
          }`}
        >
          <Archive className="h-4 w-4" aria-hidden="true" />
          <span>Arsip ({produkArsip.length})</span>
        </button>
      </div>

      {/* Pencarian Cepat (hanya produk aktif) */}
      <ProductSearch
        produkList={produkAktif}
        onPilih={(p) => bukaUbah(p)}
        placeholder="Cari cepat nama atau jenis barang..."
      />

      {/* Filter Jenis */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setFilterKategori('semua')}
          className={`min-h-10 rounded-xl px-3.5 text-sm font-medium ${
            filterKategori === 'semua'
              ? 'bg-brand-600 text-white'
              : 'border border-neutral-300 bg-white text-neutral-700'
          }`}
        >
          Semua ({(tab === 'aktif' ? produkAktif : produkArsip).length})
        </button>
        {kategoriList.map((k) => (
          <button
            key={k.id}
            type="button"
            onClick={() => setFilterKategori(k.id)}
            className={`min-h-10 rounded-xl px-3.5 text-sm font-medium ${
              filterKategori === k.id
                ? 'bg-brand-600 text-white'
                : 'border border-neutral-300 bg-white text-neutral-700'
            }`}
          >
            {k.nama}
          </button>
        ))}
      </div>

      {/* Status Loading / Error */}
      {qProduk.isPending && <p className="text-sm text-neutral-500">Memuat daftar produk…</p>}
      {qProduk.isError && (
        <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
          Gagal memuat produk: {qProduk.error.message}
        </div>
      )}

      {/* Daftar Produk (Kartu di HP, Tabel rapi di Laptop) */}
      {!qProduk.isPending && !qProduk.isError && (
        <div className="space-y-3">
          {produkTampil.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-neutral-300 p-8 text-center text-sm text-neutral-500">
              Belum ada produk di kategori ini.
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {produkTampil.map((p) => {
                const menipis = p.stok <= p.stok_minimum
                return (
                  <div
                    key={p.id}
                    id={`produk-${p.id}`}
                    className={`flex flex-col justify-between rounded-2xl border bg-white p-4 shadow-xs transition-shadow ${
                      sorotId === p.id
                        ? 'border-sky ring-2 ring-sky ring-offset-2'
                        : !p.aktif
                          ? 'border-neutral-200 opacity-60'
                          : 'border-neutral-200'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <FotoProduk nama={p.nama} fotoPath={p.foto_path} ukuran={52} />
                          <div>
                            <span className="inline-block rounded-lg bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-600">
                              {p.categories?.nama ?? 'Tanpa jenis'}
                            </span>
                            {!p.aktif && (
                              <span className="ml-1.5 inline-block rounded-lg bg-red-50 px-2 py-0.5 text-xs font-medium text-red-600">
                                Nonaktif
                              </span>
                            )}
                            <h3 className="mt-1.5 text-base font-bold text-neutral-900">{p.nama}</h3>
                          </div>
                        </div>
                        <p className="shrink-0 text-lg font-bold text-brand-700">{formatRupiah(p.harga_jual)}</p>
                      </div>

                      <div className="mt-2 flex items-center justify-between text-sm">
                        <span className={menipis && p.aktif ? 'font-semibold text-red-600' : 'text-neutral-600'}>
                          Stok: {formatStok(p.stok)} {p.satuan}
                          {menipis && p.aktif && ' (Menipis)'}
                        </span>
                        <span className="text-xs text-neutral-400">Modal: {formatRupiah(p.harga_modal)}</span>
                      </div>
                    </div>

                    <div className="mt-4 flex gap-2 border-t border-neutral-100 pt-3">
                      {p.aktif ? (
                        <>
                          <button
                            type="button"
                            onClick={() => bukaUbah(p)}
                            className="min-h-11 flex-1 rounded-xl border border-neutral-300 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
                          >
                            Ubah
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPesanSukses(null)
                              setTargetArsip(p)
                            }}
                            className="min-h-11 flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 text-sm font-medium text-red-600 hover:bg-red-50"
                          >
                            <Archive className="h-4 w-4" aria-hidden="true" />
                            <span>Arsipkan</span>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => mutPulihkan.mutate(p.id)}
                          disabled={mutPulihkan.isPending}
                          className="min-h-11 flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-brand-200 text-sm font-medium text-brand-700 hover:bg-brand-50"
                        >
                          <RotateCcw className="h-4 w-4" aria-hidden="true" />
                          <span>{mutPulihkan.isPending ? 'Memulihkan…' : 'Pulihkan'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Modal Form Tambah / Ubah Produk */}
      {formBuka && (
        <div className="animasi-latar fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl">
            <h3 className="text-lg font-bold text-neutral-900">
              {editItem ? 'Ubah Produk' : 'Tambah Produk Baru'}
            </h3>

            <form onSubmit={kirimForm} className="mt-4 space-y-3.5">
              <label className="block">
                <span className="text-sm font-medium text-neutral-700">Nama Barang *</span>
                <input
                  type="text"
                  required
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  placeholder="Misal: Indomie Goreng"
                  className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 px-3 text-base outline-none focus:border-brand-600"
                />
              </label>

              <div>
                <span className="text-sm font-medium text-neutral-700">Foto Produk</span>
                <div className="mt-1.5 flex items-center gap-3">
                  <div className="h-[72px] w-[72px] overflow-hidden rounded-xl border border-neutral-200 bg-neutral-100">
                    {fotoUrlLokal ? (
                      <img src={fotoUrlLokal} alt="Pratinjau foto" className="h-full w-full object-cover" />
                    ) : !fotoDihapus && editItem?.foto_path ? (
                      <img
                        src={urlFoto(editItem.foto_path) ?? ''}
                        alt="Foto produk saat ini"
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-2xl font-bold text-neutral-400">
                        {(nama.trim()[0] ?? '?').toUpperCase()}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col gap-2">
                    <label className="min-h-11 cursor-pointer rounded-xl border border-brand-600 px-3 text-center text-sm font-semibold leading-[2.75rem] text-brand-700 hover:bg-brand-50">
                      Ambil foto
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        disabled={fotoMemproses}
                        onChange={(e) => {
                          void tanganiPilihFoto(e.target.files?.[0])
                          e.target.value = ''
                        }}
                        className="hidden"
                      />
                    </label>
                    <label className="min-h-11 cursor-pointer rounded-xl border border-neutral-300 px-3 text-center text-sm font-medium leading-[2.75rem] text-neutral-700 hover:bg-neutral-50">
                      Pilih dari galeri
                      <input
                        type="file"
                        accept="image/*"
                        disabled={fotoMemproses}
                        onChange={(e) => {
                          void tanganiPilihFoto(e.target.files?.[0])
                          e.target.value = ''
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2">
                  <p className="text-xs text-neutral-500">
                    {fotoMemproses
                      ? 'Mengecilkan foto…'
                      : 'Otomatis dikecilkan jadi WebP, sisi terpanjang 600 px, di bawah 100 KB.'}
                  </p>
                  {(fotoUrlLokal || (!fotoDihapus && editItem?.foto_path)) && (
                    <button
                      type="button"
                      onClick={tandaiHapusFoto}
                      className="shrink-0 text-xs font-semibold text-red-600"
                    >
                      Hapus foto
                    </button>
                  )}
                </div>

                {fotoError && (
                  <p role="alert" className="mt-1 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
                    {fotoError}
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-neutral-700">Jenis / Kategori</span>
                  <button
                    type="button"
                    onClick={() => setPakaiKategoriBaru(!pakaiKategoriBaru)}
                    className="text-xs font-semibold text-brand-700"
                  >
                    {pakaiKategoriBaru ? 'Pilih dari daftar' : '+ Buat jenis baru'}
                  </button>
                </div>
                {pakaiKategoriBaru ? (
                  <input
                    type="text"
                    value={kategoriBaru}
                    onChange={(e) => setKategoriBaru(e.target.value)}
                    placeholder="Ketik nama jenis baru..."
                    className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 px-3 text-base outline-none focus:border-brand-600"
                  />
                ) : (
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-base outline-none focus:border-brand-600"
                  >
                    <option value="">-- Tanpa jenis --</option>
                    {kategoriList.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.nama}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-sm font-medium text-neutral-700">Satuan *</span>
                  <input
                    type="text"
                    required
                    value={satuan}
                    onChange={(e) => setSatuan(e.target.value)}
                    placeholder="pcs / kg / botol"
                    className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 px-3 text-base outline-none focus:border-brand-600"
                  />
                </label>

                <label className="block">
                  <span className="text-sm font-medium text-neutral-700">Stok Minimum</span>
                  <input
                    type="number"
                    step="0.001"
                    min="0"
                    value={stokMin}
                    onChange={(e) => setStokMin(e.target.value)}
                    className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 px-3 text-base outline-none focus:border-brand-600"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-sm font-medium text-neutral-700">Harga Modal (Rp)</span>
                  <input
                    type="number"
                    min="0"
                    required
                    value={hargaModal}
                    onChange={(e) => setHargaModal(e.target.value)}
                    placeholder="0"
                    className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 px-3 text-base outline-none focus:border-brand-600"
                  />
                </label>

                <label className="block">
                  <span className="text-sm font-medium text-neutral-700">Harga Jual (Rp) *</span>
                  <input
                    type="number"
                    min="0"
                    required
                    value={hargaJual}
                    onChange={(e) => setHargaJual(e.target.value)}
                    placeholder="0"
                    className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 px-3 text-base outline-none focus:border-brand-600"
                  />
                </label>
              </div>

              {!editItem && (
                <label className="block">
                  <span className="text-sm font-medium text-neutral-700">Stok Awal</span>
                  <input
                    type="number"
                    step="0.001"
                    min="0"
                    value={stokAwal}
                    onChange={(e) => setStokAwal(e.target.value)}
                    className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 px-3 text-base outline-none focus:border-brand-600"
                  />
                  <p className="mt-1 text-xs text-neutral-500">
                    Jika diisi &gt; 0, dicatat otomatis ke riwayat barang masuk.
                  </p>
                </label>
              )}

              {formError && (
                <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
                  {formError}
                </p>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFormBuka(false)}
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

      {/* Modal Impor CSV */}
      {csvBuka && (
        <div className="animasi-latar fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl">
            <h3 className="text-lg font-bold text-neutral-900">Impor Produk dari CSV</h3>
            <p className="mt-1 text-sm text-neutral-600">
              Kolom wajib: <code className="text-xs">nama, jenis, satuan, harga_modal, harga_jual, stok</code>
            </p>

            <div className="mt-4 space-y-4">
              <button
                type="button"
                onClick={unduhTemplateCsv}
                className="min-h-11 w-full rounded-xl border border-brand-600 text-sm font-semibold text-brand-700 hover:bg-brand-50"
              >
                Unduh Contoh Template CSV
              </button>

              <label className="block">
                <span className="text-sm font-medium text-neutral-700">Pilih File CSV</span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  disabled={csvLoading}
                  onChange={(e) => tanganiUploadCsv(e.target.files?.[0])}
                  className="mt-1 block w-full text-sm text-neutral-600 file:mr-3 file:min-h-10 file:rounded-xl file:border-0 file:bg-neutral-100 file:px-4 file:font-medium file:text-neutral-700"
                />
              </label>

              {csvLoading && <p className="text-sm text-neutral-500">Sedang mengimpor data…</p>}

              {csvError && (
                <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
                  {csvError}
                </p>
              )}

              {csvLaporan && (
                <div className="space-y-2">
                  <p className="text-sm font-semibold">
                    Hasil: {csvLaporan.filter((r) => r.status === 'sukses').length} berhasil,{' '}
                    {csvLaporan.filter((r) => r.status === 'gagal').length} gagal.
                  </p>
                  <ul className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-neutral-200 p-2 text-xs">
                    {csvLaporan.map((r) => (
                      <li
                        key={r.nomorBaris}
                        className={`flex justify-between rounded px-2 py-1 ${
                          r.status === 'sukses' ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'
                        }`}
                      >
                        <span>
                          Baris {r.nomorBaris}: {r.nama}
                        </span>
                        <span>{r.status === 'sukses' ? '✅' : `❌ ${r.pesan}`}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <button
                type="button"
                onClick={() => setCsvBuka(false)}
                className="min-h-12 w-full rounded-xl border border-neutral-300 font-medium text-neutral-700"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {targetArsip && (
        <ArsipProdukModal
          produk={targetArsip}
          onTutup={() => setTargetArsip(null)}
          onSukses={(pesan) => setPesanSukses(pesan)}
        />
      )}
    </div>
  )
}
