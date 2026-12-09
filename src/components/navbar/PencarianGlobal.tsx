import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Search, X } from 'lucide-react'
import { ambilProduk } from '../../lib/products'
import { formatRupiah, formatStok } from '../../lib/format'
import FotoProduk from '../FotoProduk'

type Props = {
  varian: 'laptop' | 'hp'
  onTutup: () => void
}

/**
 * Pencarian cepat di navbar (laptop) dan layar penuh (HP).
 * Logika filter sama seperti ProductSearch: tidak peka huruf besar/kecil,
 * cocok sebagian kata, produk arsip tidak muncul, harga modal tidak pernah tampil.
 */
export default function PencarianGlobal({ varian, onTutup }: Props) {
  const navigate = useNavigate()
  const qProduk = useQuery({ queryKey: ['produk'], queryFn: ambilProduk })
  const [kata, setKata] = useState('')
  const [sorot, setSorot] = useState(0)
  const refInput = useRef<HTMLInputElement>(null)
  const refPanel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    refInput.current?.focus()
  }, [])

  // Klik di luar panel (khusus laptop) menutup pencarian
  useEffect(() => {
    if (varian !== 'laptop') return
    function klikLuar(e: MouseEvent) {
      if (refPanel.current && !refPanel.current.contains(e.target as Node)) onTutup()
    }
    document.addEventListener('mousedown', klikLuar)
    return () => document.removeEventListener('mousedown', klikLuar)
  }, [varian, onTutup])

  const hasil = useMemo(() => {
    const q = kata.trim().toLowerCase()
    if (!q) return []
    return (qProduk.data ?? [])
      .filter((p) => {
        if (!p.aktif) return false
        const nama = p.nama.toLowerCase()
        const jenis = (p.categories?.nama ?? '').toLowerCase()
        return nama.includes(q) || jenis.includes(q)
      })
      .slice(0, 8)
  }, [kata, qProduk.data])

  function pilih(id: string) {
    navigate(`/produk?sorot=${id}`)
    onTutup()
  }

  function tekanTombol(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Escape') {
      e.preventDefault()
      onTutup()
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSorot((i) => (hasil.length === 0 ? 0 : (i + 1) % hasil.length))
      return
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSorot((i) => (hasil.length === 0 ? 0 : (i - 1 + hasil.length) % hasil.length))
      return
    }
    if (e.key === 'Enter') {
      const target = hasil[sorot]
      if (target) {
        e.preventDefault()
        pilih(target.id)
      }
    }
  }

  const daftar = (
    <ul className="max-h-[60vh] overflow-y-auto p-1">
      {qProduk.isPending && (
        <li className="px-4 py-3 text-sm text-muted">Memuat produk…</li>
      )}
      {qProduk.isError && (
        <li className="px-4 py-3 text-sm text-danger">Gagal memuat produk. Coba lagi.</li>
      )}
      {!qProduk.isPending && !qProduk.isError && kata.trim().length === 0 && (
        <li className="px-4 py-3 text-sm text-muted">
          Ketik nama atau jenis barang. Produk arsip tidak ikut dicari.
        </li>
      )}
      {!qProduk.isPending && kata.trim().length > 0 && hasil.length === 0 && (
        <li className="px-4 py-3 text-sm text-muted">Barang tidak ditemukan.</li>
      )}
      {hasil.map((p, i) => (
        <li key={p.id}>
          <button
            type="button"
            onClick={() => pilih(p.id)}
            onMouseEnter={() => setSorot(i)}
            className={`flex min-h-14 w-full items-center gap-3 rounded-xl px-3 py-2 text-left ${
              i === sorot ? 'bg-sky-soft' : 'hover:bg-surface'
            }`}
          >
            <FotoProduk nama={p.nama} fotoPath={p.foto_path} ukuran={40} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold text-ink">{p.nama}</span>
              <span className="block text-xs text-muted">
                {p.categories?.nama ?? 'Tanpa jenis'} • Stok {formatStok(p.stok)} {p.satuan}
              </span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block text-sm font-bold text-navy">{formatRupiah(p.harga_jual)}</span>
              <span className="block text-[11px] text-muted">per {p.satuan}</span>
            </span>
            <ArrowRight className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  )

  // HP: layar penuh dengan kolom pencarian di atas
  if (varian === 'hp') {
    return (
      <div className="fixed inset-0 z-50 bg-white">
        <div className="flex items-center gap-2 border-b border-line px-3 py-2.5">
          <div className="relative flex-1">
            <Search
              className="absolute top-1/2 left-3 h-5 w-5 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              ref={refInput}
              type="search"
              value={kata}
              onChange={(e) => {
                setKata(e.target.value)
                setSorot(0)
              }}
              onKeyDown={tekanTombol}
              placeholder="Cari nama barang..."
              aria-label="Cari barang"
              className="min-h-11 w-full rounded-xl border border-line bg-surface pr-3 pl-10 text-base text-ink outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky"
            />
          </div>
          <button
            type="button"
            onClick={onTutup}
            aria-label="Tutup pencarian"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line text-ink"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        {daftar}
      </div>
    )
  }

  // Laptop: panel melayang di bawah navbar
  return (
    <div className="fixed inset-x-0 top-[72px] z-40 px-6">
      <div
        ref={refPanel}
        role="dialog"
        aria-label="Pencarian barang"
        className="panel-muncul mx-auto max-w-2xl overflow-hidden rounded-2xl border border-line bg-white shadow-xl"
      >
        <div className="relative border-b border-line">
          <Search
            className="absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            ref={refInput}
            type="search"
            value={kata}
            onChange={(e) => {
              setKata(e.target.value)
              setSorot(0)
            }}
            onKeyDown={tekanTombol}
            placeholder="Cari nama atau jenis barang…"
            aria-label="Cari barang"
            className="min-h-12 w-full bg-white pr-24 pl-12 text-base text-ink outline-none"
          />
          <button
            type="button"
            onClick={onTutup}
            className="absolute top-1/2 right-3 flex h-9 -translate-y-1/2 items-center gap-1 rounded-lg border border-line px-2 text-[11px] font-semibold text-muted hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky"
          >
            Esc
          </button>
        </div>
        {daftar}
      </div>
    </div>
  )
}
