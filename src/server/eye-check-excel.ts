import writeXlsxFile from 'write-excel-file/node';

export interface EyeCheckRegistrationRow {
  id: number;
  full_name: string;
  phone: string;
  age: number;
  address: string;
  occupation_status: string;
  uses_glasses: boolean;
  ever_checked: boolean;
  eye_complaints_json: string[] | string;
  created_at: string | Date;
}

const OCCUPATION_LABELS: Record<string, string> = {
  PELAJAR_SMANSAGE: 'Pelajar SMAN 1 Gedeg',
  GURU: 'Guru',
  TENAGA_KEPENDIDIKAN: 'Tenaga Kependidikan',
  WARGA_SEKITAR: 'Warga Sekitar',
  LAINNYA: 'Lainnya',
};

export function formatOccupationLabel(code: string): string {
  return OCCUPATION_LABELS[code] || code;
}

export async function buildEyeCheckWorkbookBuffer(rows: EyeCheckRegistrationRow[]): Promise<Buffer> {
  const headerStyle = {
    fontWeight: 'bold' as const,
    backgroundColor: '#360538',
    color: '#F7D160',
  };

  const mainSheetData: any[][] = [
    [
      { value: 'No', ...headerStyle },
      { value: 'Tanggal Daftar', ...headerStyle },
      { value: 'Nama Lengkap', ...headerStyle },
      { value: 'Nomor WhatsApp', ...headerStyle },
      { value: 'Usia', ...headerStyle },
      { value: 'Alamat', ...headerStyle },
      { value: 'Status Pekerjaan', ...headerStyle },
      { value: 'Memakai Kacamata/Softlens', ...headerStyle },
      { value: 'Pernah Periksa Mata', ...headerStyle },
      { value: 'Keluhan Mata', ...headerStyle },
    ],
  ];

  const occupationCounts: Record<string, number> = {
    PELAJAR_SMANSAGE: 0,
    GURU: 0,
    TENAGA_KEPENDIDIKAN: 0,
    WARGA_SEKITAR: 0,
    LAINNYA: 0,
  };
  let usesGlassesCount = 0;
  let everCheckedCount = 0;

  rows.forEach((row, index) => {
    const occKey = row.occupation_status || 'LAINNYA';
    occupationCounts[occKey] = (occupationCounts[occKey] || 0) + 1;
    if (row.uses_glasses) usesGlassesCount += 1;
    if (row.ever_checked) everCheckedCount += 1;

    const complaintsRaw = Array.isArray(row.eye_complaints_json)
      ? row.eye_complaints_json
      : typeof row.eye_complaints_json === 'string'
        ? (() => {
            try {
              const parsed = JSON.parse(row.eye_complaints_json);
              return Array.isArray(parsed) ? parsed : [];
            } catch {
              return [];
            }
          })()
        : [];
    const complaintsText = complaintsRaw.length > 0 ? complaintsRaw.join(', ') : 'Tidak ada keluhan';
    const createdStr = new Date(row.created_at).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' });

    mainSheetData.push([
      { type: Number, value: index + 1 },
      { type: String, value: createdStr },
      { type: String, value: row.full_name },
      { type: String, value: row.phone },
      { type: Number, value: Number(row.age) },
      { type: String, value: row.address },
      { type: String, value: formatOccupationLabel(occKey) },
      { type: String, value: row.uses_glasses ? 'Ya' : 'Belum' },
      { type: String, value: row.ever_checked ? 'Sudah Pernah' : 'Belum Pernah' },
      { type: String, value: complaintsText },
    ]);
  });

  const summarySheetData: any[][] = [
    [{ value: 'Laporan Periksa Mata Gratis - AVERSA 44 x Natamata Optic', fontWeight: 'bold' as const }],
    [{ value: 'Kategori', ...headerStyle }, { value: 'Jumlah', ...headerStyle }],
    [{ type: String, value: 'Total Pendaftar' }, { type: Number, value: rows.length }],
    [{ type: String, value: 'Pelajar SMAN 1 Gedeg' }, { type: Number, value: occupationCounts.PELAJAR_SMANSAGE }],
    [{ type: String, value: 'Guru' }, { type: Number, value: occupationCounts.GURU }],
    [{ type: String, value: 'Tenaga Kependidikan' }, { type: Number, value: occupationCounts.TENAGA_KEPENDIDIKAN }],
    [{ type: String, value: 'Warga Sekitar' }, { type: Number, value: occupationCounts.WARGA_SEKITAR }],
    [{ type: String, value: 'Lainnya' }, { type: Number, value: occupationCounts.LAINNYA }],
    [{ type: String, value: 'Sudah Memakai Kacamata/Softlens' }, { type: Number, value: usesGlassesCount }],
    [{ type: String, value: 'Sudah Pernah Periksa Sebelumnya' }, { type: Number, value: everCheckedCount }],
  ];

  return await writeXlsxFile([
    {
      sheet: 'Pendaftar Periksa Mata',
      data: mainSheetData,
      columns: [
        { width: 6 },
        { width: 22 },
        { width: 28 },
        { width: 18 },
        { width: 8 },
        { width: 34 },
        { width: 24 },
        { width: 24 },
        { width: 22 },
        { width: 36 },
      ],
    },
    {
      sheet: 'Ringkasan',
      data: summarySheetData,
      columns: [{ width: 36 }, { width: 16 }],
    },
  ]).toBuffer();
}
