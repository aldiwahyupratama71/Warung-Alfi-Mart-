import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { masuk, useAuth } from '../lib/auth'
import { supabaseSiap } from '../lib/supabase'

/**
 * Halaman login. Tidak ada tombol daftar: akun dibuat manual oleh pemilik
 * di dashboard Supabase (pendaftaran publik dimatikan).
 */
export default function Login() {
  const { sesi, memuat } = useAuth()
  const navigate = useNavigate()
  const lokasi = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [mengirim, setMengirim] = useState(false)

  // Sudah login? Jangan tampilkan form lagi.
  const tujuan = (lokasi.state as { from?: string } | null)?.from ?? '/beranda'
  if (!memuat && sesi) return <Navigate to={tujuan} replace />

  async function kirim(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setMengirim(true)
    try {
      await masuk(email, password)
      navigate(tujuan, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk.')
    } finally {
      setMengirim(false)
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center px-5 py-10">
      <div className="w-full max-w-sm">
        <h1 className="text-2xl font-bold text-brand-700">Warung</h1>
        <p className="mt-1 text-sm text-neutral-600">Masuk untuk mencatat penjualan hari ini.</p>

        <form onSubmit={kirim} className="mt-8 space-y-4">
          <label className="block">
            <span className="text-sm font-medium text-neutral-700">Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
              required
              className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-base outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100"
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-neutral-700">Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
              className="mt-1 min-h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-base outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100"
            />
          </label>

          {error && (
            <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}

          {!supabaseSiap && (
            <p role="alert" className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
              Kunci Supabase belum diisi di .env.local. Isi dulu, lalu jalankan ulang npm run dev.
            </p>
          )}

          <button
            type="submit"
            disabled={mengirim || !supabaseSiap}
            className="min-h-12 w-full rounded-xl bg-brand-600 text-base font-semibold text-white disabled:opacity-60"
          >
            {mengirim ? 'Memeriksa…' : 'Masuk'}
          </button>
        </form>

        <p className="mt-6 text-xs leading-relaxed text-neutral-500">
          Akun dibuat oleh pemilik warung di dashboard Supabase. Pendaftaran sendiri sudah
          dimatikan.
        </p>
      </div>
    </main>
  )
}
