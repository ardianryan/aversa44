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
  const printedAt = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' });

  const titleCellStyle = {
    fontWeight: 'bold' as const,
    fontSize: 13,
    backgroundColor: '#360538',
    textColor: '#F7D160',
    align: 'left' as const,
    alignVertical: 'center' as const,
    height: 30,
  };

  const subtitleCellStyle = {
    fontSize: 10,
    backgroundColor: '#FFF9EC',
    textColor: '#1A021D',
    align: 'left' as const,
    alignVertical: 'center' as const,
    height: 22,
    bottomBorderColor: '#E09D17',
    bottomBorderStyle: 'thin' as const,
  };

  const headerStyle = {
    fontWeight: 'bold' as const,
    fontSize: 10,
    backgroundColor: '#250428',
    textColor: '#FDF39D',
    align: 'center' as const,
    alignVertical: 'center' as const,
    borderColor: '#E09D17',
    borderStyle: 'thin' as const,
    height: 26,
    wrap: true,
  };

  const mainSheetData: any[][] = [
    [
      {
        type: String,
        value: 'LAPORAN PENDAFTAR PERIKSA MATA GRATIS - AVERSA 44 SMAN 1 GEDEG x NATAMATA OPTIC',
        columnSpan: 10,
        ...titleCellStyle,
      },
      null, null, null, null, null, null, null, null, null,
    ],
    [
      {
        type: String,
        value: `Mitra: Optik Natamata Eyewear Mojokerto | Dicetak: ${printedAt} WIB | Total Pendaftar: ${rows.length} Orang`,
        columnSpan: 10,
        ...subtitleCellStyle,
      },
      null, null, null, null, null, null, null, null, null,
    ],
    [],
    [
      { type: String, value: 'No', ...headerStyle },
      { type: String, value: 'Tanggal Daftar', ...headerStyle },
      { type: String, value: 'Nama Lengkap', ...headerStyle },
      { type: String, value: 'Nomor WhatsApp', ...headerStyle },
      { type: String, value: 'Usia', ...headerStyle },
      { type: String, value: 'Alamat Lengkap', ...headerStyle },
      { type: String, value: 'Status Pekerjaan', ...headerStyle },
      { type: String, value: 'Pakai Kacamata / Softlens', ...headerStyle },
      { type: String, value: 'Pernah Periksa Mata', ...headerStyle },
      { type: String, value: 'Keluhan Mata', ...headerStyle },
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
    const bg = index % 2 === 1 ? '#FAF5FF' : '#FFFFFF';
    const baseCell = {
      fontSize: 10,
      backgroundColor: bg,
      textColor: '#1A021D',
      alignVertical: 'center' as const,
      borderColor: '#D8C8DC',
      borderStyle: 'thin' as const,
    };

    mainSheetData.push([
      { type: Number, value: index + 1, ...baseCell, align: 'center' as const },
      { type: String, value: createdStr, ...baseCell, align: 'left' as const },
      { type: String, value: row.full_name, ...baseCell, fontWeight: 'bold' as const, align: 'left' as const, wrap: true },
      { type: String, value: row.phone, ...baseCell, align: 'left' as const },
      { type: Number, value: Number(row.age), ...baseCell, align: 'center' as const },
      { type: String, value: row.address, ...baseCell, align: 'left' as const, wrap: true },
      { type: String, value: formatOccupationLabel(occKey), ...baseCell, align: 'left' as const },
      { type: String, value: row.uses_glasses ? 'Sudah Memakai' : 'Belum', ...baseCell, align: 'center' as const },
      { type: String, value: row.ever_checked ? 'Sudah Pernah' : 'Belum Pernah', ...baseCell, align: 'center' as const },
      { type: String, value: complaintsText, ...baseCell, align: 'left' as const, wrap: true },
    ]);
  });

  const summaryRows = [
    { label: 'Total Pendaftar', count: rows.length, bold: true },
    { label: 'Pelajar SMAN 1 Gedeg', count: occupationCounts.PELAJAR_SMANSAGE, bold: false },
    { label: 'Guru', count: occupationCounts.GURU, bold: false },
    { label: 'Tenaga Kependidikan', count: occupationCounts.TENAGA_KEPENDIDIKAN, bold: false },
    { label: 'Warga Sekitar', count: occupationCounts.WARGA_SEKITAR, bold: false },
    { label: 'Lainnya', count: occupationCounts.LAINNYA, bold: false },
    { label: 'Sudah Memakai Kacamata / Softlens', count: usesGlassesCount, bold: false },
    { label: 'Sudah Pernah Periksa Mata Sebelumnya', count: everCheckedCount, bold: false },
  ];

  const summarySheetData: any[][] = [
    [
      {
        type: String,
        value: 'RINGKASAN PERIKSA MATA GRATIS - AVERSA 44 x NATAMATA OPTIC',
        columnSpan: 2,
        ...titleCellStyle,
      },
      null,
    ],
    [
      {
        type: String,
        value: `Dicetak: ${printedAt} WIB`,
        columnSpan: 2,
        ...subtitleCellStyle,
      },
      null,
    ],
    [],
    [
      { type: String, value: 'Kategori Data', ...headerStyle, align: 'left' as const },
      { type: String, value: 'Jumlah (Orang)', ...headerStyle },
    ],
    ...summaryRows.map((item, idx) => {
      const bg = item.bold ? '#FFF9EC' : idx % 2 === 1 ? '#FAF5FF' : '#FFFFFF';
      const cellBase = {
        fontSize: 10,
        backgroundColor: bg,
        textColor: '#1A021D',
        fontWeight: item.bold ? ('bold' as const) : undefined,
        alignVertical: 'center' as const,
        borderColor: '#D8C8DC',
        borderStyle: 'thin' as const,
        height: 22,
      };
      return [
        { type: String, value: item.label, ...cellBase, align: 'left' as const },
        { type: Number, value: item.count, ...cellBase, align: 'center' as const },
      ];
    }),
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
        { width: 38 },
        { width: 24 },
        { width: 24 },
        { width: 22 },
        { width: 38 },
      ],
    },
    {
      sheet: 'Ringkasan',
      data: summarySheetData,
      columns: [{ width: 42 }, { width: 18 }],
    },
  ]).toBuffer();
}
