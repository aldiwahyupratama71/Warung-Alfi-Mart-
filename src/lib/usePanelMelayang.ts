import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Kelola panel melayang (menu akun, lonceng, aksi cepat).
 * - Klik di luar menutup panel.
 * - Escape menutup panel dan mengembalikan fokus ke tombol pemicu.
 */
export function usePanelMelayang() {
  const [buka, setBuka] = useState(false)
  const refPemicu = useRef<HTMLButtonElement | null>(null)
  const refPanel = useRef<HTMLDivElement | null>(null)

  const tutup = useCallback((kembalikanFokus = false) => {
    setBuka(false)
    if (kembalikanFokus) refPemicu.current?.focus()
  }, [])

  const alihkan = useCallback(() => setBuka((v) => !v), [])

  useEffect(() => {
    if (!buka) return

    function klikLuar(e: MouseEvent) {
      const target = e.target as Node
      if (refPanel.current?.contains(target) || refPemicu.current?.contains(target)) return
      setBuka(false)
    }

    function tekanTombol(e: KeyboardEvent) {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      setBuka(false)
      refPemicu.current?.focus()
    }

    document.addEventListener('mousedown', klikLuar)
    document.addEventListener('keydown', tekanTombol)
    return () => {
      document.removeEventListener('mousedown', klikLuar)
      document.removeEventListener('keydown', tekanTombol)
    }
  }, [buka])

  return { buka, setBuka, alihkan, tutup, refPemicu, refPanel }
}

/** Apakah sedang ada lapisan modal / dialog terbuka di halaman */
export function adaModalTerbuka(): boolean {
  return document.querySelector('[role="dialog"], .animasi-latar') !== null
}

/** Apakah fokus sedang di kolom ketik (pintasan huruf harus diabaikan) */
export function sedangMengetik(el: Element | null): boolean {
  if (!el) return false
  const tag = el.tagName.toLowerCase()
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return true
  return (el as HTMLElement).isContentEditable === true
}
