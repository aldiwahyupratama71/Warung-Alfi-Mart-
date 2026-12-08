import * as React from 'react'
import { NavLink, type NavLinkProps } from 'react-router-dom'

import { cn } from '@/lib/utils'

interface GradientSlideButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode
  className?: string
  colorFrom: string
  colorTo: string
}

/**
 * Tombol dengan latar gradien meluncur saat hover (adaptasi Badtz UI).
 * Tanpa warna bawaan oranye — wajib menerima colorFrom & colorTo dari palet tema.
 */
export function GradientSlideButton({
  children,
  className,
  colorFrom,
  colorTo,
  ...props
}: GradientSlideButtonProps) {
  return (
    <button
      style={
        {
          '--color-from': colorFrom,
          '--color-to': colorTo,
        } as React.CSSProperties
      }
      className={cn(
        'relative inline-flex h-10 items-center justify-center gap-2 overflow-hidden rounded-md px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors duration-300',
        'before:pointer-events-none before:absolute before:top-0 before:left-[-100%] before:h-full before:w-full before:rounded-[inherit] before:bg-gradient-to-r before:from-[var(--color-from)] before:to-[var(--color-to)] before:transition-[left,opacity] before:duration-300 before:ease-out',
        'hover:text-white hover:before:left-0',
        'motion-reduce:transition-none motion-reduce:before:left-0 motion-reduce:before:opacity-0 motion-reduce:before:transition-none motion-reduce:hover:before:opacity-100',
        className,
      )}
      {...props}
    >
      <span className="relative z-10 flex items-center gap-2">{children}</span>
    </button>
  )
}

interface GradientSlideLinkProps extends Omit<NavLinkProps, 'className' | 'children'> {
  children: React.ReactNode
  className?: string
  innerClassName?: string
  activeClassName?: string
  inactiveClassName?: string
  colorFrom: string
  colorTo: string
}

/**
 * Varian tautan React Router (NavLink) dengan efek Gradient Slide saat non-aktif.
 * Saat aktif, efek geser dimatikan agar latar aktif (biru langit) tetap bersih.
 */
export function GradientSlideLink({
  children,
  className,
  innerClassName,
  activeClassName,
  inactiveClassName,
  colorFrom,
  colorTo,
  style,
  ...props
}: GradientSlideLinkProps) {
  return (
    <NavLink
      style={(state) => {
        const customStyle = typeof style === 'function' ? style(state) : style
        return {
          '--color-from': colorFrom,
          '--color-to': colorTo,
          ...customStyle,
        } as React.CSSProperties
      }}
      className={({ isActive }) =>
        cn(
          'relative flex min-h-11 items-center overflow-hidden rounded-xl px-3 text-sm transition-colors duration-300',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky',
          isActive
            ? cn('bg-sky font-bold text-ink', activeClassName)
            : cn(
                'bg-transparent font-medium text-[#D5DAE0] hover:text-white',
                'before:pointer-events-none before:absolute before:top-0 before:left-[-100%] before:h-full before:w-full before:rounded-[inherit] before:bg-gradient-to-r before:from-[var(--color-from)] before:to-[var(--color-to)] before:transition-[left,opacity] before:duration-300 before:ease-out',
                'hover:before:left-0',
                'motion-reduce:transition-none motion-reduce:before:left-0 motion-reduce:before:opacity-0 motion-reduce:before:transition-none motion-reduce:hover:before:opacity-100',
                inactiveClassName,
              ),
          className,
        )
      }
      {...props}
    >
      <span className={cn('relative z-10 flex w-full items-center gap-3', innerClassName)}>
        {children}
      </span>
    </NavLink>
  )
}
