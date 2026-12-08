import { useMemo, useState } from 'react'
import { useAutoAnimate } from '@formkit/auto-animate/react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { formatStok } from '../lib/format'
import { ambilProduk, type Produk } from '../lib/products'
import {
  ambilDaftarBelanja,
  bersihkanBelanjaSelesai,
  hapusItemBelanja,
  tambahItemBelanja,
  ubahJumlahBelanja,
  ubahStatusBelanja,
} from '../lib/shopping'
import ProductSearch from '../components/ProductSearch'

export default function HalamanDaftarBelanja() {
  const qc = useQueryClient()
  const navigate = useNavigate()

  // Form tambah manual
  const [produkDipilih, setProdukDipilih] = useState<Produk | null>(null)
  const [namaBebas, setNamaBebas] = useState('')
  const [jumlahManual, setJumlahManual] = useState('1')
  const [satuanManual, setSatuanManual] = useState('pcs')
  const [catatanManual, setCatatanManual] = useState('')
  const [salinMsg, setSalinMsg] = useState<string | null>(null)

  // Override jumlah saran per produk
  const [saranJumlah, setSaranJumlah] = useState<Record<string, string>>({})

  // Animasi halus saat item masuk/keluar daftar (180 ms)
  const [refBelum] = useAutoAnimate<HTMLDivElement>({ duration: 180 })
  const [refSudah] = useAutoAnimate<HTMLDivElement>({ duration: 180 })

  const qProduk = useQuery({ queryKey: ['produk'], queryFn: ambilProduk })
  const qBelanja = useQuery({ queryKey: ['daftar-belanja'], queryFn: ambilDaftarBelanja })

  const produkList = qProduk.data ?? []
  const belanjaList = qBelanja.data ?? []

  // Produk stok <= stok_minimum yang belum ada di daftar belanja aktif (belum dibeli)
  const saranOtomatis = useMemo(() => {
    const idSudahAda = new Set(
      belanjaList.filter((b) => !b.sudah_dibeli && b.product_id).map((b) => b.product_id!),
    )
    return produkList
      .filter((p) => p.aktif && p.stok <= p.stok_minimum && !idSudahAda.has(p.id))
      .map((p) => {
        const defaultSaran = Math.max(1, 2 * p.stok_minimum - p.stok)
        return { produk: p, defaultSaran }
      })
  }, [produkList, belanjaList])

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['daftar-belanja'] })
  }

  const mutTambah = useMutation({
    mutationFn: async (item: {
      product_id?: string | null
      nama: string
      jumlah: number
      satuan: string
      catatan?: string | null
    }) => {
      await tambahItemBelanja(item)
    },
    onSuccess: () => {
      invalidate()
    },
  })

  const mutTambahSemuaSaran = useMutation({
    mutationFn: async () => {
      for (const s of saranOtomatis) {
        const jmlStr = saranJumlah[s.produk.id] ?? String(s.defaultSaran)
        const jml = parseFloat(jmlStr) || s.defaultSaran
        if (jml > 0) {
          await tambahItemBelanja({
            product_id: s.produk.id,
            nama: s.produk.nama,
            jumlah: jml,
            satuan: s.produk.satuan,
          })
        }
      }
    },
    onSuccess: invalidate,
  })

  const mutStatus = useMutation({
    mutationFn: ({ id, sudah }: { id: string; sudah: boolean }) => ubahStatusBelanja(id, sudah),
    onSuccess: invalidate,
  })

  const mutJumlah = useMutation({
    mutationFn: ({ id, jumlah }: { id: string; jumlah: number }) => ubahJumlahBelanja(id, jumlah),
    onSuccess: invalidate,
  })

  const mutHapus = useMutation({
    mutationFn: (id: string) => hapusItemBelanja(id),
    onSuccess: invalidate,
  })

  const mutBersihkan = useMutation({
    mutationFn: bersihkanBelanjaSelesai,
    onSuccess: invalidate,
  })

  function handleSimpanManual(e: React.FormEvent) {
    e.preventDefault()
    const nama = produkDipilih ? produkDipilih.nama : namaBebas.trim()
    if (!nama) return
    const jml = parseFloat(jumlahManual)
    if (isNaN(jml) || jml <= 0) return

    mutTambah.mutate(
      {
        product_id: produkDipilih?.id ?? null,
        nama,
        jumlah: jml,
        satuan: produkDipilih ? produkDipilih.satuan : satuanManual.trim() || 'pcs',
        catatan: catatanManual.trim() || null,
      },
      {
        onSuccess: () => {
          setProdukDipilih(null)
          setNamaBebas('')
          setJumlahManual('1')
          setSatuanManual('pcs')
          setCatatanManual('')
        },
      },
    )
  }

  async function salinWhatsApp() {
    const aktif = belanjaList.filter((b) => !b.sudah_dibeli)
    if (aktif.length === 0) return
    const teks = [
      '*DAFTAR BELANJA WARUNG*',
      ...aktif.map(
        (b, i) =>
          `${i + 1}. ${b.nama} — ${formatStok(b.jumlah)} ${b.satuan}${b.catatan ? ` (${b.catatan})` : ''}`,
      ),
    ].join('\n')

    try {
      await navigator.clipboard.writeText(teks)
      setSalinMsg('Disalin ke clipboard!')
      setTimeout(() => setSalinMsg(null), 2500)
    } catch {
      setSalinMsg('Gagal menyalin otomatis.')
    }
  }

  const belumDibeli = belanjaList.filter((b) => !b.sudah_dibeli)
  const sudahDibeli = belanjaList.filter((b) => b.sudah_dibeli)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-neutral-900">Daftar Belanja (Restock)</h2>
          <p className="text-xs text-neutral-500">Pantau barang stok menipis, catat rencana belanja, dan kirim ke WhatsApp.</p>
        </div>

        <button
          type="button"
          disabled={belumDibeli.length === 0}
          onClick={salinWhatsApp}
          className="min-h-11 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white shadow-xs hover:bg-brand-700 disabled:opacity-50"
        >
          {salinMsg ? salinMsg : 'Salin untuk WhatsApp'}
        </button>
      </div>

      {/* Bagian Saran Otomatis */}
      {saranOtomatis.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-amber-900">
                Saran Otomatis ({saranOtomatis.length} Barang Stok Menipis)
              </h3>
              <p className="text-xs text-amber-800">Stok saat ini kurang dari atau sama dengan batas minimum.</p>
            </div>
            <button
              type="button"
              disabled={mutTambahSemuaSaran.isPending}
              onClick={() => mutTambahSemuaSaran.mutate()}
              className="min-h-10 rounded-xl bg-amber-600 px-3 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-50"
            >
              {mutTambahSemuaSaran.isPending ? 'Memasukkan…' : 'Masukkan Semua'}
            </button>
          </div>

          <div className="mt-3 divide-y divide-amber-200/60 rounded-xl border border-amber-200 bg-white">
            {saranOtomatis.map(({ produk, defaultSaran }) => {
              const valStr = saranJumlah[produk.id] ?? String(defaultSaran)
              return (
                <div key={produk.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
                  <div>
                    <p className="font-semibold text-neutral-900">{produk.nama}</p>
                    <p className="text-xs text-neutral-500">
                      Sisa: <span className="font-bold text-red-600">{formatStok(produk.stok)}</span> / Min: {formatStok(produk.stok_minimum)} {produk.satuan}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      step="0.001"
                      min="0.001"
                      value={valStr}
                      onChange={(e) => setSaranJumlah({ ...saranJumlah, [produk.id]: e.target.value })}
                      className="min-h-10 w-20 rounded-lg border border-neutral-300 px-2 text-center text-sm font-semibold outline-none focus:border-brand-600"
                    />
                    <span className="text-xs text-neutral-600">{produk.satuan}</span>
                    <button
                      type="button"
                      disabled={mutTambah.isPending}
                      onClick={() =>
                        mutTambah.mutate({
                          product_id: produk.id,
                          nama: produk.nama,
                          jumlah: parseFloat(valStr) || defaultSaran,
                          satuan: produk.satuan,
                        })
                      }
                      className="min-h-10 rounded-lg border border-brand-600 px-3 text-xs font-semibold text-brand-700 hover:bg-brand-50"
                    >
                      + Masukkan
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Form Tambah Manual */}
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs lg:col-span-1">
          <h3 className="text-base font-bold text-neutral-900">Tambah Item Manual</h3>
          <form onSubmit={handleSimpanManual} className="mt-3 space-y-3">
            <div>
              <span className="mb-1 block text-xs font-medium text-neutral-700">Cari dari Katalog (opsional)</span>
              {produkDipilih ? (
                <div className="flex items-center justify-between rounded-xl border border-brand-300 bg-brand-50/50 p-2.5">
                  <span className="text-sm font-bold text-neutral-900">{produkDipilih.nama}</span>
                  <button
                    type="button"
                    onClick={() => setProdukDipilih(null)}
                    className="text-xs font-semibold text-brand-700 hover:underline"
                  >
                    Ganti
                  </button>
                </div>
              ) : (
                <ProductSearch
                  produkList={produkList}
                  onPilih={(p) => {
                    setProdukDipilih(p)
                    setSatuanManual(p.satuan)
                  }}
                  placeholder="Ketik nama produk katalog..."
                />
              )}
            </div>

            {!produkDipilih && (
              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Atau Nama Barang Bebas *</span>
                <input
                  type="text"
                  required={!produkDipilih}
                  value={namaBebas}
                  onChange={(e) => setNamaBebas(e.target.value)}
                  placeholder="Misal: Kantong Kresek Besar"
                  className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 px-3 text-sm outline-none focus:border-brand-600"
                />
              </label>
            )}

            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Jumlah *</span>
                <input
                  type="number"
                  step="0.001"
                  min="0.001"
                  required
                  value={jumlahManual}
                  onChange={(e) => setJumlahManual(e.target.value)}
                  className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 px-3 text-sm outline-none focus:border-brand-600"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Satuan</span>
                <input
                  type="text"
                  disabled={!!produkDipilih}
                  value={produkDipilih ? produkDipilih.satuan : satuanManual}
                  onChange={(e) => setSatuanManual(e.target.value)}
                  className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 px-3 text-sm outline-none focus:border-brand-600 disabled:bg-neutral-100"
                />
              </label>
            </div>

            <label className="block">
              <span className="text-xs font-medium text-neutral-700">Catatan</span>
              <input
                type="text"
                value={catatanManual}
                onChange={(e) => setCatatanManual(e.target.value)}
                placeholder="Misal: Beli di agen A"
                className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 px-3 text-sm outline-none focus:border-brand-600"
              />
            </label>

            <button
              type="submit"
              disabled={mutTambah.isPending}
              className="min-h-11 w-full rounded-xl bg-brand-600 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-50"
            >
              + Tambah ke Daftar
            </button>
          </form>
        </div>

        {/* Daftar Belanja Tersimpan */}
        <div className="space-y-4 lg:col-span-2">
          <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs">
            <h3 className="text-base font-bold text-neutral-900">
              Perlu Dibeli ({belumDibeli.length})
            </h3>

            {qBelanja.isPending ? (
              <p className="mt-3 text-sm text-neutral-500">Memuat daftar…</p>
            ) : belumDibeli.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-neutral-200 p-6 text-center text-sm text-neutral-500">
                Daftar belanja kosong.
              </p>
            ) : (
              <div ref={refBelum} className="mt-3 divide-y divide-neutral-100">
                {belumDibeli.map((item) => (
                  <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <label className="flex flex-1 cursor-pointer items-start gap-3">
                      <input
                        type="checkbox"
                        checked={item.sudah_dibeli}
                        onChange={(e) => mutStatus.mutate({ id: item.id, sudah: e.target.checked })}
                        className="mt-1 h-5 w-5 rounded border-neutral-300 accent-brand-600"
                      />
                      <div>
                        <p className="font-semibold text-neutral-900">{item.nama}</p>
                        {item.catatan && <p className="text-xs text-neutral-500">{item.catatan}</p>}
                      </div>
                    </label>

                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        step="0.001"
                        min="0.001"
                        defaultValue={item.jumlah}
                        onBlur={(e) => {
                          const v = parseFloat(e.target.value)
                          if (!isNaN(v) && v > 0 && v !== item.jumlah) {
                            mutJumlah.mutate({ id: item.id, jumlah: v })
                          }
                        }}
                        className="min-h-10 w-20 rounded-lg border border-neutral-300 px-2 text-center text-sm font-semibold"
                      />
                      <span className="text-xs text-neutral-500">{item.satuan}</span>
                      <button
                        type="button"
                        onClick={() => mutHapus.mutate(item.id)}
                        className="min-h-10 rounded-lg px-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {sudahDibeli.length > 0 && (
            <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-neutral-700">Sudah Dibeli ({sudahDibeli.length})</h3>
                <button
                  type="button"
                  onClick={() => mutBersihkan.mutate()}
                  className="text-xs font-semibold text-red-600 hover:underline"
                >
                  Hapus Semua yang Selesai
                </button>
              </div>
              <div ref={refSudah} className="mt-2 divide-y divide-neutral-200">
                {sudahDibeli.map((item) => (
                  <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <label className="flex cursor-pointer items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={item.sudah_dibeli}
                        onChange={(e) => mutStatus.mutate({ id: item.id, sudah: e.target.checked })}
                        className="h-5 w-5 rounded border-neutral-300 accent-brand-600"
                      />
                      <span className="text-sm text-neutral-500 line-through">
                        {item.nama} ({formatStok(item.jumlah)} {item.satuan})
                      </span>
                    </label>

                    <div className="flex items-center gap-2">
                      {item.product_id && (
                        <button
                          type="button"
                          onClick={() =>
                            navigate(
                              `/stok?masuk_product_id=${encodeURIComponent(item.product_id!)}&masuk_jumlah=${encodeURIComponent(item.jumlah)}`,
                            )
                          }
                          className="min-h-9 rounded-lg bg-brand-600 px-3 text-xs font-semibold text-white hover:bg-brand-700"
                        >
                          Catat Barang Masuk
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => mutHapus.mutate(item.id)}
                        className="min-h-9 rounded-lg px-2 text-xs text-red-600 hover:bg-red-100"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
