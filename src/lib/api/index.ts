/**
 * Titik masuk semua akses backend tambahan (saat ini: foto produk).
 * Halaman sebaiknya mengimpor dari '../lib/api', bukan langsung ke file dalam.
 */
export {
  FotoError,
  kompresGambar,
  urlFoto,
  simpanFotoProduk,
  hapusFotoProduk,
  hapusBerkasFoto,
} from './foto'

export {
  QrError,
  type QrCode,
  prosesGambarQr,
  ambilDaftarQr,
  ambilSignedUrlQr,
  unduhBerkasQr,
  tambahQr,
  tambahRekening,
  gantiGambarQr,
  ubahLabelQr,
  ubahRekening,
  ubahAktifQr,
  ubahUrutanQr,
  hapusQr,
} from './qr'
