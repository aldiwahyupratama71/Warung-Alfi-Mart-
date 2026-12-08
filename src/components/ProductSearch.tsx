import { useState, useMemo, useRef, useEffect } from 'react'
import { formatRupiah, formatStok } from '../lib/format'
import type { Produk } from '../lib/products'
import FotoProduk from './FotoProduk'

type Props = {
  produkList: Produk[]
  onPilih?: (produk: Produk) => void
  placeholder?: string
  autoFocus?: boolean
}

/**
 * Komponen pencarian cepat (Quick Search).
 * Dipakai di Kasir, Produk, dan Stok.
 * - Tidak peka huruf besar/kecil, cocok sebagian kata.
 * - Produk nonaktif (aktif = false) otomatis disembunyikan.
 * - Menampilkan: Nama, jenis, harga JUAL, satuan, sisa stok. Harga modal TIDAK ditampilkan.
 */
export default function ProductSearch({
  produkList,
  onPilih,
  placeholder = 'Cari nama barang...',
  autoFocus = false,
}: Props) {
  const [kata, setKata] = useState('')
  const [buka, setBuka] = useState(false)
  const refKontainer = useRef<HTMLDivElement>(null)

  // Filter produk aktif dan sesuai kata kunci
  const hasil = useMemo(() => {
    const q = kata.trim().toLowerCase()
    return produkList.filter((p) => {
      if (!p.aktif) return false
      if (!q) return true
      const nama = p.nama.toLowerCase()
      const kategori = (p.categories?.nama ?? '').toLowerCase()
      return nama.includes(q) || kategori.includes(q)
    })
  }, [produkList, kata])

  // Tutup dropdown saat klik di luar
  useEffect(() => {
    function klikLuar(e: MouseEvent) {
      if (refKontainer.current && !refKontainer.current.contains(e.target as Node)) {
        setBuka(false)
      }
    }
    document.addEventListener('mousedown', klikLuar)
    return () => document.removeEventListener('mousedown', klikLuar)
  }, [])

  return (
    <div ref={refKontainer} className="relative w-full">
      <div className="relative">
        <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-neutral-400">
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.35-4.35" />
          </svg>
        </span>
        <input
          type="text"
          value={kata}
          onChange={(e) => {
            setKata(e.target.value)
            setBuka(true)
          }}
          onFocus={() => setBuka(true)}
          placeholder={placeholder}
          autoFocus={autoFocus}
          className="min-h-12 w-full rounded-2xl border border-neutral-300 bg-white py-2 pl-11 pr-4 text-base outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100"
        />
        {kata && (
          <button
            type="button"
            onClick={() => setKata('')}
            className="absolute inset-y-0 right-0 flex items-center pr-3 text-neutral-400 hover:text-neutral-700"
          >
            ✕
          </button>
        )}
      </div>

      {buka && kata.trim().length > 0 && (
        <ul className="absolute inset-x-0 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-2xl border border-neutral-200 bg-white shadow-lg">
          {hasil.length === 0 ? (
            <li className="px-4 py-3 text-sm text-neutral-500">Barang tidak ditemukan.</li>
          ) : (
            hasil.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => {
                    onPilih?.(p)
                    setBuka(false)
                    setKata('')
                  }}
                  className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-brand-50"
                >
                  <FotoProduk nama={p.nama} fotoPath={p.foto_path} ukuran={40} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-neutral-900">{p.nama}</p>
                    <p className="text-xs text-neutral-500">
                      {p.categories?.nama ?? 'Tanpa jenis'} • Sisa:{' '}
                      <span className="font-medium text-neutral-800">
                        {formatStok(p.stok)} {p.satuan}
                      </span>
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-brand-700">{formatRupiah(p.harga_jual)}</p>
                    <p className="text-xs text-neutral-400">per {p.satuan}</p>
                  </div>
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  )
}
