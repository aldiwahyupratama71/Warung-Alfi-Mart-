import { getSupabase } from './supabase'

export type Kategori = {
  id: string
  nama: string
}

export type Produk = {
  id: string
  nama: string
  category_id: string | null
  categories?: { nama: string } | null
  satuan: string
  harga_modal: number
  harga_jual: number
  stok: number
  stok_minimum: number
  aktif: boolean
  foto_path: string | null
  dibuat_pada: string
}

export type InputProduk = {
  nama: string
  category_id: string | null
  kategori_baru?: string // kalau user mengetik kategori baru
  satuan: string
  harga_modal: number
  harga_jual: number
  stok_awal: number
  stok_minimum: number
}

/** Ambil semua kategori diurutkan abjad */
export async function ambilKategori(): Promise<Kategori[]> {
  const { data, error } = await getSupabase()
    .from('categories')
    .select('id, nama')
    .order('nama', { ascending: true })
  if (error) throw new Error(error.message)
  return data ?? []
}

/** Ambil daftar produk beserta nama kategorinya */
export async function ambilProduk(): Promise<Produk[]> {
  const { data, error } = await getSupabase()
    .from('products')
    .select('*, categories(nama)')
    .order('nama', { ascending: true })
  if (error) throw new Error(error.message)
  return (data ?? []) as Produk[]
}

/** Pastikan kategori ada (ambil ID-nya, kalau belum ada buat baru) */
async function pastikanKategori(category_id: string | null, kategoriBaru?: string): Promise<string | null> {
  const supabase = getSupabase()

  if (kategoriBaru && kategoriBaru.trim()) {
    const namaBersih = kategoriBaru.trim()
    // Cek dulu apakah sudah ada (case-insensitive via unique constraint lower(btrim(nama)))
    const { data: ada } = await supabase
      .from('categories')
      .select('id')
      .ilike('nama', namaBersih)
      .maybeSingle()

    if (ada) return ada.id

    const { data: baru, error } = await supabase
      .from('categories')
      .insert({ nama: namaBersih })
      .select('id')
      .single()

    if (error) throw new Error(`Gagal membuat kategori baru: ${error.message}`)
    return baru.id
  }

  return category_id
}

/** Tambah produk baru + catat stok awal via RPC add_stock kalau > 0.
 *  Mengembalikan ID produk baru (dipakai untuk unggah foto). */
export async function tambahProduk(input: InputProduk): Promise<string> {
  const supabase = getSupabase()
  const category_id = await pastikanKategori(input.category_id, input.kategori_baru)

  // 1. Insert produk (stok default di DB adalah 0)
  const { data: prod, error: errProd } = await supabase
    .from('products')
    .insert({
      nama: input.nama.trim(),
      category_id,
      satuan: input.satuan.trim(),
      harga_modal: input.harga_modal,
      harga_jual: input.harga_jual,
      stok_minimum: input.stok_minimum,
      aktif: true,
    })
    .select('id')
    .single()

  if (errProd) throw new Error(`Gagal menyimpan produk: ${errProd.message}`)

  // 2. Jika ada stok awal > 0, catat lewat RPC add_stock supaya stock_movements terisi benar
  if (input.stok_awal > 0) {
    const { error: errStok } = await supabase.rpc('add_stock', {
      product_id: prod.id,
      jumlah: input.stok_awal,
      harga_modal: input.harga_modal,
      catatan: 'Stok awal',
    })
    if (errStok) {
      throw new Error(
        `Produk tersimpan, tetapi stok awal gagal dicatat: ${errStok.message}. Atur stok lewat menu Stok.`,
      )
    }
  }

  return prod.id
}

/** Ubah produk (nama, kategori, satuan, harga, stok minimum). Harga modal/jual diubah langsung. */
export async function ubahProduk(
  id: string,
  input: {
    nama: string
    category_id: string | null
    kategori_baru?: string
    satuan: string
    harga_modal: number
    harga_jual: number
    stok_minimum: number
  },
): Promise<void> {
  const supabase = getSupabase()
  const category_id = await pastikanKategori(input.category_id, input.kategori_baru)

  const { error } = await supabase
    .from('products')
    .update({
      nama: input.nama.trim(),
      category_id,
      satuan: input.satuan.trim(),
      harga_modal: input.harga_modal,
      harga_jual: input.harga_jual,
      stok_minimum: input.stok_minimum,
    })
    .eq('id', id)

  if (error) throw new Error(`Gagal mengubah produk: ${error.message}`)
}

/** Nonaktifkan produk (aktif = false). Tidak ada hapus fisik. */
export async function setAktifProduk(id: string, aktif: boolean): Promise<void> {
  const { error } = await getSupabase().from('products').update({ aktif }).eq('id', id)
  if (error) throw new Error(`Gagal mengubah status produk: ${error.message}`)
}
