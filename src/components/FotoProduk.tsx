import { useMemo } from 'react'
import { urlFoto } from '../lib/api'

type Props = {
  nama: string
  fotoPath: string | null | undefined
  /** Ukuran kotak dalam piksel, misal 40 */
  ukuran?: number
  className?: string
}

/**
 * Thumbnail foto produk.
 * - Dimuat hanya saat terlihat di layar (loading="lazy" + decoding="async").
 * - Produk tanpa foto menampilkan kotak abu-abu berisi huruf pertama nama.
 */
export default function FotoProduk({ nama, fotoPath, ukuran = 40, className = '' }: Props) {
  const src = useMemo(() => urlFoto(fotoPath), [fotoPath])
  const huruf = (nama.trim()[0] ?? '?').toUpperCase()

  const gaya = { width: ukuran, height: ukuran }

  if (!src) {
    return (
      <div
        aria-hidden="true"
        style={{ ...gaya, fontSize: Math.round(ukuran * 0.42) }}
        className={`flex shrink-0 items-center justify-center rounded-xl bg-neutral-200 font-bold text-neutral-500 ${className}`}
      >
        {huruf}
      </div>
    )
  }

  return (
    <img
      src={src}
      alt={nama}
      width={ukuran}
      height={ukuran}
      loading="lazy"
      decoding="async"
      style={gaya}
      className={`shrink-0 rounded-xl bg-neutral-100 object-cover ${className}`}
    />
  )
}
