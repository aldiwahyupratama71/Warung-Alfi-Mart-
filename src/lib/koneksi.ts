import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'

export type StatusKoneksi = 'terhubung' | 'terputus' | 'bermasalah'

/** Apakah error berasal dari jaringan (bukan kesalahan data / izin) */
export function errorJaringan(error: unknown): boolean {
  if (error instanceof TypeError) return true
  const pesan = error instanceof Error ? error.message.toLowerCase() : ''
  return (
    pesan.includes('failed to fetch') ||
    pesan.includes('networkerror') ||
    pesan.includes('network request failed') ||
    pesan.includes('load failed') ||
    pesan.includes('fetch failed')
  )
}

/**
 * Status koneksi untuk indikator navbar.
 * - terputus  : perangkat sedang offline (navigator.onLine)
 * - bermasalah: ada permintaan Supabase gagal karena jaringan
 * - terhubung : permintaan terakhir berhasil
 */
export function useKoneksi(): StatusKoneksi {
  const qc = useQueryClient()
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  )
  const [gagalJaringan, setGagalJaringan] = useState(false)

  useEffect(() => {
    const naik = () => {
      setOnline(true)
      setGagalJaringan(false)
    }
    const turun = () => setOnline(false)
    window.addEventListener('online', naik)
    window.addEventListener('offline', turun)
    return () => {
      window.removeEventListener('online', naik)
      window.removeEventListener('offline', turun)
    }
  }, [])

  useEffect(() => {
    return qc.getQueryCache().subscribe((event) => {
      if (event.type !== 'updated') return
      if (event.action.type === 'error') {
        if (errorJaringan(event.action.error)) setGagalJaringan(true)
        return
      }
      // Permintaan berhasil lagi: hapus tanda bermasalah
      if (event.action.type === 'success') setGagalJaringan(false)
    })
  }, [qc])

  if (!online) return 'terputus'
  return gagalJaringan ? 'bermasalah' : 'terhubung'
}
