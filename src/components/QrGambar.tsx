import { useQuery } from '@tanstack/react-query'
import { ambilSignedUrlQr } from '../lib/api'

type Props = {
  filePath: string | null
  alt: string
  className?: string
}

/**
 * Menampilkan gambar QR dari bucket privat 'qr-bayar' lewat signed URL berumur pendek.
 */
export default function QrGambar({ filePath, alt, className = '' }: Props) {
  const { data: url, isLoading, isError } = useQuery({
    queryKey: ['qr-signed-url', filePath],
    queryFn: () => ambilSignedUrlQr(filePath ?? '', 300),
    staleTime: 4 * 60 * 1000, // Segarkan sebelum kedaluwarsa 5 menit
    enabled: Boolean(filePath),
  })

  if (!filePath) {
    return null
  }

  if (isLoading) {
    return (
      <div
        className={`flex items-center justify-center rounded-xl border border-line bg-page text-xs text-muted ${className}`}
      >
        Memuat QR…
      </div>
    )
  }

  if (isError || !url) {
    return (
      <div
        className={`flex items-center justify-center rounded-xl border border-danger/30 bg-red-50 p-3 text-center text-xs text-danger ${className}`}
      >
        Gagal memuat gambar QR
      </div>
    )
  }

  return (
    <img
      src={url}
      alt={alt}
      className={`rounded-xl border border-line bg-white object-contain ${className}`}
    />
  )
}
