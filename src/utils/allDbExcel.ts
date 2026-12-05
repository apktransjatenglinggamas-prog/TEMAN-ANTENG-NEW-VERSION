import type ExcelJSType from 'exceljs';
import {
  KasirRecord,
  KategoriCounts,
  LostFoundData,
  LostItemDisplay,
  PpaRecord,
  PramujasaRecord,
  TimerRecord,
} from '../types/anteng';
import {
  KATEGORI_LIST,
  LIST_LB,
  LIST_POS_PPA,
  emptyKategoriCounts,
  timestampSekarang,
  tglHariIni,
} from './anteng';

export type ExcelExportMode = 'template' | 'data';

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

async function getExcelJS(): Promise<typeof ExcelJSType> {
  const mod = await import('exceljs');
  return (mod.default || mod) as typeof ExcelJSType;
}

function styleHeaderRow(row: ExcelJSType.Row, fillHex: string, textHex = 'FFFFFFFF') {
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

function styleGrandTotalRow(
  row: ExcelJSType.Row,
  firstNumCol: number,
  lastNumCol: number,
  rpCols: number[] = []
) {
  row.height = 24;
  row.eachCell((cell, colNumber) => {
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } };
    cell.border = {
      top: { style: 'medium', color: { argb: 'FF059669' } },
      bottom: { style: 'double', color: { argb: 'FF059669' } },
      left: { style: 'thin', color: { argb: 'FFA7F3D0' } },
      right: { style: 'thin', color: { argb: 'FFA7F3D0' } },
    };
    if (rpCols.includes(colNumber)) {
      cell.numFmt = '"Rp "#,##0';
      cell.alignment = { horizontal: 'right', vertical: 'middle' };
    } else if (colNumber >= firstNumCol && colNumber <= lastNumCol) {
      cell.numFmt = '#,##0';
      cell.alignment = { horizontal: 'right', vertical: 'middle' };
    } else {
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    }
  });
}

function addStrukturSheet(
  wb: ExcelJSType.Workbook,
  rows: [string, string, string, string, string][],
  headerColor = 'FF334155'
) {
  const wsDoc = wb.addWorksheet('STRUKTUR_DATABASE', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });
  wsDoc.columns = [
    { header: 'NAMA_SHEET / TABEL', width: 28 },
    { header: 'NAMA_KOLOM', width: 28 },
    { header: 'TIPE_DATA', width: 18 },
    { header: 'KEY / RELASI', width: 22 },
    { header: 'KETERANGAN / ATURAN VALIDASI', width: 60 },
  ];
  styleHeaderRow(wsDoc.getRow(1), headerColor);

  rows.forEach((sr, idx) => {
    const row = wsDoc.addRow(sr);
    applyDataBorders(row, idx % 2 === 1);
    row.getCell(1).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F766E' } };
    row.getCell(2).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
  });
}

async function saveWorkbookToBrowser(wb: ExcelJSType.Workbook, fileName: string): Promise<string> {
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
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

// ============================================================================
// 1. PRAMUJASA (Format sama dengan PPT: DATA_PRAMUJASA + DETAIL_PRAMUJASA + REKAP_PER_ARMADA + STRUKTUR_DATABASE)
// ============================================================================
export async function createPramujasaDatabaseWorkbook(
  records: PramujasaRecord[],
  options?: { mode?: ExcelExportMode; tanggalLabel?: string; petugasNama?: string }
): Promise<ExcelJSType.Workbook> {
  const ExcelJS = await getExcelJS();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'TEMAN ANTENG - Modul Pramujasa';
  wb.created = new Date();

  const mode: ExcelExportMode = options?.mode || (records.length > 0 ? 'data' : 'template');
  const todayStr = options?.tanggalLabel || tglHariIni();
  const nowTs = timestampSekarang();
  const sampleIdPerjalanan = `KOR01-LB01R01${todayStr.split('-').join('')}`;

  const sourceRecords: PramujasaRecord[] =
    mode === 'template' && records.length === 0
      ? ([
          {
            idTransaksi: 'PJT_CONTOH_001',
            idDetail: 'TJD_CONTOH_001',
            tanggal: todayStr,
            koridor: 'KOR01',
            noLambung: 'LB01',
            rit: 'R01',
            idPerjalanan: sampleIdPerjalanan,
            shift: 'SHIFT 1',
            jamTiba: '06:05',
            idHalte: 'HT01',
            namaHalte: 'Terminal Bukateja',
            tunai: { umum: 2, buruh: 1, pelajar: 1, lansia: 0, disabilitas: 0, veteran: 0 },
            nonTunai: { umum: 1, buruh: 0, pelajar: 1, lansia: 0, disabilitas: 0, veteran: 0 },
            manual: { umum: 1, buruh: 0, pelajar: 0, lansia: 0, disabilitas: 0, veteran: 0 },
            ppt: { umum: 1, buruh: 0, pelajar: 0, lansia: 0, disabilitas: 0, veteran: 0 },
            totalTunai: 4,
            totalNonTunai: 2,
            totalManual: 1,
            totalPPT: 1,
            totalHalte: 7,
            penumpangTurun: 0,
            penumpangTransit: 0,
            penumpangPPT: 1,
            keterangan: 'CONTOH HALTE 1 DARI ID_PERJALANAN YANG SAMA (HAPUS SEBELUM PAKAI)',
            petugas: options?.petugasNama || 'Contoh Pramujasa',
            idPramudi: 'PM01',
            namaPramudi: 'Contoh Pramudi',
            status: 'TERVALIDASI',
            waktuKirim: '06:05',
            statusPerjalanan: 'NORMAL',
            idPerjalananAsal: '',
            titikGanti: '',
            halteTitikGanti: '',
          },
          {
            idTransaksi: 'PJT_CONTOH_001',
            idDetail: 'TJD_CONTOH_002',
            tanggal: todayStr,
            koridor: 'KOR01',
            noLambung: 'LB01',
            rit: 'R01',
            idPerjalanan: sampleIdPerjalanan,
            shift: 'SHIFT 1',
            jamTiba: '06:28',
            idHalte: 'HT12',
            namaHalte: 'Halte Pasar Sokaraja',
            tunai: { umum: 1, buruh: 0, pelajar: 1, lansia: 0, disabilitas: 0, veteran: 0 },
            nonTunai: { umum: 1, buruh: 0, pelajar: 0, lansia: 0, disabilitas: 0, veteran: 0 },
            manual: { umum: 0, buruh: 0, pelajar: 0, lansia: 0, disabilitas: 0, veteran: 0 },
            ppt: { umum: 0, buruh: 0, pelajar: 0, lansia: 0, disabilitas: 0, veteran: 0 },
            totalTunai: 2,
            totalNonTunai: 1,
            totalManual: 0,
            totalPPT: 0,
            totalHalte: 3,
            penumpangTurun: 3,
            penumpangTransit: 0,
            penumpangPPT: 0,
            keterangan: 'CONTOH HALTE 2 DARI ID_PERJALANAN YANG SAMA',
            petugas: options?.petugasNama || 'Contoh Pramujasa',
            idPramudi: 'PM01',
            namaPramudi: 'Contoh Pramudi',
            status: 'TERVALIDASI',
            waktuKirim: '06:28',
            statusPerjalanan: 'NORMAL',
            idPerjalananAsal: '',
            titikGanti: '',
            halteTitikGanti: '',
          },
          {
            idTransaksi: 'PJT_CONTOH_001',
            idDetail: 'TJD_CONTOH_003',
            tanggal: todayStr,
            koridor: 'KOR01',
            noLambung: 'LB01',
            rit: 'R01',
            idPerjalanan: sampleIdPerjalanan,
            shift: 'SHIFT 1',
            jamTiba: '06:55',
            idHalte: 'HT66',
            namaHalte: 'Terminal Bulupitu',
            tunai: { umum: 0, buruh: 0, pelajar: 0, lansia: 0, disabilitas: 0, veteran: 0 },
            nonTunai: { umum: 0, buruh: 0, pelajar: 0, lansia: 0, disabilitas: 0, veteran: 0 },
            manual: { umum: 0, buruh: 0, pelajar: 0, lansia: 0, disabilitas: 0, veteran: 0 },
            ppt: { umum: 0, buruh: 0, pelajar: 0, lansia: 0, disabilitas: 0, veteran: 0 },
            totalTunai: 0,
            totalNonTunai: 0,
            totalManual: 0,
            totalPPT: 0,
            totalHalte: 0,
            penumpangTurun: 8,
            penumpangTransit: 1,
            penumpangPPT: 0,
            keterangan: 'CONTOH HALTE AKHIR DARI ID_PERJALANAN YANG SAMA',
            petugas: options?.petugasNama || 'Contoh Pramujasa',
            idPramudi: 'PM01',
            namaPramudi: 'Contoh Pramudi',
            status: 'TERVALIDASI',
            waktuKirim: '06:55',
            statusPerjalanan: 'NORMAL',
            idPerjalananAsal: '',
            titikGanti: '',
            halteTitikGanti: '',
          },
        ] as unknown as PramujasaRecord[])
      : [...records].sort((a, b) => {
          const byId = String(a?.idPerjalanan || '').localeCompare(String(b?.idPerjalanan || ''));
          if (byId !== 0) return byId;
          return String(a?.jamTiba || a?.waktuKirim || '').localeCompare(
            String(b?.jamTiba || b?.waktuKirim || '')
          );
        });

  // SHEET 1: DATA_PRAMUJASA (1 baris per ID_PERJALANAN, teragregasi otomatis dari DETAIL_PRAMUJASA)
  const wsGlobal = wb.addWorksheet('DATA_PRAMUJASA', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  const globalHeaders = [
    'ID_PRAMUJASA_TRANSAKSI',
    'TANGGAL',
    'KORIDOR',
    'ID_PERJALANAN',
    'ID_ARMADA',
    'RIT',
    'SHIFT',
    'ID_PRAMUJASA',
    'ID_PRAMUDI',
    'PRAMUDI',
    'ID_LOKASI',
    'JAM_TIBA',
    'JUMLAH_HALTE',
    'TOTAL_TUNAI',
    'TOTAL_NON_TUNAI',
    'TOTAL_MANUAL',
    'TOTAL_PNP_NAIK',
    'TOTAL_PNP_PPT',
    'TOTAL_PNP_TURUN',
    'TOTAL_PNP_TRANSIT',
    'TOTAL_PENDAPATAN_RP',
    'STATUS_PERJALANAN',
    'ID_PERJALANAN_ASAL',
    'TITIK_GANTI',
    'HALTE_TITIK_GANTI',
    'STATUS_VALIDASI',
    'CREATED_AT',
    'CREATED_BY',
    'KETERANGAN',
    'UPDATED_AT',
    'UPDATED_BY',
  ];

  wsGlobal.columns = globalHeaders.map((h, i) => ({
    header: h,
    width: i === 3 ? 26 : i === 0 || i === 28 ? 24 : i >= 12 && i <= 20 ? 17 : 15,
  }));
  styleHeaderRow(wsGlobal.getRow(1), 'FF047857');

  const groupMap = new Map<
    string,
    {
      idTransaksi: string;
      tanggal: string;
      koridor: string;
      idPerjalanan: string;
      noLambung: string;
      rit: string;
      shift: string;
      petugas: string;
      idPramudi: string;
      namaPramudi: string;
      idLokasi: string;
      jamTiba: string;
      statusPerjalanan: string;
      idPerjalananAsal: string;
      titikGanti: string;
      halteTitikGanti: string;
      status: string;
      waktu: string;
      ket: string;
    }
  >();

  for (const r of sourceRecords) {
    if (!r) continue;
    const key = r.idPerjalanan || r.idTransaksi || `ROW_${groupMap.size}`;

    const ex = groupMap.get(key);
    if (!ex) {
      groupMap.set(key, {
        idTransaksi: r.idTransaksi || `PJT_${Date.now()}`,
        tanggal: r.tanggal || todayStr,
        koridor: r.koridor || 'KOR01',
        idPerjalanan: r.idPerjalanan,
        noLambung: r.noLambung,
        rit: r.rit,
        shift: r.shift || 'SHIFT 1',
        petugas: r.petugas || options?.petugasNama || '-',
        idPramudi: r.idPramudi || '',
        namaPramudi: r.namaPramudi || '',
        idLokasi: r.idHalte || '-',
        jamTiba: r.jamTiba || r.waktuKirim || '',
        statusPerjalanan: r.statusPerjalanan || 'NORMAL',
        idPerjalananAsal: r.idPerjalananAsal || '',
        titikGanti: r.titikGanti || '',
        halteTitikGanti: r.halteTitikGanti || '',
        status: r.status || 'TERVALIDASI',
        waktu: r.waktuKirim ? `${r.tanggal || todayStr} ${r.waktuKirim}:00` : nowTs,
        ket: r.keterangan || '-',
      });
    } else {
      if (r.status === 'TERVALIDASI' && r.idTransaksi) {
        ex.idTransaksi = r.idTransaksi;
        ex.status = 'TERVALIDASI';
      }
      if (r.idHalte) ex.idLokasi = r.idHalte;
      if (r.jamTiba) ex.jamTiba = r.jamTiba;
      if (r.namaPramudi) ex.namaPramudi = r.namaPramudi;
      if (r.idPramudi) ex.idPramudi = r.idPramudi;
    }
  }

  let gIdx = 0;
  for (const g of groupMap.values()) {
    const rNum = gIdx + 2;
    const row = wsGlobal.addRow([
      g.idTransaksi,
      g.tanggal,
      g.koridor,
      g.idPerjalanan,
      g.noLambung,
      g.rit,
      g.shift,
      g.petugas,
      g.idPramudi,
      g.namaPramudi,
      g.idLokasi,
      g.jamTiba,
      { formula: `COUNTIF(DETAIL_PRAMUJASA!$E:$E,D${rNum})` }, // M: JUMLAH_HALTE
      { formula: `SUMIF(DETAIL_PRAMUJASA!$E:$E,D${rNum},DETAIL_PRAMUJASA!$AK:$AK)` }, // N: TOTAL_TUNAI
      { formula: `SUMIF(DETAIL_PRAMUJASA!$E:$E,D${rNum},DETAIL_PRAMUJASA!$AL:$AL)` }, // O: TOTAL_NON_TUNAI
      { formula: `SUMIF(DETAIL_PRAMUJASA!$E:$E,D${rNum},DETAIL_PRAMUJASA!$AM:$AM)` }, // P: TOTAL_MANUAL
      { formula: `N${rNum}+O${rNum}+P${rNum}` }, // Q: TOTAL_PNP_NAIK
      { formula: `SUMIF(DETAIL_PRAMUJASA!$E:$E,D${rNum},DETAIL_PRAMUJASA!$AN:$AN)` }, // R: TOTAL_PNP_PPT
      { formula: `SUMIF(DETAIL_PRAMUJASA!$E:$E,D${rNum},DETAIL_PRAMUJASA!$AP:$AP)` }, // S: TOTAL_PNP_TURUN
      { formula: `SUMIF(DETAIL_PRAMUJASA!$E:$E,D${rNum},DETAIL_PRAMUJASA!$AQ:$AQ)` }, // T: TOTAL_PNP_TRANSIT
      { formula: `SUMIF(DETAIL_PRAMUJASA!$E:$E,D${rNum},DETAIL_PRAMUJASA!$AU:$AU)` }, // U: TOTAL_PENDAPATAN_RP
      g.statusPerjalanan,
      g.idPerjalananAsal,
      g.titikGanti,
      g.halteTitikGanti,
      g.status,
      g.waktu,
      g.petugas,
      g.ket,
      g.waktu,
      g.petugas,
    ]);
    applyDataBorders(row, gIdx % 2 === 1);
    for (let c = 13; c <= 20; c++) {
      row.getCell(c).numFmt = '#,##0';
      row.getCell(c).alignment = { horizontal: 'right', vertical: 'middle' };
    }
    row.getCell(21).numFmt = '"Rp "#,##0';
    row.getCell(21).alignment = { horizontal: 'right', vertical: 'middle' };
    gIdx++;
  }

  wsGlobal.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: globalHeaders.length },
  };

  // SHEET 2: DETAIL_PRAMUJASA (Transaksi per halte — banyak baris halte untuk 1 ID_PERJALANAN)
  const wsDetail = wb.addWorksheet('DETAIL_PRAMUJASA', {
    views: [{ state: 'frozen', xSplit: 7, ySplit: 1 }],
  });

  const detailHeaders = [
    'ID_DETAIL',
    'ID_PRAMUJASA_TRANSAKSI',
    'TANGGAL',
    'KORIDOR',
    'ID_PERJALANAN',
    'ID_HALTE',
    'NAMA_HALTE',
    'ID_ARMADA',
    'RIT',
    'SHIFT',
    'JAM_TIBA',
    'PRAMUDI',
    'TUNAI_UMUM',
    'TUNAI_BURUH',
    'TUNAI_PELAJAR',
    'TUNAI_LANSIA',
    'TUNAI_DISABILITAS',
    'TUNAI_VETERAN',
    'NONTUNAI_UMUM',
    'NONTUNAI_BURUH',
    'NONTUNAI_PELAJAR',
    'NONTUNAI_LANSIA',
    'NONTUNAI_DISABILITAS',
    'NONTUNAI_VETERAN',
    'MANUAL_UMUM',
    'MANUAL_BURUH',
    'MANUAL_PELAJAR',
    'MANUAL_LANSIA',
    'MANUAL_DISABILITAS',
    'MANUAL_VETERAN',
    'PPT_UMUM',
    'PPT_BURUH',
    'PPT_PELAJAR',
    'PPT_LANSIA',
    'PPT_DISABILITAS',
    'PPT_VETERAN',
    'TOTAL_TUNAI',
    'TOTAL_NON_TUNAI',
    'TOTAL_MANUAL',
    'TOTAL_PPT',
    'TOTAL_NAIK',
    'TOTAL_TURUN',
    'TOTAL_TRANSIT',
    'PENDAPATAN_TUNAI_RP',
    'PENDAPATAN_NON_TUNAI_RP',
    'PENDAPATAN_MANUAL_RP',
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

  wsDetail.columns = detailHeaders.map((_h, i) => ({
    header: detailHeaders[i],
    width: i === 4 ? 26 : i <= 1 ? 20 : i === 6 || i === 11 || i === 52 ? 24 : i === 5 ? 12 : 14,
  }));

  const hdrDetail = wsDetail.getRow(1);
  hdrDetail.height = 30;
  hdrDetail.eachCell((cell, colNumber) => {
    let fillHex = 'FF0E7490';
    if (colNumber === 6 || colNumber === 7) fillHex = 'FF0F766E';
    else if (colNumber >= 13 && colNumber <= 18) fillHex = 'FF047857';
    else if (colNumber >= 19 && colNumber <= 24) fillHex = 'FF1D4ED8';
    else if (colNumber >= 25 && colNumber <= 30) fillHex = 'FFB45309';
    else if (colNumber >= 31 && colNumber <= 36) fillHex = 'FF6D28D9';
    else if (colNumber >= 37 && colNumber <= 47) fillHex = 'FF0F172A';
    else if (colNumber >= 48 && colNumber <= 52) fillHex = 'FF475569';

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

  sourceRecords.forEach((r, idx) => {
    const rNum = idx + 2;
    const recAny = r as unknown as Record<string, unknown>;
    const tunai = normalizeCounts(r.tunai);
    const nonTunai = normalizeCounts(r.nonTunai);
    const manual = normalizeCounts(recAny.manual);
    const ppt = normalizeCounts(recAny.ppt);
    const ts = r.waktuKirim ? `${r.tanggal || todayStr} ${r.waktuKirim}:00` : nowTs;

    const row = wsDetail.addRow([
      r.idDetail,
      r.idTransaksi,
      r.tanggal || todayStr,
      r.koridor || 'KOR01',
      r.idPerjalanan,
      r.idHalte || '-',
      r.namaHalte || '-',
      r.noLambung,
      r.rit,
      r.shift || 'SHIFT 1',
      r.jamTiba || r.waktuKirim || '',
      r.namaPramudi || r.idPramudi || '-',
      tunai.umum,
      tunai.buruh,
      tunai.pelajar,
      tunai.lansia,
      tunai.disabilitas,
      tunai.veteran,
      nonTunai.umum,
      nonTunai.buruh,
      nonTunai.pelajar,
      nonTunai.lansia,
      nonTunai.disabilitas,
      nonTunai.veteran,
      manual.umum,
      manual.buruh,
      manual.pelajar,
      manual.lansia,
      manual.disabilitas,
      manual.veteran,
      ppt.umum,
      ppt.buruh,
      ppt.pelajar,
      ppt.lansia,
      ppt.disabilitas,
      ppt.veteran,
      { formula: `SUM(M${rNum}:R${rNum})` }, // AK: TOTAL_TUNAI
      { formula: `SUM(S${rNum}:X${rNum})` }, // AL: TOTAL_NON_TUNAI
      { formula: `SUM(Y${rNum}:AD${rNum})` }, // AM: TOTAL_MANUAL
      { formula: `SUM(AE${rNum}:AJ${rNum})` }, // AN: TOTAL_PPT
      { formula: `AK${rNum}+AL${rNum}+AM${rNum}` }, // AO: TOTAL_NAIK
      toInt(r.penumpangTurun), // AP: TOTAL_TURUN
      toInt(r.penumpangTransit), // AQ: TOTAL_TRANSIT
      { formula: `M${rNum}*5000+SUM(N${rNum}:R${rNum})*1000` }, // AR
      { formula: `S${rNum}*5000+SUM(T${rNum}:X${rNum})*1000` }, // AS
      { formula: `Y${rNum}*5000+SUM(Z${rNum}:AD${rNum})*1000` }, // AT
      { formula: `AR${rNum}+AS${rNum}+AT${rNum}` }, // AU: TOTAL_PENDAPATAN_RP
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
    row.getCell(6).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F766E' } };
    row.getCell(7).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    for (let c = 13; c <= 43; c++) {
      row.getCell(c).numFmt = '#,##0';
      row.getCell(c).alignment = { horizontal: 'right', vertical: 'middle' };
    }
    for (let c = 44; c <= 47; c++) {
      row.getCell(c).numFmt = '"Rp "#,##0';
      row.getCell(c).alignment = { horizontal: 'right', vertical: 'middle' };
    }
  });

  wsDetail.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: detailHeaders.length },
  };

  // SHEET 3: REKAP_PER_ARMADA
  const wsArmada = wb.addWorksheet('REKAP_PER_ARMADA', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });
  wsArmada.columns = [
    { header: 'ID_ARMADA', width: 14 },
    { header: 'JUMLAH_HALTE_TRANSAKSI', width: 22 },
    { header: 'TOTAL_TUNAI', width: 15 },
    { header: 'TOTAL_NON_TUNAI', width: 17 },
    { header: 'TOTAL_MANUAL', width: 15 },
    { header: 'TOTAL_PPT', width: 14 },
    { header: 'TOTAL_NAIK', width: 15 },
    { header: 'TOTAL_TURUN', width: 15 },
    { header: 'TOTAL_TRANSIT', width: 15 },
    { header: 'TOTAL_PENDAPATAN_RP', width: 22 },
  ];
  styleHeaderRow(wsArmada.getRow(1), 'FF1E3A8A');

  LIST_LB.forEach((armada, idx) => {
    const rNum = idx + 2;
    const row = wsArmada.addRow([
      armada,
      { formula: `COUNTIF(DETAIL_PRAMUJASA!$H:$H,A${rNum})` },
      { formula: `SUMIF(DETAIL_PRAMUJASA!$H:$H,A${rNum},DETAIL_PRAMUJASA!$AK:$AK)` },
      { formula: `SUMIF(DETAIL_PRAMUJASA!$H:$H,A${rNum},DETAIL_PRAMUJASA!$AL:$AL)` },
      { formula: `SUMIF(DETAIL_PRAMUJASA!$H:$H,A${rNum},DETAIL_PRAMUJASA!$AM:$AM)` },
      { formula: `SUMIF(DETAIL_PRAMUJASA!$H:$H,A${rNum},DETAIL_PRAMUJASA!$AN:$AN)` },
      { formula: `SUMIF(DETAIL_PRAMUJASA!$H:$H,A${rNum},DETAIL_PRAMUJASA!$AO:$AO)` },
      { formula: `SUMIF(DETAIL_PRAMUJASA!$H:$H,A${rNum},DETAIL_PRAMUJASA!$AP:$AP)` },
      { formula: `SUMIF(DETAIL_PRAMUJASA!$H:$H,A${rNum},DETAIL_PRAMUJASA!$AQ:$AQ)` },
      { formula: `SUMIF(DETAIL_PRAMUJASA!$H:$H,A${rNum},DETAIL_PRAMUJASA!$AU:$AU)` },
    ]);
    applyDataBorders(row, idx % 2 === 1);
    row.getCell(1).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    row.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };
    for (let c = 2; c <= 9; c++) {
      row.getCell(c).numFmt = '#,##0';
      row.getCell(c).alignment = { horizontal: 'right', vertical: 'middle' };
    }
    row.getCell(10).numFmt = '"Rp "#,##0';
    row.getCell(10).alignment = { horizontal: 'right', vertical: 'middle' };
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
    { formula: `SUM(J2:J${lastArmRow})` },
  ]);
  styleGrandTotalRow(totalRow, 2, 10, [10]);

  addStrukturSheet(wb, [
    ['DATA_PRAMUJASA', 'ID_PRAMUJASA_TRANSAKSI', 'VARCHAR(40)', 'PRIMARY KEY', 'ID unik validasi 1 rit Pramujasa (format: PJT_<timestamp>); 1 baris per ID_PERJALANAN'],
    ['DATA_PRAMUJASA', 'ID_PERJALANAN', 'VARCHAR(40)', 'UNIQUE PER RIT', 'Kode perjalanan armada (1 ID_PERJALANAN merangkum banyak transaksi halte di DETAIL_PRAMUJASA)'],
    ['DATA_PRAMUJASA', 'JUMLAH_HALTE', 'INTEGER', 'FORMULA COUNTIF', 'Jumlah baris transaksi per halte di sheet DETAIL_PRAMUJASA untuk ID_PERJALANAN ini'],
    ['DATA_PRAMUJASA', 'TOTAL_TUNAI .. TOTAL_PENDAPATAN_RP', 'INTEGER / IDR', 'FORMULA SUMIF', 'Akumulasi otomatis seluruh transaksi per halte dari sheet DETAIL_PRAMUJASA'],
    ['DATA_PRAMUJASA', 'STATUS_PERJALANAN & CADANGAN', 'VARCHAR', 'OPSIONAL', 'NORMAL | PENGGANTI | LANJUTAN_SETELAH_PERBAIKAN + info bus asal'],
    ['DETAIL_PRAMUJASA', 'ID_DETAIL', 'VARCHAR(40)', 'PRIMARY KEY', 'ID unik transaksi per halte (format: TJD_<timestamp>) — 1 baris = 1 transaksi halte'],
    ['DETAIL_PRAMUJASA', 'ID_PRAMUJASA_TRANSAKSI & ID_PERJALANAN', 'VARCHAR(40)', 'FK -> DATA_PRAMUJASA (1:N)', 'Satu ID_PERJALANAN memiliki banyak baris transaksi per halte di sheet ini'],
    ['DETAIL_PRAMUJASA', 'ID_HALTE & NAMA_HALTE', 'VARCHAR(80)', 'REQUIRED PER HALTE', 'Kode halte (HT01..HT66) dan nama halte tempat naik/turun penumpang'],
    ['DETAIL_PRAMUJASA', 'TUNAI_[KATEGORI]', 'INTEGER (6 kolom)', '>= 0', 'Umum, Buruh, Pelajar, Lansia, Disabilitas, Veteran'],
    ['DETAIL_PRAMUJASA', 'NONTUNAI_[KATEGORI]', 'INTEGER (6 kolom)', '>= 0', 'Penumpang Non-Tunai di halte per kategori'],
    ['DETAIL_PRAMUJASA', 'MANUAL_[KATEGORI]', 'INTEGER (6 kolom)', '>= 0', 'Tiket manual kertas per kategori'],
    ['DETAIL_PRAMUJASA', 'PPT_[KATEGORI]', 'INTEGER (6 kolom)', '>= 0', 'Penumpang naik dari PPT halte per kategori'],
    ['DETAIL_PRAMUJASA', 'TOTAL_* & PENDAPATAN_*', 'INTEGER / IDR', 'FORMULA EXCEL', 'Dihitung otomatis per halte via rumus SUM & tarif kategori'],
    ['REKAP_PER_ARMADA', 'ID_ARMADA .. TOTAL_PENDAPATAN_RP', 'SUMMARY VIEW', 'FORMULA SUMIF', 'Rekap otomatis per armada LB01-LBC01 dari sheet DETAIL_PRAMUJASA'],
  ]);

  return wb;
}

export async function downloadPramujasaExcel(
  records: PramujasaRecord[],
  options: { mode: ExcelExportMode; tanggalLabel?: string; petugasNama?: string }
): Promise<string> {
  const wb = await createPramujasaDatabaseWorkbook(records, options);
  const tgl = (options.tanggalLabel || tglHariIni()).replace(/[^0-9-]/g, '');
  const name =
    options.mode === 'template'
      ? 'Format_Database_Pramujasa.xlsx'
      : `Database_Input_Pramujasa_${tgl}.xlsx`;
  return saveWorkbookToBrowser(wb, name);
}

// ============================================================================
// 2. PPA (DATA_PPA + REKAP_PER_POS + REKAP_PER_ARMADA + STRUKTUR_DATABASE)
// ============================================================================
export async function createPpaDatabaseWorkbook(
  records: PpaRecord[],
  options?: { mode?: ExcelExportMode; tanggalLabel?: string; petugasNama?: string }
): Promise<ExcelJSType.Workbook> {
  const ExcelJS = await getExcelJS();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'TEMAN ANTENG - Modul PPA';
  wb.created = new Date();

  const mode: ExcelExportMode = options?.mode || (records.length > 0 ? 'data' : 'template');
  const todayStr = options?.tanggalLabel || tglHariIni();
  const nowTs = timestampSekarang();

  const sourceRecords: PpaRecord[] =
    mode === 'template' && records.length === 0
      ? ([
          {
            tanggal: todayStr,
            idPerjalanan: `KOR01-LB01R01${todayStr.split('-').join('')}`,
            pos: LIST_POS_PPA[0].value,
            posPPA: LIST_POS_PPA[0].value,
            arah: 'BP',
            arahPerjalanan: 'BP',
            jamTiba: '06:30',
            jamTibaPos: '06:30',
            aktual: '06:00',
            jamBerangkatAktual: '06:00',
            waktuTempuhKePos: '30 menit',
            waktuTempuhMenit: 30,
            headwayPos: 'BUS PERTAMA',
            headwayMenit: null,
            all: 18,
            allPnp: 18,
            naik: 4,
            pnpNaik: 4,
            turun: 2,
            pnpTurun: 2,
            keterangan: 'BARIS CONTOH FORMAT DATABASE (HAPUS SEBELUM PAKAI)',
            ket: 'BARIS CONTOH FORMAT DATABASE (HAPUS SEBELUM PAKAI)',
            petugas: options?.petugasNama || 'Contoh PPA',
            waktuKirim: '06:30',
            koridor: 'KOR01',
            noLambung: 'LB01',
            rit: 'R01',
            polaOperasional: 'REGULER',
            status: 'Tervalidasi',
            statusPerjalanan: 'NORMAL',
            idPerjalananAsal: '',
            titikGanti: '',
            halteTitikGanti: '',
          },
        ] as unknown as PpaRecord[])
      : records;

  const wsData = wb.addWorksheet('DATA_PPA', {
    views: [{ state: 'frozen', xSplit: 4, ySplit: 1 }],
  });

  const headers = [
    'ID_PPA',
    'TANGGAL',
    'KORIDOR',
    'ID_PERJALANAN',
    'ID_ARMADA',
    'RIT',
    'POLA_OPERASIONAL',
    'POS',
    'ARAH',
    'JAM_BERANGKAT_AKTUAL',
    'JAM_TIBA_POS',
    'WAKTU_TEMPUH_MENIT',
    'WAKTU_TEMPUH_TEKS',
    'HEADWAY_MENIT',
    'HEADWAY_POS',
    'ALL_PNP',
    'PNP_NAIK',
    'PNP_TURUN',
    'STATUS_PERJALANAN',
    'ID_PERJALANAN_ASAL',
    'TITIK_GANTI',
    'HALTE_TITIK_GANTI',
    'STATUS_VALIDASI',
    'PETUGAS_PPA',
    'WAKTU_KIRIM',
    'KETERANGAN',
    'CREATED_AT',
    'CREATED_BY',
    'UPDATED_AT',
    'UPDATED_BY',
  ];

  wsData.columns = headers.map((h, i) => ({
    header: h,
    width: i === 3 ? 26 : i === 7 || i === 14 || i === 25 ? 24 : i >= 9 && i <= 13 ? 19 : 15,
  }));
  styleHeaderRow(wsData.getRow(1), 'FF1E3A8A');

  sourceRecords.forEach((r, idx) => {
    const recAny = r as unknown as Record<string, unknown>;
    const upPos = String(r.pos || '').toUpperCase();
    const arah =
      String(recAny.arah || recAny.arahPerjalanan || '').toUpperCase() ||
      (upPos.includes('BK_BP') ? 'BP' : upPos.includes('BP_BK') ? 'BK' : '-');
    const tempuhMatch = String(r.waktuTempuhKePos || '').match(/\d+/);
    const tempuhNum =
      recAny.waktuTempuhMenit !== undefined && recAny.waktuTempuhMenit !== null
        ? Number(recAny.waktuTempuhMenit)
        : tempuhMatch
        ? Number(tempuhMatch[0])
        : 0;
    const hwMatch = String(r.headwayPos || '').match(/\d+/);
    const hwNum =
      recAny.headwayMenit !== undefined && recAny.headwayMenit !== null
        ? Number(recAny.headwayMenit)
        : String(r.headwayPos || '').toUpperCase().includes('BUS PERTAMA')
        ? 0
        : hwMatch
        ? Number(hwMatch[0])
        : 0;
    const ts = r.waktuKirim ? `${r.tanggal || todayStr} ${r.waktuKirim}:00` : nowTs;
    const idPpa = `PPA_${r.idPerjalanan}_${r.pos}_${arah}`;

    const row = wsData.addRow([
      idPpa,
      r.tanggal || todayStr,
      r.koridor || 'KOR01',
      r.idPerjalanan,
      r.noLambung,
      r.rit,
      r.polaOperasional || 'REGULER',
      r.pos || r.posPPA,
      arah,
      r.aktual || r.jamBerangkatAktual || '-',
      r.jamTiba || r.jamTibaPos || '-',
      tempuhNum,
      r.waktuTempuhKePos || '-',
      hwNum,
      r.headwayPos || 'BUS PERTAMA',
      toInt(r.all ?? r.allPnp),
      toInt(r.naik ?? r.pnpNaik),
      toInt(r.turun ?? r.pnpTurun),
      r.statusPerjalanan || 'NORMAL',
      r.idPerjalananAsal || '',
      r.titikGanti || '',
      r.halteTitikGanti || '',
      r.status || 'Tervalidasi',
      r.petugas || options?.petugasNama || '-',
      r.waktuKirim || '',
      r.keterangan || r.ket || '-',
      ts,
      r.petugas || options?.petugasNama || '-',
      ts,
      r.petugas || options?.petugasNama || '-',
    ]);

    applyDataBorders(row, idx % 2 === 1);
    for (const c of [12, 14, 16, 17, 18]) {
      row.getCell(c).numFmt = '#,##0';
      row.getCell(c).alignment = { horizontal: 'right', vertical: 'middle' };
    }
  });

  wsData.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: headers.length },
  };

  // SHEET 2: REKAP_PER_POS
  const wsPos = wb.addWorksheet('REKAP_PER_POS', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });
  wsPos.columns = [
    { header: 'POS_PPA', width: 24 },
    { header: 'JUMLAH_BUS_MELINTAS', width: 22 },
    { header: 'RATA_WAKTU_TEMPUH_MENIT', width: 25 },
    { header: 'RATA_HEADWAY_MENIT', width: 22 },
    { header: 'TOTAL_ALL_PNP', width: 17 },
    { header: 'TOTAL_PNP_NAIK', width: 17 },
    { header: 'TOTAL_PNP_TURUN', width: 17 },
  ];
  styleHeaderRow(wsPos.getRow(1), 'FF0E7490');

  LIST_POS_PPA.forEach((p, idx) => {
    const rNum = idx + 2;
    const row = wsPos.addRow([
      p.value,
      { formula: `COUNTIF(DATA_PPA!$H:$H,A${rNum})` },
      { formula: `IFERROR(AVERAGEIF(DATA_PPA!$H:$H,A${rNum},DATA_PPA!$L:$L),0)` },
      { formula: `IFERROR(AVERAGEIF(DATA_PPA!$H:$H,A${rNum},DATA_PPA!$N:$N),0)` },
      { formula: `SUMIF(DATA_PPA!$H:$H,A${rNum},DATA_PPA!$P:$P)` },
      { formula: `SUMIF(DATA_PPA!$H:$H,A${rNum},DATA_PPA!$Q:$Q)` },
      { formula: `SUMIF(DATA_PPA!$H:$H,A${rNum},DATA_PPA!$R:$R)` },
    ]);
    applyDataBorders(row, idx % 2 === 1);
    row.getCell(1).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    for (let c = 2; c <= 7; c++) {
      row.getCell(c).numFmt = c === 3 || c === 4 ? '#,##0.0' : '#,##0';
      row.getCell(c).alignment = { horizontal: 'right', vertical: 'middle' };
    }
  });

  // SHEET 3: REKAP_PER_ARMADA
  const wsArmada = wb.addWorksheet('REKAP_PER_ARMADA', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });
  wsArmada.columns = [
    { header: 'ID_ARMADA', width: 14 },
    { header: 'JUMLAH_POS_TERCATAT', width: 22 },
    { header: 'TOTAL_ALL_PNP', width: 17 },
    { header: 'TOTAL_PNP_NAIK', width: 17 },
    { header: 'TOTAL_PNP_TURUN', width: 17 },
  ];
  styleHeaderRow(wsArmada.getRow(1), 'FF0F766E');

  LIST_LB.forEach((armada, idx) => {
    const rNum = idx + 2;
    const row = wsArmada.addRow([
      armada,
      { formula: `COUNTIF(DATA_PPA!$E:$E,A${rNum})` },
      { formula: `SUMIF(DATA_PPA!$E:$E,A${rNum},DATA_PPA!$P:$P)` },
      { formula: `SUMIF(DATA_PPA!$E:$E,A${rNum},DATA_PPA!$Q:$Q)` },
      { formula: `SUMIF(DATA_PPA!$E:$E,A${rNum},DATA_PPA!$R:$R)` },
    ]);
    applyDataBorders(row, idx % 2 === 1);
    row.getCell(1).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    row.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };
    for (let c = 2; c <= 5; c++) {
      row.getCell(c).numFmt = '#,##0';
      row.getCell(c).alignment = { horizontal: 'right', vertical: 'middle' };
    }
  });
  const lastPpaRow = LIST_LB.length + 1;
  styleGrandTotalRow(
    wsArmada.addRow([
      'GRAND TOTAL',
      { formula: `SUM(B2:B${lastPpaRow})` },
      { formula: `SUM(C2:C${lastPpaRow})` },
      { formula: `SUM(D2:D${lastPpaRow})` },
      { formula: `SUM(E2:E${lastPpaRow})` },
    ]),
    2,
    5
  );

  addStrukturSheet(wb, [
    ['DATA_PPA', 'ID_PPA', 'VARCHAR(80)', 'PRIMARY KEY', 'Kunci unik kombinasi ID_PERJALANAN + POS + ARAH'],
    ['DATA_PPA', 'ID_PERJALANAN', 'VARCHAR(40)', 'FK -> DATA_TIMER', 'Kode perjalanan bus (mis. KOR01-LB01R0120261203)'],
    ['DATA_PPA', 'POS & ARAH', 'VARCHAR(32)', 'COMPOSITE KEY', 'Lokasi POS PPA (mis. JOMPO_BK_BP) dan Arah (BP / BK)'],
    ['DATA_PPA', 'JAM_BERANGKAT_AKTUAL & JAM_TIBA_POS', 'TIME (HH:mm)', 'REQUIRED', 'Jam berangkat dari Timer dan jam tiba aktual di POS PPA'],
    ['DATA_PPA', 'WAKTU_TEMPUH_MENIT & HEADWAY_MENIT', 'INTEGER', 'CALCULATED', 'Selisih waktu tempuh dan headway antar bus searah di POS'],
    ['DATA_PPA', 'ALL_PNP / PNP_NAIK / PNP_TURUN', 'INTEGER', '>= 0', 'Jumlah seluruh pnp di bus, naik di pos, dan turun di pos'],
    ['DATA_PPA', 'STATUS_PERJALANAN & CADANGAN', 'VARCHAR', 'OPSIONAL', 'NORMAL | PENGGANTI | LANJUTAN_SETELAH_PERBAIKAN'],
    ['REKAP_PER_POS', 'POS_PPA .. TOTAL_PNP_TURUN', 'SUMMARY VIEW', 'FORMULA AVERAGEIF/SUMIF', 'Rekap kepadatan & headway rata-rata per lokasi POS PPA'],
    ['REKAP_PER_ARMADA', 'ID_ARMADA .. TOTAL_PNP_TURUN', 'SUMMARY VIEW', 'FORMULA SUMIF', 'Rekap monitoring armada LB01-LBC01 oleh petugas PPA'],
  ]);

  return wb;
}

export async function downloadPpaExcel(
  records: PpaRecord[],
  options: { mode: ExcelExportMode; tanggalLabel?: string; petugasNama?: string }
): Promise<string> {
  const wb = await createPpaDatabaseWorkbook(records, options);
  const tgl = (options.tanggalLabel || tglHariIni()).replace(/[^0-9-]/g, '');
  const name =
    options.mode === 'template' ? 'Format_Database_PPA.xlsx' : `Database_Input_PPA_${tgl}.xlsx`;
  return saveWorkbookToBrowser(wb, name);
}

// ============================================================================
// 3. TIMER (DATA_TIMER + REKAP_PER_ARMADA + STRUKTUR_DATABASE)
// ============================================================================
export async function createTimerDatabaseWorkbook(
  records: TimerRecord[],
  options?: { mode?: ExcelExportMode; tanggalLabel?: string; petugasNama?: string }
): Promise<ExcelJSType.Workbook> {
  const ExcelJS = await getExcelJS();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'TEMAN ANTENG - Modul Timer';
  wb.created = new Date();

  const mode: ExcelExportMode = options?.mode || (records.length > 0 ? 'data' : 'template');
  const todayStr = options?.tanggalLabel || tglHariIni();
  const nowTs = timestampSekarang();

  const sourceRecords: TimerRecord[] =
    mode === 'template' && records.length === 0
      ? [
          {
            petugas: options?.petugasNama || 'Contoh Timer',
            tanggal: todayStr,
            koridor: 'KOR01',
            noLambung: 'LB01',
            rit: 'R01',
            polaOperasional: 'REGULER',
            idPerjalanan: `KOR01-LB01R01${todayStr.split('-').join('')}`,
            idTransaksi: `KOR01-LB01R01${todayStr.split('-').join('')}-T051500-101`,
            terminal: 'BUKATEJA',
            jadwal: '05:15',
            aktual: '05:15',
            pnpNaik: 4,
            pnpTransit: 0,
            pnpTurun: 0,
            kendala: '-',
            catatan: 'BARIS CONTOH FORMAT DATABASE (HAPUS SEBELUM PAKAI)',
            status: 'TERVALIDASI',
            waktuKirim: '05:15',
            statusPerjalanan: 'NORMAL',
            idPerjalananAsal: '',
            titikGanti: '',
            halteTitikGanti: '',
          },
        ]
      : records;

  const wsData = wb.addWorksheet('DATA_TIMER', {
    views: [{ state: 'frozen', xSplit: 4, ySplit: 1 }],
  });

  const headers = [
    'ID_TRANSAKSI',
    'TANGGAL',
    'KORIDOR',
    'ID_PERJALANAN',
    'ID_ARMADA',
    'RIT',
    'POLA_OPERASIONAL',
    'TERMINAL_AWAL',
    'JAM_JADWAL',
    'JAM_AKTUAL',
    'SELISIH_MENIT',
    'PNP_NAIK',
    'PNP_TRANSIT',
    'PNP_TURUN',
    'KENDALA',
    'CATATAN',
    'STATUS_PERJALANAN',
    'ID_PERJALANAN_ASAL',
    'TITIK_GANTI',
    'HALTE_TITIK_GANTI',
    'STATUS_VALIDASI',
    'PETUGAS_TIMER',
    'WAKTU_KIRIM',
    'CREATED_AT',
    'CREATED_BY',
    'UPDATED_AT',
    'UPDATED_BY',
  ];

  wsData.columns = headers.map((h, i) => ({
    header: h,
    width: i === 0 || i === 3 ? 28 : i === 15 ? 28 : i === 7 || i === 14 ? 18 : 14,
  }));
  styleHeaderRow(wsData.getRow(1), 'FFB91C1C');

  sourceRecords.forEach((r, idx) => {
    const rNum = idx + 2;
    const ts = r.waktuKirim ? `${r.tanggal || todayStr} ${r.waktuKirim}:00` : nowTs;

    const row = wsData.addRow([
      r.idTransaksi,
      r.tanggal || todayStr,
      r.koridor || 'KOR01',
      r.idPerjalanan,
      r.noLambung,
      r.rit,
      r.polaOperasional || 'REGULER',
      r.terminal,
      r.jadwal,
      r.aktual,
      {
        formula: `IF(OR(I${rNum}="",J${rNum}=""),0,ROUND((TIMEVALUE(J${rNum})-TIMEVALUE(I${rNum}))*1440,0))`,
      },
      toInt(r.pnpNaik),
      toInt(r.pnpTransit),
      toInt(r.pnpTurun),
      r.kendala || '-',
      r.catatan || '-',
      r.statusPerjalanan || 'NORMAL',
      r.idPerjalananAsal || '',
      r.titikGanti || '',
      r.halteTitikGanti || '',
      r.status || 'PENDING',
      r.petugas || options?.petugasNama || '-',
      r.waktuKirim || '',
      ts,
      r.petugas || options?.petugasNama || '-',
      ts,
      r.petugas || options?.petugasNama || '-',
    ]);

    applyDataBorders(row, idx % 2 === 1);
    for (let c = 11; c <= 14; c++) {
      row.getCell(c).numFmt = '#,##0';
      row.getCell(c).alignment = { horizontal: 'right', vertical: 'middle' };
    }
  });

  wsData.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: headers.length },
  };

  // SHEET 2: REKAP_PER_ARMADA
  const wsArmada = wb.addWorksheet('REKAP_PER_ARMADA', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });
  wsArmada.columns = [
    { header: 'ID_ARMADA', width: 14 },
    { header: 'JUMLAH_RIT_TERCATAT', width: 22 },
    { header: 'TOTAL_PNP_NAIK', width: 17 },
    { header: 'TOTAL_PNP_TRANSIT', width: 18 },
    { header: 'TOTAL_PNP_TURUN', width: 17 },
    { header: 'RATA_SELISIH_MENIT', width: 20 },
  ];
  styleHeaderRow(wsArmada.getRow(1), 'FF1E3A8A');

  LIST_LB.forEach((armada, idx) => {
    const rNum = idx + 2;
    const row = wsArmada.addRow([
      armada,
      { formula: `COUNTIF(DATA_TIMER!$E:$E,A${rNum})` },
      { formula: `SUMIF(DATA_TIMER!$E:$E,A${rNum},DATA_TIMER!$L:$L)` },
      { formula: `SUMIF(DATA_TIMER!$E:$E,A${rNum},DATA_TIMER!$M:$M)` },
      { formula: `SUMIF(DATA_TIMER!$E:$E,A${rNum},DATA_TIMER!$N:$N)` },
      { formula: `IFERROR(AVERAGEIF(DATA_TIMER!$E:$E,A${rNum},DATA_TIMER!$K:$K),0)` },
    ]);
    applyDataBorders(row, idx % 2 === 1);
    row.getCell(1).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    row.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };
    for (let c = 2; c <= 6; c++) {
      row.getCell(c).numFmt = c === 6 ? '#,##0.0' : '#,##0';
      row.getCell(c).alignment = { horizontal: 'right', vertical: 'middle' };
    }
  });
  const lastTimerRow = LIST_LB.length + 1;
  styleGrandTotalRow(
    wsArmada.addRow([
      'GRAND TOTAL',
      { formula: `SUM(B2:B${lastTimerRow})` },
      { formula: `SUM(C2:C${lastTimerRow})` },
      { formula: `SUM(D2:D${lastTimerRow})` },
      { formula: `SUM(E2:E${lastTimerRow})` },
      { formula: `IFERROR(AVERAGE(F2:F${lastTimerRow}),0)` },
    ]),
    2,
    6
  );

  addStrukturSheet(wb, [
    ['DATA_TIMER', 'ID_TRANSAKSI', 'VARCHAR(50)', 'PRIMARY KEY', 'ID unik transaksi Timer (<ID_PERJALANAN>-T<HHmmss>-<rand>)'],
    ['DATA_TIMER', 'ID_PERJALANAN', 'VARCHAR(40)', 'UNIQUE', 'Kode unik perjalanan bus per rit'],
    ['DATA_TIMER', 'JAM_JADWAL & JAM_AKTUAL', 'TIME (HH:mm)', 'REQUIRED', 'TimeTable dari MASTER_JADWAL & Jam Aktual keberangkatan'],
    ['DATA_TIMER', 'SELISIH_MENIT', 'INTEGER', 'FORMULA EXCEL', 'Selisih waktu Aktual - Jadwal dalam menit'],
    ['DATA_TIMER', 'PNP_NAIK / PNP_TRANSIT / PNP_TURUN', 'INTEGER', '>= 0', 'Jumlah penumpang awal, transit, dan turun di terminal'],
    ['DATA_TIMER', 'KENDALA & CATATAN', 'VARCHAR', 'OPSIONAL / WAJIB', 'Kendala bus & catatan (wajib diisi jika Aktual != Jadwal)'],
    ['DATA_TIMER', 'STATUS_PERJALANAN & CADANGAN', 'VARCHAR', 'OPSIONAL', 'NORMAL | PENGGANTI | LANJUTAN_SETELAH_PERBAIKAN'],
    ['REKAP_PER_ARMADA', 'ID_ARMADA .. RATA_SELISIH_MENIT', 'SUMMARY VIEW', 'FORMULA SUMIF', 'Rekap rit, penumpang terminal, & ketepatan waktu per armada'],
  ]);

  return wb;
}

export async function downloadTimerExcel(
  records: TimerRecord[],
  options: { mode: ExcelExportMode; tanggalLabel?: string; petugasNama?: string }
): Promise<string> {
  const wb = await createTimerDatabaseWorkbook(records, options);
  const tgl = (options.tanggalLabel || tglHariIni()).replace(/[^0-9-]/g, '');
  const name =
    options.mode === 'template' ? 'Format_Database_Timer.xlsx' : `Database_Input_Timer_${tgl}.xlsx`;
  return saveWorkbookToBrowser(wb, name);
}

// ============================================================================
// 4. KASIR (DATA_KASIR + REKAP_PER_ARMADA + STRUKTUR_DATABASE)
// ============================================================================
export async function createKasirDatabaseWorkbook(
  records: KasirRecord[],
  options?: { mode?: ExcelExportMode; tanggalLabel?: string; petugasNama?: string }
): Promise<ExcelJSType.Workbook> {
  const ExcelJS = await getExcelJS();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'TEMAN ANTENG - Modul Kasir';
  wb.created = new Date();

  const mode: ExcelExportMode = options?.mode || (records.length > 0 ? 'data' : 'template');
  const todayStr = options?.tanggalLabel || tglHariIni();
  const nowTs = timestampSekarang();

  const sourceRecords: KasirRecord[] =
    mode === 'template' && records.length === 0
      ? ([
          {
            idKasirTransaksi: 'KSR_CONTOH_001',
            tanggal: todayStr,
            koridor: 'KOR01',
            noLambung: 'LB01',
            rit: 'R01',
            shift: 'SHIFT 1',
            idPerjalanan: `KOR01-LB01R01${todayStr.split('-').join('')}`,
            petugasKasir: options?.petugasNama || 'Contoh Kasir',
            totalPenumpang: 14,
            subtotalTunaiPnp: 6,
            subtotalNonTunaiPnp: 6,
            totalPnpRincian: 14,
            setoranTunai: 22000,
            setoranNonTunai: 22000,
            subtotalTunaiRp: 22000,
            subtotalNonTunaiRp: 22000,
            totalPendapatan: 50000,
            rincianTunaiPnp: { umum: 4, buruh: 1, pelajar: 1, lansia: 0, disabilitas: 0, veteran: 0 },
            rincianTunaiRp: emptyKategoriCounts(),
            rincianNonTunaiPnp: { umum: 4, buruh: 1, pelajar: 1, lansia: 0, disabilitas: 0, veteran: 0 },
            rincianNonTunaiRp: emptyKategoriCounts(),
            rincianQrisPnp: { umum: 2, buruh: 1, pelajar: 0, lansia: 0, disabilitas: 0, veteran: 0 },
            rincianTapPnp: { umum: 1, buruh: 0, pelajar: 1, lansia: 0, disabilitas: 0, veteran: 0 },
            rincianSiAntengPnp: { umum: 1, buruh: 0, pelajar: 0, lansia: 0, disabilitas: 0, veteran: 0 },
            rincianManualPnp: { umum: 1, buruh: 0, pelajar: 1, lansia: 0, disabilitas: 0, veteran: 0 },
            rincianPptPnp: { umum: 1, buruh: 0, pelajar: 0, lansia: 0, disabilitas: 0, veteran: 0 },
            adaLostFound: false,
            rincianLostFound: '-',
            lostFoundData: null,
            keterangan: 'BARIS CONTOH FORMAT DATABASE (HAPUS SEBELUM PAKAI)',
            statusKirim: 'TERKIRIM',
            waktuCatat: '07:10',
            createdAt: nowTs,
            statusPerjalanan: 'NORMAL',
            idPerjalananAsal: '',
            titikGanti: '',
            halteTitikGanti: '',
          },
        ] as unknown as KasirRecord[])
      : records;

  const wsData = wb.addWorksheet('DATA_KASIR', {
    views: [{ state: 'frozen', xSplit: 4, ySplit: 1 }],
  });

  const headers = [
    'ID_KASIR_TRANSAKSI',
    'TANGGAL',
    'KORIDOR',
    'ID_PERJALANAN',
    'ID_ARMADA',
    'RIT',
    'SHIFT',
    'PETUGAS_KASIR',
    'WAKTU_CATAT',
    // Tunai (10..15)
    'TUNAI_UMUM',
    'TUNAI_BURUH',
    'TUNAI_PELAJAR',
    'TUNAI_LANSIA',
    'TUNAI_DISABILITAS',
    'TUNAI_VETERAN',
    // QRIS (16..21)
    'QRIS_UMUM',
    'QRIS_BURUH',
    'QRIS_PELAJAR',
    'QRIS_LANSIA',
    'QRIS_DISABILITAS',
    'QRIS_VETERAN',
    // Tapping (22..27)
    'TAP_UMUM',
    'TAP_BURUH',
    'TAP_PELAJAR',
    'TAP_LANSIA',
    'TAP_DISABILITAS',
    'TAP_VETERAN',
    // SiAnteng (28..33)
    'SI_ANTENG_UMUM',
    'SI_ANTENG_BURUH',
    'SI_ANTENG_PELAJAR',
    'SI_ANTENG_LANSIA',
    'SI_ANTENG_DISABILITAS',
    'SI_ANTENG_VETERAN',
    // Manual (34..39)
    'MANUAL_UMUM',
    'MANUAL_BURUH',
    'MANUAL_PELAJAR',
    'MANUAL_LANSIA',
    'MANUAL_DISABILITAS',
    'MANUAL_VETERAN',
    // PPT (40..45)
    'PPT_UMUM',
    'PPT_BURUH',
    'PPT_PELAJAR',
    'PPT_LANSIA',
    'PPT_DISABILITAS',
    'PPT_VETERAN',
    // Summary & Rupiah (46..57)
    'TOTAL_TUNAI_PNP',
    'TOTAL_QRIS_PNP',
    'TOTAL_TAPPING_PNP',
    'TOTAL_SI_ANTENG_PNP',
    'TOTAL_NON_TUNAI_PNP',
    'TOTAL_MANUAL_PNP',
    'TOTAL_PPT_PNP',
    'TOTAL_PENUMPANG',
    'SETORAN_TUNAI_RP',
    'SETORAN_NON_TUNAI_RP',
    'SETORAN_MANUAL_RP',
    'TOTAL_PENDAPATAN_RP',
    // Lost Found & Audit (58..69)
    'ADA_LOST_FOUND',
    'ID_BARANG_LF',
    'RINCIAN_LOST_FOUND',
    'STATUS_PERJALANAN',
    'ID_PERJALANAN_ASAL',
    'TITIK_GANTI',
    'HALTE_TITIK_GANTI',
    'STATUS_KIRIM',
    'KETERANGAN',
    'CREATED_AT',
    'CREATED_BY',
    'UPDATED_AT',
    'UPDATED_BY',
  ];

  wsData.columns = headers.map((h, i) => ({
    header: h,
    width: i === 3 ? 26 : i === 0 || i === 59 || i === 65 ? 24 : 15,
  }));

  const hdr = wsData.getRow(1);
  hdr.height = 30;
  hdr.eachCell((cell, colNumber) => {
    let fillHex = 'FF5B21B6'; // Violet-800
    if (colNumber >= 10 && colNumber <= 15) fillHex = 'FF047857';
    else if (colNumber >= 16 && colNumber <= 21) fillHex = 'FF1D4ED8';
    else if (colNumber >= 22 && colNumber <= 27) fillHex = 'FF6D28D9';
    else if (colNumber >= 28 && colNumber <= 33) fillHex = 'FF0E7490';
    else if (colNumber >= 34 && colNumber <= 39) fillHex = 'FFB45309';
    else if (colNumber >= 40 && colNumber <= 45) fillHex = 'FF0F766E';
    else if (colNumber >= 46 && colNumber <= 57) fillHex = 'FF0F172A';
    else if (colNumber >= 58) fillHex = 'FF475569';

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

  sourceRecords.forEach((r, idx) => {
    const rNum = idx + 2;
    const recAny = r as unknown as Record<string, unknown>;
    const tunai = normalizeCounts(r.rincianTunaiPnp);
    let qris = normalizeCounts(recAny.rincianQrisPnp);
    const tap = normalizeCounts(recAny.rincianTapPnp);
    const sia = normalizeCounts(recAny.rincianSiAntengPnp);
    const legacyNt = normalizeCounts(r.rincianNonTunaiPnp);
    if (sumCounts(qris) + sumCounts(tap) + sumCounts(sia) === 0 && sumCounts(legacyNt) > 0) {
      qris = legacyNt;
    }
    const manual = normalizeCounts(recAny.rincianManualPnp);
    const ppt = normalizeCounts(recAny.rincianPptPnp);
    const ts = r.createdAt || nowTs;

    const row = wsData.addRow([
      r.idKasirTransaksi,
      r.tanggal || todayStr,
      r.koridor || 'KOR01',
      r.idPerjalanan,
      r.noLambung,
      r.rit,
      r.shift || 'SHIFT 1',
      r.petugasKasir || options?.petugasNama || '-',
      r.waktuCatat || '',
      // Tunai (J..O)
      tunai.umum,
      tunai.buruh,
      tunai.pelajar,
      tunai.lansia,
      tunai.disabilitas,
      tunai.veteran,
      // QRIS (P..U)
      qris.umum,
      qris.buruh,
      qris.pelajar,
      qris.lansia,
      qris.disabilitas,
      qris.veteran,
      // Tap (V..AA)
      tap.umum,
      tap.buruh,
      tap.pelajar,
      tap.lansia,
      tap.disabilitas,
      tap.veteran,
      // SiAnteng (AB..AG)
      sia.umum,
      sia.buruh,
      sia.pelajar,
      sia.lansia,
      sia.disabilitas,
      sia.veteran,
      // Manual (AH..AM)
      manual.umum,
      manual.buruh,
      manual.pelajar,
      manual.lansia,
      manual.disabilitas,
      manual.veteran,
      // PPT (AN..AS)
      ppt.umum,
      ppt.buruh,
      ppt.pelajar,
      ppt.lansia,
      ppt.disabilitas,
      ppt.veteran,
      // Totals (AT..BE)
      { formula: `SUM(J${rNum}:O${rNum})` }, // AT: TOTAL_TUNAI_PNP
      { formula: `SUM(P${rNum}:U${rNum})` }, // AU: TOTAL_QRIS_PNP
      { formula: `SUM(V${rNum}:AA${rNum})` }, // AV: TOTAL_TAPPING_PNP
      { formula: `SUM(AB${rNum}:AG${rNum})` }, // AW: TOTAL_SI_ANTENG_PNP
      { formula: `AU${rNum}+AV${rNum}+AW${rNum}` }, // AX: TOTAL_NON_TUNAI_PNP
      { formula: `SUM(AH${rNum}:AM${rNum})` }, // AY: TOTAL_MANUAL_PNP
      { formula: `SUM(AN${rNum}:AS${rNum})` }, // AZ: TOTAL_PPT_PNP
      { formula: `AT${rNum}+AX${rNum}+AY${rNum}` }, // BA: TOTAL_PENUMPANG (berbayar)
      { formula: `J${rNum}*5000+SUM(K${rNum}:O${rNum})*1000` }, // BB: SETORAN_TUNAI_RP
      {
        formula: `(P${rNum}+V${rNum}+AB${rNum})*5000+(SUM(Q${rNum}:U${rNum})+SUM(W${rNum}:AA${rNum})+SUM(AC${rNum}:AG${rNum}))*1000`,
      }, // BC: SETORAN_NON_TUNAI_RP
      { formula: `AH${rNum}*5000+SUM(AI${rNum}:AM${rNum})*1000` }, // BD: SETORAN_MANUAL_RP
      { formula: `BB${rNum}+BC${rNum}+BD${rNum}` }, // BE: TOTAL_PENDAPATAN_RP
      // Lost found & audit (BF..BR)
      r.adaLostFound ? 'YA' : 'TIDAK',
      r.lostFoundData?.ID_BARANG || '-',
      r.rincianLostFound || '-',
      r.statusPerjalanan || 'NORMAL',
      r.idPerjalananAsal || '',
      r.titikGanti || '',
      r.halteTitikGanti || '',
      r.statusKirim || 'TERKIRIM',
      r.keterangan || '-',
      ts,
      r.petugasKasir || options?.petugasNama || '-',
      ts,
      r.petugasKasir || options?.petugasNama || '-',
    ]);

    applyDataBorders(row, idx % 2 === 1);
    for (let c = 10; c <= 53; c++) {
      row.getCell(c).numFmt = '#,##0';
      row.getCell(c).alignment = { horizontal: 'right', vertical: 'middle' };
    }
    for (let c = 54; c <= 57; c++) {
      row.getCell(c).numFmt = '"Rp "#,##0';
      row.getCell(c).alignment = { horizontal: 'right', vertical: 'middle' };
    }
  });

  wsData.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: headers.length },
  };

  // SHEET 2: REKAP_PER_ARMADA
  const wsArmada = wb.addWorksheet('REKAP_PER_ARMADA', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });
  wsArmada.columns = [
    { header: 'ID_ARMADA', width: 14 },
    { header: 'JUMLAH_SETORAN', width: 17 },
    { header: 'TOTAL_TUNAI_PNP', width: 17 },
    { header: 'TOTAL_NON_TUNAI_PNP', width: 20 },
    { header: 'TOTAL_MANUAL_PNP', width: 18 },
    { header: 'TOTAL_PPT_PNP', width: 16 },
    { header: 'TOTAL_PENUMPANG', width: 18 },
    { header: 'SETORAN_TUNAI_RP', width: 20 },
    { header: 'SETORAN_NON_TUNAI_RP', width: 22 },
    { header: 'SETORAN_MANUAL_RP', width: 20 },
    { header: 'TOTAL_PENDAPATAN_RP', width: 22 },
  ];
  styleHeaderRow(wsArmada.getRow(1), 'FF1E3A8A');

  LIST_LB.forEach((armada, idx) => {
    const rNum = idx + 2;
    const row = wsArmada.addRow([
      armada,
      { formula: `COUNTIF(DATA_KASIR!$E:$E,A${rNum})` },
      { formula: `SUMIF(DATA_KASIR!$E:$E,A${rNum},DATA_KASIR!$AT:$AT)` },
      { formula: `SUMIF(DATA_KASIR!$E:$E,A${rNum},DATA_KASIR!$AX:$AX)` },
      { formula: `SUMIF(DATA_KASIR!$E:$E,A${rNum},DATA_KASIR!$AY:$AY)` },
      { formula: `SUMIF(DATA_KASIR!$E:$E,A${rNum},DATA_KASIR!$AZ:$AZ)` },
      { formula: `SUMIF(DATA_KASIR!$E:$E,A${rNum},DATA_KASIR!$BA:$BA)` },
      { formula: `SUMIF(DATA_KASIR!$E:$E,A${rNum},DATA_KASIR!$BB:$BB)` },
      { formula: `SUMIF(DATA_KASIR!$E:$E,A${rNum},DATA_KASIR!$BC:$BC)` },
      { formula: `SUMIF(DATA_KASIR!$E:$E,A${rNum},DATA_KASIR!$BD:$BD)` },
      { formula: `SUMIF(DATA_KASIR!$E:$E,A${rNum},DATA_KASIR!$BE:$BE)` },
    ]);
    applyDataBorders(row, idx % 2 === 1);
    row.getCell(1).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    row.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };
    for (let c = 2; c <= 7; c++) {
      row.getCell(c).numFmt = '#,##0';
      row.getCell(c).alignment = { horizontal: 'right', vertical: 'middle' };
    }
    for (let c = 8; c <= 11; c++) {
      row.getCell(c).numFmt = '"Rp "#,##0';
      row.getCell(c).alignment = { horizontal: 'right', vertical: 'middle' };
    }
  });

  const lastKasirRow = LIST_LB.length + 1;
  styleGrandTotalRow(
    wsArmada.addRow([
      'GRAND TOTAL',
      { formula: `SUM(B2:B${lastKasirRow})` },
      { formula: `SUM(C2:C${lastKasirRow})` },
      { formula: `SUM(D2:D${lastKasirRow})` },
      { formula: `SUM(E2:E${lastKasirRow})` },
      { formula: `SUM(F2:F${lastKasirRow})` },
      { formula: `SUM(G2:G${lastKasirRow})` },
      { formula: `SUM(H2:H${lastKasirRow})` },
      { formula: `SUM(I2:I${lastKasirRow})` },
      { formula: `SUM(J2:J${lastKasirRow})` },
      { formula: `SUM(K2:K${lastKasirRow})` },
    ]),
    2,
    11,
    [8, 9, 10, 11]
  );

  addStrukturSheet(wb, [
    ['DATA_KASIR', 'ID_KASIR_TRANSAKSI', 'VARCHAR(40)', 'PRIMARY KEY', 'ID unik transaksi setoran Kasir (format: KSR_<timestamp>)'],
    ['DATA_KASIR', 'ID_PERJALANAN', 'VARCHAR(40)', 'UNIQUE', 'Kode unik perjalanan bus yang disetorkan'],
    ['DATA_KASIR', 'TUNAI_[KATEGORI]', 'INTEGER (6 kolom)', '>= 0', 'Penumpang Tunai E-Ticketing per kategori (Umum, Buruh, Pelajar, Lansia, Disabilitas, Veteran)'],
    ['DATA_KASIR', 'QRIS / TAP / SI_ANTENG_[KATEGORI]', 'INTEGER (18 kolom)', '>= 0', 'Rincian penumpang Non-Tunai (QRIS, Tapping, SiAnteng) per kategori'],
    ['DATA_KASIR', 'MANUAL_[KATEGORI]', 'INTEGER (6 kolom)', '>= 0', 'Penumpang tiket manual kertas per kategori'],
    ['DATA_KASIR', 'PPT_[KATEGORI]', 'INTEGER (6 kolom)', '>= 0', 'Penumpang dari halte PPT (pencatatan, tidak masuk hitungan setoran kasir)'],
    ['DATA_KASIR', 'TOTAL_* & SETORAN_*_RP', 'INTEGER / IDR', 'FORMULA EXCEL', 'Otomatis dihitung Excel (Tarif Umum Rp 5.000; selain Umum Rp 1.000)'],
    ['DATA_KASIR', 'ADA_LOST_FOUND & ID_BARANG_LF', 'ENUM / VARCHAR', 'FK -> DB_LOSTFOUND', 'Penanda dan ID barang jika ada laporan Lost & Found pada perjalanan ini'],
    ['REKAP_PER_ARMADA', 'ID_ARMADA .. TOTAL_PENDAPATAN_RP', 'SUMMARY VIEW', 'FORMULA SUMIF', 'Rekap total setoran Tunai, Non-Tunai, Manual, dan PPT per armada'],
  ]);

  return wb;
}

export async function downloadKasirExcel(
  records: KasirRecord[],
  options: { mode: ExcelExportMode; tanggalLabel?: string; petugasNama?: string }
): Promise<string> {
  const wb = await createKasirDatabaseWorkbook(records, options);
  const tgl = (options.tanggalLabel || tglHariIni()).replace(/[^0-9-]/g, '');
  const name =
    options.mode === 'template' ? 'Format_Database_Kasir.xlsx' : `Database_Input_Kasir_${tgl}.xlsx`;
  return saveWorkbookToBrowser(wb, name);
}

// ============================================================================
// 5. DB_LOSTFOUND (DB_LOSTFOUND + REKAP_STATUS_BARANG + REKAP_PER_ARMADA + STRUKTUR_DATABASE)
// ============================================================================
export function collectLostFoundRecords(
  kasirRecords: KasirRecord[],
  sheetItems: LostItemDisplay[] = []
): LostFoundData[] {
  const result: LostFoundData[] = [];
  const seenIds = new Set<string>();

  for (const row of kasirRecords) {
    if (row?.adaLostFound && row.lostFoundData) {
      const lf = row.lostFoundData;
      if (lf.ID_BARANG) seenIds.add(lf.ID_BARANG);
      result.push(lf);
    }
  }

  for (const s of sheetItems) {
    const id = s.id || `LF_SHEET_${result.length + 1}`;
    if (seenIds.has(id)) continue;
    seenIds.add(id);
    const tglNorm =
      s.tgl && s.tgl.includes('-') && s.tgl.split('-')[0].length === 2
        ? s.tgl.split('-').reverse().join('-')
        : s.tgl || tglHariIni();
    result.push({
      ID_BARANG: id,
      TANGGAL: tglNorm,
      JAM: '-',
      ID_PERJALANAN: '-',
      ID_ARMADA: s.lambung || '-',
      RIT: '-',
      KORIDOR: 'KOR01',
      LOKASI_DITEMUKAN: s.lokasi || '-',
      NMA_BARANG: s.barang || 'Barang Temuan',
      KATEGORI: s.kategori || 'Lainnya',
      WARNA: '-',
      MEREK: '-',
      DESKRIPSI: '-',
      FOTO_1: s.foto || '-',
      FOTO_2: s.foto2 || '-',
      DITEMUKAN_OLEH: '-',
      PENERIMA: 'Admin Kasir / Kantor Terminal',
      STATUS: s.status || 'DI_KANTOR',
      NAMA_PEMILIK: '-',
      NO_HP: '-',
      NO_IDENTITAS: '-',
      TANGGAL_DIAMBIL: '-',
      JAM_DIAMBIL: '-',
      PENERIMA_BARANG: '-',
      CATATAN: '-',
    });
  }

  return result;
}

export async function createLostFoundDatabaseWorkbook(
  records: LostFoundData[],
  options?: { mode?: ExcelExportMode; tanggalLabel?: string; petugasNama?: string }
): Promise<ExcelJSType.Workbook> {
  const ExcelJS = await getExcelJS();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'TEMAN ANTENG - Modul DB_LOSTFOUND';
  wb.created = new Date();

  const mode: ExcelExportMode = options?.mode || (records.length > 0 ? 'data' : 'template');
  const todayStr = options?.tanggalLabel || tglHariIni();
  const compactDate = todayStr.split('-').join('');

  const sourceRecords: LostFoundData[] =
    mode === 'template' && records.length === 0
      ? [
          {
            ID_BARANG: `LF_${compactDate}_0830_1001`,
            TANGGAL: todayStr,
            JAM: '08:30',
            ID_PERJALANAN: `KOR01-LB03R02${compactDate}`,
            ID_ARMADA: 'LB03',
            RIT: 'R02',
            KORIDOR: 'KOR01',
            LOKASI_DITEMUKAN: 'Kursi Tengah LB03',
            NMA_BARANG: 'Dompet Kulit Coklat (CONTOH)',
            KATEGORI: 'Dompet/Uang',
            WARNA: 'Coklat',
            MEREK: '-',
            DESKRIPSI: 'BARIS CONTOH STATUS DI_KANTOR (HAPUS SEBELUM PAKAI)',
            FOTO_1: '-',
            FOTO_2: '-',
            DITEMUKAN_OLEH: options?.petugasNama || 'Pramujasa LB03',
            PENERIMA: 'Admin Kasir / Kantor Terminal',
            STATUS: 'DI_KANTOR',
            NAMA_PEMILIK: '-',
            NO_HP: '-',
            NO_IDENTITAS: '-',
            TANGGAL_DIAMBIL: '-',
            JAM_DIAMBIL: '-',
            PENERIMA_BARANG: '-',
            CATATAN: 'Disimpan di loker kasir terminal',
          },
          {
            ID_BARANG: `LF_${compactDate}_1115_2045`,
            TANGGAL: todayStr,
            JAM: '11:15',
            ID_PERJALANAN: `KOR01-LB07R04${compactDate}`,
            ID_ARMADA: 'LB07',
            RIT: 'R04',
            KORIDOR: 'KOR01',
            LOKASI_DITEMUKAN: 'Rak Bagasi Atas LB07',
            NMA_BARANG: 'Tas Ransel Hitam (CONTOH)',
            KATEGORI: 'Pakaian/Tas',
            WARNA: 'Hitam',
            MEREK: 'Eiger',
            DESKRIPSI: 'BARIS CONTOH STATUS SUDAH_DIAMBIL',
            FOTO_1: '-',
            FOTO_2: '-',
            DITEMUKAN_OLEH: 'Pramujasa LB07',
            PENERIMA: 'Admin Kasir / Kantor Terminal',
            STATUS: 'SUDAH_DIAMBIL',
            NAMA_PEMILIK: 'Budi Santoso',
            NO_HP: '081234567890',
            NO_IDENTITAS: '3302010101900001',
            TANGGAL_DIAMBIL: todayStr,
            JAM_DIAMBIL: '14:20',
            PENERIMA_BARANG: 'Budi Santoso (Pemilik)',
            CATATAN: 'Sudah diverifikasi KTP dan diserahkan ke pemilik',
          },
          {
            ID_BARANG: `LF_${compactDate}_1340_3099`,
            TANGGAL: todayStr,
            JAM: '13:40',
            ID_PERJALANAN: `KOR01-LB01R05${compactDate}`,
            ID_ARMADA: 'LB01',
            RIT: 'R05',
            KORIDOR: 'KOR01',
            LOKASI_DITEMUKAN: 'Halte Bukateja / Bangku Tunggu',
            NMA_BARANG: 'Botol Minum Stainless (CONTOH)',
            KATEGORI: 'Lainnya',
            WARNA: 'Biru',
            MEREK: 'Corkcicle',
            DESKRIPSI: 'BARIS CONTOH STATUS DISIMPAN_HALTE',
            FOTO_1: '-',
            FOTO_2: '-',
            DITEMUKAN_OLEH: 'Petugas PPT Halte Bukateja',
            PENERIMA: 'Pos Halte Bukateja',
            STATUS: 'DISIMPAN_HALTE',
            NAMA_PEMILIK: '-',
            NO_HP: '-',
            NO_IDENTITAS: '-',
            TANGGAL_DIAMBIL: '-',
            JAM_DIAMBIL: '-',
            PENERIMA_BARANG: '-',
            CATATAN: 'Menunggu pengambilan atau dikirim ke kasir terminal',
          },
        ]
      : records;

  const wsData = wb.addWorksheet('DB_LOSTFOUND', {
    views: [{ state: 'frozen', xSplit: 2, ySplit: 1 }],
  });

  const headers = [
    'ID_BARANG',
    'TANGGAL',
    'JAM',
    'ID_PERJALANAN',
    'ID_ARMADA',
    'RIT',
    'KORIDOR',
    'LOKASI_DITEMUKAN',
    'NMA_BARANG',
    'KATEGORI',
    'WARNA',
    'MEREK',
    'DESKRIPSI',
    'FOTO_1',
    'FOTO_2',
    'DITEMUKAN_OLEH',
    'PENERIMA',
    'STATUS',
    'NAMA_PEMILIK',
    'NO_HP',
    'NO_IDENTITAS',
    'TANGGAL_DIAMBIL',
    'JAM_DIAMBIL',
    'PENERIMA_BARANG',
    'CATATAN',
  ];

  wsData.columns = headers.map((h, i) => ({
    header: h,
    width: i === 0 || i === 3 || i === 7 || i === 8 || i === 12 || i === 24 ? 26 : 16,
  }));

  const hdr = wsData.getRow(1);
  hdr.height = 30;
  hdr.eachCell((cell, colNumber) => {
    let fillHex = 'FF6D28D9'; // Identitas & Armada (Violet-700)
    if (colNumber >= 8 && colNumber <= 15) fillHex = 'FF0E7490'; // Detail Barang & Foto (Cyan-700)
    else if (colNumber >= 16 && colNumber <= 18) fillHex = 'FF047857'; // Petugas & Status (Emerald-700)
    else if (colNumber >= 19) fillHex = 'FF1E3A8A'; // Serah Terima Pemilik (Blue-900)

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

  sourceRecords.forEach((lf, idx) => {
    const f1 = lf.FOTO_1 || lf.foto1 || '-';
    const f2 = lf.FOTO_2 || lf.foto2 || '-';
    const row = wsData.addRow([
      lf.ID_BARANG,
      lf.TANGGAL || todayStr,
      lf.JAM || '-',
      lf.ID_PERJALANAN || '-',
      lf.ID_ARMADA || '-',
      lf.RIT || '-',
      lf.KORIDOR || 'KOR01',
      lf.LOKASI_DITEMUKAN || '-',
      lf.NMA_BARANG || '-',
      lf.KATEGORI || 'Lainnya',
      lf.WARNA || '-',
      lf.MEREK || '-',
      lf.DESKRIPSI || '-',
      f1.startsWith('data:image/') ? '[Foto Base64 Tersimpan di Aplikasi]' : f1,
      f2.startsWith('data:image/') ? '[Foto Base64 Tersimpan di Aplikasi]' : f2,
      lf.DITEMUKAN_OLEH || '-',
      lf.PENERIMA || 'Admin Kasir / Kantor Terminal',
      lf.STATUS || 'DI_KANTOR',
      lf.NAMA_PEMILIK || '-',
      lf.NO_HP || '-',
      lf.NO_IDENTITAS || '-',
      lf.TANGGAL_DIAMBIL || '-',
      lf.JAM_DIAMBIL || '-',
      lf.PENERIMA_BARANG || '-',
      lf.CATATAN || '-',
    ]);
    applyDataBorders(row, idx % 2 === 1);
    row.getCell(1).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF5B21B6' } };
    row.getCell(18).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
  });

  wsData.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: headers.length },
  };

  // SHEET 2: REKAP_STATUS_BARANG
  const wsRekap = wb.addWorksheet('REKAP_STATUS_BARANG', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });
  wsRekap.columns = [
    { header: 'STATUS_BARANG', width: 24 },
    { header: 'JUMLAH_BARANG', width: 18 },
    { header: 'KETERANGAN', width: 46 },
  ];
  styleHeaderRow(wsRekap.getRow(1), 'FF4C1D95');

  const statusDefs = [
    ['DI_KANTOR', 'Barang masih diamankan di kantor/pos terminal'],
    ['SUDAH_DIAMBIL', 'Barang sudah diserahkan kembali kepada pemilik'],
    ['DISIMPAN_HALTE', 'Barang sementara disimpan di halte petugas PPT'],
  ];
  statusDefs.forEach(([st, ket], idx) => {
    const rNum = idx + 2;
    const row = wsRekap.addRow([st, { formula: `COUNTIF(DB_LOSTFOUND!$R:$R,A${rNum})` }, ket]);
    applyDataBorders(row, idx % 2 === 1);
    row.getCell(1).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    row.getCell(2).numFmt = '#,##0';
    row.getCell(2).alignment = { horizontal: 'right', vertical: 'middle' };
  });
  const totRow = wsRekap.addRow([
    'TOTAL SEMUA BARANG',
    { formula: 'COUNTA(DB_LOSTFOUND!A2:A10000)' },
    'Total seluruh laporan barang tertinggal pada sheet DB_LOSTFOUND',
  ]);
  styleGrandTotalRow(totRow, 2, 2);

  // SHEET 3: REKAP_PER_ARMADA
  const wsArmada = wb.addWorksheet('REKAP_PER_ARMADA', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });
  wsArmada.columns = [
    { header: 'ID_ARMADA', width: 16 },
    { header: 'TOTAL_TEMUAN', width: 18 },
    { header: 'DI_KANTOR', width: 16 },
    { header: 'SUDAH_DIAMBIL', width: 18 },
    { header: 'DISIMPAN_HALTE', width: 18 },
  ];
  styleHeaderRow(wsArmada.getRow(1), 'FF1E3A8A');

  LIST_LB.forEach((armada, idx) => {
    const rNum = idx + 2;
    const row = wsArmada.addRow([
      armada,
      { formula: `COUNTIF(DB_LOSTFOUND!$E:$E,A${rNum})` },
      { formula: `COUNTIFS(DB_LOSTFOUND!$E:$E,A${rNum},DB_LOSTFOUND!$R:$R,"DI_KANTOR")` },
      { formula: `COUNTIFS(DB_LOSTFOUND!$E:$E,A${rNum},DB_LOSTFOUND!$R:$R,"SUDAH_DIAMBIL")` },
      { formula: `COUNTIFS(DB_LOSTFOUND!$E:$E,A${rNum},DB_LOSTFOUND!$R:$R,"DISIMPAN_HALTE")` },
    ]);
    applyDataBorders(row, idx % 2 === 1);
    row.getCell(1).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    row.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };
    for (let c = 2; c <= 5; c++) {
      row.getCell(c).numFmt = '#,##0';
      row.getCell(c).alignment = { horizontal: 'right', vertical: 'middle' };
    }
  });

  const lastArmRow = LIST_LB.length + 1;
  styleGrandTotalRow(
    wsArmada.addRow([
      'GRAND TOTAL',
      { formula: `SUM(B2:B${lastArmRow})` },
      { formula: `SUM(C2:C${lastArmRow})` },
      { formula: `SUM(D2:D${lastArmRow})` },
      { formula: `SUM(E2:E${lastArmRow})` },
    ]),
    2,
    5
  );

  addStrukturSheet(wb, [
    ['DB_LOSTFOUND', 'ID_BARANG', 'VARCHAR(40)', 'PRIMARY KEY', 'ID unik barang tertinggal (format: LF_YYYYMMDD_HHmm_XXXX)'],
    ['DB_LOSTFOUND', 'TANGGAL & JAM', 'DATE / TIME', 'REQUIRED', 'Tanggal (YYYY-MM-DD) dan jam (HH:mm) penemuan barang'],
    ['DB_LOSTFOUND', 'ID_PERJALANAN / ID_ARMADA / RIT / KORIDOR', 'VARCHAR', 'FK -> DATA_KASIR', 'Identitas bus/armada dan rit saat barang ditemukan'],
    ['DB_LOSTFOUND', 'LOKASI_DITEMUKAN', 'VARCHAR(100)', 'REQUIRED', 'Lokasi spesifik temuan (kursi bus atau area halte)'],
    ['DB_LOSTFOUND', 'NMA_BARANG / KATEGORI / WARNA / MEREK / DESKRIPSI', 'VARCHAR', 'REQUIRED', 'Identitas fisik lengkap barang tertinggal'],
    ['DB_LOSTFOUND', 'FOTO_1 & FOTO_2', 'TEXT / URL', 'OPSIONAL', 'Link Google Drive / URL foto dokumentasi barang'],
    ['DB_LOSTFOUND', 'DITEMUKAN_OLEH & PENERIMA', 'VARCHAR(80)', 'REQUIRED', 'Nama petugas penemu dan penerima/penyimpan barang'],
    ['DB_LOSTFOUND', 'STATUS', 'ENUM', 'REQUIRED', 'DI_KANTOR | SUDAH_DIAMBIL | DISIMPAN_HALTE'],
    ['DB_LOSTFOUND', 'NAMA_PEMILIK .. PENERIMA_BARANG', 'VARCHAR', 'SERAH TERIMA', 'Data verifikasi pemilik saat pengambilan (nama, no HP, KTP/SIM, tgl & jam)'],
    ['DB_LOSTFOUND', 'CATATAN', 'TEXT', 'OPSIONAL', 'Catatan tambahan penyerahan atau kondisi barang'],
    ['REKAP_STATUS_BARANG', 'STATUS_BARANG .. JUMLAH_BARANG', 'SUMMARY VIEW', 'FORMULA COUNTIF', 'Rekap otomatis jumlah barang per status dari sheet DB_LOSTFOUND'],
    ['REKAP_PER_ARMADA', 'ID_ARMADA .. DISIMPAN_HALTE', 'SUMMARY VIEW', 'FORMULA COUNTIFS', 'Rekap jumlah barang temuan & statusnya per armada LB01-LBC01'],
  ]);

  return wb;
}

export async function downloadLostFoundExcel(
  records: LostFoundData[],
  options: { mode: ExcelExportMode; tanggalLabel?: string; petugasNama?: string }
): Promise<string> {
  const wb = await createLostFoundDatabaseWorkbook(records, options);
  const tgl = (options.tanggalLabel || tglHariIni()).replace(/[^0-9-]/g, '');
  const name =
    options.mode === 'template'
      ? 'Format_Database_DB_LOSTFOUND.xlsx'
      : `Database_DB_LOSTFOUND_${tgl}.xlsx`;
  return saveWorkbookToBrowser(wb, name);
}
