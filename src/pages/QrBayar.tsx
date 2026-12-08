import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowDown,
  ArrowUp,
  Building2,
  Camera,
  Check,
  Copy,
  Download,
  Eye,
  ImagePlus,
  Pencil,
  QrCode as QrIcon,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import {
  ambilDaftarQr,
  gantiGambarQr,
  hapusQr,
  tambahQr,
  tambahRekening,
  ubahAktifQr,
  ubahLabelQr,
  ubahRekening,
  ubahUrutanQr,
  unduhBerkasQr,
  type QrCode,
} from '../lib/api'
import QrGambar from '../components/QrGambar'

const DAFTAR_BANK = [
  'Mandiri',
  'BCA',
  'BRI',
  'BNI',
  'BSI',
  'CIMB Niaga',
  'Permata',
  'BTN',
  'Jago',
  'SeaBank',
  'DANA',
  'GoPay',
  'OVO',
  'ShopeePay',
  'Lainnya',
] as const

export default function QrBayar() {
  const qc = useQueryClient()
  const { data: daftarQr = [], isLoading } = useQuery({
    queryKey: ['qr-codes'],
    queryFn: () => ambilDaftarQr(false),
  })

  const daftarQris = daftarQr.filter((item) => item.jenis === 'qris')
  const daftarRekening = daftarQr.filter((item) => item.jenis === 'rekening')

  // State form tambah
  const [jenisForm, setJenisForm] = useState<'qris' | 'rekening'>('qris')
  const [labelBaru, setLabelBaru] = useState('')
  const [bankPilihan, setBankPilihan] = useState<string>('BCA')
  const [bankLainnya, setBankLainnya] = useState('')
  const [nomorRekeningBaru, setNomorRekeningBaru] = useState('')
  const [atasNamaBaru, setAtasNamaBaru] = useState('')
  const [fileBaru, setFileBaru] = useState<File | null>(null)
  const [previewBaru, setPreviewBaru] = useState<string | null>(null)
  const [pesan, setPesan] = useState<string | null>(null)
  const [galat, setGalat] = useState<string | null>(null)

  // State modal & edit
  const [lihatQr, setLihatQr] = useState<QrCode | null>(null)
  const [editId, setEditId] = useState<string | null>(null)
  const [editLabel, setEditLabel] = useState('')

  // State edit rekening
  const [editRekening, setEditRekening] = useState<QrCode | null>(null)
  const [editBankPilihan, setEditBankPilihan] = useState<string>('BCA')
  const [editBankLainnya, setEditBankLainnya] = useState('')
  const [editNomorRekening, setEditNomorRekening] = useState('')
  const [editAtasNama, setEditAtasNama] = useState('')
  const [editLabelRekening, setEditLabelRekening] = useState('')

  const [konfirmasiHapus, setKonfirmasiHapus] = useState<QrCode | null>(null)
  const [salinId, setSalinId] = useState<string | null>(null)

  const inputGaleriRef = useRef<HTMLInputElement>(null)
  const inputKameraRef = useRef<HTMLInputElement>(null)
  const inputGantiRef = useRef<HTMLInputElement>(null)
  const [targetGanti, setTargetGanti] = useState<QrCode | null>(null)

  const namaBankEfektif = bankPilihan === 'Lainnya' ? bankLainnya.trim() : bankPilihan
  const nomorRekeningBersih = nomorRekeningBaru.replace(/[^0-9]/g, '')

  const pilihBerkasBaru = (file: File | undefined) => {
    if (!file) return
    if (previewBaru) URL.revokeObjectURL(previewBaru)
    setFileBaru(file)
    setPreviewBaru(URL.createObjectURL(file))
    setGalat(null)
  }

  const resetForm = () => {
    setLabelBaru('')
    setBankPilihan('BCA')
    setBankLainnya('')
    setNomorRekeningBaru('')
    setAtasNamaBaru('')
    setFileBaru(null)
    if (previewBaru) URL.revokeObjectURL(previewBaru)
    setPreviewBaru(null)
  }

  const mutTambah = useMutation({
    mutationFn: async () => {
      const urutanBerikut =
        daftarQr.length > 0 ? Math.max(...daftarQr.map((q) => q.urutan)) + 1 : 1

      if (jenisForm === 'qris') {
        if (!fileBaru) throw new Error('Pilih atau foto gambar QR terlebih dahulu.')
        return tambahQr(labelBaru, fileBaru, urutanBerikut)
      }

      return tambahRekening({
        label: labelBaru,
        namaBank: namaBankEfektif,
        nomorRekening: nomorRekeningBersih,
        atasNama: atasNamaBaru,
        urutan: urutanBerikut,
        file: fileBaru,
      })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['qr-codes'] })
      qc.invalidateQueries({ queryKey: ['qr-codes-aktif'] })
      resetForm()
      setGalat(null)
      setPesan(
        jenisForm === 'qris'
          ? 'QRIS berhasil ditambahkan.'
          : 'Rekening bank / dompet digital berhasil ditambahkan.',
      )
    },
    onError: (e: Error) => {
      setPesan(null)
      setGalat(e.message)
    },
  })

  const mutGanti = useMutation({
    mutationFn: async ({ qr, file }: { qr: QrCode; file: File }) =>
      gantiGambarQr(qr.id, qr.file_path, file),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['qr-codes'] })
      qc.invalidateQueries({ queryKey: ['qr-codes-aktif'] })
      setTargetGanti(null)
      setGalat(null)
      setPesan('Gambar QR berhasil diperbarui.')
    },
    onError: (e: Error) => {
      setPesan(null)
      setGalat(e.message)
    },
  })

  const mutLabel = useMutation({
    mutationFn: ({ id, label }: { id: string; label: string }) => ubahLabelQr(id, label),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['qr-codes'] })
      qc.invalidateQueries({ queryKey: ['qr-codes-aktif'] })
      setEditId(null)
      setGalat(null)
      setPesan('Label QR diperbarui.')
    },
    onError: (e: Error) => {
      setPesan(null)
      setGalat(e.message)
    },
  })

  const mutUbahRekening = useMutation({
    mutationFn: () => {
      if (!editRekening) throw new Error('Rekening tidak dipilih.')
      const bank = editBankPilihan === 'Lainnya' ? editBankLainnya.trim() : editBankPilihan
      return ubahRekening(editRekening.id, {
        label: editLabelRekening,
        namaBank: bank,
        nomorRekening: editNomorRekening,
        atasNama: editAtasNama,
      })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['qr-codes'] })
      qc.invalidateQueries({ queryKey: ['qr-codes-aktif'] })
      setEditRekening(null)
      setGalat(null)
      setPesan('Data rekening berhasil diperbarui.')
    },
    onError: (e: Error) => {
      setPesan(null)
      setGalat(e.message)
    },
  })

  const mutAktif = useMutation({
    mutationFn: ({ id, aktif }: { id: string; aktif: boolean }) => ubahAktifQr(id, aktif),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['qr-codes'] })
      qc.invalidateQueries({ queryKey: ['qr-codes-aktif'] })
    },
    onError: (e: Error) => setGalat(e.message),
  })

  const mutUrutan = useMutation({
    mutationFn: (daftar: { id: string; urutan: number }[]) => ubahUrutanQr(daftar),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['qr-codes'] })
      qc.invalidateQueries({ queryKey: ['qr-codes-aktif'] })
    },
    onError: (e: Error) => setGalat(e.message),
  })

  const mutHapus = useMutation({
    mutationFn: (qr: QrCode) => hapusQr(qr.id, qr.file_path),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['qr-codes'] })
      qc.invalidateQueries({ queryKey: ['qr-codes-aktif'] })
      setKonfirmasiHapus(null)
      setGalat(null)
      setPesan('Data pembayaran berhasil dihapus.')
    },
    onError: (e: Error) => {
      setPesan(null)
      setGalat(e.message)
    },
  })

  const geserUrutanDalamKelompok = (kelompok: QrCode[], indeks: number, arah: -1 | 1) => {
    const targetIndeks = indeks + arah
    if (targetIndeks < 0 || targetIndeks >= kelompok.length) return
    const itemA = kelompok[indeks]
    const itemB = kelompok[targetIndeks]
    mutUrutan.mutate([
      { id: itemA.id, urutan: itemB.urutan === itemA.urutan ? itemB.urutan + arah : itemB.urutan },
      { id: itemB.id, urutan: itemA.urutan },
    ])
  }

  const bukaModalUbahRekening = (rek: QrCode) => {
    setEditRekening(rek)
    const bankAdaDiDaftar = DAFTAR_BANK.some(
      (b) => b !== 'Lainnya' && b.toLowerCase() === (rek.nama_bank ?? '').toLowerCase(),
    )
    if (bankAdaDiDaftar) {
      const cocok = DAFTAR_BANK.find(
        (b) => b.toLowerCase() === (rek.nama_bank ?? '').toLowerCase(),
      )!
      setEditBankPilihan(cocok)
      setEditBankLainnya('')
    } else {
      setEditBankPilihan('Lainnya')
      setEditBankLainnya(rek.nama_bank ?? '')
    }
    setEditNomorRekening(rek.nomor_rekening ?? '')
    setEditAtasNama(rek.atas_nama ?? '')
    setEditLabelRekening(rek.label ?? '')
    setGalat(null)
  }

  const salinNomor = async (id: string, nomor: string) => {
    try {
      await navigator.clipboard.writeText(nomor)
      setSalinId(id)
      setTimeout(() => setSalinId((curr) => (curr === id ? null : curr)), 1800)
    } catch {
      setGalat('Gagal menyalin nomor rekening ke clipboard.')
    }
  }

  const tombolSimpanDisabled =
    mutTambah.isPending ||
    (jenisForm === 'qris'
      ? !labelBaru.trim() || !fileBaru
      : !namaBankEfektif ||
        nomorRekeningBersih.length < 5 ||
        nomorRekeningBersih.length > 20 ||
        !atasNamaBaru.trim())

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-ink">QR &amp; Rekening Bayar</h2>
          <p className="text-sm text-muted">
            Kelola gambar QRIS dan nomor rekening bank / dompet digital untuk pembayaran di Kasir.
          </p>
        </div>
      </div>

      {pesan && (
        <div className="animasi-muncul rounded-2xl border border-ok/30 bg-green-50 p-3 text-sm font-medium text-ok">
          {pesan}
        </div>
      )}

      {galat && (
        <div className="animasi-muncul rounded-2xl border border-danger/30 bg-red-50 p-3 text-sm font-medium text-danger">
          {galat}
        </div>
      )}

      {/* Form Tambah Baru */}
      <div className="rounded-2xl border border-line bg-white p-4 space-y-4">
        <div className="flex items-center gap-2 font-semibold text-ink">
          {jenisForm === 'qris' ? (
            <QrIcon className="h-5 w-5 text-sky-text" aria-hidden="true" />
          ) : (
            <Building2 className="h-5 w-5 text-sky-text" aria-hidden="true" />
          )}
          <span>Tambah Pembayaran Baru</span>
        </div>

        {/* Pilihan jenis: QRIS vs Rekening */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setJenisForm('qris')
              setGalat(null)
            }}
            className={`min-h-11 rounded-xl border px-3 text-xs sm:text-sm font-semibold ${
              jenisForm === 'qris'
                ? 'border-ink bg-ink text-white'
                : 'border-line bg-page text-ink hover:bg-white'
            }`}
          >
            QRIS (gambar)
          </button>
          <button
            type="button"
            onClick={() => {
              setJenisForm('rekening')
              setGalat(null)
            }}
            className={`min-h-11 rounded-xl border px-3 text-xs sm:text-sm font-semibold ${
              jenisForm === 'rekening'
                ? 'border-ink bg-ink text-white'
                : 'border-line bg-page text-ink hover:bg-white'
            }`}
          >
            Rekening Bank / Dompet Digital
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <div className="space-y-3">
            {jenisForm === 'qris' ? (
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">
                  Label QR * (contoh: QRIS Warung, QRIS Toko)
                </label>
                <input
                  type="text"
                  value={labelBaru}
                  onChange={(e) => setLabelBaru(e.target.value)}
                  placeholder="QRIS Warung"
                  className="min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink outline-none focus:border-sky-text"
                />
              </div>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Bank / Dompet Digital *
                    </label>
                    <select
                      value={bankPilihan}
                      onChange={(e) => setBankPilihan(e.target.value)}
                      className="min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink outline-none focus:border-sky-text"
                    >
                      {DAFTAR_BANK.map((bank) => (
                        <option key={bank} value={bank}>
                          {bank}
                        </option>
                      ))}
                    </select>
                  </div>

                  {bankPilihan === 'Lainnya' && (
                    <div>
                      <label className="mb-1 block text-xs font-medium text-muted">
                        Nama Bank / Dompet Digital *
                      </label>
                      <input
                        type="text"
                        value={bankLainnya}
                        onChange={(e) => setBankLainnya(e.target.value)}
                        placeholder="Contoh: Bank Jateng"
                        className="min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink outline-none focus:border-sky-text"
                      />
                    </div>
                  )}

                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Nomor Rekening / No. HP * (5–20 digit)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={nomorRekeningBaru}
                      onChange={(e) =>
                        setNomorRekeningBaru(e.target.value.replace(/[^0-9\s-]/g, ''))
                      }
                      placeholder="1234567890"
                      className="min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm font-mono text-ink outline-none focus:border-sky-text"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Atas Nama *
                    </label>
                    <input
                      type="text"
                      value={atasNamaBaru}
                      onChange={(e) => setAtasNamaBaru(e.target.value)}
                      placeholder="Contoh: Budi Santoso"
                      className="min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink outline-none focus:border-sky-text"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Label Tambahan (opsional)
                    </label>
                    <input
                      type="text"
                      value={labelBaru}
                      onChange={(e) => setLabelBaru(e.target.value)}
                      placeholder="Contoh: Rekening Utama"
                      className="min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink outline-none focus:border-sky-text"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              {jenisForm === 'rekening' && (
                <p className="mb-1.5 text-xs text-muted">
                  Gambar QR Rekening (opsional — kosongkan jika hanya ingin menampilkan nomor rekening)
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => inputGaleriRef.current?.click()}
                  className="min-h-11 inline-flex items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-medium text-ink hover:bg-page"
                >
                  <ImagePlus className="h-4 w-4" aria-hidden="true" />
                  <span>Pilih dari Galeri</span>
                </button>
                <button
                  type="button"
                  onClick={() => inputKameraRef.current?.click()}
                  className="min-h-11 inline-flex items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-medium text-ink hover:bg-page"
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  <span>Ambil Foto Kamera</span>
                </button>
                {previewBaru && (
                  <button
                    type="button"
                    onClick={() => {
                      setFileBaru(null)
                      if (previewBaru) URL.revokeObjectURL(previewBaru)
                      setPreviewBaru(null)
                    }}
                    className="min-h-11 rounded-xl border border-line px-3 text-xs font-medium text-danger hover:bg-red-50"
                  >
                    Hapus Gambar
                  </button>
                )}
              </div>
            </div>

            <input
              ref={inputGaleriRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                pilihBerkasBaru(e.target.files?.[0])
                e.target.value = ''
              }}
            />
            <input
              ref={inputKameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                pilihBerkasBaru(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </div>

          {previewBaru && (
            <div className="flex flex-col items-center gap-2">
              <img
                src={previewBaru}
                alt="Pratinjau QR"
                className="h-28 w-28 rounded-xl border border-line bg-white object-contain"
              />
              <span className="text-[11px] text-muted">Siap diunggah</span>
            </div>
          )}
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            disabled={tombolSimpanDisabled}
            onClick={() => mutTambah.mutate()}
            className="min-h-11 rounded-xl bg-sky px-5 text-sm font-semibold text-ink hover:bg-sky-hover disabled:opacity-50"
          >
            {mutTambah.isPending
              ? 'Menyimpan…'
              : jenisForm === 'qris'
                ? 'Simpan QRIS'
                : 'Simpan Rekening'}
          </button>
        </div>
      </div>

      {/* Input tersembunyi untuk ganti gambar */}
      <input
        ref={inputGantiRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file && targetGanti) {
            mutGanti.mutate({ qr: targetGanti, file })
          }
          e.target.value = ''
        }}
      />

      {isLoading ? (
        <div className="rounded-2xl border border-line bg-white p-6 text-center text-sm text-muted">
          Memuat daftar QR &amp; Rekening…
        </div>
      ) : (
        <>
          {/* Kelompok 1: QRIS */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-ink">
              QRIS ({daftarQris.length})
            </h3>

            {daftarQris.length === 0 ? (
              <div className="rounded-2xl border border-line bg-white p-5 text-center text-sm text-muted">
                Belum ada gambar QRIS tersimpan.
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {daftarQris.map((qr, idx) => (
                  <div
                    key={qr.id}
                    className={`rounded-2xl border bg-white p-4 flex flex-col gap-3 ${
                      qr.aktif ? 'border-line' : 'border-line opacity-65'
                    }`}
                  >
                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={() => setLihatQr(qr)}
                        className="shrink-0 focus:outline-none"
                        title="Lihat QR besar"
                      >
                        <QrGambar
                          filePath={qr.file_path}
                          alt={qr.label}
                          className="h-24 w-24"
                        />
                      </button>

                      <div className="min-w-0 flex-1 space-y-2">
                        {editId === qr.id ? (
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={editLabel}
                              onChange={(e) => setEditLabel(e.target.value)}
                              className="min-h-9 flex-1 rounded-lg border border-line px-2.5 text-sm text-ink"
                            />
                            <button
                              type="button"
                              onClick={() => mutLabel.mutate({ id: qr.id, label: editLabel })}
                              disabled={mutLabel.isPending}
                              className="min-h-9 rounded-lg bg-sky px-3 text-xs font-semibold text-ink"
                            >
                              Simpan
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className="truncate font-semibold text-ink">{qr.label}</span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditId(qr.id)
                                setEditLabel(qr.label)
                              }}
                              className="rounded-lg p-1 text-muted hover:bg-page hover:text-ink"
                              title="Ubah label"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        )}

                        <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-muted">
                          <input
                            type="checkbox"
                            checked={qr.aktif}
                            onChange={(e) =>
                              mutAktif.mutate({ id: qr.id, aktif: e.target.checked })
                            }
                            className="h-4 w-4 rounded accent-sky-text"
                          />
                          <span>{qr.aktif ? 'Aktif di Kasir' : 'Disembunyikan'}</span>
                        </label>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 border-t border-line pt-2.5">
                      <button
                        type="button"
                        onClick={() => setLihatQr(qr)}
                        className="min-h-9 inline-flex items-center gap-1 rounded-lg border border-line px-2.5 text-xs font-medium text-ink hover:bg-page"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Lihat</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setTargetGanti(qr)
                          inputGantiRef.current?.click()
                        }}
                        disabled={mutGanti.isPending}
                        className="min-h-9 inline-flex items-center gap-1 rounded-lg border border-line px-2.5 text-xs font-medium text-ink hover:bg-page"
                      >
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Ganti</span>
                      </button>

                      {qr.file_path && (
                        <button
                          type="button"
                          onClick={() => unduhBerkasQr(qr.file_path!, qr.label)}
                          className="min-h-9 inline-flex items-center gap-1 rounded-lg border border-line px-2.5 text-xs font-medium text-ink hover:bg-page"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Unduh</span>
                        </button>
                      )}

                      <div className="ml-auto flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0 || mutUrutan.isPending}
                          onClick={() => geserUrutanDalamKelompok(daftarQris, idx, -1)}
                          className="min-h-9 inline-flex items-center gap-1 rounded-lg border border-line px-2 text-xs text-ink hover:bg-page disabled:opacity-40"
                          title="Naikkan urutan"
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === daftarQris.length - 1 || mutUrutan.isPending}
                          onClick={() => geserUrutanDalamKelompok(daftarQris, idx, 1)}
                          className="min-h-9 inline-flex items-center gap-1 rounded-lg border border-line px-2 text-xs text-ink hover:bg-page disabled:opacity-40"
                          title="Turunkan urutan"
                        >
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setKonfirmasiHapus(qr)}
                          className="min-h-9 inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 text-xs font-medium text-danger hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Kelompok 2: Rekening */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-ink">
              Rekening ({daftarRekening.length})
            </h3>

            {daftarRekening.length === 0 ? (
              <div className="rounded-2xl border border-line bg-white p-5 text-center text-sm text-muted">
                Belum ada rekening bank atau dompet digital tersimpan.
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {daftarRekening.map((rek, idx) => (
                  <div
                    key={rek.id}
                    className={`rounded-2xl border bg-white p-4 flex flex-col gap-3 ${
                      rek.aktif ? 'border-line' : 'border-line opacity-65'
                    }`}
                  >
                    <div className="flex gap-3">
                      {rek.file_path && (
                        <button
                          type="button"
                          onClick={() => setLihatQr(rek)}
                          className="shrink-0 focus:outline-none"
                          title="Lihat QR rekening"
                        >
                          <QrGambar
                            filePath={rek.file_path}
                            alt={rek.label}
                            className="h-20 w-20"
                          />
                        </button>
                      )}

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="rounded-md bg-sky/30 px-2 py-0.5 text-xs font-bold text-ink">
                            {rek.nama_bank}
                          </span>
                          {rek.label && rek.label !== `${rek.nama_bank} - ${rek.atas_nama}` && (
                            <span className="truncate text-xs text-muted">{rek.label}</span>
                          )}
                        </div>
                        <p className="font-mono text-lg font-bold tracking-wide text-ink">
                          {rek.nomor_rekening}
                        </p>
                        <p className="text-xs text-muted">
                          a.n. <strong className="text-ink">{rek.atas_nama}</strong>
                        </p>

                        <label className="mt-1 inline-flex cursor-pointer items-center gap-1.5 text-xs text-muted">
                          <input
                            type="checkbox"
                            checked={rek.aktif}
                            onChange={(e) =>
                              mutAktif.mutate({ id: rek.id, aktif: e.target.checked })
                            }
                            className="h-4 w-4 rounded accent-sky-text"
                          />
                          <span>{rek.aktif ? 'Aktif di Kasir' : 'Disembunyikan'}</span>
                        </label>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 border-t border-line pt-2.5">
                      <button
                        type="button"
                        onClick={() => salinNomor(rek.id, rek.nomor_rekening ?? '')}
                        className="min-h-9 inline-flex items-center gap-1 rounded-lg border border-line px-2.5 text-xs font-medium text-ink hover:bg-page"
                      >
                        {salinId === rek.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-ok" aria-hidden="true" />
                            <span className="text-ok">Tersalin</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Salin nomor</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => bukaModalUbahRekening(rek)}
                        className="min-h-9 inline-flex items-center gap-1 rounded-lg border border-line px-2.5 text-xs font-medium text-ink hover:bg-page"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Ubah</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setTargetGanti(rek)
                          inputGantiRef.current?.click()
                        }}
                        disabled={mutGanti.isPending}
                        className="min-h-9 inline-flex items-center gap-1 rounded-lg border border-line px-2.5 text-xs font-medium text-ink hover:bg-page"
                      >
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{rek.file_path ? 'Ganti QR' : 'Tambah QR'}</span>
                      </button>

                      <div className="ml-auto flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0 || mutUrutan.isPending}
                          onClick={() => geserUrutanDalamKelompok(daftarRekening, idx, -1)}
                          className="min-h-9 inline-flex items-center gap-1 rounded-lg border border-line px-2 text-xs text-ink hover:bg-page disabled:opacity-40"
                          title="Naikkan urutan"
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === daftarRekening.length - 1 || mutUrutan.isPending}
                          onClick={() => geserUrutanDalamKelompok(daftarRekening, idx, 1)}
                          className="min-h-9 inline-flex items-center gap-1 rounded-lg border border-line px-2 text-xs text-ink hover:bg-page disabled:opacity-40"
                          title="Turunkan urutan"
                        >
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setKonfirmasiHapus(rek)}
                          className="min-h-9 inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 text-xs font-medium text-danger hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* Catatan cadangan gambar QR & peringatan CSV */}
      <div className="rounded-2xl border border-line bg-page p-4 text-xs text-muted space-y-1.5">
        <p className="font-semibold text-ink">Cadangan Gambar QR &amp; Data Rekening</p>
        <p>
          Ekspor Data CSV menyimpan jenis, nama bank, nomor rekening, dan atas nama (tanpa gambar).
          Untuk mencadangkan gambar QR ke HP atau laptop, klik tombol <strong>Unduh</strong> pada kartu QR di atas.
        </p>
        <p className="text-warn font-medium">
          Perhatian: File CSV hasil ekspor berisi nomor rekening Anda — jangan dibagikan sembarangan.
        </p>
      </div>

      {/* Modal Lihat QR Besar */}
      {lihatQr && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-ink">{lihatQr.label}</h3>
              <button
                type="button"
                onClick={() => setLihatQr(null)}
                className="min-h-9 rounded-lg border border-line px-3 text-sm font-medium text-ink"
              >
                Tutup
              </button>
            </div>
            <QrGambar
              filePath={lihatQr.file_path}
              alt={lihatQr.label}
              className="mx-auto max-h-[65vh] w-full"
            />
          </div>
        </div>
      )}

      {/* Modal Ubah Rekening */}
      {editRekening && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 space-y-4">
            <h3 className="text-lg font-bold text-ink">Ubah Data Rekening</h3>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">
                  Bank / Dompet Digital *
                </label>
                <select
                  value={editBankPilihan}
                  onChange={(e) => setEditBankPilihan(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink"
                >
                  {DAFTAR_BANK.map((bank) => (
                    <option key={bank} value={bank}>
                      {bank}
                    </option>
                  ))}
                </select>
              </div>

              {editBankPilihan === 'Lainnya' && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">
                    Nama Bank / Dompet Digital *
                  </label>
                  <input
                    type="text"
                    value={editBankLainnya}
                    onChange={(e) => setEditBankLainnya(e.target.value)}
                    className="min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-muted">
                  Nomor Rekening / No. HP * (5–20 digit)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={editNomorRekening}
                  onChange={(e) =>
                    setEditNomorRekening(e.target.value.replace(/[^0-9\s-]/g, ''))
                  }
                  className="min-h-11 w-full rounded-xl border border-line bg-white px-3 font-mono text-sm text-ink"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-muted">Atas Nama *</label>
                <input
                  type="text"
                  value={editAtasNama}
                  onChange={(e) => setEditAtasNama(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-muted">
                  Label Tambahan (opsional)
                </label>
                <input
                  type="text"
                  value={editLabelRekening}
                  onChange={(e) => setEditLabelRekening(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink"
                />
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditRekening(null)}
                className="min-h-11 flex-1 rounded-xl border border-line text-sm font-medium text-ink"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => mutUbahRekening.mutate()}
                disabled={mutUbahRekening.isPending}
                className="min-h-11 flex-1 rounded-xl bg-sky text-sm font-semibold text-ink hover:bg-sky-hover"
              >
                {mutUbahRekening.isPending ? 'Menyimpan…' : 'Simpan Perubahan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus */}
      {konfirmasiHapus && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 space-y-4">
            <h3 className="text-lg font-bold text-ink">
              Hapus {konfirmasiHapus.jenis === 'qris' ? 'QRIS' : 'Rekening'}?
            </h3>
            <p className="text-sm text-muted">
              <strong>{konfirmasiHapus.label}</strong> akan dihapus permanen
              {konfirmasiHapus.file_path ? ' beserta gambarnya' : ''}.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setKonfirmasiHapus(null)}
                className="min-h-11 flex-1 rounded-xl border border-line text-sm font-medium text-ink"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => mutHapus.mutate(konfirmasiHapus)}
                disabled={mutHapus.isPending}
                className="min-h-11 flex-1 rounded-xl bg-danger text-sm font-semibold text-white"
              >
                {mutHapus.isPending ? 'Menghapus…' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
