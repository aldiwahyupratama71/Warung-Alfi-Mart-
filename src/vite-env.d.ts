/// <reference types="vite/client" />

// Variabel lingkungan yang dipakai aplikasi (diisi di .env.local)
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_ANON_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
