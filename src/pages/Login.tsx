import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react'
import { masuk, useAuth } from '../lib/auth'
import { supabaseSiap } from '../lib/supabase'
import '../styles/login-rings.css'

const CINCIN_DESKTOP: readonly number[] = [300, 372, 452, 542, 644, 758, 884, 1000]
const CINCIN_MOBILE: readonly number[] = [300, 420, 560, 720]
const POLA_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type GayaTunda = CSSProperties & {
  '--login-delay'?: string
  '--login-duration'?: string
}

/**
 * Halaman login satu kolom berlatar gelap (#0B0B0C) dengan animasi cincin konsentris SVG.
 * Logika autentikasi memakai ulang fungsi `masuk` dan `useAuth` tanpa perubahan alur.
 */
export default function Login() {
  const { sesi, memuat } = useAuth()
  const navigate = useNavigate()
  const lokasi = useLocation()

  const portalRef = useRef<HTMLDivElement>(null)
  const [hoverTombol, setHoverTombol] = useState(false)
  const [layarKecil, setLayarKecil] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 767px)').matches : false,
  )

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [lihatPassword, setLihatPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [mengirim, setMengirim] = useState(false)
  const [bukaBantuanLupa, setBukaBantuanLupa] = useState(false)

  // Pantau ukuran layar < 768 px untuk mengurangi jumlah cincin di HP
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)')
    const perbarui = () => setLayarKecil(mq.matches)
    perbarui()
    mq.addEventListener('change', perbarui)
    return () => mq.removeEventListener('change', perbarui)
  }, [])

  // Paralaks kursor ringan hanya di pointer halus (laptop) dan berhenti otomatis saat settle / tab tersembunyi
  useEffect(() => {
    const portal = portalRef.current
    if (!portal) return

    const kurangiGerak = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const pointerHalus = window.matchMedia('(pointer: fine)').matches
    if (kurangiGerak || !pointerHalus) return

    let frameId: number | null = null
    let px = 0
    let py = 0
    let targetX = 0
    let targetY = 0

    const hentikan = () => {
      if (frameId !== null) {
        cancelAnimationFrame(frameId)
        frameId = null
      }
    }

    const langkah = () => {
      if (document.hidden) {
        frameId = null
        return
      }

      px += (targetX - px) * 0.08
      py += (targetY - py) * 0.08

      const sudahSettle =
        Math.abs(targetX - px) < 0.001 && Math.abs(targetY - py) < 0.001

      if (sudahSettle) {
        px = targetX
        py = targetY
      }

      portal.style.setProperty('--tx', `${(px * -14).toFixed(2)}px`)
      portal.style.setProperty('--ty', `${(py * -10).toFixed(2)}px`)

      if (sudahSettle) {
        frameId = null
        return
      }

      frameId = requestAnimationFrame(langkah)
    }

    const mulaiJikaPerlu = () => {
      if (frameId === null && !document.hidden) {
        frameId = requestAnimationFrame(langkah)
      }
    }

    const saatPointerGerak = (event: PointerEvent) => {
      if (event.pointerType && event.pointerType !== 'mouse') return
      targetX = (event.clientX / window.innerWidth) * 2 - 1
      targetY = (event.clientY / window.innerHeight) * 2 - 1
      mulaiJikaPerlu()
    }

    const saatVisibilitasBerubah = () => {
      if (document.hidden) {
        hentikan()
      } else if (Math.abs(targetX - px) >= 0.001 || Math.abs(targetY - py) >= 0.001) {
        mulaiJikaPerlu()
      }
    }

    window.addEventListener('pointermove', saatPointerGerak, { passive: true })
    document.addEventListener('visibilitychange', saatVisibilitasBerubah)

    return () => {
      window.removeEventListener('pointermove', saatPointerGerak)
      document.removeEventListener('visibilitychange', saatVisibilitasBerubah)
      hentikan()
    }
  }, [])

  // Sudah login? Langsung arahkan ke tujuan sebelumnya atau Beranda.
  const tujuan = (lokasi.state as { from?: string } | null)?.from ?? '/beranda'
  if (!memuat && sesi) return <Navigate to={tujuan} replace />

  async function kirim(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)

    const emailBersih = email.trim()
    if (!POLA_EMAIL.test(emailBersih)) {
      setError('Format email belum benar. Contoh: nama@warung.com.')
      return
    }

    if (!password) {
      setError('Email atau password salah. Coba lagi.')
      return
    }

    setMengirim(true)
    try {
      await masuk(emailBersih, password)
      navigate(tujuan, { replace: true })
    } catch {
      setError('Email atau password salah. Coba lagi.')
    } finally {
      setMengirim(false)
    }
  }

  const daftarCincin = layarKecil ? CINCIN_MOBILE : CINCIN_DESKTOP

  return (
    <div
      ref={portalRef}
      className={`login-portal flex flex-col justify-between px-5 py-6 sm:px-8 sm:py-8 ${
        hoverTombol ? 'is-hovering' : ''
      }`}
    >
      {/* Latar dekoratif cahaya lembut & cincin konsentris SVG */}
      <div className="login-glow" aria-hidden="true" />

      <svg
        className="login-rings"
        viewBox={layarKecil ? '200 200 1600 1600' : '0 0 2000 2000'}
        aria-hidden="true"
      >
        <defs>
          <linearGradient
            id="login-arc-gradient"
            gradientUnits="userSpaceOnUse"
            x1="300"
            y1="300"
            x2="1700"
            y2="1700"
          >
            <stop offset="0" stopColor="#38BDF8" />
            <stop offset="0.55" stopColor="#7DD3FC" />
            <stop offset="1" stopColor="#0369A1" />
          </linearGradient>
        </defs>

        <circle className="login-wave" cx="1000" cy="1000" r="300" />
        <circle className="login-wave login-wave-b" cx="1000" cy="1000" r="300" />

        {daftarCincin.map((radius, index) => {
          const panjang = 9 + (index % 3) * 5
          const gayaArc: GayaTunda = {
            '--login-duration': `${38 + index * 12}s`,
            animationDelay: `${-index * 7.3}s`,
          }

          return (
            <g key={radius}>
              <circle className="login-ring-base" cx="1000" cy="1000" r={radius} />
              <circle
                className={`login-ring-arc ${index % 2 ? 'login-ring-arc-reverse' : ''}`}
                cx="1000"
                cy="1000"
                r={radius}
                pathLength={100}
                strokeDasharray={`${panjang} ${100 - panjang}`}
                style={gayaArc}
              />
            </g>
          )
        })}
      </svg>

      {/* Header pojok kiri atas */}
      <header className="relative z-10 flex items-center">
        <div className="flex items-center gap-3">
          <div
            aria-hidden="true"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky text-base font-extrabold text-ink"
          >
            W
          </div>
          <span className="text-sm font-bold tracking-tight text-ink">Warung Saya</span>
        </div>
      </header>

      {/* Form login satu kolom di tengah */}
      <main className="relative z-10 mx-auto my-auto flex w-full max-w-[380px] flex-col py-10">
        <div
          className="login-rise space-y-2 text-center"
          style={{ '--login-delay': '40ms' } as GayaTunda}
        >
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-[28px]">
            Selamat datang kembali
          </h1>
          <p className="text-sm text-muted">Masuk untuk mengelola warungmu</p>
        </div>

        <form onSubmit={kirim} noValidate className="mt-8 space-y-4">
          {/* Input Email */}
          <div
            className="login-rise space-y-1.5"
            style={{ '--login-delay': '100ms' } as GayaTunda}
          >
            <label htmlFor="email-input" className="block text-xs font-semibold text-ink">
              Email
            </label>
            <div className="relative">
              <Mail
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
              />
              <input
                id="email-input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
                autoFocus
                placeholder="nama@warung.com"
                className="min-h-12 w-full rounded-xl border border-line bg-white/90 pr-4 pl-10 text-base text-ink shadow-xs backdrop-blur-[2px] placeholder:text-muted focus:border-sky focus:outline-2 focus:outline-offset-0 focus:outline-sky sm:text-sm"
              />
            </div>
          </div>

          {/* Input Password */}
          <div
            className="login-rise space-y-1.5"
            style={{ '--login-delay': '160ms' } as GayaTunda}
          >
            <label htmlFor="password-input" className="block text-xs font-semibold text-ink">
              Password
            </label>
            <div className="relative">
              <Lock
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
              />
              <input
                id="password-input"
                type={lihatPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
                placeholder="Masukkan password"
                className="min-h-12 w-full rounded-xl border border-line bg-white/90 pr-12 pl-10 text-base text-ink shadow-xs backdrop-blur-[2px] placeholder:text-muted focus:border-sky focus:outline-2 focus:outline-offset-0 focus:outline-sky sm:text-sm"
              />
              <button
                type="button"
                aria-label={lihatPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                onClick={() => setLihatPassword((prev) => !prev)}
                className="absolute top-0 right-0 flex min-h-12 min-w-11 cursor-pointer items-center justify-center rounded-r-xl text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-sky"
              >
                {lihatPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {/* Lupa password? */}
          <div
            className="login-rise flex justify-end"
            style={{ '--login-delay': '200ms' } as GayaTunda}
          >
            <button
              type="button"
              onClick={() => setBukaBantuanLupa((prev) => !prev)}
              aria-expanded={bukaBantuanLupa}
              className="inline-flex min-h-11 cursor-pointer items-center rounded-lg px-2 text-xs font-medium text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky"
            >
              Lupa password?
            </button>
          </div>

          {bukaBantuanLupa && (
            <p className="rounded-xl border border-sky/40 bg-sky-soft px-3.5 py-3 text-xs leading-relaxed text-navy">
              Hubungi pemilik warung atau atur ulang password lewat dashboard Supabase.
            </p>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm font-medium text-danger"
            >
              {error}
            </p>
          )}

          {!supabaseSiap && (
            <p
              role="alert"
              className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-900"
            >
              Kunci Supabase belum diisi di .env.local. Isi dulu, lalu jalankan ulang npm run dev.
            </p>
          )}

          {/* Tombol Masuk */}
          <div className="login-rise pt-1" style={{ '--login-delay': '240ms' } as GayaTunda}>
            <button
              type="submit"
              disabled={mengirim || !supabaseSiap}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') setHoverTombol(true)
              }}
              onPointerLeave={() => setHoverTombol(false)}
              className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-sky px-4 text-sm font-bold text-ink transition-colors duration-200 hover:bg-[#7DD3FC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-60"
            >
              {mengirim ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Memproses...</span>
                </>
              ) : (
                <>
                  <span>Masuk</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </form>
      </main>

      {/* Footer satu baris */}
      <footer className="relative z-10 text-center text-xs text-muted">Warung Saya</footer>
    </div>
  )
}
