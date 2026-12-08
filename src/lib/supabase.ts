import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// Kunci diambil dari .env.local. Hanya kunci anon yang boleh dipakai di frontend;
// service_role tidak pernah dipakai di sini karena bisa membuka seluruh data.
const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

/** true kalau .env.local sudah diisi */
export const supabaseSiap = Boolean(url && anonKey)

let client: SupabaseClient | null = null

/**
 * Ambil client Supabase. Dibuat malas (lazy) supaya aplikasi tetap bisa
 * menampilkan pesan ramah saat .env.local belum diisi, bukan layar putih.
 */
export function getSupabase(): SupabaseClient {
  if (!url || !anonKey) {
    throw new Error(
      'Supabase belum dikonfigurasi. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di .env.local lalu jalankan ulang npm run dev.',
    )
  }
  if (!client) {
    client = createClient(url, anonKey, {
      auth: {
        persistSession: true, // sesi tetap aktif di perangkat yang sama
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  }
  return client
}
