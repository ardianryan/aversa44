import React, { useState } from 'react';
import { TurnstileChallenge } from './ui/TurnstileChallenge.tsx';

type OccupationStatus =
  | 'PELAJAR_SMANSAGE'
  | 'GURU'
  | 'TENAGA_KEPENDIDIKAN'
  | 'WARGA_SEKITAR'
  | 'LAINNYA';

const OCCUPATION_OPTIONS: Array<{ value: OccupationStatus; label: string }> = [
  { value: 'PELAJAR_SMANSAGE', label: 'Pelajar SMAN 1 Gedeg' },
  { value: 'GURU', label: 'Guru' },
  { value: 'TENAGA_KEPENDIDIKAN', label: 'Tenaga Kependidikan' },
  { value: 'WARGA_SEKITAR', label: 'Warga Sekitar' },
  { value: 'LAINNYA', label: 'Lainnya' },
];

const COMPLAINT_OPTIONS = [
  'Buram jarak jauh',
  'Buram jarak dekat',
  'Silau atau mata cepat lelah',
  'Sering pusing saat membaca',
  'Tidak ada keluhan',
];

interface EyeCheckSectionProps {
  onNavigateMerch?: () => void;
}

export const EyeCheckSection: React.FC<EyeCheckSectionProps> = ({ onNavigateMerch }) => {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [age, setAge] = useState('');
  const [address, setAddress] = useState('');
  const [occupationStatus, setOccupationStatus] = useState<OccupationStatus>('PELAJAR_SMANSAGE');
  const [usesGlasses, setUsesGlasses] = useState<boolean | null>(null);
  const [everChecked, setEverChecked] = useState<boolean | null>(null);
  const [eyeComplaints, setEyeComplaints] = useState<string[]>([]);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [quotaStatus, setQuotaStatus] = useState<{
    registeredCount: number;
    quotaLimit: number;
    remainingQuota: number;
    isFull: boolean;
  } | null>(null);

  const loadStatus = async () => {
    try {
      const res = await fetch('/api/eye-checks/status');
      const data = await res.json();
      if (res.ok && data.success) {
        setQuotaStatus({
          registeredCount: Number(data.registeredCount || 0),
          quotaLimit: Number(data.quotaLimit || 150),
          remainingQuota: Number(data.remainingQuota ?? 150),
          isFull: Boolean(data.isFull),
        });
      }
    } catch {
      // Non-fatal
    }
  };

  React.useEffect(() => {
    void loadStatus();
  }, []);

  const toggleComplaint = (label: string) => {
    setEyeComplaints((prev) => {
      if (label === 'Tidak ada keluhan') {
        return prev.includes(label) ? [] : [label];
      }
      const withoutNone = prev.filter((item) => item !== 'Tidak ada keluhan');
      return withoutNone.includes(label)
        ? withoutNone.filter((item) => item !== label)
        : [...withoutNone, label];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (usesGlasses === null || everChecked === null) {
      setErrorMsg('Mohon lengkapi seluruh pertanyaan survei kesehatan mata terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/eye-checks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          turnstileToken,
          fullName: fullName.trim(),
          phone: phone.trim(),
          age: Number(age),
          address: address.trim(),
          occupationStatus,
          usesGlasses,
          everChecked,
          eyeComplaints,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Pendaftaran belum dapat diproses. Periksa kembali data Anda.');
        setTurnstileReset((k) => k + 1);
        if (data.code === 'QUOTA_FULL') void loadStatus();
        return;
      }
      setSubmitted(true);
      void loadStatus();
    } catch {
      setErrorMsg('Gagal terhubung ke server. Silakan coba beberapa saat lagi.');
      setTurnstileReset((k) => k + 1);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-labelledby="eye-check-heading"
      className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-20 space-y-8"
    >
      {/* Dual-Brand Hero Header (AVERSA 44 x Natamata Optic) */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#250428] via-[#1A021D] to-[#360538] border border-[#F5C538]/45 p-6 sm:p-10 shadow-2xl space-y-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -bottom-12 w-56 h-56 rounded-full bg-[#0D9488]/15 blur-2xl"
        />

        {/* Dual-Logo Lockup Card (Light Ivory Surface for crisp Navy/Teal Natamata + Gold AVERSA Contrast) */}
        <div className="rounded-2xl bg-[#FFF9EC] border-2 border-[#F5C538] px-5 py-4 sm:px-7 sm:py-5 shadow-lg flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 sm:gap-4">
            <img
              src="/assets/extracted/logo-sman1gedeg.png"
              alt="Logo SMA Negeri 1 Gedeg"
              className="h-10 sm:h-12 w-auto object-contain"
            />
            <img
              src="/assets/png/aversa-logotype-horizontal.png"
              alt="AVERSA 44"
              className="h-8 sm:h-10 w-auto object-contain"
            />
          </div>
          <span className="hidden sm:inline-block h-10 w-px bg-[#0F4C81]/20" aria-hidden="true" />
          <div className="flex items-center gap-3">
            <span className="sm:hidden text-xs font-black text-[#0F4C81]/60">&times;</span>
            <img
              src="/assets/extracted/logo-natamata-optic.png"
              alt="Logo Natamata Optic"
              className="h-9 sm:h-11 w-auto object-contain"
            />
          </div>
        </div>

        <div className="space-y-3 relative">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#0D9488]/20 border border-[#A0D9CA]/50 text-[11px] font-extrabold uppercase tracking-wider text-[#A0D9CA]">
            Daftar &amp; Isi Keluhanmu
          </div>

          <h1
            id="eye-check-heading"
            className="font-ceremonial text-3xl sm:text-4xl lg:text-[42px] font-black text-[#F7D160] leading-tight"
          >
            GRATIS Periksa &amp; Konsultasi Mata
          </h1>
          <p className="text-sm sm:text-base text-[#FFF5D6]/90 max-w-2xl leading-relaxed">
            Periksa Mata Gratis bersama Natamata Optic dalam rangkaian Dies Natalis ke-44 SMA Negeri 1 Gedeg.
          </p>
        </div>

        <div className="rounded-2xl bg-[#18021B]/90 border border-[#A0D9CA]/30 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div>
            <span className="font-extrabold text-[#A0D9CA]">Optik Natamata Eyewear Mojokerto</span>
            <span className="text-[#FFF5D6]/80 block sm:inline sm:ml-2">
              Jl. Mojopahit No. 217, Mergelo, Sentanan, Kec. Magersari, Kota Mojokerto
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {quotaStatus && (
              <span
                className={`px-2.5 py-1 rounded-full font-extrabold text-[11px] border ${
                  quotaStatus.isFull
                    ? 'bg-[#310603] border-[#F5B8CB]/55 text-[#F5B8CB]'
                    : 'bg-[#0D9488]/20 border-[#A0D9CA]/45 text-[#A0D9CA]'
                }`}
              >
                {quotaStatus.isFull
                  ? 'Kuota Penuh'
                  : `Sisa Kuota: ${quotaStatus.remainingQuota} / ${quotaStatus.quotaLimit}`}
              </span>
            )}
            <span className="font-mono font-bold text-[#F5C538]">0851 3333 7676</span>
          </div>
        </div>
      </div>

      {submitted ? (
        <div
          role="status"
          className="rounded-3xl bg-[#250428] border border-[#A0D9CA]/50 p-8 sm:p-10 text-center space-y-4 shadow-2xl"
        >
          <div className="mx-auto w-14 h-14 rounded-full bg-[#A0D9CA]/15 border border-[#A0D9CA]/60 flex items-center justify-center text-[#A0D9CA] text-2xl font-black">
            &#10003;
          </div>
          <h2 className="font-ceremonial text-2xl sm:text-3xl font-black text-[#F7D160]">
            Terima Kasih, Pendaftaran Anda Diterima
          </h2>
          <p className="text-sm sm:text-base text-[#FFF5D6]/90 max-w-xl mx-auto leading-relaxed">
            Data pendaftaran dan keluhan mata Anda telah tercatat untuk layanan Periksa Mata Gratis bersama Natamata Optic. Silakan hadir sesuai jadwal kegiatan AVERSA 44 di SMA Negeri 1 Gedeg.
          </p>

          {onNavigateMerch && (
            <div className="mt-6 pt-6 border-t border-[#F5C538]/25 max-w-xl mx-auto space-y-3 text-left sm:text-center">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#F5C538]">
                Kelengkapan Acara Dies Natalis ke-44
              </div>
              <p className="text-xs sm:text-sm text-[#FFF5D6]/85 leading-relaxed">
                Sambil menunggu jadwal pemeriksaan, Anda dapat melihat koleksi atribut dan cendera mata resmi AVERSA 44 sebagai kenang-kenangan perayaan tahun ini.
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={onNavigateMerch}
                  className="inline-flex items-center justify-center min-h-[46px] px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#E09D17] via-[#F5C538] to-[#F7D160] text-[#310603] font-extrabold text-xs sm:text-sm shadow-lg shadow-[#F5C538]/20 hover:brightness-105 transition-all"
                >
                  Lihat Official Merchandise AVERSA 44 &rarr;
                </button>
              </div>
            </div>
          )}
        </div>
      ) : quotaStatus?.isFull ? (
        <div
          role="status"
          className="rounded-3xl bg-[#250428] border border-[#F5C538]/40 p-8 sm:p-10 text-center space-y-3 shadow-2xl"
        >
          <h2 className="font-ceremonial text-2xl font-black text-[#F7D160]">
            Kuota Pendaftaran Telah Penuh
          </h2>
          <p className="text-sm text-[#FFF5D6]/85 max-w-lg mx-auto leading-relaxed">
            Seluruh {quotaStatus.quotaLimit} kuota Periksa Mata Gratis bersama Natamata Optic telah terisi. Terima kasih atas antusiasme Anda.
          </p>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="rounded-3xl bg-[#250428] border border-[#F5C538]/35 p-6 sm:p-8 space-y-6 shadow-2xl"
        >
          <div className="space-y-1 border-b border-[#F5C538]/20 pb-4">
            <h2 className="text-lg sm:text-xl font-black text-[#FDF39D]">
              Formulir Pendaftaran Pemeriksaan Mata
            </h2>
            <p className="text-xs sm:text-sm text-[#FFF5D6]/80">
              Lengkapi data diri dan survei singkat di bawah ini sebelum mengirim pendaftaran.
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-[#310603] border border-[#F5B8CB] text-xs sm:text-sm font-bold text-[#F5B8CB]"
            >
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="eye-fullname" className="block text-xs sm:text-sm font-bold text-[#F7D160] mb-1.5">
                Nama Lengkap (sesuai KTP/Kartu Pelajar/Kartu Identitas) *
              </label>
              <input
                id="eye-fullname"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Contoh: Nadia Kusuma Wardani"
                className="w-full min-h-[46px] px-4 rounded-xl bg-[#1A021D] border border-[#F5C538]/35 text-sm text-[#FFF5D6] placeholder:text-[#FFF5D6]/40"
              />
            </div>

            <div>
              <label htmlFor="eye-phone" className="block text-xs sm:text-sm font-bold text-[#F7D160] mb-1.5">
                Nomor WhatsApp *
              </label>
              <input
                id="eye-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Contoh: 081234567890"
                className="w-full min-h-[46px] px-4 rounded-xl bg-[#1A021D] border border-[#F5C538]/35 text-sm text-[#FFF5D6] placeholder:text-[#FFF5D6]/40"
              />
            </div>

            <div>
              <label htmlFor="eye-age" className="block text-xs sm:text-sm font-bold text-[#F7D160] mb-1.5">
                Usia (Tahun) *
              </label>
              <input
                id="eye-age"
                type="number"
                min={5}
                max={120}
                required
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="Contoh: 17"
                className="w-full min-h-[46px] px-4 rounded-xl bg-[#1A021D] border border-[#F5C538]/35 text-sm text-[#FFF5D6] placeholder:text-[#FFF5D6]/40"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="eye-address" className="block text-xs sm:text-sm font-bold text-[#F7D160] mb-1.5">
                Alamat Lengkap *
              </label>
              <textarea
                id="eye-address"
                required
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Contoh: Jl. Raya Pendidikan No. 55, Gedeg, Mojokerto"
                className="w-full px-4 py-3 rounded-xl bg-[#1A021D] border border-[#F5C538]/35 text-sm text-[#FFF5D6] placeholder:text-[#FFF5D6]/40"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs sm:text-sm font-bold text-[#F7D160] mb-2">
                Status Pekerjaan *
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {OCCUPATION_OPTIONS.map((opt) => {
                  const active = occupationStatus === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setOccupationStatus(opt.value)}
                      className={`min-h-[46px] px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-bold text-left transition-all ${
                        active
                          ? 'bg-[#310603] border-[#F5C538] text-[#FDF39D]'
                          : 'bg-[#1A021D] border-[#F5C538]/25 text-[#FFF5D6]/85 hover:border-[#F5C538]/60'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Survei Singkat Kesehatan Mata */}
          <div className="rounded-2xl bg-[#1A021D]/85 border border-[#F5C538]/25 p-5 space-y-5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#F7D160]">
              Survei Singkat Kesehatan Mata
            </h3>

            <div className="space-y-2">
              <div className="text-xs sm:text-sm font-bold text-[#FFF5D6]">
                1. Apakah Anda sudah memakai kacamata atau lensa kontak (softlens) saat ini? *
              </div>
              <div className="grid grid-cols-2 gap-2.5 max-w-sm">
                {[
                  { val: true, label: 'Sudah Memakai' },
                  { val: false, label: 'Belum' },
                ].map((opt) => (
                  <button
                    key={String(opt.val)}
                    type="button"
                    aria-pressed={usesGlasses === opt.val}
                    onClick={() => setUsesGlasses(opt.val)}
                    className={`min-h-[44px] px-4 rounded-xl border text-xs sm:text-sm font-bold transition-all ${
                      usesGlasses === opt.val
                        ? 'bg-[#310603] border-[#F5C538] text-[#FDF39D]'
                        : 'bg-[#26042A] border-[#F5C538]/25 text-[#FFF5D6]/85'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs sm:text-sm font-bold text-[#FFF5D6]">
                2. Apakah Anda pernah memeriksakan mata sebelumnya? *
              </div>
              <div className="grid grid-cols-2 gap-2.5 max-w-sm">
                {[
                  { val: true, label: 'Sudah Pernah' },
                  { val: false, label: 'Belum Pernah' },
                ].map((opt) => (
                  <button
                    key={String(opt.val)}
                    type="button"
                    aria-pressed={everChecked === opt.val}
                    onClick={() => setEverChecked(opt.val)}
                    className={`min-h-[44px] px-4 rounded-xl border text-xs sm:text-sm font-bold transition-all ${
                      everChecked === opt.val
                        ? 'bg-[#310603] border-[#F5C538] text-[#FDF39D]'
                        : 'bg-[#26042A] border-[#F5C538]/25 text-[#FFF5D6]/85'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs sm:text-sm font-bold text-[#FFF5D6]">
                3. Keluhan mata yang dirasakan saat ini (boleh pilih lebih dari satu)
              </div>
              <div className="flex flex-wrap gap-2">
                {COMPLAINT_OPTIONS.map((complaint) => {
                  const selected = eyeComplaints.includes(complaint);
                  return (
                    <button
                      key={complaint}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleComplaint(complaint)}
                      className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-bold transition-all ${
                        selected
                          ? 'bg-[#A0D9CA]/15 border-[#A0D9CA] text-[#A0D9CA]'
                          : 'bg-[#26042A] border-[#F5C538]/25 text-[#FFF5D6]/85 hover:border-[#F5C538]/55'
                      }`}
                    >
                      {selected ? '✓ ' : ''}
                      {complaint}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <TurnstileChallenge action="eye_check" onToken={setTurnstileToken} resetKey={turnstileReset} />

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[52px] px-6 py-3 rounded-xl bg-gradient-to-r from-[#E09D17] via-[#F5C538] to-[#F7D160] text-[#310603] font-extrabold text-sm sm:text-base shadow-lg shadow-[#F5C538]/20 disabled:opacity-60"
          >
            {submitting ? 'Mengirim Pendaftaran...' : 'Daftar Periksa Mata Gratis'}
          </button>
        </form>
      )}
    </section>
  );
};
