import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth'

/**
 * Gerbang rute: semua halaman di dalam ini hanya bisa dibuka setelah login.
 * Halaman yang tadi dituju disimpan di state.from supaya setelah login
 * pengguna kembali ke sana, bukan selalu ke Kasir.
 */
export default function ProtectedRoute() {
  const { sesi, memuat } = useAuth()
  const lokasi = useLocation()

  if (memuat) {
    return (
      <div className="flex min-h-dvh items-center justify-center text-neutral-500">Memuat…</div>
    )
  }

  if (!sesi) {
    return <Navigate to="/login" replace state={{ from: lokasi.pathname }} />
  }

  return <Outlet />
}
