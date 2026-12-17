import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconCamera as Camera,
  IconCheck as Check,
  IconCheckCircle as CheckCircle2,
  IconClock as Clock,
  IconDownload as Download,
  IconFolder as Folder,
  IconFolderOpen as FolderOpen,
  IconGrid as Grid,
  IconHeart as Heart,
  IconImage as ImageIcon,
  IconList as LayoutList,
  IconLock as Lock,
  IconRefresh as RefreshCw,
  IconSearch as Search,
  IconSparkles as Sparkles,
  IconUpload as Upload,
  IconX as X,
} from './ui/GalleryIcons.tsx';
import { ResponsiveSheet } from './ui/ResponsiveSheet.tsx';
import { TurnstileChallenge } from './ui/TurnstileChallenge.tsx';
import { extractSingleFaceDescriptor } from '../utils/faceRecognition.ts';
import type {
  GalleryAlbum,
  GalleryDonationRecord,
  GalleryPhoto,
  GalleryPublicInfo,
  GallerySessionInfo,
} from '../types.ts';
import { formatRupiah } from '../types.ts';

interface GalleryGatewaySectionProps {
  onNotify: (msg: string, isError?: boolean) => void;
}

const SESSION_TOKEN_KEY = 'aversa44_gallery_token';
const PRECHECK_MATCHES_KEY = 'aversa44_gallery_precheck_matches';

interface PreCheckMatchPreview {
  photoId: number;
  albumId: number;
  albumName: string;
  similarityPct: number;
  teaserUrl: string;
  watermarkedProxyUrl?: string;
}

interface PreCheckResult {
  matchedCount: number;
  allPhotoIds: number[];
  albums: Array<{ albumId: number; albumName: string; count: number }>;
  matches: PreCheckMatchPreview[];
  totalPhotos: number;
  indexedPhotos: number;
}

const WatermarkedSinematikPreview: React.FC<{ src: string; albumName: string; similarityPct: number }> = ({
  src,
  albumName,
  similarityPct,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoaded(false);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled || !canvasRef.current) return;
      const maxW = 920;
      const scale = Math.min(1, maxW / Math.max(1, img.naturalWidth));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));
      const canvas = canvasRef.current;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.drawImage(img, 0, 0, w, h);

      // Repeating diagonal SinemaTIK watermark across the entire frame
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate((-28 * Math.PI) / 180);
      const fontSize = Math.max(18, Math.round(w * 0.036));
      ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const stepX = Math.max(240, Math.round(w * 0.36));
      const stepY = Math.max(96, Math.round(h * 0.22));
      for (let y = -h; y <= h; y += stepY) {
        for (let x = -w; x <= w; x += stepX) {
          ctx.fillStyle = 'rgba(20, 1, 23, 0.38)';
          ctx.fillText('SinemaTIK • AVERSA 44', x + 2, y + 2);
          ctx.fillStyle = 'rgba(253, 243, 157, 0.34)';
          ctx.fillText('SinemaTIK • AVERSA 44', x, y);
        }
      }
      ctx.restore();

      // Bottom protective gradient strip + SinemaTIK Official Media Partner stamp
      const barH = Math.max(44, Math.round(h * 0.11));
      const grad = ctx.createLinearGradient(0, h - barH * 1.4, 0, h);
      grad.addColorStop(0, 'rgba(20, 1, 23, 0)');
      grad.addColorStop(1, 'rgba(20, 1, 23, 0.86)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, h - barH * 1.4, w, barH * 1.4);

      const pad = Math.max(14, Math.round(w * 0.025));
      const stampSize = Math.max(12, Math.round(w * 0.021));
      ctx.font = `800 ${stampSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = '#F5C538';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText('SinemaTIK • Official Media Partner AVERSA 44', pad, h - pad);

      ctx.font = `700 ${Math.max(11, stampSize - 1)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = '#A0D9CA';
      ctx.textAlign = 'right';
      ctx.fillText('PREVIEW BERWATERMARK • BUKA HD', w - pad, h - pad);

      setLoaded(true);
    };
    img.src = src;
    return () => {
      cancelled = true;
    };
  }, [src]);

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
      className="relative rounded-2xl overflow-hidden border-2 border-[#F5C538]/75 bg-[#140117] shadow-xl select-none [-webkit-touch-callout:none]"
    >
      {!loaded && <div className="aspect-[16/10] w-full animate-pulse bg-[#26042A]" />}
      <canvas
        ref={canvasRef}
        className={`w-full h-auto block pointer-events-none select-none ${loaded ? '' : 'hidden'}`}
      />
      <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#18021B]/90 border border-[#F5C538]/60 px-3 py-1 text-[11px] font-extrabold text-[#FDF39D]">
          <Sparkles className="w-3.5 h-3.5 text-[#F5C538]" />
          <span>Contoh Foto Ditemukan • {albumName}</span>
        </span>
        <span className="rounded-full bg-[#310603]/90 border border-[#A0D9CA]/60 px-3 py-1 text-[11px] font-extrabold text-[#A0D9CA]">
          Cocok {similarityPct}%
        </span>
      </div>
    </div>
  );
};

function formatCountdown(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '-';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const GalleryGatewaySection: React.FC<GalleryGatewaySectionProps> = ({ onNotify }) => {
  const onNotifyRef = useRef(onNotify);
  useEffect(() => {
    onNotifyRef.current = onNotify;
  }, [onNotify]);

  const [publicInfo, setPublicInfo] = useState<GalleryPublicInfo | null>(null);
  const [loadingPublic, setLoadingPublic] = useState(true);

  const [accessToken, setAccessToken] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    const urlToken = (params.get('token') || '').trim();
    if (urlToken) return urlToken;
    try {
      return sessionStorage.getItem(SESSION_TOKEN_KEY) || '';
    } catch {
      return '';
    }
  });
  const [session, setSession] = useState<GallerySessionInfo | null>(null);
  const [checkingSession, setCheckingSession] = useState(false);
  const [remainingSec, setRemainingSec] = useState(0);

  // Google Drive Explorer State
  const [activeAlbumId, setActiveAlbumId] = useState<number | null>(null);
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [loadingPhotos, setLoadingPhotos] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMorePhotos, setHasMorePhotos] = useState(false);
  const [totalMatchingPhotos, setTotalMatchingPhotos] = useState(0);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [lightboxPhoto, setLightboxPhoto] = useState<GalleryPhoto | null>(null);

  // Face Search Filter State (Unlocked) & Pre-Donation Face Check State (Locked)
  const [faceFilterMatches, setFaceFilterMatches] = useState<Array<{ photoId: number; similarityPct: number }> | null>(null);
  const [faceSheetOpen, setFaceSheetOpen] = useState(false);
  const [faceBusy, setFaceBusy] = useState(false);
  const [faceStatus, setFaceStatus] = useState('');
  const [faceProgress, setFaceProgress] = useState(0);
  const [selfiePreviewUrl, setSelfiePreviewUrl] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraSheetOpen, setCameraSheetOpen] = useState(false);
  const [frontFlashEnabled, setFrontFlashEnabled] = useState(true);
  const [flashActive, setFlashActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const resultAnchorRef = useRef<HTMLDivElement | null>(null);

  const [preCheckStage, setPreCheckStage] = useState<'scan' | 'found' | 'not_found'>('scan');
  const [preCheckResult, setPreCheckResult] = useState<PreCheckResult | null>(null);
  const [feltPhotographed, setFeltPhotographed] = useState<'yes' | 'unsure' | ''>('');
  const [confirmAngleLimit, setConfirmAngleLimit] = useState(false);
  const [confirmManualBrowse, setConfirmManualBrowse] = useState(false);
  const [skipSheetOpen, setSkipSheetOpen] = useState(false);
  const [skipConfirmed, setSkipConfirmed] = useState(false);

  // Donation Sheet State
  const [donateOpen, setDonateOpen] = useState(false);
  const [donorName, setDonorName] = useState('');
  const [donorPhone, setDonorPhone] = useState('');
  const [amountBase, setAmountBase] = useState(10000);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [creatingDonation, setCreatingDonation] = useState(false);
  const [donateError, setDonateError] = useState('');
  const [activeDonation, setActiveDonation] = useState<GalleryDonationRecord | null>(null);
  const [qrisDataUrl, setQrisDataUrl] = useState<string | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [sincereConsent, setSincereConsent] = useState(false);
  const [checkingDonationStatus, setCheckingDonationStatus] = useState(false);
  const [pollCountdown, setPollCountdown] = useState(3);

  const loadPublicInfo = useCallback(async () => {
    setLoadingPublic(true);
    try {
      const res = await fetch('/api/gallery/public-info');
      const data = await res.json();
      if (res.ok && data.success) {
        setPublicInfo(data);
        setAmountBase((prev) => Math.max(prev, Number(data.minDonation || 5000)));
      }
    } catch {
      // Non-fatal
    } finally {
      setLoadingPublic(false);
    }
  }, []);

  const loadPhotos = useCallback(
    async (
      tok: string,
      opts?: { albumId?: number | null; q?: string; ids?: number[]; offset?: number; append?: boolean },
    ) => {
      const isAppend = Boolean(opts?.append);
      if (isAppend) setLoadingMore(true);
      else setLoadingPhotos(true);
      try {
        const params = new URLSearchParams();
        if (opts?.albumId) params.set('albumId', String(opts.albumId));
        if (opts?.q?.trim()) params.set('q', opts.q.trim());
        if (opts?.ids && opts.ids.length > 0) params.set('ids', opts.ids.join(','));
        params.set('limit', '24');
        params.set('offset', String(opts?.offset || 0));
        const headers: Record<string, string> = {};
        if (tok) headers['X-Gallery-Token'] = tok;
        const res = await fetch(`/api/gallery/photos?${params.toString()}`, {
          headers,
        });
        const data = await res.json();
        if (res.ok && data.success) {
          const incoming: GalleryPhoto[] = data.photos || [];
          setPhotos((prev) => (isAppend ? [...prev, ...incoming] : incoming));
          setTotalMatchingPhotos(Number(data.total ?? incoming.length));
          setHasMorePhotos(Boolean(data.hasMore));
        } else if (res.status === 401) {
          setSession(null);
          setAccessToken('');
          try {
            sessionStorage.removeItem(SESSION_TOKEN_KEY);
          } catch {}
        }
      } finally {
        if (isAppend) setLoadingMore(false);
        else setLoadingPhotos(false);
      }
    },
    [],
  );

  const verifySessionToken = useCallback(
    async (tok: string) => {
      setCheckingSession(true);
      try {
        const headers: Record<string, string> = {};
        if (tok) headers['X-Gallery-Token'] = tok;
        const res = await fetch('/api/gallery/session', {
          headers,
        });
        const data = await res.json();
        if (res.ok && data.success) {
          setSession(data);
          setRemainingSec(Number(data.remainingSec || 0));
          try {
            if (tok) sessionStorage.setItem(SESSION_TOKEN_KEY, tok);
            const rawPre = sessionStorage.getItem(PRECHECK_MATCHES_KEY);
            if (rawPre) {
              const parsedPre = JSON.parse(rawPre);
              if (Array.isArray(parsedPre) && parsedPre.length > 0) {
                setFaceFilterMatches(parsedPre);
                sessionStorage.removeItem(PRECHECK_MATCHES_KEY);
              }
            }
          } catch {}
        } else {
          setSession(null);
          setAccessToken('');
          try {
            sessionStorage.removeItem(SESSION_TOKEN_KEY);
          } catch {}
          if (new URLSearchParams(window.location.search).get('token')) {
            onNotifyRef.current(data.error || 'Tautan akses 6 jam sudah kedaluwarsa.', true);
          }
        }
      } catch {
        setSession(null);
      } finally {
        setCheckingSession(false);
      }
    },
    [loadPhotos],
  );

  useEffect(() => {
    void loadPublicInfo();
  }, [loadPublicInfo]);

  useEffect(() => {
    void verifySessionToken(accessToken);
  }, [accessToken, verifySessionToken]);

  // Countdown tick for active 6-hour session
  const hasActiveSession = Boolean(session);
  useEffect(() => {
    if (!hasActiveSession) return;
    const timer = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          setSession(null);
          setAccessToken('');
          try {
            sessionStorage.removeItem(SESSION_TOKEN_KEY);
          } catch {}
          onNotifyRef.current('Masa akses galeri 6 jam telah berakhir.', true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hasActiveSession]);

  const checkDonationStatusNow = useCallback(
    async (donationCode: string, manual = false) => {
      if (manual) setCheckingDonationStatus(true);
      try {
        const res = await fetch(`/api/gallery/donations/${encodeURIComponent(donationCode)}/status`);
        const data = await res.json();
        if (res.ok && data.success && data.status === 'PAID' && data.accessToken) {
          setActiveDonation((prev) => (prev ? { ...prev, payment_status: 'PAID' } : prev));
          setAccessToken(data.accessToken);
          const nextUrl = `${window.location.pathname}?token=${data.accessToken}`;
          window.history.replaceState({}, '', nextUrl);
          setDonateOpen(false);
          onNotifyRef.current('Donasi lunas! Link akses 6 jam tersimpan di browser Anda & siap disimpan ke WhatsApp.');
          return true;
        }
        if (res.ok && data.success && data.status === 'REJECTED') {
          setActiveDonation((prev) => (prev ? { ...prev, payment_status: 'REJECTED' } : prev));
          if (manual) onNotifyRef.current('Bukti pembayaran ditolak. Silakan periksa kembali.', true);
          return false;
        }
        if (manual) {
          onNotifyRef.current('Pembayaran masih menunggu konfirmasi. Pastikan transfer sudah selesai sesuai nominal unik.', true);
        }
      } catch {
        if (manual) onNotifyRef.current('Gagal memeriksa status pembayaran. Coba lagi sebentar.', true);
      } finally {
        if (manual) setCheckingDonationStatus(false);
        setPollCountdown(3);
      }
      return false;
    },
    [],
  );

  // Poll pending donation status every 3s with visible 1s countdown
  const activeDonationCode = activeDonation?.donation_code || '';
  const activeDonationStatus = activeDonation?.payment_status || '';
  useEffect(() => {
    if (!donateOpen || !activeDonationCode || activeDonationStatus === 'PAID' || activeDonationStatus === 'REJECTED') {
      return;
    }
    setPollCountdown(3);
    const timer = window.setInterval(() => {
      setPollCountdown((prev) => {
        if (prev <= 1) {
          void checkDonationStatusNow(activeDonationCode, false);
          return 3;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [donateOpen, activeDonationCode, activeDonationStatus, checkDonationStatusNow]);

  // Reload photos when folder or search changes in unlocked mode
  useEffect(() => {
    if (!session) return;
    const matchIds = faceFilterMatches ? faceFilterMatches.map((m) => m.photoId) : undefined;
    void loadPhotos(accessToken, {
      albumId: activeAlbumId,
      q: searchQuery,
      ids: matchIds,
    });
  }, [session, accessToken, activeAlbumId, searchQuery, faceFilterMatches, loadPhotos]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    if (!faceSheetOpen && !cameraSheetOpen) stopCamera();
  }, [faceSheetOpen, cameraSheetOpen, stopCamera]);

  const startCamera = async () => {
    setFaceStatus('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      streamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 60);
    } catch {
      setFaceStatus('Kamera tidak tersedia atau izin ditolak. Silakan unggah foto selfie Anda dari galeri.');
    }
  };

  const runFaceSearchOnSource = async (source: HTMLImageElement | HTMLVideoElement, previewDataUrl?: string) => {
    setFaceBusy(true);
    setFaceProgress(12);
    setFaceStatus('Menyiapkan pemindaian wajah...');
    if (previewDataUrl) setSelfiePreviewUrl(previewDataUrl);
    try {
      const descriptor = await extractSingleFaceDescriptor(source, (pct, label) => {
        setFaceProgress(pct);
        setFaceStatus(label);
      });
      if (!descriptor) {
        setFaceProgress(0);
        setFaceStatus('Wajah tidak terdeteksi jelas. Gunakan foto close-up menghadap depan agar hasil akurat.');
        return;
      }

      if (session) {
        setFaceProgress(92);
        setFaceStatus('Mencocokkan wajah dengan dokumentasi AVERSA 44...');
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (accessToken) headers['X-Gallery-Token'] = accessToken;
        const res = await fetch('/api/gallery/face-search', {
          method: 'POST',
          headers,
          body: JSON.stringify({ descriptor }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Gagal mencocokkan wajah.');
        }
        setFaceProgress(100);
        const matches: Array<{ photoId: number; similarityPct: number }> = data.matches || [];
        if (matches.length === 0) {
          setFaceStatus('Belum ada foto yang cocok atau foto belum selesai diindeks. Anda tetap dapat membuka semua foto.');
          setFaceFilterMatches(null);
        } else {
          setFaceFilterMatches(matches);
          setActiveAlbumId(null);
          setFaceSheetOpen(false);
          stopCamera();
          onNotify(`Ditemukan ${matches.length} foto yang cocok dengan wajah Anda.`);
        }
      } else {
        setFaceProgress(92);
        setFaceStatus('Memeriksa ketersediaan foto Anda di arsip SinemaTIK...');
        const res = await fetch('/api/gallery/public-face-search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ descriptor }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Gagal memeriksa arsip foto.');
        }
        setFaceProgress(100);
        const result: PreCheckResult = {
          matchedCount: Number(data.matchedCount || 0),
          allPhotoIds: Array.isArray(data.allPhotoIds) ? data.allPhotoIds : [],
          albums: Array.isArray(data.albums) ? data.albums : [],
          matches: Array.isArray(data.matches) ? data.matches : [],
          totalPhotos: Number(data.totalPhotos || 0),
          indexedPhotos: Number(data.indexedPhotos || 0),
        };
        setPreCheckResult(result);
        stopCamera();
        setCameraSheetOpen(false);
        setFaceStatus('');
        if (result.matchedCount > 0) {
          const compactMatches = result.allPhotoIds.map((id) => {
            const m = result.matches.find((item) => item.photoId === id);
            return { photoId: id, similarityPct: m?.similarityPct || 75 };
          });
          try {
            sessionStorage.setItem(PRECHECK_MATCHES_KEY, JSON.stringify(compactMatches));
          } catch {}
          setPreCheckStage('found');
          onNotify(`Ditemukan ${result.matchedCount} foto yang cocok dengan wajah Anda!`);
        } else {
          try {
            sessionStorage.removeItem(PRECHECK_MATCHES_KEY);
          } catch {}
          setFeltPhotographed('');
          setConfirmAngleLimit(false);
          setConfirmManualBrowse(false);
          setPreCheckStage('not_found');
        }
        window.setTimeout(() => {
          resultAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 120);
      }
    } catch (err: any) {
      setFaceProgress(0);
      setFaceStatus(err?.message || 'Gagal menjalankan pengenalan wajah.');
    } finally {
      setFaceBusy(false);
    }
  };

  const handleCaptureCamera = async () => {
    if (!videoRef.current) return;
    const v = videoRef.current;
    if (frontFlashEnabled) {
      setFlashActive(true);
      await new Promise((r) => window.setTimeout(r, 380));
    }
    let frameUrl = '';
    try {
      const c = document.createElement('canvas');
      c.width = v.videoWidth || 480;
      c.height = v.videoHeight || 480;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.translate(c.width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(v, 0, 0, c.width, c.height);
        frameUrl = c.toDataURL('image/jpeg', 0.82);
      }
    } catch {} finally {
      if (frontFlashEnabled) setFlashActive(false);
    }
    void runFaceSearchOnSource(v, frameUrl || undefined);
  };

  const renderCameraScannerBox = (containerClass = 'space-y-3 rounded-2xl border border-[#F5C538]/40 bg-[#140117] p-3') => (
    <div className={containerClass}>
      {flashActive && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[9999] bg-[#FFF5D6] pointer-events-none transition-opacity duration-150"
        />
      )}
      <div className="relative overflow-hidden rounded-xl bg-[#0D010F] aspect-[3/4] sm:aspect-[4/3] max-h-80 w-full">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="w-full h-full object-cover scale-x-[-1]"
        />
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-3">
          <div className="w-40 h-52 sm:w-44 sm:h-56 rounded-[999px] border-2 border-dashed border-[#F5C538]/90 shadow-[0_0_0_9999px_rgba(13,1,15,0.42)]" />
          <div className="mt-2.5 rounded-full border border-[#F5C538]/50 bg-[#18021B]/90 px-3 py-1 text-[11px] font-bold text-[#FDF39D] text-center">
            Posisikan wajah di dalam oval • Hadap depan
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setFrontFlashEnabled((prev) => !prev)}
          className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-extrabold transition-colors ${
            frontFlashEnabled
              ? 'border-[#F5C538] bg-[#310603] text-[#FDF39D]'
              : 'border-[#F5C538]/30 bg-[#18021B] text-[#FFF5D6]/75'
          }`}
        >
          {frontFlashEnabled ? 'Flash Layar: Aktif' : 'Flash Layar: Nonaktif'}
        </button>
        <button
          type="button"
          disabled={faceBusy}
          onClick={() => void handleCaptureCamera()}
          className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#F5C538] text-[#310603] text-sm font-extrabold disabled:opacity-50"
        >
          {faceBusy ? 'Memindai Wajah...' : 'Pindai Wajah dari Kamera'}
        </button>
      </div>
    </div>
  );

  const renderFaceScanFeedback = () => {
    if (!faceBusy && !faceStatus && !selfiePreviewUrl) return null;
    return (
      <div className="rounded-2xl border border-[#F5C538]/40 bg-[#18021B] p-4 space-y-3 max-w-2xl">
        <div className="flex flex-col sm:flex-row items-center gap-4">
          {selfiePreviewUrl && (
            <div className="relative h-28 w-28 sm:h-32 sm:w-32 rounded-2xl overflow-hidden border-2 border-[#F5C538]/75 bg-[#140117] shrink-0 shadow-[0_0_24px_rgba(245,197,56,0.2)]">
              <img src={selfiePreviewUrl} alt="Pratinjau selfie" className="w-full h-full object-cover" />
              {faceBusy && (
                <>
                  <div
                    aria-hidden="true"
                    className="aversa-shimmer-sweep absolute inset-0 w-1/2 bg-gradient-to-r from-transparent via-[#FDF39D]/30 to-transparent pointer-events-none"
                  />
                  <div aria-hidden="true" className="absolute inset-x-0 top-0 bottom-0 pointer-events-none overflow-hidden">
                    <div className="aversa-scan-laser h-full w-full">
                      <div className="h-1 w-full bg-gradient-to-r from-transparent via-[#F5C538] to-transparent shadow-[0_0_12px_#F5C538]" />
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          <div className="flex-1 w-full space-y-2.5">
            <div className="flex items-center gap-2.5">
              {faceBusy && (
                <span
                  aria-hidden="true"
                  className="h-5 w-5 rounded-full border-2 border-[#F5C538]/25 border-t-[#F5C538] animate-spin shrink-0"
                />
              )}
              <span role="status" className="text-xs sm:text-sm font-bold text-[#FDF39D]">
                {faceStatus || 'Siap memindai wajah Anda'}
              </span>
              {faceBusy && (
                <span className="ml-auto font-mono text-xs font-extrabold text-[#F5C538] shrink-0">
                  {faceProgress}%
                </span>
              )}
            </div>

            {faceBusy && (
              <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-[#140117] border border-[#F5C538]/30">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#E09D17] via-[#F5C538] to-[#FDF39D] transition-all duration-300"
                  style={{ width: `${Math.max(8, faceProgress)}%` }}
                />
                <div
                  aria-hidden="true"
                  className="aversa-shimmer-sweep absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent pointer-events-none"
                />
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const handleCreateDonation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sincereConsent) {
      setDonateError('Silakan centang pernyataan kesediaan berdonasi dengan ikhlas terlebih dahulu.');
      return;
    }
    setDonateError('');
    setCreatingDonation(true);
    try {
      const res = await fetch('/api/gallery/donations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          donorName,
          donorPhone,
          amountBase,
          turnstileToken,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setTurnstileToken('');
        setTurnstileReset((n) => n + 1);
        throw new Error(data.error || 'Gagal membuat tagihan donasi QRIS.');
      }
      setActiveDonation(data.donation);
      setQrisDataUrl(data.qrisDataUrl || null);
    } catch (err: any) {
      setDonateError(err?.message || 'Terjadi kesalahan saat membuat QRIS.');
    } finally {
      setCreatingDonation(false);
    }
  };

  const handleUploadProof = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeDonation) return;
    setUploadingProof(true);
    try {
      const form = new FormData();
      form.append('proofFile', file);
      const res = await fetch(`/api/gallery/donations/${encodeURIComponent(activeDonation.donation_code)}/upload-proof`, {
        method: 'POST',
        body: form,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Gagal mengunggah bukti transfer.');
      }
      setActiveDonation((prev) => (prev ? { ...prev, payment_proof_url: data.paymentProofUrl, payment_status: 'PENDING' } : prev));
      onNotify('Bukti donasi terkirim! Tim SinemaTIK segera memverifikasi dan mengirim link 6 jam ke WhatsApp Anda.');
    } catch (err: any) {
      onNotify(err?.message || 'Gagal mengunggah bukti transfer.', true);
    } finally {
      setUploadingProof(false);
    }
  };

  const handleDownloadPhoto = async (photo: GalleryPhoto) => {
    if (!session && !accessToken) return;
    try {
      const headers: Record<string, string> = {};
      if (accessToken) headers['X-Gallery-Token'] = accessToken;
      const res = await fetch(`/api/gallery/photos/${photo.id}/download`, {
        headers,
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.url) {
        throw new Error(data.error || 'Gagal menyiapkan unduhan foto.');
      }
      const a = document.createElement('a');
      a.href = data.url;
      a.download = data.filename || photo.filename;
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err: any) {
      onNotify(err?.message || 'Gagal mengunduh foto.', true);
    }
  };

  const handleDownloadSelected = async () => {
    const targets = photos.filter((p) => selectedIds.has(p.id));
    if (!targets.length) return;
    onNotify(`Menyiapkan unduhan ${targets.length} foto HD...`);
    for (const p of targets) {
      await handleDownloadPhoto(p);
      await new Promise((r) => setTimeout(r, 350));
    }
    setSelectedIds(new Set());
  };

  const similarityById = useMemo(() => {
    const map = new Map<number, number>();
    if (faceFilterMatches) {
      for (const m of faceFilterMatches) map.set(m.photoId, m.similarityPct);
    }
    return map;
  }, [faceFilterMatches]);

  const activeAlbum: GalleryAlbum | null = useMemo(() => {
    if (!activeAlbumId || !session) return null;
    return session.albums.find((a) => a.id === activeAlbumId) || null;
  }, [activeAlbumId, session]);

  const minDonation = publicInfo?.minDonation || 5000;
  const quickNominals = useMemo(() => {
    const base = [5000, 10000, 20000, 50000].filter((v) => v >= minDonation);
    return base.length ? base : [minDonation, minDonation * 2, minDonation * 4, minDonation * 10];
  }, [minDonation]);

  if (checkingSession && !session) {
    return (
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 text-center space-y-3">
        <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-[#F5C538]/40 bg-[#250428] text-[#F5C538]">
          <RefreshCw className="w-6 h-6 animate-spin" />
        </div>
        <h2 className="font-theatrical text-xl font-extrabold text-[#FDF39D]">Memverifikasi Tautan Galeri 6 Jam...</h2>
        <p className="text-sm text-[#FFF5D6]/80">Menyiapkan folder dokumentasi resmi AVERSA 44 x SinemaTIK.</p>
      </section>
    );
  }

  // ---------------------------------------------------------------------------
  // UNLOCKED GOOGLE DRIVE STYLE EXPLORER
  // ---------------------------------------------------------------------------
  if (session) {
    return (
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-5">
        {/* Session Status & Drive Toolbar */}
        <div className="rounded-3xl border border-[#F5C538]/40 bg-gradient-to-br from-[#250428] via-[#1A021D] to-[#140117] p-4 sm:p-6 shadow-2xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#A0D9CA]/45 bg-[#18021B] px-3 py-1 text-[11px] font-bold text-[#A0D9CA]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Akses Aktif • {session.donorName}</span>
              </div>
              <h1 className="font-theatrical text-2xl sm:text-3xl font-extrabold text-[#F7D160] mt-2">
                Galeri Dokumentasi AVERSA 44 x SinemaTIK
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {session.unlockUrl && (
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(session.unlockUrl || window.location.href);
                    onNotify('Link akses 6 jam disalin ke clipboard.');
                  }}
                  className="min-h-[44px] px-3.5 rounded-xl border border-[#F5C538]/45 bg-[#18021B] text-[#FDF39D] text-xs font-bold hover:bg-[#310603]"
                >
                  Salin Link 6 Jam
                </button>
              )}
              {session.whatsappSaveUrl && (
                <a
                  href={session.whatsappSaveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-3.5 rounded-xl border border-[#A0D9CA]/60 bg-[#18021B] text-[#A0D9CA] text-xs font-extrabold inline-flex items-center hover:bg-[#26042A]"
                >
                  Simpan ke WhatsApp
                </a>
              )}
              <div className="flex items-center gap-2.5 rounded-2xl border border-[#F5C538]/45 bg-[#310603] px-4 py-2.5">
                <Clock className="w-4 h-4 text-[#F5C538] shrink-0" />
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[#FDF39D]/80 font-bold">Sisa Waktu Akses</div>
                  <div className="font-mono text-base font-extrabold text-[#F5C538]">{formatCountdown(remainingSec)}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Drive Search + AI Face Filter + Grid/List Controls */}
          <div className="flex flex-col md:flex-row gap-2.5 pt-2 border-t border-[#F5C538]/20">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#F5C538]/75 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama file foto atau momen di Drive..."
                aria-label="Cari foto"
                className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-[#140117] border border-[#F5C538]/35 text-sm text-[#FFF5D6] placeholder:text-[#FFF5D6]/50 focus:outline-none focus:border-[#F5C538]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setFaceSheetOpen(true)}
                className="min-h-[44px] px-4 rounded-xl bg-gradient-to-r from-[#E09D17] to-[#F5C538] text-[#310603] text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-lg hover:brightness-105"
              >
                <Sparkles className="w-4 h-4" />
                <span>Cari Foto Wajahku</span>
              </button>

              {(faceFilterMatches || activeAlbumId || searchQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    setFaceFilterMatches(null);
                    setActiveAlbumId(null);
                    setSearchQuery('');
                  }}
                  className="min-h-[44px] px-3.5 rounded-xl border border-[#A0D9CA]/60 bg-[#18021B] text-[#A0D9CA] text-xs sm:text-sm font-bold hover:bg-[#26042A]"
                >
                  Tampilkan Semua Foto
                </button>
              )}

              <div className="inline-flex rounded-xl border border-[#F5C538]/35 bg-[#140117] p-1">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-label="Tampilan Grid"
                  className={`min-h-[44px] min-w-[44px] px-2.5 rounded-lg flex items-center justify-center transition-colors ${
                    viewMode === 'grid' ? 'bg-[#F5C538] text-[#310603]' : 'text-[#FFF5D6]/75 hover:text-[#FDF39D]'
                  }`}
                >
                  <Grid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  aria-label="Tampilan List"
                  className={`min-h-[44px] min-w-[44px] px-2.5 rounded-lg flex items-center justify-center transition-colors ${
                    viewMode === 'list' ? 'bg-[#F5C538] text-[#310603]' : 'text-[#FFF5D6]/75 hover:text-[#FDF39D]'
                  }`}
                >
                  <LayoutList className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Breadcrumb Bar (Google Drive Navigation) */}
          <nav aria-label="Breadcrumb Galeri" className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
            <button
              type="button"
              onClick={() => {
                setActiveAlbumId(null);
                setFaceFilterMatches(null);
              }}
              className={`inline-flex items-center gap-1.5 font-bold hover:text-[#F5C538] ${
                !activeAlbum && !faceFilterMatches ? 'text-[#F5C538]' : 'text-[#FFF5D6]/80'
              }`}
            >
              <FolderOpen className="w-4 h-4" />
              <span>Drive Galeri AVERSA 44</span>
            </button>
            {activeAlbum && (
              <>
                <span className="text-[#F5C538]/60">/</span>
                <span className="font-extrabold text-[#FDF39D]">{activeAlbum.name}</span>
              </>
            )}
            {faceFilterMatches && (
              <>
                <span className="text-[#F5C538]/60">/</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#310603] border border-[#F5C538]/50 px-2.5 py-0.5 text-xs font-bold text-[#F5C538]">
                  Filter Wajah ({faceFilterMatches.length} foto)
                </span>
              </>
            )}
          </nav>
        </div>

        {/* Priority Banner when Face-Matched Photos are Shown First */}
        {faceFilterMatches && faceFilterMatches.length > 0 && (
          <div className="rounded-2xl border border-[#F5C538]/55 bg-gradient-to-r from-[#310603] via-[#250428] to-[#18021B] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#F5C538]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Menampilkan Foto Wajah Anda Terlebih Dahulu ({faceFilterMatches.length} foto)</span>
              </div>
              <p className="text-xs text-[#FFF5D6]/80">
                Klik foto untuk pratinjau, lalu gunakan tombol Unduh untuk menyimpan resolusi HD. Ingin menjelajah foto lainnya?
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setFaceFilterMatches(null);
                setActiveAlbumId(null);
                setSearchQuery('');
              }}
              className="min-h-[44px] px-4 rounded-xl border border-[#A0D9CA]/60 bg-[#18021B] hover:bg-[#26042A] text-xs font-extrabold text-[#A0D9CA]"
            >
              Lihat Semua Album &amp; Foto Lainnya
            </button>
          </div>
        )}

        {/* Folder Grid (when at root and not filtering by face/search) */}
        {!activeAlbum && !faceFilterMatches && !searchQuery && session.albums.length > 0 && (
          <div className="space-y-2.5">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#F5C538]">Folder Album</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {session.albums.map((alb) => (
                <button
                  key={alb.id}
                  type="button"
                  onClick={() => setActiveAlbumId(alb.id)}
                  className="group min-h-[68px] rounded-2xl border border-[#F5C538]/30 bg-[#18021B] hover:bg-[#26042A] hover:border-[#F5C538] p-3.5 text-left flex items-center gap-3 transition-all"
                >
                  <div className="h-11 w-11 rounded-xl bg-[#310603] border border-[#F5C538]/40 flex items-center justify-center text-[#F5C538] shrink-0">
                    <Folder className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-extrabold text-[#FDF39D] truncate">{alb.name}</div>
                    <div className="text-xs text-[#A0D9CA] font-semibold">{alb.photoCount} foto HD</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Photos Grid or List */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#A0D9CA]">
              {loadingPhotos ? 'Memuat foto...' : `Daftar Foto (${photos.length})`}
            </div>
            {selectedIds.size > 0 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleDownloadSelected()}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#F5C538] text-[#310603] text-xs font-extrabold inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh {selectedIds.size} Terpilih</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set())}
                  className="min-h-[40px] px-3 rounded-xl border border-[#F5C538]/35 text-xs font-bold text-[#FFF5D6]"
                >
                  Batal
                </button>
              </div>
            )}
          </div>

          {!loadingPhotos && photos.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#F5C538]/35 bg-[#18021B] p-10 text-center space-y-3">
              <ImageIcon className="w-10 h-10 text-[#F5C538]/60 mx-auto" />
              <div className="text-base font-extrabold text-[#FDF39D]">Belum ada foto yang ditampilkan</div>
              <p className="text-xs text-[#FFF5D6]/75 max-w-md mx-auto">
                Coba tampilkan semua foto atau periksa folder album lainnya di atas.
              </p>
              {(faceFilterMatches || activeAlbumId || searchQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    setFaceFilterMatches(null);
                    setActiveAlbumId(null);
                    setSearchQuery('');
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-[#F5C538] text-[#310603] text-xs font-extrabold"
                >
                  Tampilkan Semua Foto
                </button>
              )}
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
              {photos.map((photo) => {
                const isSelected = selectedIds.has(photo.id);
                const matchPct = similarityById.get(photo.id);
                return (
                  <div
                    key={photo.id}
                    className={`group relative rounded-2xl overflow-hidden border transition-all bg-[#18021B] ${
                      isSelected ? 'border-[#F5C538] ring-2 ring-[#F5C538]/60' : 'border-[#F5C538]/25 hover:border-[#F5C538]/75'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setLightboxPhoto(photo)}
                      onContextMenu={(e) => e.preventDefault()}
                      onDragStart={(e) => e.preventDefault()}
                      className="relative block w-full aspect-[4/3] bg-[#140117] overflow-hidden select-none [-webkit-touch-callout:none]"
                    >
                      <img
                        src={photo.previewUrl}
                        alt={photo.filename}
                        loading="lazy"
                        draggable={false}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 pointer-events-none select-none"
                      />
                      <span aria-hidden="true" className="absolute inset-0 z-10" />
                    </button>
                    {matchPct !== undefined && (
                      <span className="absolute top-2 right-2 rounded-full bg-[#310603]/95 border border-[#F5C538] px-2 py-0.5 text-[10px] font-extrabold text-[#F5C538]">
                        Cocok {matchPct}%
                      </span>
                    )}
                    <button
                      type="button"
                      aria-label={`Pilih ${photo.filename}`}
                      onClick={() =>
                        setSelectedIds((prev) => {
                          const next = new Set(prev);
                          if (next.has(photo.id)) next.delete(photo.id);
                          else next.add(photo.id);
                          return next;
                        })
                      }
                      className={`absolute top-2 left-2 h-8 w-8 rounded-lg border flex items-center justify-center transition-colors ${
                        isSelected
                          ? 'bg-[#F5C538] border-[#F5C538] text-[#310603]'
                          : 'bg-[#140117]/80 border-[#FFF5D6]/40 text-transparent hover:border-[#F5C538]'
                      }`}
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <div className="p-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#FFF5D6] truncate">{photo.filename}</div>
                        <div className="text-[10px] text-[#A0D9CA] truncate">
                          {photo.album_name || 'Galeri'} • {formatFileSize(photo.size_bytes)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDownloadPhoto(photo)}
                        aria-label={`Unduh ${photo.filename}`}
                        className="min-h-[36px] min-w-[36px] rounded-lg bg-[#250428] border border-[#F5C538]/35 text-[#F5C538] flex items-center justify-center hover:bg-[#310603] shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-[#F5C538]/30 bg-[#18021B] overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[#F5C538]/20 text-[#F5C538]">
                    <th className="p-3 w-10">Pilih</th>
                    <th className="p-3">Nama File</th>
                    <th className="p-3">Album</th>
                    <th className="p-3">Ukuran</th>
                    <th className="p-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F5C538]/15">
                  {photos.map((photo) => {
                    const isSelected = selectedIds.has(photo.id);
                    return (
                      <tr key={photo.id} className="hover:bg-[#26042A]/70">
                        <td className="p-3">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() =>
                              setSelectedIds((prev) => {
                                const next = new Set(prev);
                                if (next.has(photo.id)) next.delete(photo.id);
                                else next.add(photo.id);
                                return next;
                              })
                            }
                            aria-label={`Pilih ${photo.filename}`}
                            className="h-4 w-4 accent-[#F5C538]"
                          />
                        </td>
                        <td className="p-3">
                          <button
                            type="button"
                            onClick={() => setLightboxPhoto(photo)}
                            onContextMenu={(e) => e.preventDefault()}
                            onDragStart={(e) => e.preventDefault()}
                            className="flex items-center gap-2.5 text-left font-bold text-[#FDF39D] hover:underline select-none [-webkit-touch-callout:none]"
                          >
                            <img
                              src={photo.previewUrl}
                              alt=""
                              loading="lazy"
                              draggable={false}
                              className="h-9 w-12 rounded object-cover border border-[#F5C538]/25 shrink-0 pointer-events-none select-none"
                            />
                            <span className="truncate max-w-[220px]">{photo.filename}</span>
                          </button>
                        </td>
                        <td className="p-3 text-[#A0D9CA]">{photo.album_name || '-'}</td>
                        <td className="p-3 text-[#FFF5D6]/80">{formatFileSize(photo.size_bytes)}</td>
                        <td className="p-3 text-right">
                          <button
                            type="button"
                            onClick={() => void handleDownloadPhoto(photo)}
                            className="min-h-[36px] px-3 rounded-lg bg-[#310603] border border-[#F5C538]/40 text-xs font-bold text-[#F5C538] inline-flex items-center gap-1.5"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Unduh</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {hasMorePhotos && (
            <div className="pt-4 flex flex-col items-center gap-2">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => {
                  const matchIds = faceFilterMatches ? faceFilterMatches.map((m) => m.photoId) : undefined;
                  void loadPhotos(accessToken, {
                    albumId: activeAlbumId,
                    q: searchQuery,
                    ids: matchIds,
                    offset: photos.length,
                    append: true,
                  });
                }}
                className="min-h-[44px] px-6 rounded-xl border border-[#F5C538]/60 bg-[#310603] hover:bg-[#F5C538] hover:text-[#310603] text-xs sm:text-sm font-extrabold text-[#FDF39D] transition-colors inline-flex items-center gap-2 disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${loadingMore ? 'animate-spin' : ''}`} />
                <span>
                  {loadingMore
                    ? 'Memuat Foto...'
                    : `Muat Lebih Banyak (${photos.length} dari ${totalMatchingPhotos} foto)`}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Lightbox Sheet */}
        <ResponsiveSheet
          open={Boolean(lightboxPhoto)}
          onClose={() => setLightboxPhoto(null)}
          title={lightboxPhoto?.filename || 'Pratinjau Foto HD'}
          subtitle={lightboxPhoto ? `${lightboxPhoto.album_name || 'Galeri AVERSA 44'} • ${formatFileSize(lightboxPhoto.size_bytes)}` : ''}
        >
          {lightboxPhoto && (
            <div className="space-y-4">
              <div
                onContextMenu={(e) => e.preventDefault()}
                onDragStart={(e) => e.preventDefault()}
                className="relative rounded-2xl overflow-hidden border border-[#F5C538]/40 bg-[#140117] flex justify-center select-none [-webkit-touch-callout:none]"
              >
                <img
                  src={lightboxPhoto.previewUrl}
                  alt={lightboxPhoto.filename}
                  draggable={false}
                  className="max-h-[65dvh] w-auto object-contain pointer-events-none select-none"
                />
                <div
                  aria-hidden="true"
                  onContextMenu={(e) => e.preventDefault()}
                  className="absolute inset-0 z-10"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => void handleDownloadPhoto(lightboxPhoto)}
                  className="min-h-[44px] flex-1 px-4 rounded-xl bg-gradient-to-r from-[#E09D17] to-[#F5C538] text-[#310603] text-sm font-extrabold inline-flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>Unduh Resolusi Penuh (HD)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxPhoto(null)}
                  className="min-h-[44px] px-4 rounded-xl border border-[#F5C538]/40 text-sm font-bold text-[#FFF5D6]"
                >
                  Tutup
                </button>
              </div>
            </div>
          )}
        </ResponsiveSheet>

        {/* Face Search ResponsiveSheet */}
        <ResponsiveSheet
          open={faceSheetOpen}
          onClose={() => setFaceSheetOpen(false)}
          title="Cari Foto Berdasarkan Wajah"
          subtitle="Gunakan kamera selfie langsung untuk menyaring foto yang menampilkan wajah Anda."
        >
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => (cameraActive ? stopCamera() : void startCamera())}
              className="w-full min-h-[52px] px-4 py-3 rounded-2xl bg-gradient-to-r from-[#E09D17] via-[#F5C538] to-[#F7D160] text-[#310603] text-sm font-extrabold flex items-center justify-center gap-2 shadow-lg hover:brightness-105"
            >
              <Camera className="w-4 h-4" />
              <span>{cameraActive ? 'Matikan Kamera' : 'Buka Kamera Selfie'}</span>
            </button>

            {cameraActive && renderCameraScannerBox('space-y-3 rounded-2xl border border-[#F5C538]/40 bg-[#140117] p-3')}

            {renderFaceScanFeedback()}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F5C538]/20">
              <span className="text-xs text-[#FFF5D6]/75">
                {session.indexedPhotos}/{session.totalPhotos} foto telah terindeks wajahnya.
              </span>
              <button
                type="button"
                onClick={() => {
                  setFaceFilterMatches(null);
                  setFaceSheetOpen(false);
                }}
                className="min-h-[44px] px-3.5 rounded-xl border border-[#A0D9CA]/50 text-xs font-bold text-[#A0D9CA]"
              >
                Tampilkan Semua Foto
              </button>
            </div>
          </div>
        </ResponsiveSheet>
      </section>
    );
  }

  const openDonationSheet = () => {
    setActiveDonation(null);
    setQrisDataUrl(null);
    setDonateError('');
    setSincereConsent(false);
    setTurnstileToken('');
    setTurnstileReset((n) => n + 1);
    setDonateOpen(true);
  };

  // ---------------------------------------------------------------------------
  // LOCKED GATEWAY VIEW (STEP 1: FACE CHECK -> STEP 2: RESULT/CONFIRM -> STEP 3: QRIS)
  // ---------------------------------------------------------------------------
  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Hero Banner with 3-Step Indicator */}
      <div className="relative overflow-hidden rounded-3xl border border-[#F5C538]/40 bg-gradient-to-br from-[#250428] via-[#1A021D] to-[#140117] p-6 sm:p-10 shadow-2xl">
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#F5C538]/45 bg-[#310603] px-3.5 py-1.5 text-xs font-extrabold text-[#F5C538]">
            <Heart className="w-3.5 h-3.5" />
            <span>Dikelola Ekstrakurikuler SinemaTIK • Official Media Partner AVERSA 44</span>
          </div>
          <h1 className="font-theatrical text-3xl sm:text-4xl lg:text-5xl font-extrabold text-[#F7D160] leading-tight">
            {publicInfo?.headline || 'Galeri Dokumentasi Resmi AVERSA 44'}
          </h1>
          <p className="text-sm sm:text-base text-[#FFF5D6]/90 leading-relaxed">
            Seluruh arsip foto dan pengelolaan apresiasi donasi pada halaman ini berada di bawah{' '}
            <strong className="text-[#FDF39D]">Ekstrakurikuler SinemaTIK</strong> selaku{' '}
            <strong className="text-[#FDF39D]">Official Media Partner AVERSA 44</strong>. Pastikan foto Anda tersedia di arsip terlebih dahulu sebelum berdonasi, lalu buka akses penuh dan unduhan HD selama {publicInfo?.accessHours || 6} jam melalui WhatsApp.
          </p>

          {/* Transparency & Appreciation Notice: 100% Voluntary for Ekskul SinemaTIK */}
          <div className="rounded-2xl border border-[#A0D9CA]/40 bg-[#18021B]/90 p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#A0D9CA]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Apresiasi Sukarela untuk Pengembangan Ekstrakurikuler SinemaTIK</span>
            </div>
            <p className="text-xs sm:text-[13px] text-[#FFF5D6]/85 leading-relaxed">
              Setiap donasi bersifat <strong className="text-[#FDF39D]">100% sukarela</strong> dan dialokasikan sepenuhnya untuk pengembangan <strong className="text-[#FDF39D]">Ekstrakurikuler SinemaTIK</strong> selaku Official Media Partner AVERSA 44: mulai dari perawatan perlengkapan kamera, biaya server penyimpanan cloud arsip HD, hingga pengembangan karya kreatif siswa pada kegiatan berikutnya.
            </p>
          </div>

          {/* 3-Step Progress Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
            {[
              { num: '1', label: 'Cek Wajah Anda', active: preCheckStage === 'scan' },
              { num: '2', label: 'Konfirmasi Hasil', active: preCheckStage === 'found' || preCheckStage === 'not_found' },
              { num: '3', label: 'Donasi QRIS & Buka 6 Jam', active: donateOpen },
            ].map((st) => (
              <div
                key={st.num}
                className={`rounded-xl border px-3.5 py-2.5 flex items-center gap-2.5 text-xs font-extrabold ${
                  st.active
                    ? 'border-[#F5C538] bg-[#310603] text-[#FDF39D]'
                    : 'border-[#F5C538]/25 bg-[#18021B]/80 text-[#FFF5D6]/75'
                }`}
              >
                <span className="h-6 w-6 rounded-full bg-[#F5C538] text-[#310603] flex items-center justify-center text-[11px] font-black shrink-0">
                  {st.num}
                </span>
                <span>{st.label}</span>
              </div>
            ))}
          </div>

          <div className="inline-flex items-center gap-2 rounded-2xl border border-[#A0D9CA]/40 bg-[#18021B] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#A0D9CA]">
            <ImageIcon className="w-4 h-4" />
            <span>
              {loadingPublic
                ? 'Memuat arsip...'
                : `${publicInfo?.albums.length || 0} Album • ${publicInfo?.totalPhotos || 0} Foto HD (${publicInfo?.indexedPhotos || 0} terindeks wajah)`}
            </span>
          </div>
        </div>
      </div>

      {/* STAGE 1: FACE CHECK FIRST */}
      {preCheckStage === 'scan' && (
        <div className="rounded-3xl border border-[#F5C538]/40 bg-[#250428] p-6 sm:p-8 space-y-5 shadow-xl">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#F5C538]">
              <Sparkles className="w-4 h-4" />
              <span>Langkah 1 • Verifikasi Ketersediaan Foto</span>
            </div>
            <h2 className="font-theatrical text-xl sm:text-2xl font-extrabold text-[#FDF39D]">
              Pastikan Foto Anda Ada di Arsip Sebelum Berdonasi
            </h2>
            <p className="text-xs sm:text-sm text-[#FFF5D6]/85 max-w-2xl">
              Gunakan kamera selfie langsung untuk memindai wajah Anda. Pemindaian berjalan aman di perangkat Anda dan foto selfie tidak disimpan ke server.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={faceBusy}
              onClick={() => {
                setCameraSheetOpen(true);
                void startCamera();
              }}
              className="min-h-[52px] px-6 py-3 rounded-2xl bg-gradient-to-r from-[#E09D17] via-[#F5C538] to-[#F7D160] text-[#310603] text-sm font-extrabold flex items-center justify-center gap-2 shadow-lg hover:brightness-105 disabled:opacity-50"
            >
              <Camera className="w-4 h-4" />
              <span>{faceBusy ? 'Memindai Wajah...' : 'Buka Kamera Selfie'}</span>
            </button>
          </div>

          {!cameraSheetOpen && renderFaceScanFeedback()}

          <div className="pt-2 border-t border-[#F5C538]/20 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => {
                  setSkipConfirmed(false);
                  setSkipSheetOpen(true);
                }}
                className="min-h-[44px] text-xs sm:text-sm font-bold text-[#A0D9CA] underline hover:text-[#FDF39D] text-left"
              >
                Saya hanya mencari dokumentasi umum (tanpa pindai wajah) →
              </button>
              {publicInfo?.whatsappRecoverUrl && (
                <a
                  href={publicInfo.whatsappRecoverUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] inline-flex items-center text-xs sm:text-sm font-bold text-[#F5C538] underline hover:text-[#FDF39D]"
                >
                  Sudah donasi? Ambil ulang link via WhatsApp →
                </a>
              )}
            </div>
            <span className="text-xs text-[#FFF5D6]/70">
              Minimal donasi {formatRupiah(minDonation)} • Akses {publicInfo?.accessHours || 6} jam
            </span>
          </div>
        </div>
      )}

      {/* STAGE 2A: PHOTOS FOUND -> 1 WATERMARKED PREVIEW + BLURRED TEASERS + DONATION CTA */}
      {preCheckStage === 'found' && preCheckResult && (
        <div
          ref={resultAnchorRef}
          className="scroll-mt-24 rounded-3xl border border-[#F5C538] bg-gradient-to-br from-[#250428] to-[#18021B] p-6 sm:p-8 space-y-5 shadow-2xl"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#310603] border border-[#F5C538] px-3 py-1 text-xs font-extrabold text-[#F5C538]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Wajah Terdeteksi di Arsip SinemaTIK</span>
              </div>
              <h2 className="font-theatrical text-2xl sm:text-3xl font-extrabold text-[#F7D160]">
                Ditemukan {preCheckResult.matchedCount} Foto Anda!
              </h2>
              <p className="text-xs sm:text-sm text-[#FFF5D6]/85">
                Pratinjau di bawah sengaja disamarkan hingga donasi terverifikasi. Setelah lunas, seluruh foto HD dan semua album terbuka selama {publicInfo?.accessHours || 6} jam.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setPreCheckStage('scan');
                setFaceStatus('');
              }}
              className="min-h-[44px] px-4 rounded-xl border border-[#F5C538]/40 text-xs font-bold text-[#FDF39D] hover:bg-[#310603]"
            >
              Pindai Ulang Foto Lain
            </button>
          </div>

          {preCheckResult.albums.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {preCheckResult.albums.map((alb) => (
                <span
                  key={alb.albumId}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#A0D9CA]/45 bg-[#140117] px-3 py-1.5 text-xs font-bold text-[#A0D9CA]"
                >
                  <Folder className="w-3.5 h-3.5" />
                  <span>{alb.albumName} • {alb.count} foto</span>
                </span>
              ))}
            </div>
          )}

          {preCheckResult.matches.length > 0 && (
            <div className="space-y-4">
              {(preCheckResult.matches[0].watermarkedProxyUrl || preCheckResult.matches[0].teaserUrl) && (
                <div className="max-w-2xl">
                  <WatermarkedSinematikPreview
                    src={preCheckResult.matches[0].watermarkedProxyUrl || preCheckResult.matches[0].teaserUrl}
                    albumName={preCheckResult.matches[0].albumName}
                    similarityPct={preCheckResult.matches[0].similarityPct}
                  />
                </div>
              )}

              {preCheckResult.matches.length > 1 && (
                <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-6 gap-3">
                  {preCheckResult.matches.slice(1).map((m) => (
                    <div
                      key={m.photoId}
                      className="relative aspect-[4/3] rounded-2xl overflow-hidden border border-[#F5C538]/40 bg-[#140117]"
                    >
                      {m.teaserUrl ? (
                        <img
                          src={m.teaserUrl}
                          alt="Pratinjau foto terkunci"
                          className="w-full h-full object-cover blur-md scale-110 pointer-events-none select-none opacity-80"
                        />
                      ) : (
                        <div className="w-full h-full bg-[#250428]" />
                      )}
                      <div className="absolute inset-0 bg-[#140117]/40 flex flex-col items-center justify-center gap-1 p-2 text-center">
                        <Lock className="w-4 h-4 text-[#F5C538]" />
                        <span className="rounded-full bg-[#310603]/90 border border-[#F5C538]/50 px-2 py-0.5 text-[10px] font-extrabold text-[#FDF39D]">
                          Cocok {m.similarityPct}%
                        </span>
                      </div>
                    </div>
                  ))}
                  {preCheckResult.matchedCount > preCheckResult.matches.length && (
                    <div className="aspect-[4/3] rounded-2xl border border-dashed border-[#F5C538]/45 bg-[#18021B] flex flex-col items-center justify-center p-2 text-center">
                      <span className="text-base font-extrabold text-[#F5C538]">
                        +{preCheckResult.matchedCount - preCheckResult.matches.length}
                      </span>
                      <span className="text-[11px] font-bold text-[#FFF5D6]/80">foto lainnya</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={openDonationSheet}
              className="min-h-[48px] px-6 py-3 rounded-2xl bg-gradient-to-r from-[#E09D17] via-[#F5C538] to-[#F7D160] text-[#310603] text-sm sm:text-base font-extrabold shadow-[0_12px_30px_rgba(245,197,56,0.3)] hover:brightness-105 inline-flex items-center gap-2"
            >
              <Lock className="w-4 h-4" />
              <span>
                Donasi QRIS &amp; Buka {preCheckResult.matchedCount} Foto HD + Semua Album ({publicInfo?.accessHours || 6} Jam)
              </span>
            </button>
          </div>
        </div>
      )}

      {/* STAGE 2B: 0 RESULTS -> OFFICIAL ANTI-DISAPPOINTMENT CONFIRMATION */}
      {preCheckStage === 'not_found' && preCheckResult && (
        <div
          ref={resultAnchorRef}
          className="scroll-mt-24 rounded-3xl border border-[#F5B8CB]/50 bg-[#250428] p-6 sm:p-8 space-y-5 shadow-xl"
        >
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#310603] border border-[#F5B8CB]/50 px-3 py-1 text-xs font-extrabold text-[#F5B8CB]">
              <span>Foto Wajah Anda Belum Ditemukan</span>
            </div>
            <h2 className="font-theatrical text-xl sm:text-2xl font-extrabold text-[#FDF39D]">
              Konfirmasi Sebelum Melanjutkan Donasi
            </h2>
            <p className="text-xs sm:text-sm text-[#FFF5D6]/85 leading-relaxed max-w-3xl">
              Sistem pemindaian wajah belum menemukan foto yang cocok di antara {preCheckResult.indexedPhotos} dari {preCheckResult.totalPhotos} foto yang telah diindeks. Agar Anda tidak kecewa, mohon konfirmasi hal berikut terlebih dahulu.
            </p>
          </div>

          {/* Question 1 */}
          <div className="rounded-2xl border border-[#F5C538]/30 bg-[#18021B] p-4 space-y-3">
            <div className="text-sm font-extrabold text-[#F7D160]">
              1. Apakah Anda merasa sempat diabadikan oleh Tim Dokumentasi SinemaTIK pada rangkaian acara AVERSA 44?
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setFeltPhotographed('yes')}
                className={`min-h-[44px] px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-bold text-left transition-colors ${
                  feltPhotographed === 'yes'
                    ? 'bg-[#F5C538] border-[#F5C538] text-[#310603]'
                    : 'bg-[#140117] border-[#F5C538]/30 text-[#FFF5D6]'
                }`}
              >
                Ya, saya merasa sempat difoto
              </button>
              <button
                type="button"
                onClick={() => setFeltPhotographed('unsure')}
                className={`min-h-[44px] px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-bold text-left transition-colors ${
                  feltPhotographed === 'unsure'
                    ? 'bg-[#F5C538] border-[#F5C538] text-[#310603]'
                    : 'bg-[#140117] border-[#F5C538]/30 text-[#FFF5D6]'
                }`}
              >
                Belum yakin / ingin melihat suasana acara
              </button>
            </div>
          </div>

          {/* 2 Mandatory Confirmation Checkboxes */}
          <div className="rounded-2xl border border-[#F5C538]/30 bg-[#18021B] p-4 space-y-3">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#A0D9CA]">
              2. Konfirmasi Pemahaman (Wajib Dicentang Jika Tetap Lanjut Donasi)
            </div>
            <label className="flex items-start gap-3 min-h-[44px] cursor-pointer text-xs sm:text-sm text-[#FFF5D6]/90">
              <input
                type="checkbox"
                checked={confirmAngleLimit}
                onChange={(e) => setConfirmAngleLimit(e.target.checked)}
                className="mt-1 h-5 w-5 accent-[#F5C538] shrink-0"
              />
              <span>
                Saya memahami bahwa pemindaian wajah otomatis dapat tidak mendeteksi foto apabila wajah tertutup, menghadap samping, berjarak jauh, atau dalam pencahayaan panggung.
              </span>
            </label>
            <label className="flex items-start gap-3 min-h-[44px] cursor-pointer text-xs sm:text-sm text-[#FFF5D6]/90">
              <input
                type="checkbox"
                checked={confirmManualBrowse}
                onChange={(e) => setConfirmManualBrowse(e.target.checked)}
                className="mt-1 h-5 w-5 accent-[#F5C538] shrink-0"
              />
              <span>
                Saya bersedia tetap berdonasi untuk membuka akses penelusuran manual seluruh folder dokumentasi selama {publicInfo?.accessHours || 6} jam, dan memahami donasi bersifat sukarela untuk operasional dokumentasi SinemaTIK.
              </span>
            </label>
          </div>

          {/* 3 Action Buttons */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setPreCheckStage('scan');
                setFaceStatus('');
              }}
              className="min-h-[44px] px-4 rounded-xl bg-[#310603] border border-[#F5C538] text-xs sm:text-sm font-extrabold text-[#FDF39D]"
            >
              Pindai Ulang dengan Foto Lebih Jelas
            </button>

            <button
              type="button"
              disabled={!feltPhotographed || !confirmAngleLimit || !confirmManualBrowse}
              onClick={openDonationSheet}
              className="min-h-[44px] px-5 rounded-xl bg-gradient-to-r from-[#E09D17] to-[#F5C538] text-[#310603] text-xs sm:text-sm font-extrabold disabled:opacity-40"
            >
              Tetap Lanjut Donasi &amp; Telusuri Semua Folder
            </button>

            <button
              type="button"
              onClick={() => {
                setPreCheckStage('scan');
                setPreCheckResult(null);
                setFaceStatus('');
              }}
              className="min-h-[44px] px-4 rounded-xl border border-[#F5C538]/35 text-xs sm:text-sm font-bold text-[#FFF5D6]/85"
            >
              Cek Lagi Nanti
            </button>
          </div>
        </div>
      )}

      {/* Teaser Album Grid */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-theatrical text-xl font-extrabold text-[#FDF39D]">Arsip Folder Dokumentasi</h2>
          <span className="text-xs font-semibold text-[#A0D9CA]">
            Minimal donasi {formatRupiah(minDonation)} • Tautan berlaku {publicInfo?.accessHours || 6} jam
          </span>
        </div>

        {publicInfo && publicInfo.albums.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {publicInfo.albums.map((alb) => (
              <div
                key={alb.id}
                className="rounded-2xl border border-[#F5C538]/30 bg-[#18021B] p-5 text-left space-y-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="h-12 w-12 rounded-2xl bg-[#310603] border border-[#F5C538]/40 flex items-center justify-center text-[#F5C538]">
                    <Folder className="w-6 h-6" />
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#F5C538]/35 bg-[#140117] px-2.5 py-1 text-[11px] font-bold text-[#F5C538]">
                    <Lock className="w-3 h-3" />
                    Terkunci
                  </span>
                </div>
                <div>
                  <div className="text-base font-extrabold text-[#FDF39D]">{alb.name}</div>
                  <p className="text-xs text-[#FFF5D6]/75 mt-1 line-clamp-2">
                    {alb.description || 'Dokumentasi resmi Dies Natalis ke-44 SMAN 1 Gedeg.'}
                  </p>
                </div>
                <div className="pt-2 border-t border-[#F5C538]/15 flex items-center justify-between text-xs font-bold text-[#A0D9CA]">
                  <span>{alb.photoCount} Foto Resolusi Penuh</span>
                  <span className="text-[#F5C538]/85">Cek wajah di atas</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-[#F5C538]/35 bg-[#18021B] p-8 text-center space-y-2">
            <ImageIcon className="w-8 h-8 text-[#F5C538]/60 mx-auto" />
            <div className="text-base font-extrabold text-[#FDF39D]">
              Album foto dokumentasi sedang disiapkan Tim SinemaTIK
            </div>
            <p className="text-xs text-[#FFF5D6]/75 max-w-md mx-auto">
              Segera setelah foto diunggah, Anda dapat memeriksa ketersediaan foto wajah Anda di atas.
            </p>
          </div>
        )}
      </div>

      {/* Pre-Donation Camera Selfie Popup Sheet */}
      <ResponsiveSheet
        open={cameraSheetOpen}
        onClose={() => {
          setCameraSheetOpen(false);
          stopCamera();
        }}
        title="Pindai Wajah Selfie"
        subtitle="Posisikan wajah di dalam oval, lalu tekan tombol pindai. Hasil akan tampil otomatis setelah selesai."
      >
        <div className="space-y-4">
          {renderCameraScannerBox('space-y-3 rounded-2xl border border-[#F5C538]/40 bg-[#140117] p-3')}
          {renderFaceScanFeedback()}
        </div>
      </ResponsiveSheet>

      {/* Bypass Confirmation Sheet (General Documentation Without Face Scan) */}
      <ResponsiveSheet
        open={skipSheetOpen}
        onClose={() => setSkipSheetOpen(false)}
        title="Telusuri Dokumentasi Umum"
        subtitle="Konfirmasi singkat sebelum membuka akses folder tanpa pemindaian wajah."
      >
        <div className="space-y-4">
          <p className="text-xs sm:text-sm text-[#FFF5D6]/90 leading-relaxed">
            Opsi ini cocok untuk guru, orang tua, atau alumni yang ingin melihat suasana acara secara umum. Anda tetap dapat menelusuri seluruh folder dan menggunakan pencarian wajah kapan saja setelah akses 6 jam terbuka.
          </p>
          <label className="flex items-start gap-3 min-h-[44px] cursor-pointer rounded-xl border border-[#F5C538]/30 bg-[#18021B] p-3.5 text-xs sm:text-sm text-[#FDF39D]">
            <input
              type="checkbox"
              checked={skipConfirmed}
              onChange={(e) => setSkipConfirmed(e.target.checked)}
              className="mt-0.5 h-5 w-5 accent-[#F5C538] shrink-0"
            />
            <span>
              Saya memahami akan menelusuri folder dokumentasi secara manual dan bersedia berdonasi sukarela untuk dukungan dokumentasi SinemaTIK.
            </span>
          </label>
          <button
            type="button"
            disabled={!skipConfirmed}
            onClick={() => {
              try {
                sessionStorage.removeItem(PRECHECK_MATCHES_KEY);
              } catch {}
              setSkipSheetOpen(false);
              openDonationSheet();
            }}
            className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-[#E09D17] to-[#F5C538] text-[#310603] text-sm font-extrabold disabled:opacity-40"
          >
            Lanjut ke Donasi QRIS
          </button>
        </div>
      </ResponsiveSheet>

      {/* Donation QRIS ResponsiveSheet */}
      <ResponsiveSheet
        open={donateOpen}
        onClose={() => setDonateOpen(false)}
        title="Buka Akses Galeri Foto (6 Jam)"
        subtitle="Apresiasi sukarela 100% untuk pengembangan Ekstrakurikuler SinemaTIK (Official Media Partner AVERSA 44)."
      >
        {!activeDonation ? (
          <form onSubmit={handleCreateDonation} className="space-y-4">
            <div className="rounded-2xl border border-[#A0D9CA]/35 bg-[#18021B] p-3.5 text-xs text-[#FFF5D6]/90 leading-relaxed space-y-1">
              <div className="font-extrabold text-[#A0D9CA] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Dukungan Pengembangan Ekskul SinemaTIK</span>
              </div>
              <p>
                Donasi ini merupakan apresiasi sukarela yang 100% disalurkan untuk pengembangan Ekstrakurikuler SinemaTIK selaku Official Media Partner AVERSA 44 (perawatan kamera, server penyimpanan foto HD, dan produksi media kreatif siswa).
              </p>
            </div>
            {donateError && (
              <div className="rounded-xl border border-[#F5B8CB]/50 bg-[#7D1B05]/40 p-3 text-xs font-bold text-[#FFF5D6]">
                {donateError}
              </div>
            )}

            <div>
              <label htmlFor="gal-name" className="block text-xs font-bold text-[#F7D160] mb-1.5">
                Nama Lengkap *
              </label>
              <input
                id="gal-name"
                type="text"
                required
                value={donorName}
                onChange={(e) => setDonorName(e.target.value)}
                placeholder="Contoh: Nadia Kusuma"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#140117] border border-[#F5C538]/35 text-sm text-[#FFF5D6]"
              />
            </div>

            <div>
              <label htmlFor="gal-phone" className="block text-xs font-bold text-[#F7D160] mb-1.5">
                Nomor WhatsApp Aktif (Pengiriman Link 6 Jam) *
              </label>
              <input
                id="gal-phone"
                type="tel"
                required
                value={donorPhone}
                onChange={(e) => setDonorPhone(e.target.value)}
                placeholder="081234567890"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#140117] border border-[#F5C538]/35 text-sm text-[#FFF5D6]"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="gal-amount" className="block text-xs font-bold text-[#F7D160]">
                Pilih atau Isi Nominal Donasi (Minimal {formatRupiah(minDonation)})
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {quickNominals.map((nom) => (
                  <button
                    key={nom}
                    type="button"
                    onClick={() => setAmountBase(nom)}
                    className={`min-h-[44px] rounded-xl border text-xs font-extrabold transition-colors ${
                      amountBase === nom
                        ? 'bg-[#F5C538] border-[#F5C538] text-[#310603]'
                        : 'bg-[#18021B] border-[#F5C538]/30 text-[#FDF39D]'
                    }`}
                  >
                    {formatRupiah(nom)}
                  </button>
                ))}
              </div>
              <input
                id="gal-amount"
                type="number"
                min={minDonation}
                max={10000000}
                step={500}
                required
                value={amountBase}
                onChange={(e) => setAmountBase(Number(e.target.value))}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#140117] border border-[#F5C538]/35 text-sm font-bold text-[#F5C538]"
              />
            </div>

            <TurnstileChallenge action="gallery" onToken={setTurnstileToken} resetKey={turnstileReset} />

            <label
              htmlFor="gal-sincere-consent"
              className="flex items-start gap-3 rounded-2xl border border-[#F5C538]/35 bg-[#18021B] p-3.5 cursor-pointer select-none min-h-[44px]"
            >
              <input
                id="gal-sincere-consent"
                type="checkbox"
                checked={sincereConsent}
                onChange={(e) => setSincereConsent(e.target.checked)}
                required
                className="mt-0.5 h-5 w-5 shrink-0 rounded border-[#F5C538]/60 bg-[#140117] accent-[#F5C538]"
              />
              <span className="text-xs text-[#FFF5D6]/90 leading-relaxed">
                Saya menyatakan bersedia berdonasi dengan ikhlas dan sukarela tanpa paksaan dari pihak mana pun untuk pengembangan <strong className="text-[#FDF39D]">Ekstrakurikuler SinemaTIK</strong>. Pernyataan ini berlaku sah sebagai pengganti tanda tangan.
              </span>
            </label>

            {donateError && (
              <div role="alert" className="rounded-xl border border-[#F5B8CB]/50 bg-[#7D1B05]/40 p-3 text-xs font-bold text-[#FFF5D6]">
                {donateError}
              </div>
            )}

            <button
              type="submit"
              disabled={creatingDonation || !sincereConsent}
              className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-[#E09D17] to-[#F5C538] text-[#310603] text-sm font-extrabold disabled:opacity-50"
            >
              {creatingDonation ? 'Membuat Kode QRIS...' : `Lanjut Bayar QRIS (${formatRupiah(amountBase)})`}
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#F5C538]/40 bg-[#18021B] p-4 text-center space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#A0D9CA] font-bold">Kode Donasi: {activeDonation.donation_code}</span>
                <span className="rounded-full bg-[#310603] border border-[#F5C538]/50 px-2.5 py-0.5 font-extrabold text-[#F5C538]">
                  {activeDonation.payment_status}
                </span>
              </div>

              <div>
                <div className="text-xs text-[#FFF5D6]/80">Total Bayar QRIS (Termasuk Kode Unik)</div>
                <div className="text-2xl font-extrabold text-[#F7D160]">{formatRupiah(activeDonation.total_amount)}</div>
              </div>

              {qrisDataUrl && (
                <div className="flex flex-col items-center gap-2.5">
                  <div className="inline-block rounded-2xl bg-[#FFF5D6] p-3 shadow-xl">
                    <img src={qrisDataUrl} alt="QRIS Donasi Galeri" className="w-56 h-56 object-contain" />
                  </div>
                  <a
                    href={qrisDataUrl}
                    download={`QRIS-${activeDonation.donation_code}.png`}
                    className="min-h-[40px] px-4 rounded-xl border border-[#F5C538]/55 bg-[#310603] hover:bg-[#F5C538] hover:text-[#310603] text-xs font-extrabold text-[#FDF39D] inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Simpan / Unduh Gambar QRIS</span>
                  </a>
                </div>
              )}

              <p className="text-xs text-[#FFF5D6]/85">
                {activeDonation.payment_method === 'QBIZ_QRIS'
                  ? 'Pindai QRIS di atas dengan e-wallet atau mobile banking Anda. Halaman ini otomatis terbuka begitu donasi terkonfirmasi.'
                  : 'Pindai QRIS di atas lalu unggah tangkapan layar bukti transfer agar tautan 6 jam segera dikirim ke WhatsApp Anda.'}
              </p>

              {activeDonation.payment_status === 'PENDING' && (
                <div className="pt-2 space-y-2.5">
                  <div className="inline-flex items-center gap-2 rounded-full border border-[#A0D9CA]/40 bg-[#140117] px-3 py-1 text-[11px] font-bold text-[#A0D9CA]">
                    <Clock className="w-3.5 h-3.5" />
                    <span>
                      {checkingDonationStatus
                        ? 'Memeriksa status pembayaran...'
                        : `Pengecekan otomatis dalam ${pollCountdown} detik`}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={checkingDonationStatus}
                    onClick={() => void checkDonationStatusNow(activeDonation.donation_code, true)}
                    className="w-full min-h-[44px] px-4 rounded-xl bg-gradient-to-r from-[#E09D17] to-[#F5C538] text-[#310603] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-4 h-4 ${checkingDonationStatus ? 'animate-spin' : ''}`} />
                    <span>{checkingDonationStatus ? 'Memeriksa Pembayaran...' : 'Cek Status Pembayaran Sekarang'}</span>
                  </button>
                </div>
              )}
            </div>

            {activeDonation.payment_method === 'STATIC_QRIS_FALLBACK' && (
              <div className="rounded-2xl border border-[#A0D9CA]/40 bg-[#18021B] p-4 space-y-2.5">
                <div className="text-xs font-extrabold text-[#A0D9CA]">Unggah Bukti Transfer QRIS</div>
                <label className="min-h-[44px] px-4 rounded-xl bg-[#310603] border border-[#F5C538]/50 text-xs font-bold text-[#FDF39D] flex items-center justify-center gap-2 cursor-pointer">
                  <Upload className="w-4 h-4 text-[#F5C538]" />
                  <span>{uploadingProof ? 'Mengunggah...' : 'Pilih Foto Bukti Transfer'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={uploadingProof}
                    onChange={handleUploadProof}
                    className="sr-only"
                  />
                </label>
                {activeDonation.payment_proof_url && (
                  <p className="text-xs font-bold text-[#A0D9CA]">
                    Bukti diterima! Menunggu verifikasi konfirmasi ke WhatsApp {activeDonation.donor_phone}.
                  </p>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setActiveDonation(null);
                setQrisDataUrl(null);
              }}
              className="w-full min-h-[44px] rounded-xl border border-[#F5C538]/35 text-xs font-bold text-[#FFF5D6] flex items-center justify-center gap-1.5"
            >
              <X className="w-3.5 h-3.5" />
              <span>Ubah Nominal Donasi</span>
            </button>
          </div>
        )}
      </ResponsiveSheet>
    </section>
  );
};
