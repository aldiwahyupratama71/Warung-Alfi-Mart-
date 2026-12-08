import { getSupabase } from './supabase'

export type Customer = {
  id: string
  nama: string
  telepon: string | null
  catatan: string | null
  aktif: boolean
  dibuat_pada: string
}

export type DebtEntry = {
  id: string
  customer_id: string
  tipe: 'hutang' | 'bayar'
  jumlah: number
  sale_id: string | null
  catatan: string | null
  waktu: string
}

export type RingkasanPelanggan = Customer & {
  total_hutang: number
  total_bayar: number
  saldo: number
}

export async function ambilPelanggan(hanyaAktif = true): Promise<Customer[]> {
  let q = getSupabase().from('customers').select('*').order('nama', { ascending: true })
  if (hanyaAktif) q = q.eq('aktif', true)
  const { data, error } = await q
  if (error) throw new Error(error.message)
  return (data ?? []) as Customer[]
}

export async function tambahPelanggan(input: {
  nama: string
  telepon?: string
  catatan?: string
}): Promise<Customer> {
  const { data, error } = await getSupabase()
    .from('customers')
    .insert({
      nama: input.nama.trim(),
      telepon: input.telepon?.trim() || null,
      catatan: input.catatan?.trim() || null,
    })
    .select()
    .single()
  if (error) throw new Error(error.message)
  return data as Customer
}

export async function ambilEntriHutang(customerId?: string): Promise<DebtEntry[]> {
  let q = getSupabase().from('debt_entries').select('*').order('waktu', { ascending: false })
  if (customerId) q = q.eq('customer_id', customerId)
  const { data, error } = await q
  if (error) throw new Error(error.message)
  return (data ?? []) as DebtEntry[]
}

export async function ambilRingkasanKasbon(): Promise<RingkasanPelanggan[]> {
  const [pelanggan, entri] = await Promise.all([ambilPelanggan(true), ambilEntriHutang()])

  const peta = new Map<string, { hutang: number; bayar: number }>()
  for (const e of entri) {
    const cur = peta.get(e.customer_id) ?? { hutang: 0, bayar: 0 }
    if (e.tipe === 'hutang') cur.hutang += Number(e.jumlah)
    else cur.bayar += Number(e.jumlah)
    peta.set(e.customer_id, cur)
  }

  const hasil: RingkasanPelanggan[] = pelanggan.map((c) => {
    const t = peta.get(c.id) ?? { hutang: 0, bayar: 0 }
    return {
      ...c,
      total_hutang: t.hutang,
      total_bayar: t.bayar,
      saldo: t.hutang - t.bayar,
    }
  })

  // Urutkan saldo terbesar di atas
  hasil.sort((a, b) => b.saldo - a.saldo)
  return hasil
}

export async function bayarKasbon(
  customerId: string,
  jumlah: number,
  catatan?: string,
): Promise<void> {
  const { error } = await getSupabase().rpc('pay_debt', {
    p_customer_id: customerId,
    p_jumlah: jumlah,
    p_catatan: catatan || null,
  })
  if (error) throw new Error(error.message)
}
