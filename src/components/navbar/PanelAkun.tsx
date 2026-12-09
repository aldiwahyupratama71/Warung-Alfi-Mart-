import { Link, useNavigate } from 'react-router-dom'
import { LogOut, Settings } from 'lucide-react'
import { useAuth } from '../../lib/auth'

type Props = {
  onTutup: () => void
}

/** Menu akun di navbar: email, Pengaturan, Keluar. */
export default function PanelAkun({ onTutup }: Props) {
  const { sesi, keluar } = useAuth()
  const navigate = useNavigate()
  const email = sesi?.user.email ?? ''

  async function tanganiKeluar() {
    onTutup()
    await keluar()
    navigate('/login', { replace: true })
  }

  return (
    <div className="w-64 overflow-hidden rounded-2xl border border-line bg-white shadow-xl">
      <div className="border-b border-line px-4 py-3">
        <p className="text-[11px] font-semibold tracking-wide text-muted uppercase">Masuk sebagai</p>
        <p className="truncate text-sm font-semibold text-ink" title={email}>
          {email || 'Tanpa email'}
        </p>
      </div>

      <div className="p-1">
        <Link
          to="/pengaturan"
          onClick={onTutup}
          className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-ink hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky"
        >
          <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
          Pengaturan
        </Link>
        <button
          type="button"
          onClick={tanganiKeluar}
          className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-sm font-medium text-danger hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky"
        >
          <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          Keluar
        </button>
      </div>
    </div>
  )
}
