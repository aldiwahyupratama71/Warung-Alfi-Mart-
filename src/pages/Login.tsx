import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { masuk, useAuth } from '../lib/auth'
import { supabaseSiap } from '../lib/supabase'
import { Eye, EyeOff, Loader2, Store, TrendingUp, AlertTriangle, PackageCheck } from 'lucide-react'

/**
 * Halaman login bergaya dua kolom terinspirasi referensi profesional:
 * - Kiri: Form bersih berlatar putih dengan input rapi & tombol biru profesional.
 * - Kanan: Panel dekoratif biru profesional dengan kartu widget ringkasan warung.
 */
export default function Login() {
  const { sesi, memuat } = useAuth()
  const navigate = useNavigate()
  const lokasi = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [lihatPassword, setLihatPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [mengirim, setMengirim] = useState(false)
  const [bukaBantuanLupa, setBukaBantuanLupa] = useState(false)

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
    } catch {
      setError('Email atau password salah. Coba lagi.')
    } finally {
      setMengirim(false)
    }
  }

  return (
    <main className="min-h-dvh lg:grid lg:grid-cols-2 bg-white">
      {/* Kolom Kiri: Form Login */}
      <div className="flex flex-col justify-between px-6 py-8 sm:px-12 lg:px-20 lg:py-14">
        {/* Header atas form */}
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-md shadow-blue-500/20">
            <Store className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <span className="block text-base font-bold text-neutral-900 tracking-tight">Warung Saya</span>
            <span className="block text-xs text-neutral-500">Aplikasi Kasir &amp; Stok</span>
          </div>
        </div>

        {/* Form Tengah */}
        <div className="mx-auto w-full max-w-[400px] py-10 lg:py-0">
          <div className="space-y-2">
            <h1 className="text-3xl font-bold tracking-tight text-neutral-900">Selamat datang</h1>
            <p className="text-sm text-neutral-500">Masuk untuk mengelola penjualan dan stok warungmu.</p>
          </div>

          <form onSubmit={kirim} className="mt-8 space-y-5">
            <div className="space-y-1.5">
              <label htmlFor="email-input" className="block text-sm font-semibold text-neutral-800">
                Email
              </label>
              <input
                id="email-input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
                autoFocus
                placeholder="nama@warung.com"
                className="min-h-12 w-full rounded-xl border border-neutral-300 bg-white px-4 text-base text-neutral-900 outline-none transition-all focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="password-input" className="block text-sm font-semibold text-neutral-800">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setBukaBantuanLupa((prev) => !prev)}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline focus:outline-none"
                >
                  Lupa password?
                </button>
              </div>

              <div className="relative">
                <input
                  id="password-input"
                  type={lihatPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                  placeholder="••••••••"
                  className="min-h-12 w-full rounded-xl border border-neutral-300 bg-white px-4 pr-12 text-base text-neutral-900 outline-none transition-all focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10"
                />
                <button
                  type="button"
                  aria-label={lihatPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  onClick={() => setLihatPassword((prev) => !prev)}
                  className="absolute right-0 top-0 flex h-full items-center px-4 text-neutral-400 hover:text-neutral-700 focus:outline-none"
                >
                  {lihatPassword ? (
                    <EyeOff className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <Eye className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {/* Kotak Lupa Password */}
            {bukaBantuanLupa && (
              <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 text-xs leading-relaxed text-blue-900 animate-in fade-in duration-200">
                Hubungi pemilik warung atau atur ulang password lewat dashboard Supabase.
              </div>
            )}

            {error && (
              <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700 border border-red-200">
                {error}
              </p>
            )}

            {!supabaseSiap && (
              <p role="alert" className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800 border border-amber-200">
                Kunci Supabase belum diisi di .env.local. Isi dulu, lalu jalankan ulang npm run dev.
              </p>
            )}

            <button
              type="submit"
              disabled={mengirim || !supabaseSiap}
              style={{ minHeight: '48px' }}
              className="w-full rounded-xl bg-blue-600 text-base font-semibold text-white shadow-lg shadow-blue-600/25 hover:bg-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-600/20 disabled:opacity-60 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {mengirim && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />}
              <span>{mengirim ? 'Memproses...' : 'Masuk'}</span>
            </button>
          </form>
        </div>

        {/* Footer kiri */}
        <div className="text-xs text-neutral-400">
          &copy; {new Date().getFullYear()} Warung Saya. Akses khusus pemilik &amp; staf.
        </div>
      </div>

      {/* Kolom Kanan: Panel Dekoratif Profesional (Sembunyikan di bawah 768px) */}
      <div className="hidden lg:relative lg:flex lg:flex-col lg:justify-between lg:overflow-hidden lg:bg-gradient-to-br lg:from-blue-600 lg:to-blue-800 lg:p-16">
        {/* Dekorasi Cahaya Abstrak */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute -right-20 -top-20 h-96 w-96 rounded-full bg-white/10 blur-3xl" />
          <div className="absolute -left-20 bottom-1/3 h-96 w-96 rounded-full bg-blue-400/20 blur-3xl" />
          <svg className="absolute inset-0 h-full w-full stroke-white/10" fill="none" aria-hidden="true">
            <defs>
              <pattern id="grid-pattern-blue" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M40 0L0 40" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#grid-pattern-blue)" />
          </svg>
        </div>

        {/* Label contoh tampilan */}
        <div className="z-10 flex justify-end">
          <span className="rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-md border border-white/20">
            Contoh tampilan dashboard
          </span>
        </div>

        {/* Tiga Kartu Widget Profesional */}
        <div className="z-10 my-auto py-8 space-y-4 max-w-sm mx-auto w-full">
          {/* Kartu 1: Omzet 7 Hari */}
          <div className="rounded-2xl bg-white/95 p-5 shadow-xl backdrop-blur-md transition-all hover:-translate-y-0.5 duration-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <TrendingUp className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-medium text-neutral-500">Omzet 7 Hari</p>
                  <p className="text-base font-bold text-neutral-900">Rp 1.485.000</p>
                </div>
              </div>
              <span className="rounded-lg bg-green-50 px-2 py-1 text-[11px] font-bold text-green-700">+12%</span>
            </div>
            {/* Grafik batang mini */}
            <div className="mt-4 flex items-end gap-2 h-12 pt-2 border-t border-neutral-100">
              <div className="w-full bg-blue-200 rounded-t h-[40%]" />
              <div className="w-full bg-blue-300 rounded-t h-[60%]" />
              <div className="w-full bg-blue-400/80 rounded-t h-[55%]" />
              <div className="w-full bg-blue-500 rounded-t h-[80%]" />
              <div className="w-full bg-blue-500 rounded-t h-[70%]" />
              <div className="w-full bg-blue-600 rounded-t h-[90%]" />
              <div className="w-full bg-blue-700 rounded-t h-[100%]" />
            </div>
          </div>

          {/* Kartu 2: Produk Terlaris (Agak bergeser ke kanan) */}
          <div className="ml-6 rounded-2xl bg-white/95 p-5 shadow-xl backdrop-blur-md transition-all hover:-translate-y-0.5 duration-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <PackageCheck className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-medium text-neutral-500">Produk Terlaris</p>
                  <p className="text-sm font-bold text-neutral-900">Minyak Goreng 1L</p>
                </div>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-full border-4 border-blue-600 border-t-neutral-200 text-xs font-extrabold text-neutral-800">
                42%
              </div>
            </div>
          </div>

          {/* Kartu 3: Stok Menipis */}
          <div className="rounded-2xl bg-white/95 p-5 shadow-xl backdrop-blur-md transition-all hover:-translate-y-0.5 duration-200">
            <div className="flex items-center gap-2.5 mb-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 text-red-600">
                <AlertTriangle className="h-4 w-4" />
              </div>
              <p className="text-xs font-semibold text-neutral-800">Perlu Restock Segera</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="rounded-lg bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 border border-red-200">
                Gula Pasir (Sisa 2)
              </span>
              <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 border border-amber-200">
                Telur (Sisa 3)
              </span>
            </div>
          </div>
        </div>

        {/* Tagline & Deskripsi di bawah */}
        <div className="z-10 space-y-1.5">
          <h2 className="text-2xl font-bold text-white tracking-tight">Kelola warung lebih mudah</h2>
          <p className="text-sm text-blue-100/80">
            Stok, kasir, dan laba dalam satu tempat. Bisa dibuka di HP maupun laptop dengan cepat.
          </p>
        </div>
      </div>
    </main>
  )
}
