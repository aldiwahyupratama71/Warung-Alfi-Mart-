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
