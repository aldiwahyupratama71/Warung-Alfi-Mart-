import { getSupabase } from './supabase'

export type ServiceAccount = {
  account_id: string
  nama: string
  saldo: number
  saldo_minimum: number
  aktif: boolean
}

export type ServiceEntry = {
  id: string
  account_id: string
  tipe: 'isi_saldo' | 'penjualan' | 'koreksi'
  jumlah: number
  sale_id: string | null
  catatan: string | null
  waktu: string
}

export type ServiceSaleItem = {
  id: string
  sale_id: string
  account_id: string
  jenis: string
  nominal: number
  harga_jual: number
  modal: number
  catatan: string | null
}

export type InputPenjualanLayanan = {
  account_id: string
  jenis: string
  nominal: number
  harga_jual: number
  modal: number
  catatan?: string
  metode_bayar: 'tunai' | 'qris' | 'transfer' | 'kasbon'
  customer_id: string | null
  uang_diterima: number
  izinkan_saldo_minus?: boolean
  pembayaran_ref_id?: string | null
}

const LABEL_ENTRI: Record<ServiceEntry['tipe'], string> = {
  isi_saldo: 'Isi saldo',
  penjualan: 'Penjualan',
  koreksi: 'Koreksi',
}

export function labelEntri(tipe: ServiceEntry['tipe']): string {
  return LABEL_ENTRI[tipe] ?? tipe
}

/** Saldo tiap akun layanan (dihitung dari view service_balances) */
export async function ambilAkunLayanan(): Promise<ServiceAccount[]> {
  const { data, error } = await getSupabase()
    .from('service_balances')
    .select('*')
    .order('nama', { ascending: true })
  if (error) throw new Error(error.message)
  return (data ?? []).map((a) => ({
    ...a,
    saldo: Number(a.saldo ?? 0),
    saldo_minimum: Number(a.saldo_minimum ?? 0),
  })) as ServiceAccount[]
}

/** Riwayat entri saldo, terbaru di atas */
export async function ambilEntriLayanan(accountId?: string, batas = 100): Promise<ServiceEntry[]> {
  let q = getSupabase()
    .from('service_entries')
    .select('*')
    .order('waktu', { ascending: false })
    .limit(batas)
  if (accountId) q = q.eq('account_id', accountId)
  const { data, error } = await q
  if (error) throw new Error(error.message)
  return (data ?? []) as ServiceEntry[]
}

/** Rincian penjualan layanan (dipakai laporan & CSV) */
export async function ambilItemLayanan(): Promise<ServiceSaleItem[]> {
  const { data, error } = await getSupabase()
    .from('service_sale_items')
    .select('*')
    .order('sale_id', { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []) as ServiceSaleItem[]
}

export async function isiSaldo(accountId: string, jumlah: number, catatan?: string): Promise<void> {
  const { error } = await getSupabase().rpc('top_up_service', {
    p_account_id: accountId,
    p_jumlah: jumlah,
    p_catatan: catatan?.trim() || null,
  })
  if (error) throw new Error(error.message)
}

export async function koreksiSaldo(
  accountId: string,
  saldoSebenarnya: number,
  catatan?: string,
): Promise<void> {
  const { error } = await getSupabase().rpc('adjust_service_balance', {
    p_account_id: accountId,
    p_saldo_sebenarnya: saldoSebenarnya,
    p_catatan: catatan?.trim() || null,
  })
  if (error) throw new Error(error.message)
}

/** Simpan transaksi layanan (satu transaksi terpisah, tidak masuk keranjang barang) */
export async function simpanPenjualanLayanan(input: InputPenjualanLayanan): Promise<string> {
  const { data, error } = await getSupabase().rpc('create_service_sale', {
    p_account_id: input.account_id,
    p_jenis: input.jenis.trim(),
    p_nominal: input.nominal,
    p_harga_jual: input.harga_jual,
    p_modal: input.modal,
    p_catatan: input.catatan?.trim() || null,
    p_metode_bayar: input.metode_bayar,
    p_customer_id: input.metode_bayar === 'kasbon' ? input.customer_id : null,
    p_uang_diterima: input.uang_diterima,
    p_izinkan_saldo_minus: input.izinkan_saldo_minus ?? false,
    p_pembayaran_ref_id: input.pembayaran_ref_id ?? null,
  })
  if (error) throw new Error(error.message)
  return data as string
}

/** Apakah pesan error berarti saldo akun kurang (bisa dikonfirmasi) */
export function errorSaldoKurang(pesan: string): boolean {
  const t = pesan.toLowerCase()
  return t.includes('saldo') && t.includes('tidak cukup')
}

/** Saldo akun di bawah atau sama dengan batas minimum */
export function saldoMenipis(akun: ServiceAccount[]): ServiceAccount[] {
  return akun.filter((a) => a.aktif && a.saldo <= a.saldo_minimum)
}
