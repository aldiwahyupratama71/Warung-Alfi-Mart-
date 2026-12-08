import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from './App'
import { AuthProvider } from './lib/auth'
import './index.css'

// Cache data: dianggap segar 30 detik supaya pindah halaman tidak memuat ulang terus
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Tidak ada percobaan ulang otomatis: kalau gagal, tampilkan pesan + tombol
      // "Coba lagi". Percobaan ulang otomatis pernah membuat status query macet
      // di "memuat" (fetchStatus 'paused') dan pengguna tidak melihat apa pun.
      retry: 0,
      refetchOnWindowFocus: false,
      // Aplikasi ini online-only: jangan tunda permintaan karena status "offline"
      // dari browser. Biarkan permintaan jalan dan kegagalannya terlihat jelas.
      networkMode: 'always',
    },
    mutations: { networkMode: 'always' },
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        {/* AuthProvider membungkus semua rute supaya sesi dibaca sekali saja */}
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
)
