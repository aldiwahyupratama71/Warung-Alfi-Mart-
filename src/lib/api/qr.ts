import { getSupabase } from '../supabase'

/**
 * Modul khusus QR Bayar (unggah, signed URL privat, CRUD tabel qr_codes).
 * Bucket 'qr-bayar' bersifat PRIVAT sehingga hanya bisa diakses lewat signed URL.
 */

const BUCKET_QR = 'qr-bayar'
const SISI_MAKS_QR = 1400 // Tetap >= 1000 px agar kode QR tajam dan mudah dipindai
const UKURAN_MAKS_ASLI = 20 * 1024 * 1024 // 20 MB

export class QrError extends Error {}

export type QrCode = {
  id: string
  label: string
  file_path: string | null
  aktif: boolean
  urutan: number
  dibuat_pada: string
  jenis: 'qris' | 'rekening'
  nama_bank: string | null
  nomor_rekening: string | null
  atas_nama: string | null
}

function validasiBerkasQr(file: File) {
  if (!file.type.startsWith('image/')) {
    throw new QrError(
      `Berkas "${file.name}" bukan gambar. Pilih file PNG, JPG, atau WebP.`,
    )
  }
  if (file.size > UKURAN_MAKS_ASLI) {
    throw new QrError(
      `Ukuran gambar ${(file.size / 1024 / 1024).toFixed(1)} MB terlalu besar (maksimal 20 MB).`,
    )
  }
}

async function bukaGambarQr(
  file: File,
): Promise<{ lebar: number; tinggi: number; gambar: CanvasImageSource }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
      return { lebar: bmp.width, tinggi: bmp.height, gambar: bmp }
    } catch {
      // lanjut ke fallback <img>
    }
  }

  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () =>
        reject(new QrError('Gambar QR tidak bisa dibaca. Gunakan format PNG, JPG, atau WebP.'))
      el.src = url
    })
    return { lebar: img.naturalWidth, tinggi: img.naturalHeight, gambar: img }
  } finally {
    URL.revokeObjectURL(url)
  }
}

function kanvasKeBlob(
  kanvas: HTMLCanvasElement,
  mime: 'image/png' | 'image/webp',
  kualitas?: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    kanvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new QrError('Gagal memproses gambar QR.')),
      mime,
      kualitas,
    )
  })
}

/**
 * Siapkan gambar QR berkualitas tinggi untuk diunggah:
 * - Tidak diperkecil di bawah 1000 px (hanya diturunkan jika > 1400 px).
 * - Disimpan sebagai PNG lossless (atau WebP kualitas 0.95 jika PNG > 2 MB).
 */
export async function prosesGambarQr(
  file: File,
): Promise<{ blob: Blob; ekstensi: 'png' | 'webp'; mime: 'image/png' | 'image/webp' }> {
  validasiBerkasQr(file)

  const { lebar, tinggi, gambar } = await bukaGambarQr(file)
  if (!lebar || !tinggi) throw new QrError('Ukuran gambar QR tidak valid.')

  const sisiTerpanjang = Math.max(lebar, tinggi)
  const skala = sisiTerpanjang > SISI_MAKS_QR ? SISI_MAKS_QR / sisiTerpanjang : 1

  const w = Math.max(1, Math.round(lebar * skala))
  const h = Math.max(1, Math.round(tinggi * skala))

  const kanvas = document.createElement('canvas')
  kanvas.width = w
  kanvas.height = h
  const ctx = kanvas.getContext('2d')
  if (!ctx) throw new QrError('Browser tidak mendukung pengolahan gambar.')

  // Latar putih bersih agar QR tetap terbaca walau aslinya PNG transparan
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, w, h)
  ctx.drawImage(gambar, 0, 0, w, h)

  // Coba PNG dulu karena paling tajam untuk garis hitam-putih QR
  const pngBlob = await kanvasKeBlob(kanvas, 'image/png')
  if (pngBlob.size <= 2 * 1024 * 1024) {
    return { blob: pngBlob, ekstensi: 'png', mime: 'image/png' }
  }

  // Fallback WebP kualitas sangat tinggi jika PNG terlalu besar
  const webpBlob = await kanvasKeBlob(kanvas, 'image/webp', 0.95)
  return { blob: webpBlob, ekstensi: 'webp', mime: 'image/webp' }
}

/** Ambil daftar QR code, urut berdasarkan urutan lalu waktu dibuat */
export async function ambilDaftarQr(hanyaAktif = false): Promise<QrCode[]> {
  let q = getSupabase()
    .from('qr_codes')
    .select('*')
    .order('urutan', { ascending: true })
    .order('dibuat_pada', { ascending: true })

  if (hanyaAktif) q = q.eq('aktif', true)

  const { data, error } = await q
  if (error) throw new Error(error.message)
  return (data ?? []) as QrCode[]
}

/** Buat signed URL berumur pendek (default 5 menit) untuk membaca gambar QR privat */
export async function ambilSignedUrlQr(
  filePath: string,
  durasiDetik = 300,
): Promise<string> {
  const { data, error } = await getSupabase()
    .storage
    .from(BUCKET_QR)
    .createSignedUrl(filePath, durasiDetik)

  if (error || !data?.signedUrl) {
    throw new QrError(error?.message ?? 'Gagal membuat tautan gambar QR.')
  }
  return data.signedUrl
}

/** Unduh file gambar QR sebagai cadangan ke perangkat */
export async function unduhBerkasQr(filePath: string, label: string): Promise<void> {
  const { data, error } = await getSupabase().storage.from(BUCKET_QR).download(filePath)
  if (error || !data) {
    throw new QrError(error?.message ?? 'Gagal mengunduh gambar QR.')
  }
  const eks = filePath.split('.').pop() || 'png'
  const namaAman = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'qr-bayar'
  const url = URL.createObjectURL(data)
  const a = document.createElement('a')
  a.href = url
  a.download = `${namaAman}.${eks}`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

/** Unggah gambar QR baru + simpan baris ke tabel qr_codes */
export async function tambahQr(label: string, file: File, urutan: number): Promise<QrCode> {
  const labelBersih = label.trim()
  if (!labelBersih) throw new QrError('Label QR wajib diisi (contoh: QRIS Warung).')

  const { blob, ekstensi, mime } = await prosesGambarQr(file)
  const path = `${crypto.randomUUID()}.${ekstensi}`

  const { error: uploadErr } = await getSupabase()
    .storage
    .from(BUCKET_QR)
    .upload(path, blob, {
      contentType: mime,
      cacheControl: '300',
      upsert: false,
    })

  if (uploadErr) {
    throw new QrError(`Gagal mengunggah gambar QR: ${uploadErr.message}`)
  }

  const { data, error: insertErr } = await getSupabase()
    .from('qr_codes')
    .insert({
      jenis: 'qris',
      label: labelBersih,
      file_path: path,
      aktif: true,
      urutan,
    })
    .select()
    .single()

  if (insertErr) {
    await getSupabase().storage.from(BUCKET_QR).remove([path])
    throw new Error(insertErr.message)
  }

  return data as QrCode
}

export type TambahRekeningInput = {
  label?: string
  namaBank: string
  nomorRekening: string
  atasNama: string
  urutan: number
  file?: File | null
}

/** Tambah rekening bank/e-wallet baru */
export async function tambahRekening(input: TambahRekeningInput): Promise<QrCode> {
  const namaBank = input.namaBank.trim()
  const nomorRekening = input.nomorRekening.replace(/[^0-9]/g, '')
  const atasNama = input.atasNama.trim()
  const label = (input.label || `${namaBank} - ${atasNama}`).trim()

  if (!namaBank) throw new QrError('Nama bank/e-wallet wajib diisi.')
  if (nomorRekening.length < 5 || nomorRekening.length > 20) {
    throw new QrError('Nomor rekening harus terdiri dari 5 sampai 20 digit angka.')
  }
  if (!atasNama) throw new QrError('Nama pemilik rekening (atas nama) wajib diisi.')

  // Cegah duplikat nomor rekening untuk bank yang sama
  const { data: duplikat } = await getSupabase()
    .from('qr_codes')
    .select('id')
    .eq('jenis', 'rekening')
    .ilike('nama_bank', namaBank)
    .eq('nomor_rekening', nomorRekening)
    .limit(1)

  if (duplikat && duplikat.length > 0) {
    throw new QrError(`Nomor rekening ${nomorRekening} untuk ${namaBank} sudah terdaftar.`)
  }

  let path: string | null = null

  if (input.file) {
    const { blob, ekstensi, mime } = await prosesGambarQr(input.file)
    path = `${crypto.randomUUID()}.${ekstensi}`
    const { error: uploadErr } = await getSupabase()
      .storage
      .from(BUCKET_QR)
      .upload(path, blob, {
        contentType: mime,
        cacheControl: '300',
        upsert: false,
      })
    if (uploadErr) {
      throw new QrError(`Gagal mengunggah gambar QR rekening: ${uploadErr.message}`)
    }
  }

  const { data, error: insertErr } = await getSupabase()
    .from('qr_codes')
    .insert({
      jenis: 'rekening',
      label,
      nama_bank: namaBank,
      nomor_rekening: nomorRekening,
      atas_nama: atasNama,
      file_path: path,
      aktif: true,
      urutan: input.urutan,
    })
    .select()
    .single()

  if (insertErr) {
    if (path) {
      await getSupabase().storage.from(BUCKET_QR).remove([path])
    }
    if (insertErr.message.includes('unique') || insertErr.message.includes('duplicate')) {
      throw new QrError(`Nomor rekening ${nomorRekening} untuk ${namaBank} sudah terdaftar.`)
    }
    throw new Error(insertErr.message)
  }

  return data as QrCode
}

/** Ubah rincian rekening bank */
export async function ubahRekening(
  id: string,
  input: { label?: string; namaBank: string; nomorRekening: string; atasNama: string },
): Promise<void> {
  const namaBank = input.namaBank.trim()
  const nomorRekening = input.nomorRekening.replace(/[^0-9]/g, '')
  const atasNama = input.atasNama.trim()
  const label = (input.label || `${namaBank} - ${atasNama}`).trim()

  if (!namaBank) throw new QrError('Nama bank/e-wallet wajib diisi.')
  if (nomorRekening.length < 5 || nomorRekening.length > 20) {
    throw new QrError('Nomor rekening harus terdiri dari 5 sampai 20 digit angka.')
  }
  if (!atasNama) throw new QrError('Nama pemilik rekening (atas nama) wajib diisi.')

  // Cegah duplikat nomor rekening untuk bank yang sama (kecuali diri sendiri)
  const { data: duplikat } = await getSupabase()
    .from('qr_codes')
    .select('id')
    .eq('jenis', 'rekening')
    .ilike('nama_bank', namaBank)
    .eq('nomor_rekening', nomorRekening)
    .neq('id', id)
    .limit(1)

  if (duplikat && duplikat.length > 0) {
    throw new QrError(`Nomor rekening ${nomorRekening} untuk ${namaBank} sudah terdaftar.`)
  }

  const { error } = await getSupabase()
    .from('qr_codes')
    .update({
      label,
      nama_bank: namaBank,
      nomor_rekening: nomorRekening,
      atas_nama: atasNama,
    })
    .eq('id', id)

  if (error) {
    if (error.message.includes('unique') || error.message.includes('duplicate')) {
      throw new QrError(`Nomor rekening ${nomorRekening} untuk ${namaBank} sudah terdaftar.`)
    }
    throw new Error(error.message)
  }
}

/** Ganti gambar QR yang sudah ada (unggah baru, update tabel, hapus berkas lama) */
export async function gantiGambarQr(
  id: string,
  pathLama: string | null,
  file: File,
): Promise<QrCode> {
  const { blob, ekstensi, mime } = await prosesGambarQr(file)
  const pathBaru = `${crypto.randomUUID()}.${ekstensi}`

  const { error: uploadErr } = await getSupabase()
    .storage
    .from(BUCKET_QR)
    .upload(pathBaru, blob, {
      contentType: mime,
      cacheControl: '300',
      upsert: false,
    })

  if (uploadErr) {
    throw new QrError(`Gagal mengunggah gambar QR baru: ${uploadErr.message}`)
  }

  const { data, error: updErr } = await getSupabase()
    .from('qr_codes')
    .update({ file_path: pathBaru })
    .eq('id', id)
    .select()
    .single()

  if (updErr) {
    await getSupabase().storage.from(BUCKET_QR).remove([pathBaru])
    throw new Error(updErr.message)
  }

  if (pathLama && pathLama !== pathBaru) {
    await getSupabase().storage.from(BUCKET_QR).remove([pathLama])
  }

  return data as QrCode
}

export async function ubahLabelQr(id: string, label: string): Promise<void> {
  const labelBersih = label.trim()
  if (!labelBersih) throw new QrError('Label QR wajib diisi.')
  const { error } = await getSupabase()
    .from('qr_codes')
    .update({ label: labelBersih })
    .eq('id', id)
  if (error) throw new Error(error.message)
}

export async function ubahAktifQr(id: string, aktif: boolean): Promise<void> {
  const { error } = await getSupabase()
    .from('qr_codes')
    .update({ aktif })
    .eq('id', id)
  if (error) throw new Error(error.message)
}

export async function ubahUrutanQr(daftar: { id: string; urutan: number }[]): Promise<void> {
  await Promise.all(
    daftar.map(async (item) => {
      const { error } = await getSupabase()
        .from('qr_codes')
        .update({ urutan: item.urutan })
        .eq('id', item.id)
      if (error) throw new Error(error.message)
    }),
  )
}

export async function hapusQr(id: string, filePath: string | null): Promise<void> {
  const { error } = await getSupabase().from('qr_codes').delete().eq('id', id)
  if (error) throw new Error(error.message)
  if (filePath) {
    await getSupabase().storage.from(BUCKET_QR).remove([filePath])
  }
}
