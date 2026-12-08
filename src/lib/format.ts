/** Format angka ke Rupiah standar Indonesia: 12500 -> Rp 12.500 */
export function formatRupiah(angka: number | string): string {
  const n = typeof angka === 'string' ? parseFloat(angka) : angka
  if (isNaN(n)) return 'Rp 0'
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  })
    .format(n)
    .replace('IDR', 'Rp')
    .trim()
}

/** Format stok: 24 -> 24, 2.5 -> 2,5 (tanpa nol berlebih) */
export function formatStok(angka: number | string): string {
  const n = typeof angka === 'string' ? parseFloat(angka) : angka
  if (isNaN(n)) return '0'
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 3 }).format(n)
}
