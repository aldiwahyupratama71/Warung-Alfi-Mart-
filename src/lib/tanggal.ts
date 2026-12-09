/** Tanggal hari ini menurut zona Asia/Jakarta, mis. "Selasa, 9 Desember 2026" */
const formatTanggal = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

export function tanggalHariIni(): string {
  return formatTanggal.format(new Date())
}
