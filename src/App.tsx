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

/**
 * Peta rute aplikasi.
 * /login terbuka; rute lain dibungkus ProtectedRoute sehingga wajib login.
 * Alamat tidak dikenal diarahkan ke Kasir.
 */
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/kasir" element={<Kasir />} />
          <Route path="/produk" element={<Produk />} />
          <Route path="/stok" element={<Stok />} />
          <Route path="/laporan" element={<Laporan />} />
          <Route path="/pengeluaran" element={<Pengeluaran />} />
          <Route path="/barang-rusak" element={<BarangRusak />} />
          <Route path="/daftar-belanja" element={<DaftarBelanja />} />
          <Route path="/kasbon" element={<Kasbon />} />
          <Route path="/lainnya" element={<Navigate to="/pengeluaran" replace />} />
          <Route path="/lainnya/pengeluaran" element={<Navigate to="/pengeluaran" replace />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/kasir" replace />} />
    </Routes>
  )
}
