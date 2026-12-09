import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import Login from './pages/Login'
import Kasir from './pages/Kasir'
import Produk from './pages/Produk'
import Stok from './pages/Stok'
import Laporan from './pages/Laporan'
import Pengeluaran from './pages/Pengeluaran'
import BarangRusak from './pages/BarangRusak'
import DaftarBelanja from './pages/DaftarBelanja'
import Kasbon from './pages/Kasbon'
import Beranda from './pages/Beranda'
import Lainnya from './pages/Lainnya'
import SaldoLayanan from './pages/SaldoLayanan'
import BarangTidakLaku from './pages/BarangTidakLaku'
import QrBayar from './pages/QrBayar'
import { CetakHarga } from './pages/CetakHarga'
import Pengaturan from './pages/Pengaturan'

/**
 * Peta rute aplikasi.
 * /login terbuka; rute lain dibungkus ProtectedRoute sehingga wajib login.
 * Beranda jadi halaman pertama; alamat tidak dikenal diarahkan ke Beranda.
 */
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/" element={<Navigate to="/beranda" replace />} />
          <Route path="/beranda" element={<Beranda />} />
          <Route path="/kasir" element={<Kasir />} />
          <Route path="/produk" element={<Produk />} />
          <Route path="/stok" element={<Stok />} />
          <Route path="/laporan" element={<Laporan />} />
          <Route path="/pengeluaran" element={<Pengeluaran />} />
          <Route path="/barang-rusak" element={<BarangRusak />} />
          <Route path="/daftar-belanja" element={<DaftarBelanja />} />
          <Route path="/kasbon" element={<Kasbon />} />
          <Route path="/saldo-layanan" element={<SaldoLayanan />} />
          <Route path="/barang-tidak-laku" element={<BarangTidakLaku />} />
          <Route path="/qr-bayar" element={<QrBayar />} />
          <Route path="/cetak-harga" element={<CetakHarga />} />
          <Route path="/lainnya" element={<Lainnya />} />
          <Route path="/pengaturan" element={<Pengaturan />} />
          <Route path="/lainnya/pengeluaran" element={<Navigate to="/pengeluaran" replace />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/beranda" replace />} />
    </Routes>
  )
}
