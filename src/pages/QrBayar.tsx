import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowDown,
  ArrowUp,
  Camera,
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
  ubahAktifQr,
  ubahLabelQr,
  ubahUrutanQr,
  unduhBerkasQr,
  type QrCode,
} from '../lib/api'
import QrGambar from '../components/QrGambar'

export default function QrBayar() {
  const qc = useQueryClient()
  const { data: daftarQr = [], isLoading } = useQuery({
    queryKey: ['qr-codes'],
    queryFn: () => ambilDaftarQr(false),
  })

  const [labelBaru, setLabelBaru] = useState('')
  const [fileBaru, setFileBaru] = useState<File | null>(null)
  const [previewBaru, setPreviewBaru] = useState<string | null>(null)
  const [pesan, setPesan] = useState<string | null>(null)
  const [galat, setGalat] = useState<string | null>(null)

  const [lihatQr, setLihatQr] = useState<QrCode | null>(null)
  const [editId, setEditId] = useState<string | null>(null)
  const [editLabel, setEditLabel] = useState('')
  const [konfirmasiHapus, setKonfirmasiHapus] = useState<QrCode | null>(null)

  const inputGaleriRef = useRef<HTMLInputElement>(null)
  const inputKameraRef = useRef<HTMLInputElement>(null)
  const inputGantiRef = useRef<HTMLInputElement>(null)
  const [targetGanti, setTargetGanti] = useState<QrCode | null>(null)

  const pilihBerkasBaru = (file: File | undefined) => {
    if (!file) return
    if (previewBaru) URL.revokeObjectURL(previewBaru)
    setFileBaru(file)
    setPreviewBaru(URL.createObjectURL(file))
    setGalat(null)
  }

  const mutTambah = useMutation({
    mutationFn: async () => {
      if (!fileBaru) throw new Error('Pilih atau foto gambar QR terlebih dahulu.')
      const urutanBerikut =
        daftarQr.length > 0 ? Math.max(...daftarQr.map((q) => q.urutan)) + 1 : 1
      return tambahQr(labelBaru, fileBaru, urutanBerikut)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['qr-codes'] })
      setLabelBaru('')
      setFileBaru(null)
      if (previewBaru) URL.revokeObjectURL(previewBaru)
      setPreviewBaru(null)
      setGalat(null)
      setPesan('QR Bayar berhasil ditambahkan.')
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
      setTargetGanti(null)
      setGalat(null)
      setPesan('Gambar QR berhasil diganti.')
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
      setEditId(null)
      setGalat(null)
      setPesan('Label QR diperbarui.')
    },
    onError: (e: Error) => {
      setPesan(null)
      setGalat(e.message)
    },
  })

  const mutAktif = useMutation({
    mutationFn: ({ id, aktif }: { id: string; aktif: boolean }) => ubahAktifQr(id, aktif),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['qr-codes'] }),
    onError: (e: Error) => setGalat(e.message),
  })

  const mutUrutan = useMutation({
    mutationFn: (daftar: { id: string; urutan: number }[]) => ubahUrutanQr(daftar),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['qr-codes'] }),
    onError: (e: Error) => setGalat(e.message),
  })

  const mutHapus = useMutation({
    mutationFn: (qr: QrCode) => hapusQr(qr.id, qr.file_path),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['qr-codes'] })
      setKonfirmasiHapus(null)
      setGalat(null)
      setPesan('QR Bayar berhasil dihapus.')
    },
    onError: (e: Error) => {
      setPesan(null)
      setGalat(e.message)
    },
  })

  const geserUrutan = (indeks: number, arah: -1 | 1) => {
    const targetIndeks = indeks + arah
    if (targetIndeks < 0 || targetIndeks >= daftarQr.length) return
    const salinan = [...daftarQr]
    const sementara = salinan[indeks]
    salinan[indeks] = salinan[targetIndeks]
    salinan[targetIndeks] = sementara
    mutUrutan.mutate(salinan.map((item, idx) => ({ id: item.id, urutan: idx + 1 })))
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-ink">QR Bayar</h2>
          <p className="text-sm text-muted">
            Simpan gambar QRIS atau rekening transfer agar mudah ditunjukkan ke pembeli di Kasir.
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

      {/* Form Tambah QR Baru */}
      <div className="rounded-2xl border border-line bg-white p-4 space-y-4">
        <div className="flex items-center gap-2 font-semibold text-ink">
          <QrIcon className="h-5 w-5 text-sky-text" aria-hidden="true" />
          <span>Tambah QR Bayar Baru</span>
        </div>

        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">
                Label QR * (contoh: QRIS Warung, BCA, BRI)
              </label>
              <input
                type="text"
                value={labelBaru}
                onChange={(e) => setLabelBaru(e.target.value)}
                placeholder="QRIS Warung"
                className="min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink outline-none focus:border-sky-text"
              />
            </div>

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
            disabled={mutTambah.isPending || !labelBaru.trim() || !fileBaru}
            onClick={() => mutTambah.mutate()}
            className="min-h-11 rounded-xl bg-sky px-5 text-sm font-semibold text-ink hover:bg-sky-hover disabled:opacity-50"
          >
            {mutTambah.isPending ? 'Mengunggah QR…' : 'Simpan QR Bayar'}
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

      {/* Daftar QR */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-ink">
          Daftar QR Tersimpan ({daftarQr.length})
        </h3>

        {isLoading ? (
          <div className="rounded-2xl border border-line bg-white p-6 text-center text-sm text-muted">
            Memuat daftar QR…
          </div>
        ) : daftarQr.length === 0 ? (
          <div className="rounded-2xl border border-line bg-white p-6 text-center text-sm text-muted">
            Belum ada QR Bayar tersimpan. Tambahkan QRIS atau QR transfer di atas.
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {daftarQr.map((qr, idx) => (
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

                    <div className="flex flex-wrap items-center gap-2">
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
                </div>

                {/* Baris tombol aksi */}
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

                  <button
                    type="button"
                    onClick={() => unduhBerkasQr(qr.file_path, qr.label)}
                    className="min-h-9 inline-flex items-center gap-1 rounded-lg border border-line px-2.5 text-xs font-medium text-ink hover:bg-page"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Unduh</span>
                  </button>

                  <div className="ml-auto flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0 || mutUrutan.isPending}
                      onClick={() => geserUrutan(idx, -1)}
                      className="min-h-9 inline-flex items-center gap-1 rounded-lg border border-line px-2 text-xs text-ink hover:bg-page disabled:opacity-40"
                      title="Naikkan urutan"
                    >
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === daftarQr.length - 1 || mutUrutan.isPending}
                      onClick={() => geserUrutan(idx, 1)}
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

      {/* Catatan cadangan gambar QR */}
      <div className="rounded-2xl border border-line bg-page p-4 text-xs text-muted space-y-1">
        <p className="font-semibold text-ink">Cadangan Gambar QR</p>
        <p>
          Ekspor Data CSV hanya menyimpan daftar label QR (bukan gambarnya). Untuk mencadangkan
          gambar QR ke HP atau laptop, klik tombol <strong>Unduh</strong> pada masing-masing kartu QR di atas.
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

      {/* Modal Konfirmasi Hapus */}
      {konfirmasiHapus && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 space-y-4">
            <h3 className="text-lg font-bold text-ink">Hapus QR Bayar?</h3>
            <p className="text-sm text-muted">
              QR <strong>{konfirmasiHapus.label}</strong> akan dihapus permanen beserta gambarnya.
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
