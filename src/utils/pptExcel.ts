import type ExcelJSType from 'exceljs';
import { KategoriCounts, PptRecord } from '../types/anteng';
import {
  KATEGORI_LIST,
  LIST_LB,
  emptyKategoriCounts,
  timestampSekarang,
  tglHariIni,
} from './anteng';

export type PptExcelMode = 'template' | 'data';

const toInt = (v: unknown): number => Math.max(0, parseInt(String(v ?? ''), 10) || 0);

function normalizeCounts(src: unknown): KategoriCounts {
  const out = emptyKategoriCounts();
  const s = (src || {}) as Record<string, unknown>;
  for (const k of KATEGORI_LIST) {
    out[k.key] = toInt(s[k.key]);
  }
  return out;
}

function sumCounts(c: KategoriCounts): number {
  return KATEGORI_LIST.reduce((acc, k) => acc + (c[k.key] || 0), 0);
}

function sumRupiah(c: KategoriCounts): number {
  return KATEGORI_LIST.reduce((acc, k) => acc + (c[k.key] || 0) * k.tarif, 0);
}

function styleHeaderRow(
  row: ExcelJSType.Row,
  fillHex: string,
  textHex = 'FFFFFFFF'
) {
  row.height = 28;
  row.eachCell((cell) => {
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: textHex } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: fillHex },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'medium', color: { argb: 'FF334155' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
  });
}

function applyDataBorders(row: ExcelJSType.Row, zebra = false) {
  row.height = 20;
  row.eachCell({ includeEmpty: true }, (cell) => {
    cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF0F172A' } };
    if (zebra) {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFF8FAFC' },
      };
    }
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    };
  });
}

export async function createPptDatabaseWorkbook(
  records: PptRecord[],
  options?: {
    mode?: PptExcelMode;
    tanggalLabel?: string;
    petugasNama?: string;
    halteId?: string;
    halteNama?: string;
  }
): Promise<ExcelJSType.Workbook> {
  const excelModule = await import('exceljs');
  const ExcelJS = (excelModule.default || excelModule) as typeof ExcelJSType;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'TEMAN ANTENG - Modul PPT';
  wb.created = new Date();

  const mode: PptExcelMode = options?.mode || (records.length > 0 ? 'data' : 'template');
  const todayStr = options?.tanggalLabel || tglHariIni();
  const nowTs = timestampSekarang();

  const sampleRecords: PptRecord[] =
    mode === 'template' && records.length === 0
      ? [
          {
            idTransaksi: 'PPT_CONTOH_001',
            idDetail: 'PPTD_CONTOH_001',
            tanggal: todayStr,
            koridor: 'KOR01',
            noLambung: 'LB01',
            rit: 'R01',
            idPerjalanan: `KOR01-LB01R01${todayStr.split('-').join('')}`,
            shift: 'SHIFT 1',
            jamTiba: '06:15',
            idHalte: options?.halteId || 'HT01',
            namaHalte: options?.halteNama || 'Halte Bukateja',
            tunai: { umum: 4, buruh: 1, pelajar: 2, lansia: 0, disabilitas: 0, veteran: 0 },
            qris: { umum: 2, buruh: 0, pelajar: 1, lansia: 0, disabilitas: 0, veteran: 0 },
            tapping: { umum: 1, buruh: 1, pelajar: 0, lansia: 0, disabilitas: 0, veteran: 0 },
            siAnteng: { umum: 1, buruh: 0, pelajar: 0, lansia: 0, disabilitas: 0, veteran: 0 },
            nonTunai: { umum: 4, buruh: 1, pelajar: 1, lansia: 0, disabilitas: 0, veteran: 0 },
            totalTunai: 7,
            totalQris: 3,
            totalTapping: 2,
            totalSiAnteng: 1,
            totalNonTunai: 6,
            totalPenumpang: 13,
            keterangan: 'BARIS CONTOH FORMAT DATABASE (HAPUS SEBELUM PAKAI)',
            petugas: options?.petugasNama || 'PPT Halte 01',
            idPramudi: 'PM01',
            namaPramudi: 'Contoh Pramudi',
            status: 'TERVALIDASI',
            waktuKirim: '06:15',
            statusPerjalanan: 'NORMAL',
            idPerjalananAsal: '',
            titikGanti: '',
            halteTitikGanti: '',
          },
        ]
      : records;

  // =========================================================================
  // SHEET 1: DATA_PPT (Tabel Rekap Transaksi Validasi PPT per Shift)
  // =========================================================================
  const wsGlobal = wb.addWorksheet('DATA_PPT', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  const globalHeaders = [
    'ID_PPT_TRANSAKSI',
    'TANGGAL',
    'SHIFT',
    'ID_PPT',
    'ID_LOKASI',
    'NAMA_HALTE',
    'KORIDOR',
    'TOTAL_TUNAI',
    'TOTAL_QRIS',
    'TOTAL_TAPPING',
    'TOTAL_SI_ANTENG',
    'TOTAL_NON_TUNAI',
    'TOTAL_PENUMPANG',
    'JUMLAH_ARMADA',
    'TOTAL_PENDAPATAN_RP',
    'STATUS_VALIDASI',
    'CREATED_AT',
    'CREATED_BY',
    'KETERANGAN',
    'UPDATED_AT',
    'UPDATED_BY',
  ];

  const globalWidths = [22, 13, 10, 18, 12, 24, 10, 13, 13, 14, 16, 17, 17, 16, 20, 16, 20, 18, 34, 20, 18];
  wsGlobal.columns = globalHeaders.map((h, i) => ({ header: h, width: globalWidths[i] || 15 }));
  styleHeaderRow(wsGlobal.getRow(1), 'FF0F766E');

  // Kelompokkan berdasarkan (idTransaksi + tanggal + shift)
  const groupMap = new Map<
    string,
    {
      idTransaksi: string;
      tanggal: string;
      shift: string;
      petugas: string;
      idHalte: string;
      namaHalte: string;
      koridor: string;
      totalTunai: number;
      totalQris: number;
      totalTapping: number;
      totalSiAnteng: number;
      totalRp: number;
      armadas: Set<string>;
      status: string;
      waktu: string;
      ket: string;
    }
  >();

  for (const r of sampleRecords) {
    if (!r) continue;
    const key = `${r.idTransaksi || r.idDetail}__${r.tanggal || todayStr}__${r.shift || 'SHIFT 1'}`;
    const tunai = normalizeCounts(r.tunai);
    const qris = normalizeCounts(r.qris);
    const tapping = normalizeCounts(r.tapping);
    const siAnteng = normalizeCounts(r.siAnteng);
    const nonTunai = emptyKategoriCounts();
    for (const k of KATEGORI_LIST) {
      const sub = qris[k.key] + tapping[k.key] + siAnteng[k.key];
      nonTunai[k.key] = sub > 0 ? sub : toInt(r.nonTunai?.[k.key]);
    }
    const rpRow = sumRupiah(tunai) + sumRupiah(nonTunai);

    const existing = groupMap.get(key);
    if (!existing) {
      groupMap.set(key, {
        idTransaksi: r.idTransaksi || `PPT_${Date.now()}`,
        tanggal: r.tanggal || todayStr,
        shift: r.shift || 'SHIFT 1',
        petugas: r.petugas || options?.petugasNama || '-',
        idHalte: r.idHalte || '-',
        namaHalte: r.namaHalte || '-',
        koridor: r.koridor || 'KOR01',
        totalTunai: sumCounts(tunai),
        totalQris: sumCounts(qris),
        totalTapping: sumCounts(tapping),
        totalSiAnteng: sumCounts(siAnteng),
        totalRp: rpRow,
        armadas: new Set(r.noLambung ? [r.noLambung] : []),
        status: r.status || 'TERVALIDASI',
        waktu: r.waktuKirim ? `${r.tanggal || todayStr} ${r.waktuKirim}:00` : nowTs,
        ket: r.keterangan || '-',
      });
    } else {
      existing.totalTunai += sumCounts(tunai);
      existing.totalQris += sumCounts(qris);
      existing.totalTapping += sumCounts(tapping);
      existing.totalSiAnteng += sumCounts(siAnteng);
      existing.totalRp += rpRow;
      if (r.noLambung) existing.armadas.add(r.noLambung);
    }
  }

  let gIdx = 0;
  for (const g of groupMap.values()) {
    const rowNum = gIdx + 2;
    const row = wsGlobal.addRow([
      g.idTransaksi,
      g.tanggal,
      g.shift,
      g.petugas,
      g.idHalte,
      g.namaHalte,
      g.koridor,
      g.totalTunai,
      g.totalQris,
      g.totalTapping,
      g.totalSiAnteng,
      { formula: `I${rowNum}+J${rowNum}+K${rowNum}` },
      { formula: `H${rowNum}+L${rowNum}` },
      g.armadas.size,
      g.totalRp,
      g.status,
      g.waktu,
      g.petugas,
      g.ket,
      g.waktu,
      g.petugas,
    ]);
    applyDataBorders(row, gIdx % 2 === 1);
    for (let c = 8; c <= 14; c++) {
      row.getCell(c).numFmt = '#,##0';
      row.getCell(c).alignment = { horizontal: 'right', vertical: 'middle' };
    }
    row.getCell(15).numFmt = '"Rp "#,##0';
    row.getCell(15).alignment = { horizontal: 'right', vertical: 'middle' };
    gIdx++;
  }

  wsGlobal.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: globalHeaders.length },
  };

  // =========================================================================
  // SHEET 2: DETAIL_PPT (Detail per ID_PERJALANAN & Armada di Halte)
  // =========================================================================
  const wsDetail = wb.addWorksheet('DETAIL_PPT', {
    views: [{ state: 'frozen', xSplit: 5, ySplit: 1 }],
  });

  const detailHeaders = [
    'ID_DETAIL',
    'ID_PPT_TRANSAKSI',
    'TANGGAL',
    'KORIDOR',
    'ID_PERJALANAN',
    'ID_ARMADA',
    'RIT',
    'SHIFT',
    'JAM_TIBA',
    'PRAMUDI',
    'ID_HALTE',
    'NAMA_HALTE',
    'TUNAI_UMUM',
    'TUNAI_BURUH',
    'TUNAI_PELAJAR',
    'TUNAI_LANSIA',
    'TUNAI_DISABILITAS',
    'TUNAI_VETERAN',
    'QRIS_UMUM',
    'QRIS_BURUH',
    'QRIS_PELAJAR',
    'QRIS_LANSIA',
    'QRIS_DISABILITAS',
    'QRIS_VETERAN',
    'TAP_UMUM',
    'TAP_BURUH',
    'TAP_PELAJAR',
    'TAP_LANSIA',
    'TAP_DISABILITAS',
    'TAP_VETERAN',
    'SI_ANTENG_UMUM',
    'SI_ANTENG_BURUH',
    'SI_ANTENG_PELAJAR',
    'SI_ANTENG_LANSIA',
    'SI_ANTENG_DISABILITAS',
    'SI_ANTENG_VETERAN',
    'TOTAL_TUNAI',
    'TOTAL_QRIS',
    'TOTAL_TAPPING',
    'TOTAL_SI_ANTENG',
    'TOTAL_NON_TUNAI',
    'TOTAL_PENUMPANG',
    'PENDAPATAN_TUNAI_RP',
    'PENDAPATAN_NON_TUNAI_RP',
    'TOTAL_PENDAPATAN_RP',
    'STATUS_PERJALANAN',
    'ID_PERJALANAN_ASAL',
    'TITIK_GANTI',
    'HALTE_TITIK_GANTI',
    'STATUS',
    'KETERANGAN',
    'CREATED_AT',
    'CREATED_BY',
    'UPDATED_AT',
    'UPDATED_BY',
  ];

  wsDetail.columns = detailHeaders.map((h, i) => ({
    header: h,
    width: i === 4 ? 26 : i <= 1 ? 20 : i === 9 || i === 11 || i === 50 ? 24 : 14,
  }));

  const hdrDetail = wsDetail.getRow(1);
  hdrDetail.height = 30;
  hdrDetail.eachCell((cell, colNumber) => {
    let fillHex = 'FF0E7490'; // Identitas & Audit (Cyan-700)
    if (colNumber >= 13 && colNumber <= 18) fillHex = 'FF047857'; // Tunai (Emerald-700)
    else if (colNumber >= 19 && colNumber <= 24) fillHex = 'FF1D4ED8'; // QRIS (Blue-700)
    else if (colNumber >= 25 && colNumber <= 30) fillHex = 'FF6D28D9'; // Tapping (Violet-700)
    else if (colNumber >= 31 && colNumber <= 36) fillHex = 'FFB45309'; // SiAnteng (Amber-700)
    else if (colNumber >= 37 && colNumber <= 45) fillHex = 'FF0F172A'; // Total & Pendapatan (Slate-900)
    else if (colNumber >= 46 && colNumber <= 50) fillHex = 'FF475569'; // Status Perjalanan

    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fillHex } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'medium', color: { argb: 'FF0F172A' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
  });

  sampleRecords.forEach((r, idx) => {
    const rowNum = idx + 2;
    const tunai = normalizeCounts(r.tunai);
    const qris = normalizeCounts(r.qris);
    const tapping = normalizeCounts(r.tapping);
    const siAnteng = normalizeCounts(r.siAnteng);
    const ts = r.waktuKirim ? `${r.tanggal || todayStr} ${r.waktuKirim}:00` : nowTs;

    const row = wsDetail.addRow([
      r.idDetail,
      r.idTransaksi,
      r.tanggal || todayStr,
      r.koridor || 'KOR01',
      r.idPerjalanan,
      r.noLambung,
      r.rit,
      r.shift || 'SHIFT 1',
      r.jamTiba || r.waktuKirim || '',
      r.namaPramudi || r.idPramudi || '-',
      r.idHalte,
      r.namaHalte,
      tunai.umum,
      tunai.buruh,
      tunai.pelajar,
      tunai.lansia,
      tunai.disabilitas,
      tunai.veteran,
      qris.umum,
      qris.buruh,
      qris.pelajar,
      qris.lansia,
      qris.disabilitas,
      qris.veteran,
      tapping.umum,
      tapping.buruh,
      tapping.pelajar,
      tapping.lansia,
      tapping.disabilitas,
      tapping.veteran,
      siAnteng.umum,
      siAnteng.buruh,
      siAnteng.pelajar,
      siAnteng.lansia,
      siAnteng.disabilitas,
      siAnteng.veteran,
      { formula: `SUM(M${rowNum}:R${rowNum})` }, // AK: TOTAL_TUNAI
      { formula: `SUM(S${rowNum}:X${rowNum})` }, // AL: TOTAL_QRIS
      { formula: `SUM(Y${rowNum}:AD${rowNum})` }, // AM: TOTAL_TAPPING
      { formula: `SUM(AE${rowNum}:AJ${rowNum})` }, // AN: TOTAL_SI_ANTENG
      { formula: `AL${rowNum}+AM${rowNum}+AN${rowNum}` }, // AO: TOTAL_NON_TUNAI
      { formula: `AK${rowNum}+AO${rowNum}` }, // AP: TOTAL_PENUMPANG
      { formula: `M${rowNum}*5000+SUM(N${rowNum}:R${rowNum})*1000` }, // AQ: PENDAPATAN_TUNAI_RP
      {
        formula: `(S${rowNum}+Y${rowNum}+AE${rowNum})*5000+(SUM(T${rowNum}:X${rowNum})+SUM(Z${rowNum}:AD${rowNum})+SUM(AF${rowNum}:AJ${rowNum}))*1000`,
      }, // AR: PENDAPATAN_NON_TUNAI_RP
      { formula: `AQ${rowNum}+AR${rowNum}` }, // AS: TOTAL_PENDAPATAN_RP
      r.statusPerjalanan || 'NORMAL',
      r.idPerjalananAsal || '',
      r.titikGanti || '',
      r.halteTitikGanti || '',
      r.status || 'TERVALIDASI',
      r.keterangan || '-',
      ts,
      r.petugas || options?.petugasNama || '-',
      ts,
      r.petugas || options?.petugasNama || '-',
    ]);

    applyDataBorders(row, idx % 2 === 1);
    for (let c = 13; c <= 42; c++) {
      row.getCell(c).numFmt = '#,##0';
      row.getCell(c).alignment = { horizontal: 'right', vertical: 'middle' };
    }
    for (let c = 43; c <= 45; c++) {
      row.getCell(c).numFmt = '"Rp "#,##0';
      row.getCell(c).alignment = { horizontal: 'right', vertical: 'middle' };
    }
  });

  wsDetail.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: detailHeaders.length },
  };

  // =========================================================================
  // SHEET 3: REKAP_PER_ARMADA (Otomatis SUMIF dari DETAIL_PPT)
  // =========================================================================
  const wsArmada = wb.addWorksheet('REKAP_PER_ARMADA', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  const armadaHeaders = [
    'ID_ARMADA',
    'JUMLAH_TRANSAKSI',
    'TOTAL_TUNAI',
    'TOTAL_QRIS',
    'TOTAL_TAPPING',
    'TOTAL_SI_ANTENG',
    'TOTAL_NON_TUNAI',
    'TOTAL_PENUMPANG',
    'TOTAL_PENDAPATAN_RP',
  ];

  wsArmada.columns = [
    { header: armadaHeaders[0], width: 14 },
    { header: armadaHeaders[1], width: 19 },
    { header: armadaHeaders[2], width: 15 },
    { header: armadaHeaders[3], width: 15 },
    { header: armadaHeaders[4], width: 15 },
    { header: armadaHeaders[5], width: 17 },
    { header: armadaHeaders[6], width: 18 },
    { header: armadaHeaders[7], width: 19 },
    { header: armadaHeaders[8], width: 22 },
  ];
  styleHeaderRow(wsArmada.getRow(1), 'FF1E3A8A');

  LIST_LB.forEach((armada, idx) => {
    const rNum = idx + 2;
    const row = wsArmada.addRow([
      armada,
      { formula: `COUNTIF(DETAIL_PPT!$F:$F,A${rNum})` },
      { formula: `SUMIF(DETAIL_PPT!$F:$F,A${rNum},DETAIL_PPT!$AK:$AK)` },
      { formula: `SUMIF(DETAIL_PPT!$F:$F,A${rNum},DETAIL_PPT!$AL:$AL)` },
      { formula: `SUMIF(DETAIL_PPT!$F:$F,A${rNum},DETAIL_PPT!$AM:$AM)` },
      { formula: `SUMIF(DETAIL_PPT!$F:$F,A${rNum},DETAIL_PPT!$AN:$AN)` },
      { formula: `SUMIF(DETAIL_PPT!$F:$F,A${rNum},DETAIL_PPT!$AO:$AO)` },
      { formula: `SUMIF(DETAIL_PPT!$F:$F,A${rNum},DETAIL_PPT!$AP:$AP)` },
      { formula: `SUMIF(DETAIL_PPT!$F:$F,A${rNum},DETAIL_PPT!$AS:$AS)` },
    ]);
    applyDataBorders(row, idx % 2 === 1);
    row.getCell(1).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    row.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };
    for (let c = 2; c <= 8; c++) {
      row.getCell(c).numFmt = '#,##0';
      row.getCell(c).alignment = { horizontal: 'right', vertical: 'middle' };
    }
    row.getCell(9).numFmt = '"Rp "#,##0';
    row.getCell(9).alignment = { horizontal: 'right', vertical: 'middle' };
  });

  const lastArmRow = LIST_LB.length + 1;
  const totalRow = wsArmada.addRow([
    'GRAND TOTAL',
    { formula: `SUM(B2:B${lastArmRow})` },
    { formula: `SUM(C2:C${lastArmRow})` },
    { formula: `SUM(D2:D${lastArmRow})` },
    { formula: `SUM(E2:E${lastArmRow})` },
    { formula: `SUM(F2:F${lastArmRow})` },
    { formula: `SUM(G2:G${lastArmRow})` },
    { formula: `SUM(H2:H${lastArmRow})` },
    { formula: `SUM(I2:I${lastArmRow})` },
  ]);
  totalRow.height = 24;
  totalRow.eachCell((cell, colNumber) => {
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } };
    cell.border = {
      top: { style: 'medium', color: { argb: 'FF059669' } },
      bottom: { style: 'double', color: { argb: 'FF059669' } },
      left: { style: 'thin', color: { argb: 'FFA7F3D0' } },
      right: { style: 'thin', color: { argb: 'FFA7F3D0' } },
    };
    if (colNumber >= 2 && colNumber <= 8) {
      cell.numFmt = '#,##0';
      cell.alignment = { horizontal: 'right', vertical: 'middle' };
    } else if (colNumber === 9) {
      cell.numFmt = '"Rp "#,##0';
      cell.alignment = { horizontal: 'right', vertical: 'middle' };
    } else {
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    }
  });

  // =========================================================================
  // SHEET 4: STRUKTUR_DATABASE (Kamus Data & Panduan Integrasi Google Sheets)
  // =========================================================================
  const wsDoc = wb.addWorksheet('STRUKTUR_DATABASE', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  wsDoc.columns = [
    { header: 'NAMA_SHEET / TABEL', width: 24 },
    { header: 'NAMA_KOLOM', width: 26 },
    { header: 'TIPE_DATA', width: 16 },
    { header: 'KEY / RELASI', width: 22 },
    { header: 'KETERANGAN / ATURAN VALIDASI', width: 58 },
  ];
  styleHeaderRow(wsDoc.getRow(1), 'FF334155');

  const schemaRows: [string, string, string, string, string][] = [
    ['DATA_PPT', 'ID_PPT_TRANSAKSI', 'VARCHAR(40)', 'PRIMARY KEY', 'ID unik validasi 1 shift PPT (format: PPT_<timestamp>)'],
    ['DATA_PPT', 'TANGGAL', 'DATE (YYYY-MM-DD)', 'INDEX', 'Tanggal operasional penjualan tiket halte'],
    ['DATA_PPT', 'SHIFT', 'ENUM', 'REQUIRED', 'SHIFT 1 atau SHIFT 2'],
    ['DATA_PPT', 'ID_PPT', 'VARCHAR(80)', 'REQUIRED', 'Nama / ID Petugas Penjual Tiket (berdiri sendiri di halte)'],
    ['DATA_PPT', 'ID_LOKASI', 'VARCHAR(16)', 'FK -> MASTER_HALTE', 'ID halte tempat PPT bertugas (mis. HT01)'],
    ['DATA_PPT', 'NAMA_HALTE', 'VARCHAR(80)', 'REQUIRED', 'Nama halte sesuai MASTER_HALTE'],
    ['DATA_PPT', 'KORIDOR', 'VARCHAR(16)', 'REQUIRED', 'Kode koridor layanan (mis. KOR01)'],
    ['DATA_PPT', 'TOTAL_TUNAI', 'INTEGER', '>= 0', 'Total penumpang tunai selama validasi transaksi'],
    ['DATA_PPT', 'TOTAL_QRIS', 'INTEGER', '>= 0', 'Total penumpang non-tunai metode QRIS'],
    ['DATA_PPT', 'TOTAL_TAPPING', 'INTEGER', '>= 0', 'Total penumpang non-tunai metode Tapping (KUE)'],
    ['DATA_PPT', 'TOTAL_SI_ANTENG', 'INTEGER', '>= 0', 'Total penumpang non-tunai metode SiAnteng'],
    ['DATA_PPT', 'TOTAL_NON_TUNAI', 'INTEGER', 'FORMULA', 'TOTAL_QRIS + TOTAL_TAPPING + TOTAL_SI_ANTENG'],
    ['DATA_PPT', 'TOTAL_PENUMPANG', 'INTEGER', 'FORMULA', 'TOTAL_TUNAI + TOTAL_NON_TUNAI (akumulasi 1 shift)'],
    ['DATA_PPT', 'JUMLAH_ARMADA', 'INTEGER', '>= 0', 'Jumlah armada unik yang dilayani dalam 1 transaksi validasi'],
    ['DATA_PPT', 'TOTAL_PENDAPATAN_RP', 'CURRENCY (IDR)', '>= 0', 'Total nilai tiket (Umum Rp 5.000; lainnya Rp 1.000)'],
    ['DATA_PPT', 'STATUS_VALIDASI', 'ENUM', 'REQUIRED', 'TERVALIDASI | SEMENTARA | GAGAL_KIRIM'],
    ['DATA_PPT', 'CREATED_AT / UPDATED_AT', 'TIMESTAMP', 'AUDIT', 'Format YYYY-MM-DD HH:mm:ss'],
    ['DETAIL_PPT (DETAIL_PPT_YYYYMMDD)', 'ID_DETAIL', 'VARCHAR(40)', 'PRIMARY KEY', 'ID unik per transaksi halte & ID_PERJALANAN (PPTD_<ts>)'],
    ['DETAIL_PPT (DETAIL_PPT_YYYYMMDD)', 'ID_PPT_TRANSAKSI', 'VARCHAR(40)', 'FK -> DATA_PPT', 'Relasi induk ke tabel rekap DATA_PPT'],
    ['DETAIL_PPT (DETAIL_PPT_YYYYMMDD)', 'ID_PERJALANAN', 'VARCHAR(40)', 'UNIQUE PER PPT', 'Kode perjalanan armada yang dilayani (mis. KOR01-LB01R0120261203)'],
    ['DETAIL_PPT (DETAIL_PPT_YYYYMMDD)', 'ID_ARMADA', 'VARCHAR(16)', 'REQUIRED', 'No. Lambung armada (LB01-LB14 atau LBC01)'],
    ['DETAIL_PPT (DETAIL_PPT_YYYYMMDD)', 'RIT & SHIFT & JAM_TIBA', 'VARCHAR / TIME', 'REQUIRED', 'Rit (R01-R08), Shift, dan Jam tiba armada di halte (HH:mm)'],
    ['DETAIL_PPT (DETAIL_PPT_YYYYMMDD)', 'PRAMUDI', 'VARCHAR(80)', 'LOOKUP', 'Otomatis diambil dari DB_OPERASIONAL -> MASTER_PRAMUDI'],
    ['DETAIL_PPT (DETAIL_PPT_YYYYMMDD)', 'TUNAI_[KATEGORI]', 'INTEGER (6 kolom)', '>= 0', 'Kategori: UMUM, BURUH, PELAJAR, LANSIA, DISABILITAS, VETERAN'],
    ['DETAIL_PPT (DETAIL_PPT_YYYYMMDD)', 'QRIS_[KATEGORI]', 'INTEGER (6 kolom)', '>= 0', 'Rincian non-tunai QRIS untuk 6 kategori penumpang'],
    ['DETAIL_PPT (DETAIL_PPT_YYYYMMDD)', 'TAP_[KATEGORI]', 'INTEGER (6 kolom)', '>= 0', 'Rincian non-tunai Tapping untuk 6 kategori penumpang'],
    ['DETAIL_PPT (DETAIL_PPT_YYYYMMDD)', 'SI_ANTENG_[KATEGORI]', 'INTEGER (6 kolom)', '>= 0', 'Rincian non-tunai SiAnteng untuk 6 kategori penumpang'],
    ['DETAIL_PPT (DETAIL_PPT_YYYYMMDD)', 'TOTAL_* & PENDAPATAN_*', 'INTEGER / IDR', 'FORMULA EXCEL', 'Dihitung otomatis via rumus SUM & tarif kategori (5000 / 1000)'],
    ['DETAIL_PPT (DETAIL_PPT_YYYYMMDD)', 'STATUS_PERJALANAN & CADANGAN', 'VARCHAR', 'OPSIONAL', 'NORMAL | PENGGANTI | LANJUTAN_SETELAH_PERBAIKAN (+ bus asal & titik ganti)'],
    ['REKAP_PER_ARMADA', 'ID_ARMADA .. TOTAL_PENDAPATAN_RP', 'SUMMARY VIEW', 'FORMULA SUMIF', 'Rekap otomatis per armada LB01-LBC01 untuk Riwayat Transaksi Per Armada'],
  ];

  schemaRows.forEach((sr, idx) => {
    const row = wsDoc.addRow(sr);
    applyDataBorders(row, idx % 2 === 1);
    row.getCell(1).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F766E' } };
    row.getCell(2).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
  });

  return wb;
}

export async function downloadPptExcelFile(
  records: PptRecord[],
  options: {
    mode: PptExcelMode;
    tanggalLabel?: string;
    petugasNama?: string;
    halteId?: string;
    halteNama?: string;
  }
): Promise<string> {
  const wb = await createPptDatabaseWorkbook(records, options);
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const tgl = (options.tanggalLabel || tglHariIni()).replace(/[^0-9-]/g, '');
  const fileName =
    options.mode === 'template'
      ? 'Format_Database_PPT.xlsx'
      : `Database_Input_PPT_${tgl}.xlsx`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
  return fileName;
}
