import { useAuth } from '../lib/auth'

/** Halaman Pengaturan sederhana: info akun dan catatan atur ulang password. */
export default function Pengaturan() {
  const { sesi } = useAuth()
  const email = sesi?.user.email ?? ''

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <section className="kartu">
        <h2 className="text-sm font-bold text-ink">Info akun</h2>
        <dl className="mt-3 space-y-3 text-sm">
          <div className="flex items-start justify-between gap-4">
            <dt className="text-muted">Email</dt>
            <dd className="min-w-0 text-right font-semibold break-all text-ink">
              {email || 'Tidak diketahui'}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-4">
            <dt className="text-muted">Pemakaian</dt>
            <dd className="text-right font-semibold text-ink">Akun bersama (pemilik &amp; adik)</dd>
          </div>
          <div className="flex items-start justify-between gap-4">
            <dt className="text-muted">Zona waktu</dt>
            <dd className="text-right font-semibold text-ink">Asia/Jakarta</dd>
          </div>
          <div className="flex items-start justify-between gap-4">
            <dt className="text-muted">Mata uang</dt>
            <dd className="text-right font-semibold text-ink">Rupiah (Rp)</dd>
          </div>
        </dl>
      </section>

      <section className="kartu">
        <h2 className="text-sm font-bold text-ink">Ubah password</h2>
        <p className="mt-2 text-sm text-muted">
          Password diubah lewat dashboard Supabase: menu Authentication, tab Users. Aplikasi ini
          tidak menyimpan password di dalamnya.
        </p>
      </section>

      <p className="text-xs text-muted">
        Ingin keluar dari akun? Buka menu akun di kanan atas navbar, lalu pilih Keluar.
      </p>
    </div>
  )
}
