import { tambahProduk } from './products'

export type BarisCsv = {
  nomorBaris: number
  nama: string
  status: 'sukses' | 'gagal'
  pesan?: string
}

/** Buat template CSV untuk diunduh user */
export function unduhTemplateCsv() {
  const isi =
    'nama,jenis,satuan,harga_modal,harga_jual,stok\n' +
    'Kecap Bango 135ml,Sembako,botol,10500,12000,15\n' +
    'Gula Merah 500g,Sembako,kg,18000,22000,5.5\n'
  const blob = new Blob([isi], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'template-produk-warung.csv'
  a.click()
  URL.revokeObjectURL(url)
}

/** Parsing CSV sederhana (mendukung tanda kutip dan koma/titik-koma) */
function pecahBarisCsv(baris: string, pemisah: string): string[] {
  const hasil: string[] = []
  let saatIni = ''
  let dalamKutip = false

  for (let i = 0; i < baris.length; i++) {
    const ch = baris[i]
    if (ch === '"') {
      if (dalamKutip && baris[i + 1] === '"') {
        saatIni += '"'
        i++
      } else {
        dalamKutip = !dalamKutip
      }
    } else if (ch === pemisah && !dalamKutip) {
      hasil.push(saatIni.trim())
      saatIni = ''
    } else {
      saatIni += ch
    }
  }
  hasil.push(saatIni.trim())
  return hasil
}

/** Jalankan impor CSV per baris dan kembalikan ringkasannya */
export async function imporProdukCsv(teksCsv: string): Promise<BarisCsv[]> {
  const barisList = teksCsv
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((b) => b.trim() !== '')

  if (barisList.length < 2) {
    throw new Error('File CSV kosong atau tidak memiliki baris data.')
  }

  // Deteksi pemisah: Excel Indonesia sering memakai titik-koma (;)
  const headerBaris = barisList[0]
  const pemisah = headerBaris.includes(';') ? ';' : ','

  const header = pecahBarisCsv(headerBaris, pemisah).map((h) => h.toLowerCase())
  const idxNama = header.indexOf('nama')
  const idxJenis = header.indexOf('jenis')
  const idxSatuan = header.indexOf('satuan')
  const idxModal = header.indexOf('harga_modal')
  const idxJual = header.indexOf('harga_jual')
  const idxStok = header.indexOf('stok')

  if (idxNama === -1 || idxSatuan === -1 || idxModal === -1 || idxJual === -1) {
    throw new Error('Format header tidak cocok. Wajib ada: nama, jenis, satuan, harga_modal, harga_jual, stok')
  }

  const laporan: BarisCsv[] = []

  for (let i = 1; i < barisList.length; i++) {
    const kol = pecahBarisCsv(barisList[i], pemisah)
    const nama = kol[idxNama] ?? ''
    const jenis = idxJenis >= 0 ? kol[idxJenis] ?? '' : ''
    const satuan = kol[idxSatuan] ?? 'pcs'
    const modalStr = (kol[idxModal] ?? '0').replace(',', '.')
    const jualStr = (kol[idxJual] ?? '0').replace(',', '.')
    const stokStr = idxStok >= 0 ? (kol[idxStok] ?? '0').replace(',', '.') : '0'

    const harga_modal = parseFloat(modalStr)
    const harga_jual = parseFloat(jualStr)
    const stok_awal = parseFloat(stokStr)

    if (!nama) {
      laporan.push({ nomorBaris: i + 1, nama: '(kosong)', status: 'gagal', pesan: 'Nama produk kosong' })
      continue
    }
    if (isNaN(harga_modal) || harga_modal < 0 || isNaN(harga_jual) || harga_jual < 0) {
      laporan.push({ nomorBaris: i + 1, nama, status: 'gagal', pesan: 'Harga tidak valid atau negatif' })
      continue
    }
    if (isNaN(stok_awal) || stok_awal < 0) {
      laporan.push({ nomorBaris: i + 1, nama, status: 'gagal', pesan: 'Stok tidak valid atau negatif' })
      continue
    }

    try {
      await tambahProduk({
        nama,
        category_id: null,
        kategori_baru: jenis || undefined,
        satuan: satuan || 'pcs',
        harga_modal,
        harga_jual,
        stok_awal,
        stok_minimum: 0,
      })
      laporan.push({ nomorBaris: i + 1, nama, status: 'sukses' })
    } catch (err) {
      laporan.push({
        nomorBaris: i + 1,
        nama,
        status: 'gagal',
        pesan: err instanceof Error ? err.message : 'Gagal menyimpan',
      })
    }
  }

  return laporan
}
