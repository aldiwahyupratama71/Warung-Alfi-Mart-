import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { getSupabase, supabaseSiap } from './supabase'

/** Terjemahkan error Supabase Auth ke kalimat yang dimengerti pemilik warung. */
function pesanRamah(pesan: string, kode?: string): string {
  const teks = `${kode ?? ''} ${pesan}`.toLowerCase()
  if (teks.includes('invalid login credentials') || teks.includes('invalid_credentials')) {
    return 'Email atau password salah.'
  }
  if (teks.includes('email not confirmed') || teks.includes('email_not_confirmed')) {
    return 'Email ini belum dikonfirmasi. Minta pemilik proyek mencentang "Auto Confirm User".'
  }
  if (teks.includes('rate limit') || teks.includes('too many')) {
    return 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.'
  }
  if (teks.includes('failed to fetch') || teks.includes('networkerror')) {
    return 'Tidak bisa menghubungi server. Periksa koneksi internet.'
  }
  return pesan || 'Gagal masuk. Coba lagi.'
}

/** Login email + password. Melempar Error berisi pesan Bahasa Indonesia. */
export async function masuk(email: string, password: string): Promise<void> {
  const { error } = await getSupabase().auth.signInWithPassword({
    email: email.trim(),
    password,
  })
  if (error) throw new Error(pesanRamah(error.message, error.code))
}

type NilaiAuth = {
  sesi: Session | null
  memuat: boolean
  keluar: () => Promise<void>
}

const KonteksAuth = createContext<NilaiAuth | null>(null)

/**
 * Menyimpan sesi login sekali untuk seluruh aplikasi.
 * Tanpa ini, tiap komponen akan membaca sesi sendiri dan halaman bisa
 * "berkedip" ke /login saat di-refresh.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [sesi, setSesi] = useState<Session | null>(null)
  // Kalau env belum diisi, jangan menunggu selamanya
  const [memuat, setMemuat] = useState(supabaseSiap)

  useEffect(() => {
    if (!supabaseSiap) return
    const supabase = getSupabase()
    let hidup = true

    // 1. Baca sesi yang tersimpan di perangkat
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!hidup) return
        setSesi(data.session)
        setMemuat(false)
      })
      .catch(() => {
        if (!hidup) return
        setSesi(null)
        setMemuat(false)
      })

    // 2. Ikuti perubahan sesi (login, logout, token diperbarui)
    const { data: pendengar } = supabase.auth.onAuthStateChange((_peristiwa, sesiBaru) => {
      setSesi(sesiBaru)
      setMemuat(false)
    })

    return () => {
      hidup = false
      pendengar.subscription.unsubscribe()
    }
  }, [])

  const keluar = useCallback(async () => {
    await getSupabase().auth.signOut()
    setSesi(null)
  }, [])

  const nilai = useMemo(() => ({ sesi, memuat, keluar }), [sesi, memuat, keluar])

  return <KonteksAuth.Provider value={nilai}>{children}</KonteksAuth.Provider>
}

/** Dipakai ProtectedRoute dan Layout untuk tahu siapa yang sedang masuk. */
export function useAuth(): NilaiAuth {
  const nilai = useContext(KonteksAuth)
  if (!nilai) throw new Error('useAuth harus dipakai di dalam <AuthProvider>.')
  return nilai
}
