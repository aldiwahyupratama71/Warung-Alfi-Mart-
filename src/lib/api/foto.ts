import { getSupabase } from '../supabase'

/**
 * Semua urusan foto produk dikumpulkan di sini (unggah, ambil URL, hapus).
 * Halaman hanya memanggil fungsi di modul ini, jadi kalau backend storage
 * berganti (misal ke S3/R2) cukup ubah file ini saja.
 */

const BUCKET = 'product-photos'
const SISI_MAKS = 600 // px, sisi terpanjang
const UKURAN_TARGET = 100 * 1024 // 100 KB
const UKURAN_MAKS_ASLI = 20 * 1024 * 1024 // 20 MB, batas wajar file kamera

export class FotoError extends Error {}

/** Validasi awal: harus berkas gambar dan ukurannya wajar */
function validasiBerkas(file: File) {
  if (!file.type.startsWith('image/')) {
    throw new FotoError(
      `Berkas "${file.name}" bukan gambar. Pilih file JPG, PNG, atau WebP.`,
    )
  }
  if (file.size > UKURAN_MAKS_ASLI) {
    throw new FotoError(
      `Ukuran foto ${(file.size / 1024 / 1024).toFixed(1)} MB terlalu besar. Maksimal 20 MB sebelum dikecilkan.`,
    )
  }
}

/** Baca file menjadi bitmap; fallback ke <img> untuk browser lama */
async function bukaGambar(file: File): Promise<{ lebar: number; tinggi: number; gambar: CanvasImageSource }> {
  if (typeof createImageBitmap === 'function') {
    try {
      // imageOrientation: 'from-image' agar foto kamera HP tidak miring
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
      return { lebar: bmp.width, tinggi: bmp.height, gambar: bmp }
    } catch {
      // lanjut ke cara kedua
    }
  }

  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () =>
        reject(new FotoError('Foto tidak bisa dibaca. Format ini mungkin tidak didukung browser (misal HEIC).'))
      el.src = url
    })
    return { lebar: img.naturalWidth, tinggi: img.naturalHeight, gambar: img }
  } finally {
    URL.revokeObjectURL(url)
  }
}

function kanvasKeBlob(kanvas: HTMLCanvasElement, kualitas: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    kanvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new FotoError('Gagal mengubah foto menjadi WebP.'))),
      'image/webp',
      kualitas,
    )
  })
}

/**
 * Kecilkan foto di browser: sisi terpanjang maksimal 600 px,
 * format WebP, hasil akhir di bawah 100 KB.
 */
export async function kompresGambar(file: File): Promise<Blob> {
  validasiBerkas(file)

  const { lebar, tinggi, gambar } = await bukaGambar(file)
  if (!lebar || !tinggi) throw new FotoError('Foto tidak memiliki ukuran yang valid.')

  let skala = Math.min(1, SISI_MAKS / Math.max(lebar, tinggi))

  // Coba beberapa kombinasi ukuran & kualitas sampai hasilnya < 100 KB
  for (let percobaan = 0; percobaan < 6; percobaan++) {
    const w = Math.max(1, Math.round(lebar * skala))
    const h = Math.max(1, Math.round(tinggi * skala))

    const kanvas = document.createElement('canvas')
    kanvas.width = w
    kanvas.height = h
    const ctx = kanvas.getContext('2d')
    if (!ctx) throw new FotoError('Browser tidak mendukung pengolahan gambar.')

    // Latar putih supaya PNG transparan tidak jadi hitam saat disimpan WebP
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, w, h)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(gambar, 0, 0, w, h)

    for (const kualitas of [0.82, 0.7, 0.6, 0.5]) {
      const blob = await kanvasKeBlob(kanvas, kualitas)
      if (blob.size <= UKURAN_TARGET) return blob
    }

    // Masih kebesaran: perkecil dimensi lalu ulangi
    skala *= 0.8
  }

  throw new FotoError(
    'Foto masih lebih dari 100 KB setelah dikecilkan. Coba ambil ulang dari jarak lebih dekat atau pilih foto lain.',
  )
}

/** Bangun jalur penyimpanan unik per produk */
function buatPath(productId: string): string {
  const acak = Math.random().toString(36).slice(2, 8)
  return `produk/${productId}/${Date.now()}-${acak}.webp`
}

/** Ambil URL publik foto (null kalau tidak ada foto) */
export function urlFoto(fotoPath: string | null | undefined): string | null {
  if (!fotoPath) return null
  const { data } = getSupabase().storage.from(BUCKET).getPublicUrl(fotoPath)
  return data.publicUrl ?? null
}

/** Unggah blob foto ke Storage, kembalikan path yang disimpan di database */
async function unggahBlob(productId: string, blob: Blob): Promise<string> {
  const path = buatPath(productId)
  const { error } = await getSupabase()
    .storage.from(BUCKET)
    .upload(path, blob, { contentType: 'image/webp', cacheControl: '31536000', upsert: false })
  if (error) throw new FotoError(`Gagal mengunggah foto: ${error.message}`)
  return path
}

/** Hapus satu berkas foto dari Storage (aman kalau berkas sudah tidak ada) */
export async function hapusBerkasFoto(fotoPath: string | null | undefined): Promise<void> {
  if (!fotoPath) return
  const { error } = await getSupabase().storage.from(BUCKET).remove([fotoPath])
  // Kesalahan hapus tidak menghentikan alur; cukup dicatat di console
  if (error) console.warn('Gagal menghapus berkas foto lama:', error.message)
}

/**
 * Simpan foto untuk produk yang sudah ada di database:
 * unggah blob (sudah dikecilkan) -> update products.foto_path -> hapus berkas lama.
 */
export async function simpanFotoProduk(
  productId: string,
  blob: Blob,
  fotoLama: string | null,
): Promise<string> {
  const pathBaru = await unggahBlob(productId, blob)

  const { error } = await getSupabase().from('products').update({ foto_path: pathBaru }).eq('id', productId)
  if (error) {
    // Batalkan unggahan supaya tidak ada berkas yatim
    await hapusBerkasFoto(pathBaru)
    throw new FotoError(`Gagal menyimpan foto produk: ${error.message}`)
  }

  if (fotoLama && fotoLama !== pathBaru) await hapusBerkasFoto(fotoLama)
  return pathBaru
}

/** Hapus foto produk: kosongkan kolom di database lalu hapus berkasnya */
export async function hapusFotoProduk(productId: string, fotoLama: string | null): Promise<void> {
  const { error } = await getSupabase().from('products').update({ foto_path: null }).eq('id', productId)
  if (error) throw new FotoError(`Gagal menghapus foto produk: ${error.message}`)
  await hapusBerkasFoto(fotoLama)
}
