import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** Gabungkan class Tailwind secara aman tanpa bentrok. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
