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

export const EyeCheckSection: React.FC = () => {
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
        return;
      }
      setSubmitted(true);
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
      {/* Hero Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-[#250428] via-[#1A021D] to-[#360538] border border-[#F5C538]/40 p-6 sm:p-10 shadow-2xl space-y-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#310603] border border-[#F5C538]/55 text-[11px] font-extrabold uppercase tracking-wider text-[#F5C538]">
            AVERSA 44 SMAN 1 Gedeg x Natamata Optic
          </span>
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#A0D9CA]/15 border border-[#A0D9CA]/45 text-[11px] font-bold text-[#A0D9CA]">
            Layanan Gratis
          </span>
        </div>

        <div className="space-y-3">
          <h1
            id="eye-check-heading"
            className="font-ceremonial text-2xl sm:text-4xl font-black text-[#F7D160] leading-tight"
          >
            Periksa Mata Gratis bersama Natamata Optic
          </h1>
          <p className="text-sm sm:text-base text-[#FFF5D6]/90 max-w-2xl leading-relaxed">
            Daftarkan diri Anda untuk mengikuti pemeriksaan dan konsultasi kesehatan mata gratis pada rangkaian Dies Natalis ke-44 SMAN 1 Gedeg bersama tim Optik Natamata Eyewear Mojokerto.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <div className="rounded-2xl bg-[#18021B]/90 border border-[#F5C538]/25 p-4 space-y-1">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#F5C538]">Mitra Pelaksana</div>
            <div className="text-sm font-extrabold text-[#FDF39D]">Optik Natamata Eyewear Mojokerto</div>
            <p className="text-xs text-[#FFF5D6]/80">
              Jl. Mojopahit No. 217, Mergelo, Sentanan, Kec. Magersari, Kota Mojokerto
            </p>
          </div>
          <div className="rounded-2xl bg-[#18021B]/90 border border-[#F5C538]/25 p-4 space-y-1">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#F5C538]">Ketentuan Pendaftaran</div>
            <div className="text-sm font-extrabold text-[#FDF39D]">Satu Nomor WhatsApp Satu Kali Daftar</div>
            <p className="text-xs text-[#FFF5D6]/80">
              Isi identitas sesuai kartu identitas resmi agar data pemeriksaan tercatat akurat.
            </p>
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
