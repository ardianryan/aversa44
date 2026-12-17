import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  IconCheckCircle as CheckCircle2,
  IconFolderPlus as FolderPlus,
  IconHardDrive as HardDrive,
  IconImage as ImageIcon,
  IconRefresh as RefreshCw,
  IconScanFace as ScanFace,
  IconStopCircle as StopCircle,
  IconTrash as Trash2,
  IconUpload as Upload,
} from './ui/GalleryIcons.tsx';
import { ConfirmModal } from './ui/ConfirmModal.tsx';
import { ResponsiveSheet } from './ui/ResponsiveSheet.tsx';
import { extractAllFaceDescriptorsFromUrl } from '../utils/faceRecognition.ts';
import type { GalleryAlbum, GalleryDonationRecord, GalleryPhoto } from '../types.ts';
import { formatRupiah } from '../types.ts';

interface GalleryAdminModuleProps {
  onNotify: (msg: string, isError?: boolean) => void;
}

interface GalleryAdminOverview {
  settings: {
    s3Prefix: string;
    minDonation: number;
    accessHours: number;
    headline: string;
    subtitle: string;
  };
  s3Configured: boolean;
  albums: GalleryAlbum[];
  photos: GalleryPhoto[];
  donations: GalleryDonationRecord[];
  stats: {
    totalPhotos: number;
    indexedPhotos: number;
    totalFaces: number;
    paidCount: number;
    totalRevenue: number | null;
  };
}

export const GalleryAdminModule: React.FC<GalleryAdminModuleProps> = ({ onNotify }) => {
  const [data, setData] = useState<GalleryAdminOverview | null>(null);
  const [loading, setLoading] = useState(true);

  // Settings form
  const [s3Prefix, setS3Prefix] = useState('aversa-media/galeri');
  const [minDonation, setMinDonation] = useState(5000);
  const [accessHours, setAccessHours] = useState(6);
  const [headline, setHeadline] = useState('Galeri Dokumentasi Resmi AVERSA 44');
  const [subtitle, setSubtitle] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [syncingS3, setSyncingS3] = useState(false);

  // Album & Upload state
  const [albumSheetOpen, setAlbumSheetOpen] = useState(false);
  const [newAlbumName, setNewAlbumName] = useState('');
  const [newAlbumDesc, setNewAlbumDesc] = useState('');
  const [creatingAlbum, setCreatingAlbum] = useState(false);
  const [selectedAlbumId, setSelectedAlbumId] = useState<number>(0);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);

  // Delete confirmations
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'album' | 'photo'; id: number; name: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Manual donation verification
  const [donationActionTarget, setDonationActionTarget] = useState<{
    action: 'confirm' | 'reject';
    donation: GalleryDonationRecord;
  } | null>(null);
  const [donationActionBusy, setDonationActionBusy] = useState(false);
  const [checkingQbizCode, setCheckingQbizCode] = useState<string | null>(null);
  const [extendingCode, setExtendingCode] = useState<string | null>(null);

  // Face indexing progress
  const [indexing, setIndexing] = useState(false);
  const [indexLog, setIndexLog] = useState('');
  const stopIndexRef = useRef(false);

  const handleCheckQbizDonation = async (code: string) => {
    setCheckingQbizCode(code);
    try {
      const res = await fetch(`/api/admin/gallery/donations/${encodeURIComponent(code)}/check-qbiz`, {
        method: 'POST',
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Gagal memeriksa status QBiz.');
      }
      if (json.synced) {
        onNotify(`Donasi ${code} terkonfirmasi LUNAS dari QBiz dan tautan 6 jam aktif!`);
        await loadOverview();
      } else {
        onNotify(`Status QBiz untuk ${code}: ${json.qbizStatus || json.status}.`);
      }
    } catch (err: any) {
      onNotify(err?.message || 'Gagal memeriksa QBiz.', true);
    } finally {
      setCheckingQbizCode(null);
    }
  };

  const handleConfirmOrRejectDonation = async () => {
    if (!donationActionTarget) return;
    setDonationActionBusy(true);
    const { action, donation } = donationActionTarget;
    try {
      const res = await fetch(
        `/api/admin/gallery/donations/${encodeURIComponent(donation.donation_code)}/${action}`,
        { method: 'POST' }
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Gagal memproses verifikasi donasi.');
      }
      onNotify(
        action === 'confirm'
          ? `Donasi ${donation.donation_code} (${donation.donor_name}) berhasil disahkan LUNAS!`
          : `Donasi ${donation.donation_code} ditandai DITOLAK.`
      );
      setDonationActionTarget(null);
      await loadOverview();
    } catch (err: any) {
      onNotify(err?.message || 'Gagal memproses donasi.', true);
    } finally {
      setDonationActionBusy(false);
    }
  };

  const handleCopyUnlockLink = async (token: string) => {
    try {
      const url = `${window.location.origin}/galeri?token=${token}`;
      await navigator.clipboard.writeText(url);
      onNotify('Tautan akses galeri 6 jam disalin ke clipboard.');
    } catch {
      onNotify('Gagal menyalin tautan ke clipboard.', true);
    }
  };

  const handleExtendDonation = async (code: string) => {
    setExtendingCode(code);
    try {
      const hours = Number(data?.settings?.accessHours || 6);
      const res = await fetch(`/api/admin/gallery/donations/${encodeURIComponent(code)}/extend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hours }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Gagal memperpanjang tautan.');
      }
      const expLabel = json.accessExpiresAt
        ? new Date(json.accessExpiresAt).toLocaleString('id-ID', {
            timeZone: 'Asia/Jakarta',
            day: '2-digit',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
          })
        : '';
      onNotify(`Masa aktif tautan ${code} diperpanjang +${json.addedHours} jam${expLabel ? ` (s.d. ${expLabel} WIB)` : ''}.`);
      await loadOverview();
    } catch (err: any) {
      onNotify(err?.message || 'Gagal memperpanjang tautan.', true);
    } finally {
      setExtendingCode(null);
    }
  };

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/gallery/overview');
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Gagal memuat data Galeri S3.');
      }
      setData(json);
      setS3Prefix(json.settings.s3Prefix || 'aversa-media/galeri');
      setMinDonation(Number(json.settings.minDonation || 5000));
      setAccessHours(Number(json.settings.accessHours || 6));
      setHeadline(json.settings.headline || '');
      setSubtitle(json.settings.subtitle || '');
      if (json.albums?.length && !selectedAlbumId) {
        setSelectedAlbumId(json.albums[0].id);
      }
    } catch (err: any) {
      onNotify(err?.message || 'Gagal memuat Galeri Foto S3.', true);
    } finally {
      setLoading(false);
    }
  }, [onNotify, selectedAlbumId]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch('/api/admin/gallery/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ s3Prefix, minDonation, accessHours, headline, subtitle }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Gagal menyimpan pengaturan.');
      onNotify('Pengaturan S3 Prefix & Donasi Galeri tersimpan.');
      await loadOverview();
    } catch (err: any) {
      onNotify(err?.message || 'Gagal menyimpan pengaturan.', true);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSyncS3 = async () => {
    setSyncingS3(true);
    try {
      const res = await fetch('/api/admin/gallery/sync-s3', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ s3Prefix }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Sinkronisasi S3 gagal.');
      onNotify(`Sync S3 selesai: ${json.added} foto baru ditambahkan (${json.albumsCreated} album dibuat, ${json.skipped} sudah ada).`);
      await loadOverview();
    } catch (err: any) {
      onNotify(err?.message || 'Gagal menyinkronkan folder S3.', true);
    } finally {
      setSyncingS3(false);
    }
  };

  const handleCreateAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingAlbum(true);
    try {
      const res = await fetch('/api/admin/gallery/albums', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newAlbumName, description: newAlbumDesc }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Gagal membuat album.');
      setSelectedAlbumId(json.album.id);
      setNewAlbumName('');
      setNewAlbumDesc('');
      setAlbumSheetOpen(false);
      onNotify(`Album "${json.album.name}" siap menerima foto.`);
      await loadOverview();
    } catch (err: any) {
      onNotify(err?.message || 'Gagal membuat album.', true);
    } finally {
      setCreatingAlbum(false);
    }
  };

  const handleUploadPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length || !selectedAlbumId) return;
    setUploadingPhotos(true);
    try {
      const form = new FormData();
      form.append('albumId', String(selectedAlbumId));
      for (const file of files) {
        form.append('files', file);
      }
      const res = await fetch('/api/admin/gallery/upload', { method: 'POST', body: form });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Gagal mengunggah foto.');
      onNotify(`${json.uploaded?.length || files.length} foto berhasil diunggah ke S3.`);
      await loadOverview();
    } catch (err: any) {
      onNotify(err?.message || 'Gagal mengunggah foto ke S3.', true);
    } finally {
      setUploadingPhotos(false);
      e.target.value = '';
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const endpoint =
        deleteTarget.type === 'album'
          ? `/api/admin/gallery/albums/${deleteTarget.id}`
          : `/api/admin/gallery/photos/${deleteTarget.id}`;
      const res = await fetch(endpoint, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Gagal menghapus item.');
      onNotify(`Berhasil menghapus ${deleteTarget.name}.`);
      setDeleteTarget(null);
      await loadOverview();
    } catch (err: any) {
      onNotify(err?.message || 'Gagal menghapus item.', true);
    } finally {
      setDeleting(false);
    }
  };

  const runAutoFaceIndexing = async () => {
    stopIndexRef.current = false;
    setIndexing(true);
    setIndexLog('Mengambil daftar foto yang belum terindeks...');
    let totalProcessed = 0;
    try {
      while (!stopIndexRef.current) {
        const res = await fetch('/api/admin/gallery/unindexed-photos');
        const json = await res.json();
        const batch: Array<{ id: number; filename: string; proxyUrl: string }> = json.photos || [];
        if (!res.ok || !json.success || batch.length === 0) {
          setIndexLog(`Selesai! ${totalProcessed} foto baru telah dipindai wajahnya.`);
          break;
        }
        for (const item of batch) {
          if (stopIndexRef.current) break;
          setIndexLog(`Memindai wajah: ${item.filename}...`);
          const descriptors = await extractAllFaceDescriptorsFromUrl(item.proxyUrl);
          await fetch('/api/admin/gallery/face-descriptors', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ photoId: item.id, descriptors }),
          });
          totalProcessed++;
        }
        await loadOverview();
      }
      onNotify(`Pengindeksan wajah selesai (${totalProcessed} foto diproses).`);
    } catch (err: any) {
      setIndexLog(err?.message || 'Proses indeks wajah terhenti.');
      onNotify(err?.message || 'Gagal mengindeks wajah.', true);
    } finally {
      setIndexing(false);
    }
  };

  if (loading && !data) {
    return <div className="h-64 rounded-2xl bg-[#26042A] border border-[#F5C538]/20 animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      {/* Top KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-[#F5C538]/30 bg-[#18021B] p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#A0D9CA]">Total Foto di S3</div>
          <div className="text-2xl font-extrabold text-[#FDF39D] mt-1">{data?.stats.totalPhotos || 0}</div>
          <div className="text-xs text-[#FFF5D6]/70 mt-0.5">{data?.albums.length || 0} album aktif</div>
        </div>
        <div className="rounded-2xl border border-[#F5C538]/30 bg-[#18021B] p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#A0D9CA]">Indeks Wajah AI</div>
          <div className="text-2xl font-extrabold text-[#F5C538] mt-1">
            {data?.stats.indexedPhotos || 0}/{data?.stats.totalPhotos || 0}
          </div>
          <div className="text-xs text-[#FFF5D6]/70 mt-0.5">{data?.stats.totalFaces || 0} wajah tersimpan</div>
        </div>
        <div className="rounded-2xl border border-[#F5C538]/30 bg-[#18021B] p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#A0D9CA]">Donasi Lunas</div>
          <div className="text-2xl font-extrabold text-[#FDF39D] mt-1">{data?.stats.paidCount || 0}</div>
          <div className="text-xs text-[#FFF5D6]/70 mt-0.5">Tautan aktif {accessHours} jam</div>
        </div>
        <div className="rounded-2xl border border-[#F5C538]/30 bg-[#18021B] p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#A0D9CA]">
            {data?.stats.totalRevenue !== null ? 'Total Donasi Terkumpul' : 'Minimal Donasi'}
          </div>
          <div className="text-2xl font-extrabold text-[#F5C538] mt-1">
            {data?.stats.totalRevenue !== null ? formatRupiah(data?.stats.totalRevenue || 0) : formatRupiah(minDonation)}
          </div>
          <div className="text-xs text-[#FFF5D6]/70 mt-0.5">Via QBiz QRIS &amp; Fallback</div>
        </div>
      </div>

      {/* 1. S3 Prefix Path & Donation Gateway Settings */}
      <form onSubmit={handleSaveSettings} className="rounded-2xl border border-[#F5C538]/35 bg-[#250428] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-[#F7D160] flex items-center gap-2">
              <HardDrive className="w-4 h-4" />
              <span>Jalur Folder S3 Storage &amp; Gateway Donasi</span>
            </h2>
            <p className="text-xs text-[#FFF5D6]/80 mt-0.5">
              Unggah folder foto via rclone/S3 ke prefix di bawah lalu klik Sync, atau unggah langsung per album.
            </p>
          </div>
          <button
            type="button"
            disabled={syncingS3 || !data?.s3Configured}
            onClick={handleSyncS3}
            className="min-h-[44px] px-4 rounded-xl bg-[#A0D9CA] text-[#1A021D] text-xs font-extrabold inline-flex items-center gap-2 disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${syncingS3 ? 'animate-spin' : ''}`} />
            <span>{syncingS3 ? 'Menyinkronkan S3...' : 'Sync Foto dari S3 Sekarang'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label htmlFor="gal-adm-prefix" className="block text-xs font-bold text-[#FDF39D] mb-1">
              S3 Folder Prefix (Path di Bucket)
            </label>
            <input
              id="gal-adm-prefix"
              type="text"
              required
              value={s3Prefix}
              onChange={(e) => setS3Prefix(e.target.value)}
              placeholder="aversa-media/galeri"
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#18021B] border border-[#F5C538]/35 text-sm font-mono text-[#FFF5D6]"
            />
          </div>
          <div>
            <label htmlFor="gal-adm-min" className="block text-xs font-bold text-[#FDF39D] mb-1">
              Minimal Donasi (Rp)
            </label>
            <input
              id="gal-adm-min"
              type="number"
              min={1000}
              step={500}
              required
              value={minDonation}
              onChange={(e) => setMinDonation(Number(e.target.value))}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#18021B] border border-[#F5C538]/35 text-sm text-[#FFF5D6]"
            />
          </div>
          <div>
            <label htmlFor="gal-adm-hrs" className="block text-xs font-bold text-[#FDF39D] mb-1">
              Masa Aktif Link WA (Jam)
            </label>
            <input
              id="gal-adm-hrs"
              type="number"
              min={1}
              max={48}
              required
              value={accessHours}
              onChange={(e) => setAccessHours(Number(e.target.value))}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#18021B] border border-[#F5C538]/35 text-sm text-[#FFF5D6]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label htmlFor="gal-adm-title" className="block text-xs font-bold text-[#FDF39D] mb-1">
              Judul Halaman /galeri
            </label>
            <input
              id="gal-adm-title"
              type="text"
              required
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#18021B] border border-[#F5C538]/35 text-sm text-[#FFF5D6]"
            />
          </div>
          <div>
            <label htmlFor="gal-adm-sub" className="block text-xs font-bold text-[#FDF39D] mb-1">
              Deskripsi Ajakan Donasi
            </label>
            <input
              id="gal-adm-sub"
              type="text"
              required
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#18021B] border border-[#F5C538]/35 text-sm text-[#FFF5D6]"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingSettings}
            className="min-h-[44px] px-5 rounded-xl bg-[#F5C538] text-[#310603] text-xs font-extrabold disabled:opacity-50"
          >
            {savingSettings ? 'Menyimpan...' : 'Simpan Pengaturan Galeri'}
          </button>
        </div>
      </form>

      {/* 2. Album Management & Direct Batch Upload + AI Face Indexer */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-[#F5C538]/35 bg-[#250428] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-[#F7D160]">Unggah Foto ke Album S3</h3>
            <button
              type="button"
              onClick={() => setAlbumSheetOpen(true)}
              className="min-h-[44px] px-3.5 rounded-xl border border-[#F5C538]/50 bg-[#310603] text-xs font-bold text-[#FDF39D] inline-flex items-center gap-1.5"
            >
              <FolderPlus className="w-4 h-4 text-[#F5C538]" />
              <span>Album Baru</span>
            </button>
          </div>

          <div className="space-y-3">
            <select
              aria-label="Pilih Album Upload"
              value={selectedAlbumId}
              onChange={(e) => setSelectedAlbumId(Number(e.target.value))}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#18021B] border border-[#F5C538]/35 text-sm text-[#FFF5D6]"
            >
              <option value={0}>Pilih Album Tujuan...</option>
              {data?.albums.map((alb) => (
                <option key={alb.id} value={alb.id}>
                  {alb.name} ({alb.photoCount} foto)
                </option>
              ))}
            </select>

            <label
              className={`min-h-[52px] px-4 py-3 rounded-xl border border-dashed border-[#F5C538]/60 bg-[#18021B] text-xs font-extrabold text-[#F5C538] flex items-center justify-center gap-2 ${
                selectedAlbumId && !uploadingPhotos ? 'cursor-pointer hover:bg-[#310603]' : 'opacity-50 cursor-not-allowed'
              }`}
            >
              <Upload className="w-4 h-4" />
              <span>{uploadingPhotos ? 'Mengunggah Batch ke S3...' : 'Pilih Banyak Foto (JPG/PNG/WebP)'}</span>
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                disabled={!selectedAlbumId || uploadingPhotos}
                onChange={handleUploadPhotos}
                className="sr-only"
              />
            </label>
          </div>

          {data && data.albums.length > 0 && (
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {data.albums.map((alb) => (
                <div key={alb.id} className="flex items-center justify-between gap-2 rounded-xl bg-[#18021B] border border-[#F5C538]/20 px-3 py-2 text-xs">
                  <div className="min-w-0">
                    <span className="font-bold text-[#FDF39D]">{alb.name}</span>
                    <span className="text-[#A0D9CA] ml-2">({alb.photoCount} foto)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget({ type: 'album', id: alb.id, name: alb.name })}
                    aria-label={`Hapus album ${alb.name}`}
                    className="p-2 rounded-lg text-[#F5B8CB] hover:bg-[#7D1B05]/40"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* AI Face Indexing Box */}
        <div className="rounded-2xl border border-[#F5C538]/35 bg-[#250428] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-[#F7D160] flex items-center gap-2">
              <ScanFace className="w-4 h-4" />
              <span>Indeks Wajah AI (Client Browser)</span>
            </h3>
            <span className="rounded-full bg-[#18021B] border border-[#A0D9CA]/40 px-2.5 py-0.5 text-[11px] font-bold text-[#A0D9CA]">
              {data?.stats.indexedPhotos || 0}/{data?.stats.totalPhotos || 0} Siap
            </span>
          </div>
          <p className="text-xs text-[#FFF5D6]/80">
            Menyimpan vektor wajah anonim ke PostgreSQL agar pengunjung dapat menyaring foto lewat selfie. Foto yang belum terindeks tetap muncul pada mode Tampilkan Semua Foto.
          </p>

          <div className="flex flex-wrap gap-2">
            {!indexing ? (
              <button
                type="button"
                disabled={(data?.stats.totalPhotos || 0) === 0}
                onClick={runAutoFaceIndexing}
                className="min-h-[44px] px-4 rounded-xl bg-gradient-to-r from-[#E09D17] to-[#F5C538] text-[#310603] text-xs font-extrabold inline-flex items-center gap-2 disabled:opacity-50"
              >
                <ScanFace className="w-4 h-4" />
                <span>Mulai Pindai Wajah Otomatis</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  stopIndexRef.current = true;
                }}
                className="min-h-[44px] px-4 rounded-xl bg-[#7D1B05] text-[#FFF5D6] text-xs font-extrabold inline-flex items-center gap-2"
              >
                <StopCircle className="w-4 h-4" />
                <span>Hentikan Pemindaian</span>
              </button>
            )}
          </div>

          {indexLog && (
            <div className="rounded-xl border border-[#F5C538]/25 bg-[#18021B] p-3 text-xs text-[#FDF39D] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#A0D9CA] shrink-0" />
              <span>{indexLog}</span>
            </div>
          )}
        </div>
      </div>

      {/* 3. Recent Photos Grid */}
      {data && data.photos.length > 0 && (
        <div className="rounded-2xl border border-[#F5C538]/30 bg-[#18021B] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#FDF39D] flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-[#F5C538]" />
              <span>Foto Terbaru di Galeri S3 ({data.photos.length})</span>
            </h3>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
            {data.photos.slice(0, 24).map((photo) => (
              <div key={photo.id} className="relative rounded-xl overflow-hidden border border-[#F5C538]/25 bg-[#140117]">
                <img src={photo.previewUrl} alt={photo.filename} loading="lazy" className="w-full h-24 object-cover" />
                <div className="p-2 text-[10px] text-[#FFF5D6] truncate">{photo.filename}</div>
                <button
                  type="button"
                  onClick={() => setDeleteTarget({ type: 'photo', id: photo.id, name: photo.filename })}
                  aria-label={`Hapus ${photo.filename}`}
                  className="absolute top-1.5 right-1.5 h-7 w-7 rounded-lg bg-[#7D1B05]/90 text-[#FFF5D6] flex items-center justify-center"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. Donations & 6-Hour WhatsApp Links Table */}
      <div className="rounded-2xl border border-[#F5C538]/30 bg-[#18021B] p-5 space-y-3">
        <h3 className="text-sm font-extrabold text-[#FDF39D]">Riwayat Donasi &amp; Tautan Akses 6 Jam</h3>
        {data?.donations.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#F5C538]/20 text-[#F5C538]">
                  <th className="p-2.5">Kode</th>
                  <th className="p-2.5">Donatur</th>
                  <th className="p-2.5">Nominal</th>
                  <th className="p-2.5">Status</th>
                  <th className="p-2.5">WA Link</th>
                  <th className="p-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5C538]/15">
                {data.donations.map((don) => (
                  <tr key={don.id}>
                    <td className="p-2.5 font-mono font-bold text-[#FDF39D]">{don.donation_code}</td>
                    <td className="p-2.5">
                      <div className="font-bold text-[#FFF5D6]">{don.donor_name}</div>
                      <div className="text-[#A0D9CA]">{don.donor_phone}</div>
                    </td>
                    <td className="p-2.5 font-bold text-[#F5C538]">{formatRupiah(don.total_amount)}</td>
                    <td className="p-2.5">
                      <span
                        className={`rounded-full border px-2 py-0.5 font-bold ${
                          don.payment_status === 'PAID'
                            ? 'bg-[#140117] border-[#A0D9CA]/60 text-[#A0D9CA]'
                            : don.payment_status === 'REJECTED'
                            ? 'bg-[#7D1B05]/40 border-[#7D1B05] text-[#FFF5D6]'
                            : 'bg-[#310603] border-[#F5C538]/40 text-[#FDF39D]'
                        }`}
                      >
                        {don.payment_status}
                      </span>
                    </td>
                    <td className="p-2.5 text-[#A0D9CA]">
                      <div>
                        {don.wa_sent_at ? 'Terkirim ke WA' : don.payment_status === 'PAID' ? 'Siap dipakai' : '-'}
                      </div>
                      {don.payment_status === 'PAID' && don.access_expires_at && (
                        <div className="text-[11px] text-[#FFF5D6]/70">
                          {new Date(don.access_expires_at).getTime() <= Date.now()
                            ? 'Kedaluwarsa'
                            : `s.d. ${new Date(don.access_expires_at).toLocaleString('id-ID', {
                                timeZone: 'Asia/Jakarta',
                                day: '2-digit',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })} WIB`}
                        </div>
                      )}
                    </td>
                    <td className="p-2.5">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        {don.payment_proof_url && (
                          <a
                            href={don.payment_proof_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center min-h-[32px] px-2.5 rounded-lg border border-[#F5C538]/40 text-[11px] font-bold text-[#FDF39D] hover:bg-[#310603]"
                          >
                            Bukti
                          </a>
                        )}
                        {don.payment_status !== 'PAID' && don.qbiz_invoice_id && (
                          <button
                            type="button"
                            disabled={checkingQbizCode === don.donation_code}
                            onClick={() => void handleCheckQbizDonation(don.donation_code)}
                            className="inline-flex items-center min-h-[32px] px-2.5 rounded-lg border border-[#A0D9CA]/50 bg-[#140117] text-[11px] font-bold text-[#A0D9CA] hover:bg-[#250428] disabled:opacity-50"
                          >
                            {checkingQbizCode === don.donation_code ? 'Mengecek...' : 'Cek QBiz'}
                          </button>
                        )}
                        {don.payment_status !== 'PAID' && (
                          <button
                            type="button"
                            onClick={() => setDonationActionTarget({ action: 'confirm', donation: don })}
                            className="inline-flex items-center min-h-[32px] px-2.5 rounded-lg bg-[#F5C538] text-[11px] font-extrabold text-[#310603] hover:bg-[#F7D160]"
                          >
                            Sah-kan
                          </button>
                        )}
                        {don.payment_status === 'PENDING' && (
                          <button
                            type="button"
                            onClick={() => setDonationActionTarget({ action: 'reject', donation: don })}
                            className="inline-flex items-center min-h-[32px] px-2.5 rounded-lg bg-[#7D1B05] text-[11px] font-bold text-[#FFF5D6] hover:bg-[#7D1B05]/80"
                          >
                            Tolak
                          </button>
                        )}
                        {don.payment_status === 'PAID' && don.access_token_plain && (
                          <button
                            type="button"
                            onClick={() => void handleCopyUnlockLink(don.access_token_plain!)}
                            className="inline-flex items-center min-h-[32px] px-2.5 rounded-lg border border-[#A0D9CA]/50 bg-[#140117] text-[11px] font-bold text-[#A0D9CA] hover:bg-[#250428]"
                          >
                            Salin Link
                          </button>
                        )}
                        {don.payment_status === 'PAID' && (
                          <button
                            type="button"
                            disabled={extendingCode === don.donation_code}
                            onClick={() => void handleExtendDonation(don.donation_code)}
                            className="inline-flex items-center min-h-[32px] px-2.5 rounded-lg border border-[#F5C538]/50 bg-[#310603] text-[11px] font-bold text-[#F5C538] hover:bg-[#F5C538] hover:text-[#310603] disabled:opacity-50"
                          >
                            {extendingCode === don.donation_code
                              ? 'Memperpanjang...'
                              : `Perpanjang +${data?.settings?.accessHours || 6}j`}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-[#FFF5D6]/75">Belum ada transaksi donasi galeri.</p>
        )}
      </div>

      {/* Create Album ResponsiveSheet */}
      <ResponsiveSheet
        open={albumSheetOpen}
        onClose={() => setAlbumSheetOpen(false)}
        title="Buat Album Galeri Baru"
        subtitle="Nama album akan menjadi subfolder di dalam S3 Prefix galeri."
      >
        <form onSubmit={handleCreateAlbum} className="space-y-4">
          <div>
            <label htmlFor="gal-new-name" className="block text-xs font-bold text-[#F7D160] mb-1.5">
              Nama Album *
            </label>
            <input
              id="gal-new-name"
              type="text"
              required
              minLength={2}
              value={newAlbumName}
              onChange={(e) => setNewAlbumName(e.target.value)}
              placeholder="Contoh: Puncak Malam Dies Natalis 44"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#140117] border border-[#F5C538]/35 text-sm text-[#FFF5D6]"
            />
          </div>
          <div>
            <label htmlFor="gal-new-desc" className="block text-xs font-bold text-[#F7D160] mb-1.5">
              Deskripsi Singkat (Opsional)
            </label>
            <input
              id="gal-new-desc"
              type="text"
              value={newAlbumDesc}
              onChange={(e) => setNewAlbumDesc(e.target.value)}
              placeholder="Dokumentasi panggung utama & guest star"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#140117] border border-[#F5C538]/35 text-sm text-[#FFF5D6]"
            />
          </div>
          <button
            type="submit"
            disabled={creatingAlbum}
            className="w-full min-h-[44px] rounded-xl bg-[#F5C538] text-[#310603] text-sm font-extrabold disabled:opacity-50"
          >
            {creatingAlbum ? 'Membuat Album...' : 'Simpan Album Baru'}
          </button>
        </form>
      </ResponsiveSheet>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Hapus ${deleteTarget?.type === 'album' ? 'Album' : 'Foto'}?`}
        message={`Item "${deleteTarget?.name || ''}" akan dihapus permanen dari daftar dan penyimpanan S3.`}
        confirmLabel={deleting ? 'Menghapus...' : 'Ya, Hapus Permanen'}
        tone="danger"
        busy={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />

      <ConfirmModal
        open={Boolean(donationActionTarget)}
        title={
          donationActionTarget?.action === 'confirm'
            ? 'Sah-kan Donasi Galeri?'
            : 'Tolak Donasi Galeri?'
        }
        message={
          donationActionTarget?.action === 'confirm'
            ? `Tandai donasi ${donationActionTarget.donation.donation_code} (${donationActionTarget.donation.donor_name}, ${formatRupiah(donationActionTarget.donation.total_amount)}) sebagai LUNAS dan aktifkan akses galeri 6 jam?`
            : `Tandai donasi ${donationActionTarget?.donation.donation_code || ''} (${donationActionTarget?.donation.donor_name || ''}) sebagai DITOLAK?`
        }
        confirmLabel={
          donationActionBusy
            ? 'Memproses...'
            : donationActionTarget?.action === 'confirm'
            ? 'Ya, Sah-kan LUNAS'
            : 'Ya, Tolak'
        }
        tone={donationActionTarget?.action === 'reject' ? 'danger' : 'gold'}
        busy={donationActionBusy}
        onConfirm={() => void handleConfirmOrRejectDonation()}
        onCancel={() => !donationActionBusy && setDonationActionTarget(null)}
      />
    </div>
  );
};
