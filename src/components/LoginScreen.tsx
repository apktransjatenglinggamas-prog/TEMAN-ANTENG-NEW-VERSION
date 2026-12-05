import { FormEvent, useState } from 'react';
import { Eye, EyeOff, Moon, RefreshCw, Sun } from 'lucide-react';
import { ThemeMode } from '../App';
import {
  ManifestRecord,
  MasterPetugasItem,
  MasterPramudiItem,
  MasterPramujasaItem,
  OperasionalMap,
  OperasionalRecord,
  RoleType,
  ToastType,
  UserLoginRecord,
} from '../types/anteng';
import {
  getTerminalAwalFromMasterRit,
  jamSekarangHHMM,
  kirimAbsensiServer,
  normalRoleLogin,
  pad2,
  tglHariIni,
} from '../utils/anteng';
import { BrandLogo } from './BrandLogo';

interface LoginScreenProps {
  users: UserLoginRecord[];
  usersLoaded: boolean;
  usersError: string | null;
  onReloadUsers: () => Promise<UserLoginRecord[]>;
  onReloadOperasional?: () => Promise<OperasionalMap>;
  onReloadManifest?: () => Promise<ManifestRecord[]>;
  onLoginSuccess: (user: UserLoginRecord, role: RoleType) => void;
  showToast: (msg: string, type?: ToastType) => void;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  dataOperasional?: OperasionalMap;
  dataManifest?: ManifestRecord[];
  masterPramudi?: MasterPramudiItem[];
  masterPramujasa?: MasterPramujasaItem[];
  masterPetugasTimer?: MasterPetugasItem[];
  masterPetugasPpa?: MasterPetugasItem[];
  masterKasir?: MasterPetugasItem[];
}

const ALLOWED_ROLE_CHANGE = ['PRAMUJASA', 'TIMER', 'PPA', 'PPT'] as const;
const LOGIN_INFO_STORAGE_KEY = 'anteng_login_info';

function normText(v: string | undefined | null): string {
  return String(v || '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function normTanggalOperasional(raw: string | undefined | null): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const gvizDate = s.match(/^Date\((\d+),(\d+),(\d+)/i);
  if (gvizDate) {
    const y = Number(gvizDate[1]);
    const m = Number(gvizDate[2]) + 1;
    const d = Number(gvizDate[3]);
    return `${y}-${pad2(m)}-${pad2(d)}`;
  }
  const slash = s.match(/^(\d{1,2})[/\-](\d{1,2})[/\-](\d{4})$/);
  if (slash) {
    return `${slash[3]}-${pad2(slash[2])}-${pad2(slash[1])}`;
  }
  const iso = s.match(/^(\d{4})[/\-](\d{1,2})[/\-](\d{1,2})/);
  if (iso) {
    return `${iso[1]}-${pad2(iso[2])}-${pad2(iso[3])}`;
  }
  return '';
}

function toRoleType(roleNorm: string): RoleType {
  if (roleNorm === 'TIMER') return 'Timer';
  if (roleNorm === 'PPA') return 'PPA';
  if (roleNorm === 'PRAMUJASA') return 'Pramujasa';
  if (roleNorm === 'PPT') return 'PPT';
  return 'Kasir';
}

function inferShiftFromRit(ritList: string[]): string {
  const nums = ritList
    .map((r) => parseInt(String(r || '').replace(/\D/g, ''), 10))
    .filter((n) => !isNaN(n));
  if (nums.length === 0) return '-';
  const hasPagi = nums.some((n) => n >= 1 && n <= 4);
  const hasSore = nums.some((n) => n >= 5);
  if (hasPagi && !hasSore) return 'SHIFT 1';
  if (hasSore && !hasPagi) return 'SHIFT 2';
  return 'SHIFT 1 & 2';
}

function stripTrailingDigits(v: string): string {
  return v.replace(/\d+$/g, '').trim();
}

function matchPetugasMaster<T extends { id: string; nama: string }>(
  user: UserLoginRecord,
  list: T[]
): T | undefined {
  if (!list.length) return undefined;
  const namaNorm = normText(user.nama || user.username);
  const userNorm = normText(user.username);
  const namaNoDigit = stripTrailingDigits(namaNorm);
  const userNoDigit = stripTrailingDigits(userNorm);
  const namaWords = namaNoDigit.split(' ').filter(Boolean);
  const firstWord = namaWords[0] || '';
  const secondWord = namaWords[1] || '';

  let bestItem: T | undefined;
  let bestScore = 0;

  for (const item of list) {
    const pId = normText(item.id);
    const pNama = normText(item.nama);
    if (!pNama && !pId) continue;
    const pWords = pNama.split(' ').filter(Boolean);
    const pFirst = pWords[0] || '';
    const pSecond = pWords[1] || '';

    let score = 0;
    if (
      pNama === namaNorm ||
      pNama === namaNoDigit ||
      pId === namaNorm ||
      pId === userNorm
    ) {
      score = 100;
    } else if (
      namaNorm.length >= 3 &&
      (pNama.startsWith(namaNorm) || namaNorm.startsWith(pNama))
    ) {
      score = 80;
    } else if (
      namaNoDigit.length >= 3 &&
      (pNama.startsWith(namaNoDigit) || namaNoDigit.startsWith(pNama))
    ) {
      score = 75;
    } else if (
      firstWord.length >= 3 &&
      firstWord === pFirst &&
      secondWord &&
      pSecond &&
      (secondWord.startsWith(pSecond) ||
        pSecond.startsWith(secondWord) ||
        secondWord[0] === pSecond[0])
    ) {
      score = 65;
    } else if (firstWord.length >= 3 && firstWord === pFirst) {
      score = 45;
    } else if (
      userNoDigit.length >= 3 &&
      (pFirst === userNoDigit || pNama.startsWith(userNoDigit))
    ) {
      score = 35;
    }

    if (score > bestScore) {
      bestScore = score;
      bestItem = item;
    }
  }

  return bestItem;
}

function parseKeyValAssignments(raw: string | undefined): { key: string; id: string }[] {
  const s = String(raw || '').trim();
  if (!s) return [];
  return s
    .split(/[|,;]+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const sepIdx = part.search(/[=:]/);
      if (sepIdx >= 0) {
        return {
          key: normText(part.slice(0, sepIdx)),
          id: normText(part.slice(sepIdx + 1)),
        };
      }
      return { key: '', id: normText(part) };
    })
    .filter((item) => Boolean(item.id));
}

function formatPosPpaLabel(posKey: string): string {
  const k = normText(posKey);
  if (!k) return '';
  if (k === 'JOMPO') return 'POS JOMPO';
  if (k === 'PBG' || k === 'PURBALINGGA') return 'POS PURBALINGGA';
  return k.startsWith('POS ') ? k : `POS ${k}`;
}

function formatTerminalLabel(termKey: string): string {
  const k = normText(termKey);
  if (!k) return '';
  if (k === 'BP' || k === 'BULUPITU') return 'TERMINAL BULUPITU';
  if (k === 'BK' || k === 'BUKATEJA') return 'TERMINAL BUKATEJA';
  return k.startsWith('TERMINAL ') ? k : `TERMINAL ${k}`;
}

function combineShiftLabels(hasS1: boolean, hasS2: boolean): string {
  if (hasS1 && hasS2) return 'SHIFT 1 & 2';
  if (hasS1) return 'SHIFT 1';
  if (hasS2) return 'SHIFT 2';
  return '-';
}

interface PenugasanInfo {
  tanggal: string;
  roleAwal: string;
  ringkasanLabel: string;
  noLambung: string;
  shift: string;
  namaPramudi: string;
  polaOperasional: string;
  posLokasi: string;
  idManifest?: string;
  jumlahRit: number;
  jumlahRitKasir: number;
  jadwalTerdeteksi: boolean;
}

function buildPenugasanInfoFromManifest(
  user: UserLoginRecord,
  refManifest: ManifestRecord[],
  refOpsRows: OperasionalRecord[],
  masterPramudi: MasterPramudiItem[],
  masterPramujasa: MasterPramujasaItem[],
  masterPetugasTimer: MasterPetugasItem[],
  masterPetugasPpa: MasterPetugasItem[],
  masterKasir: MasterPetugasItem[]
): PenugasanInfo {
  const today = tglHariIni();
  const roleBase = normalRoleLogin(user.role);
  const defaultPola =
    refManifest.find((m) => m.polaOperasional)?.polaOperasional ||
    refOpsRows.find((r) => r.polaOperasional)?.polaOperasional ||
    'REGULER';

  if (roleBase === 'PPT') {
    const matchedPj = matchPetugasMaster(user, masterPramujasa);
    const pptKeyNorm = matchedPj ? normText(matchedPj.id) : normText(user.nama || user.username);

    let pptBpS1 = false;
    let pptBpS2 = false;
    let pptBkS1 = false;
    let pptBkS2 = false;
    const pptMatchedManifests: ManifestRecord[] = [];

    for (const m of refManifest) {
      let rowMatchedPpt = false;
      for (const a of parseKeyValAssignments(m.idPptBulupitu)) {
        if (a.id === pptKeyNorm) {
          rowMatchedPpt = true;
          if (a.key.includes('2')) pptBpS2 = true;
          else pptBpS1 = true;
        }
      }
      for (const a of parseKeyValAssignments(m.idPptBukateja)) {
        if (a.id === pptKeyNorm) {
          rowMatchedPpt = true;
          if (a.key.includes('2')) pptBkS2 = true;
          else pptBkS1 = true;
        }
      }
      if (rowMatchedPpt) pptMatchedManifests.push(m);
    }

    const hasPptBp = pptBpS1 || pptBpS2;
    const hasPptBk = pptBkS1 || pptBkS2;
    const hasPpt = hasPptBp || hasPptBk;

    if (hasPpt) {
      const terminals: string[] = [];
      if (hasPptBp) terminals.push('TERMINAL BULUPITU');
      if (hasPptBk) terminals.push('TERMINAL BUKATEJA');
      const posLokasi = terminals.join(' & ');
      const shift = combineShiftLabels(pptBpS1 || pptBkS1, pptBpS2 || pptBkS2);
      const polaOperasional = pptMatchedManifests[0]?.polaOperasional || defaultPola;

      return {
        tanggal: today,
        roleAwal: 'PPT',
        ringkasanLabel: `PPT - ${posLokasi}`,
        noLambung: '',
        shift,
        namaPramudi: '',
        polaOperasional,
        posLokasi,
        jumlahRit: 0,
        jumlahRitKasir: 0,
        jadwalTerdeteksi: true,
      };
    }

    return {
      tanggal: today,
      roleAwal: 'PPT',
      ringkasanLabel: 'PPT (PETUGAS PENJUAL TIKET)',
      noLambung: '',
      shift: '-',
      namaPramudi: '',
      polaOperasional: defaultPola,
      posLokasi: matchedPj?.awalOperasional || 'HALTE (NON-ARMADA)',
      jumlahRit: 0,
      jumlahRitKasir: 0,
      jadwalTerdeteksi: false,
    };
  }

  if (roleBase === 'PRAMUJASA') {
    const matchedPj = matchPetugasMaster(user, masterPramujasa);
    const pjKeyNorm = matchedPj ? normText(matchedPj.id) : normText(user.nama || user.username);

    const s1Rows = refManifest.filter((m) => normText(m.idPramujasaShift1) === pjKeyNorm);
    const s2Rows = refManifest.filter((m) => normText(m.idPramujasaShift2) === pjKeyNorm);
    const pjRowsMap = new Map<string, ManifestRecord>();
    for (const m of [...s1Rows, ...s2Rows]) {
      pjRowsMap.set(m.idManifest, m);
    }
    const pjRows = Array.from(pjRowsMap.values());

    if (pjRows.length > 0) {
      const busList = Array.from(
        new Set(pjRows.map((m) => m.idArmada).filter(Boolean))
      );
      const noLambung = busList.join(' / ') || '-';
      const shift = combineShiftLabels(s1Rows.length > 0, s2Rows.length > 0);
      const polaOperasional = pjRows[0]?.polaOperasional || defaultPola;
      const pramudiNames = Array.from(
        new Set(
          pjRows
            .map((m) => {
              const pid = m.idPramudi || '';
              if (!pid) return '';
              const matchedPr = masterPramudi.find(
                (p) => normText(p.id) === normText(pid)
              );
              return matchedPr?.nama || pid;
            })
            .filter(Boolean)
        )
      );
      const namaPramudi = pramudiNames.join(' / ') || '-';

      return {
        tanggal: today,
        roleAwal: 'PRAMUJASA',
        ringkasanLabel: noLambung !== '-' ? `PRAMUJASA ${noLambung}` : 'PRAMUJASA',
        noLambung,
        shift,
        namaPramudi,
        polaOperasional,
        posLokasi: '-',
        jumlahRit: 0,
        jumlahRitKasir: 0,
        jadwalTerdeteksi: true,
      };
    }

    let pptBpS1 = false;
    let pptBpS2 = false;
    let pptBkS1 = false;
    let pptBkS2 = false;
    const pptMatchedManifests: ManifestRecord[] = [];

    for (const m of refManifest) {
      let rowMatchedPpt = false;
      for (const a of parseKeyValAssignments(m.idPptBulupitu)) {
        if (a.id === pjKeyNorm) {
          rowMatchedPpt = true;
          if (a.key.includes('2')) pptBpS2 = true;
          else pptBpS1 = true;
        }
      }
      for (const a of parseKeyValAssignments(m.idPptBukateja)) {
        if (a.id === pjKeyNorm) {
          rowMatchedPpt = true;
          if (a.key.includes('2')) pptBkS2 = true;
          else pptBkS1 = true;
        }
      }
      if (rowMatchedPpt) pptMatchedManifests.push(m);
    }

    const hasPptBp = pptBpS1 || pptBpS2;
    const hasPptBk = pptBkS1 || pptBkS2;
    if (hasPptBp || hasPptBk) {
      const terminals: string[] = [];
      if (hasPptBp) terminals.push('TERMINAL BULUPITU');
      if (hasPptBk) terminals.push('TERMINAL BUKATEJA');
      const posLokasi = terminals.join(' & ');
      const shift = combineShiftLabels(pptBpS1 || pptBkS1, pptBpS2 || pptBkS2);
      const polaOperasional = pptMatchedManifests[0]?.polaOperasional || defaultPola;

      return {
        tanggal: today,
        roleAwal: 'PPT',
        ringkasanLabel: `PPT - ${posLokasi}`,
        noLambung: '',
        shift,
        namaPramudi: '',
        polaOperasional,
        posLokasi,
        jumlahRit: 0,
        jumlahRitKasir: 0,
        jadwalTerdeteksi: true,
      };
    }

    return {
      tanggal: today,
      roleAwal: 'PRAMUJASA',
      ringkasanLabel: 'PRAMUJASA',
      noLambung: '-',
      shift: '-',
      namaPramudi: '-',
      polaOperasional: defaultPola,
      posLokasi: '-',
      jumlahRit: 0,
      jumlahRitKasir: 0,
      jadwalTerdeteksi: false,
    };
  }

  if (roleBase === 'TIMER') {
    const matchedTm = matchPetugasMaster(user, masterPetugasTimer);
    const tmKeyNorm = matchedTm ? normText(matchedTm.id) : normText(user.nama || user.username);
    let hasS1 = false;
    let hasS2 = false;
    const termSet = new Set<string>();
    const matchedRows: ManifestRecord[] = [];

    for (const m of refManifest) {
      let hitRow = false;
      for (const a of parseKeyValAssignments(m.idTimerShift1)) {
        if (a.id === tmKeyNorm) {
          hasS1 = true;
          hitRow = true;
          const lbl = formatTerminalLabel(a.key);
          if (lbl) termSet.add(lbl);
        }
      }
      for (const a of parseKeyValAssignments(m.idTimerShift2)) {
        if (a.id === tmKeyNorm) {
          hasS2 = true;
          hitRow = true;
          const lbl = formatTerminalLabel(a.key);
          if (lbl) termSet.add(lbl);
        }
      }
      if (hitRow) matchedRows.push(m);
    }

    const posLokasi =
      Array.from(termSet).join(' & ') ||
      (matchedTm?.awalOperasional ? formatTerminalLabel(matchedTm.awalOperasional) : '') ||
      'TERMINAL (BP / BK)';
    const shift = combineShiftLabels(hasS1, hasS2);
    const polaOperasional = matchedRows[0]?.polaOperasional || defaultPola;
    const ritCount = refOpsRows.filter(
      (r) => normText(r.idTimer) === tmKeyNorm
    ).length;

    return {
      tanggal: today,
      roleAwal: 'TIMER',
      ringkasanLabel:
        matchedRows.length > 0 ? `TIMER - ${posLokasi}` : `TIMER - ${polaOperasional}`,
      noLambung: '',
      shift,
      namaPramudi: '',
      polaOperasional,
      posLokasi,
      jumlahRit: ritCount,
      jumlahRitKasir: 0,
      jadwalTerdeteksi: matchedRows.length > 0,
    };
  }

  if (roleBase === 'PPA') {
    const matchedPpa = matchPetugasMaster(user, masterPetugasPpa);
    const ppaKeyNorm = matchedPpa ? normText(matchedPpa.id) : normText(user.nama || user.username);
    let hasS1 = false;
    let hasS2 = false;
    const posSet = new Set<string>();
    const matchedRows: ManifestRecord[] = [];

    for (const m of refManifest) {
      let hitRow = false;
      for (const a of parseKeyValAssignments(m.idPpaShift1)) {
        if (a.id === ppaKeyNorm) {
          hasS1 = true;
          hitRow = true;
          const lbl = formatPosPpaLabel(a.key);
          if (lbl) posSet.add(lbl);
        }
      }
      for (const a of parseKeyValAssignments(m.idPpaShift2)) {
        if (a.id === ppaKeyNorm) {
          hasS2 = true;
          hitRow = true;
          const lbl = formatPosPpaLabel(a.key);
          if (lbl) posSet.add(lbl);
        }
      }
      if (hitRow) matchedRows.push(m);
    }

    const posLokasi =
      Array.from(posSet).join(' & ') ||
      (matchedPpa?.awalOperasional ? formatPosPpaLabel(matchedPpa.awalOperasional) : '') ||
      'POS JOMPO / PURBALINGGA';
    const shift = combineShiftLabels(hasS1, hasS2);
    const polaOperasional = matchedRows[0]?.polaOperasional || defaultPola;
    const ritCount = refOpsRows.filter((r) =>
      parseKeyValAssignments(r.idPpa).some((a) => a.id === ppaKeyNorm)
    ).length;

    return {
      tanggal: today,
      roleAwal: 'PPA',
      ringkasanLabel: matchedRows.length > 0 ? `PPA - ${posLokasi}` : 'PPA',
      noLambung: '',
      shift,
      namaPramudi: '',
      polaOperasional,
      posLokasi,
      jumlahRit: ritCount,
      jumlahRitKasir: 0,
      jadwalTerdeteksi: matchedRows.length > 0,
    };
  }

  if (roleBase === 'KASIR') {
    const matchedKsr = matchPetugasMaster(user, masterKasir);
    const ksrKeyNorm = matchedKsr ? normText(matchedKsr.id) : normText(user.nama || user.username);
    let hasS1 = false;
    let hasS2 = false;
    const termSet = new Set<string>();
    const matchedRows: ManifestRecord[] = [];

    for (const m of refManifest) {
      let hitRow = false;
      for (const a of parseKeyValAssignments(m.idKasirShift1)) {
        if (a.id === ksrKeyNorm) {
          hasS1 = true;
          hitRow = true;
          const lbl = formatTerminalLabel(a.key);
          if (lbl) termSet.add(lbl);
        }
      }
      for (const a of parseKeyValAssignments(m.idKasirShift2)) {
        if (a.id === ksrKeyNorm) {
          hasS2 = true;
          hitRow = true;
          const lbl = formatTerminalLabel(a.key);
          if (lbl) termSet.add(lbl);
        }
      }
      if (hitRow) matchedRows.push(m);
    }

    const posLokasi =
      Array.from(termSet).join(' & ') ||
      (matchedKsr?.awalOperasional ? formatTerminalLabel(matchedKsr.awalOperasional) : '') ||
      'KASIR';
    const shift = combineShiftLabels(hasS1, hasS2);
    const polaOperasional = matchedRows[0]?.polaOperasional || defaultPola;
    const ritTugasCount = refOpsRows.filter(
      (r) => normText(r.idKasir) === ksrKeyNorm
    ).length;

    return {
      tanggal: today,
      roleAwal: 'KASIR',
      ringkasanLabel:
        posLokasi !== 'KASIR' ? `ADMIN KASIR - ${posLokasi}` : 'ADMIN KASIR',
      noLambung: '',
      shift,
      namaPramudi: '',
      polaOperasional,
      posLokasi,
      jumlahRit: ritTugasCount || matchedRows.length,
      jumlahRitKasir: refOpsRows.length || refManifest.length,
      jadwalTerdeteksi: matchedRows.length > 0,
    };
  }

  return {
    tanggal: today,
    roleAwal: roleBase,
    ringkasanLabel: roleBase || '-',
    noLambung: '',
    shift: '-',
    namaPramudi: '',
    polaOperasional: defaultPola,
    posLokasi: '-',
    jumlahRit: 0,
    jumlahRitKasir: 0,
    jadwalTerdeteksi: false,
  };
}

function buildPenugasanInfo(
  user: UserLoginRecord,
  dataOperasional: OperasionalMap,
  dataManifest: ManifestRecord[],
  masterPramudi: MasterPramudiItem[],
  masterPramujasa: MasterPramujasaItem[],
  masterPetugasTimer: MasterPetugasItem[],
  masterPetugasPpa: MasterPetugasItem[],
  masterKasir: MasterPetugasItem[]
): PenugasanInfo {
  const today = tglHariIni();
  const todayCompact = today.replace(/-/g, '');
  const roleBase = normalRoleLogin(user.role);

  const allOpsRows = Object.values(dataOperasional || {});
  const todayOpsRows = allOpsRows.filter(
    (r) =>
      String(r.idPerjalanan || '').toUpperCase().endsWith(todayCompact) ||
      normTanggalOperasional(r.tanggalOperasional) === today
  );
  const refOpsRows = todayOpsRows.length > 0 ? todayOpsRows : allOpsRows;

  const todayManifest = (dataManifest || []).filter(
    (m) =>
      normTanggalOperasional(m.tanggalOperasional) === today ||
      String(m.idManifest || '').toUpperCase().includes(todayCompact)
  );
  const activeTodayManifest = todayManifest.filter(
    (m) => !m.statusOperasional || ['AKTIF', 'ACTIVE'].includes(normText(m.statusOperasional))
  );
  const refManifest =
    activeTodayManifest.length > 0
      ? activeTodayManifest
      : todayManifest.length > 0
      ? todayManifest
      : dataManifest || [];

  if (refManifest.length > 0) {
    return buildPenugasanInfoFromManifest(
      user,
      refManifest,
      refOpsRows,
      masterPramudi,
      masterPramujasa,
      masterPetugasTimer,
      masterPetugasPpa,
      masterKasir
    );
  }

  const refRows = refOpsRows;
  const defaultPola =
    refRows.find((r) => r.polaOperasional)?.polaOperasional || 'REGULER';

  if (roleBase === 'PPT') {
    const matchedPj = matchPetugasMaster(user, masterPramujasa);
    const pptKeyNorm = matchedPj ? normText(matchedPj.id) : normText(user.nama || user.username);

    const pptBpRows: OperasionalRecord[] = refRows.filter(
      (r) => normText(r.idPptBulupitu) === pptKeyNorm
    );
    const pptBkRows: OperasionalRecord[] = refRows.filter(
      (r) => normText(r.idPptBukateja) === pptKeyNorm
    );

    if (pptBpRows.length > 0 || pptBkRows.length > 0) {
      const seen = new Set<string>();
      const pptRows: OperasionalRecord[] = [];
      for (const r of [...pptBpRows, ...pptBkRows]) {
        const key = String(r.idPerjalanan || '').toUpperCase();
        if (!seen.has(key)) {
          seen.add(key);
          pptRows.push(r);
        }
      }
      const terminals: string[] = [];
      if (pptBpRows.length > 0) terminals.push('TERMINAL BULUPITU');
      if (pptBkRows.length > 0) terminals.push('TERMINAL BUKATEJA');
      const posLokasi = terminals.join(' & ');
      const shift = inferShiftFromRit(pptRows.map((r) => r.rit || ''));
      const polaOperasional = pptRows[0]?.polaOperasional || defaultPola;

      return {
        tanggal: today,
        roleAwal: 'PPT',
        ringkasanLabel: `PPT - ${posLokasi}`,
        noLambung: '',
        shift,
        namaPramudi: '',
        polaOperasional,
        posLokasi,
        jumlahRit: 0,
        jumlahRitKasir: 0,
        jadwalTerdeteksi: true,
      };
    }

    return {
      tanggal: today,
      roleAwal: 'PPT',
      ringkasanLabel: 'PPT (PETUGAS PENJUAL TIKET)',
      noLambung: '',
      shift: '-',
      namaPramudi: '',
      polaOperasional: defaultPola,
      posLokasi: matchedPj?.awalOperasional || 'HALTE (NON-ARMADA)',
      jumlahRit: 0,
      jumlahRitKasir: 0,
      jadwalTerdeteksi: false,
    };
  }

  if (roleBase === 'PRAMUJASA') {
    const matchedPj = matchPetugasMaster(user, masterPramujasa);
    const pjKeyNorm = matchedPj ? normText(matchedPj.id) : normText(user.nama || user.username);

    const pjRows: OperasionalRecord[] = refRows.filter(
      (r) => normText(r.idPramujasa) === pjKeyNorm
    );

    if (pjRows.length > 0) {
      const busList = Array.from(
        new Set(pjRows.map((r) => String(r.idArmada || '').trim()).filter(Boolean))
      );
      const noLambung = busList.join(' / ') || '-';
      const shift = inferShiftFromRit(pjRows.map((r) => r.rit || ''));
      const polaOperasional = pjRows[0]?.polaOperasional || defaultPola;
      const pramudiNames = Array.from(
        new Set(
          pjRows
            .map((r) => {
              const pid = r.idPramudi || '';
              if (!pid) return '';
              const matchedPr = masterPramudi.find(
                (p) => normText(p.id) === normText(pid)
              );
              return matchedPr?.nama || pid;
            })
            .filter(Boolean)
        )
      );
      const namaPramudi = pramudiNames.join(' / ') || '-';

      return {
        tanggal: today,
        roleAwal: 'PRAMUJASA',
        ringkasanLabel: noLambung !== '-' ? `PRAMUJASA ${noLambung}` : 'PRAMUJASA',
        noLambung,
        shift,
        namaPramudi,
        polaOperasional,
        posLokasi: '-',
        jumlahRit: 0,
        jumlahRitKasir: 0,
        jadwalTerdeteksi: true,
      };
    }

    const pptBpRows: OperasionalRecord[] = refRows.filter(
      (r) => normText(r.idPptBulupitu) === pjKeyNorm
    );
    const pptBkRows: OperasionalRecord[] = refRows.filter(
      (r) => normText(r.idPptBukateja) === pjKeyNorm
    );

    if (pptBpRows.length > 0 || pptBkRows.length > 0) {
      const seen = new Set<string>();
      const pptRows: OperasionalRecord[] = [];
      for (const r of [...pptBpRows, ...pptBkRows]) {
        const key = String(r.idPerjalanan || '').toUpperCase();
        if (!seen.has(key)) {
          seen.add(key);
          pptRows.push(r);
        }
      }
      const terminals: string[] = [];
      if (pptBpRows.length > 0) terminals.push('TERMINAL BULUPITU');
      if (pptBkRows.length > 0) terminals.push('TERMINAL BUKATEJA');
      const posLokasi = terminals.join(' & ');
      const shift = inferShiftFromRit(pptRows.map((r) => r.rit || ''));
      const polaOperasional = pptRows[0]?.polaOperasional || defaultPola;

      return {
        tanggal: today,
        roleAwal: 'PPT',
        ringkasanLabel: `PPT - ${posLokasi}`,
        noLambung: '',
        shift,
        namaPramudi: '',
        polaOperasional,
        posLokasi,
        jumlahRit: 0,
        jumlahRitKasir: 0,
        jadwalTerdeteksi: true,
      };
    }

    return {
      tanggal: today,
      roleAwal: 'PRAMUJASA',
      ringkasanLabel: 'PRAMUJASA',
      noLambung: '-',
      shift: '-',
      namaPramudi: '-',
      polaOperasional: defaultPola,
      posLokasi: '-',
      jumlahRit: 0,
      jumlahRitKasir: 0,
      jadwalTerdeteksi: false,
    };
  }

  if (roleBase === 'TIMER') {
    const matchedTm = matchPetugasMaster(user, masterPetugasTimer);
    const tmKeyNorm = matchedTm ? normText(matchedTm.id) : normText(user.nama || user.username);
    const tmRows = refRows.filter((r) => normText(r.idTimer) === tmKeyNorm);
    const terminalList = Array.from(
      new Set(
        tmRows
          .map((r) => getTerminalAwalFromMasterRit(r.idArmada || '', r.rit || ''))
          .filter(Boolean)
      )
    );
    const posLokasi =
      terminalList.join(' & ') ||
      matchedTm?.awalOperasional ||
      'TERMINAL (BP / BK)';
    const shift = tmRows.length > 0 ? inferShiftFromRit(tmRows.map((r) => r.rit || '')) : '-';
    const polaOperasional = tmRows[0]?.polaOperasional || defaultPola;

    return {
      tanggal: today,
      roleAwal: 'TIMER',
      ringkasanLabel:
        tmRows.length > 0 ? `TIMER - ${posLokasi}` : `TIMER - ${polaOperasional}`,
      noLambung: '',
      shift,
      namaPramudi: '',
      polaOperasional,
      posLokasi,
      jumlahRit: tmRows.length,
      jumlahRitKasir: 0,
      jadwalTerdeteksi: tmRows.length > 0,
    };
  }

  if (roleBase === 'PPA') {
    const matchedPpa = matchPetugasMaster(user, masterPetugasPpa);
    const ppaKeyNorm = matchedPpa ? normText(matchedPpa.id) : normText(user.nama || user.username);
    const matchedRows: OperasionalRecord[] = [];
    const posSet = new Set<string>();

    for (const r of refRows) {
      const assignments = parseKeyValAssignments(r.idPpa);
      const hits = assignments.filter((a) => a.id === ppaKeyNorm);
      if (hits.length > 0) {
        matchedRows.push(r);
        for (const h of hits) {
          const lbl = formatPosPpaLabel(h.key);
          if (lbl) posSet.add(lbl);
        }
      }
    }

    const posLokasi =
      Array.from(posSet).join(' & ') ||
      (matchedPpa?.awalOperasional ? formatPosPpaLabel(matchedPpa.awalOperasional) : '') ||
      'POS JOMPO / PURBALINGGA';
    const shift =
      matchedRows.length > 0 ? inferShiftFromRit(matchedRows.map((r) => r.rit || '')) : '-';
    const polaOperasional = matchedRows[0]?.polaOperasional || defaultPola;

    return {
      tanggal: today,
      roleAwal: 'PPA',
      ringkasanLabel: matchedRows.length > 0 ? `PPA - ${posLokasi}` : 'PPA',
      noLambung: '',
      shift,
      namaPramudi: '',
      polaOperasional,
      posLokasi,
      jumlahRit: matchedRows.length,
      jumlahRitKasir: 0,
      jadwalTerdeteksi: matchedRows.length > 0,
    };
  }

  if (roleBase === 'KASIR') {
    const matchedKsr = matchPetugasMaster(user, masterKasir);
    const ksrKeyNorm = matchedKsr ? normText(matchedKsr.id) : normText(user.nama || user.username);
    const ksrRows = refRows.filter((r) => normText(r.idKasir) === ksrKeyNorm);
    const posLokasi = matchedKsr?.awalOperasional
      ? `TERMINAL ${normText(matchedKsr.awalOperasional)}`
      : 'KASIR';
    const shift =
      ksrRows.length > 0 ? inferShiftFromRit(ksrRows.map((r) => r.rit || '')) : '-';
    const polaOperasional = ksrRows[0]?.polaOperasional || defaultPola;

    return {
      tanggal: today,
      roleAwal: 'KASIR',
      ringkasanLabel: matchedKsr?.awalOperasional
        ? `ADMIN KASIR - ${normText(matchedKsr.awalOperasional)}`
        : 'ADMIN KASIR',
      noLambung: '',
      shift,
      namaPramudi: '',
      polaOperasional,
      posLokasi,
      jumlahRit: ksrRows.length,
      jumlahRitKasir: refRows.length,
      jadwalTerdeteksi: ksrRows.length > 0,
    };
  }

  return {
    tanggal: today,
    roleAwal: roleBase,
    ringkasanLabel: roleBase || '-',
    noLambung: '',
    shift: '-',
    namaPramudi: '',
    polaOperasional: defaultPola,
    posLokasi: '-',
    jumlahRit: 0,
    jumlahRitKasir: 0,
    jadwalTerdeteksi: false,
  };
}

export function LoginScreen({
  users,
  usersLoaded,
  usersError,
  onReloadUsers,
  onReloadOperasional,
  onReloadManifest,
  onLoginSuccess,
  showToast,
  theme = 'night',
  onToggleTheme,
  dataOperasional = {},
  dataManifest = [],
  masterPramudi = [],
  masterPramujasa = [],
  masterPetugasTimer = [],
  masterPetugasPpa = [],
  masterKasir = [],
}: LoginScreenProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ text: string; tone: 'info' | 'ok' | 'err' } | null>(
    null
  );

  // State Box Informasi Konfirmasi Penugasan
  const [pendingUser, setPendingUser] = useState<UserLoginRecord | null>(null);
  const [penugasanInfo, setPenugasanInfo] = useState<PenugasanInfo | null>(null);
  const [jamMasuk, setJamMasuk] = useState('');
  const [fotoError, setFotoError] = useState(false);
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [roleBaru, setRoleBaru] = useState<string>('PRAMUJASA');
  const [shiftBaru, setShiftBaru] = useState<string>('');
  const [alasanPergantianRole, setAlasanPergantianRole] = useState<string>('Tukar Shift');
  const [alasanPerubahan, setAlasanPerubahan] = useState<string>('');

  const isNight = theme === 'night';

  const checkCredentials = (
    daftar: UserLoginRecord[],
    inputNamaOrUser: string,
    passInput: string
  ): { user?: UserLoginRecord; error?: string } => {
    const queryLower = inputNamaOrUser.toLowerCase();
    for (const row of daftar) {
      if (!row?.username && !row?.nama) continue;
      const rowUserLower = String(row.username || '').trim().toLowerCase();
      const rowNamaLower = String(row.nama || '').trim().toLowerCase();
      const rowPass = String(row.password || '').trim();
      const matchIdentity = rowUserLower === queryLower || (rowNamaLower && rowNamaLower === queryLower);
      if (matchIdentity && rowPass === passInput) {
        const statusStr = String(row.status || 'AKTIF').toUpperCase().trim();
        if (statusStr && statusStr !== 'AKTIF' && statusStr !== 'ACTIVE') {
          return { error: `Akun ${row.nama || row.username} berstatus ${statusStr} (tidak aktif).` };
        }
        const roleNorm = normalRoleLogin(row.role);
        if (!['TIMER', 'PPA', 'PRAMUJASA', 'KASIR', 'PPT'].includes(roleNorm)) {
          return {
            error: row.role
              ? `Role "${row.role}" pada akun ${row.nama || row.username} belum tersedia di aplikasi.`
              : `Akun ${row.nama || row.username} belum memiliki Role di master login.`,
          };
        }
        return { user: row };
      }
    }
    return { error: 'Nama / Username atau Password salah.' };
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const u = username.trim();
    const p = password.trim();

    if (!u || !p) {
      showToast('Isi Nama/Username dan Password terlebih dahulu.', 'warn');
      return;
    }

    setSubmitting(true);
    setStatusMsg({ text: 'Memverifikasi akun & jadwal DATA_MANIFEST...', tone: 'info' });
    const [freshList, freshOperasional, freshManifest] = await Promise.all([
      onReloadUsers(),
      onReloadOperasional ? onReloadOperasional() : Promise.resolve(dataOperasional),
      onReloadManifest ? onReloadManifest() : Promise.resolve(dataManifest),
    ]);
    setSubmitting(false);

    const daftar = freshList.length > 0 ? freshList : users;
    const opsMap =
      freshOperasional && Object.keys(freshOperasional).length > 0
        ? freshOperasional
        : dataOperasional;
    const manifestList =
      freshManifest && freshManifest.length > 0 ? freshManifest : dataManifest;

    if (!daftar.length) {
      const errText = 'Gagal terhubung ke database USER_LOGIN. Periksa koneksi internet.';
      setStatusMsg({ text: errText, tone: 'err' });
      showToast(errText, 'err');
      return;
    }

    const hasil = checkCredentials(daftar, u, p);
    if (hasil.user) {
      const info = buildPenugasanInfo(
        hasil.user,
        opsMap,
        manifestList,
        masterPramudi,
        masterPramujasa,
        masterPetugasTimer,
        masterPetugasPpa,
        masterKasir
      );
      setPendingUser(hasil.user);
      setPenugasanInfo(info);
      setJamMasuk(jamSekarangHHMM());
      setFotoError(false);
      setOverrideOpen(false);
      setRoleBaru(info.roleAwal);
      setShiftBaru('');
      setAlasanPergantianRole('Tukar Shift');
      setAlasanPerubahan('');
      setStatusMsg({
        text: 'Kredensial valid. Silakan konfirmasi penugasan.',
        tone: 'ok',
      });
    } else {
      const errText = hasil.error || 'Login gagal.';
      setStatusMsg({ text: errText, tone: 'err' });
      showToast(errText, 'err');
    }
  };

  const handleTogglePerubahanRole = () => {
    if (!penugasanInfo) return;
    const isAllowed = (ALLOWED_ROLE_CHANGE as readonly string[]).includes(penugasanInfo.roleAwal);
    if (!isAllowed) {
      showToast('Perubahan role hanya berlaku untuk Pramujasa, Timer, PPA, dan PPT.', 'warn');
      return;
    }
    setOverrideOpen((prev) => !prev);
  };

  const handleLanjutkan = () => {
    if (!pendingUser || !penugasanInfo) return;
    if (!jamMasuk) {
      showToast('Jangan lupa isi Jam Masuk terlebih dahulu.', 'warn');
      return;
    }

    let roleAktif = penugasanInfo.roleAwal;
    let formTukar: Record<string, string> | null = null;

    if (overrideOpen) {
      if (!(ALLOWED_ROLE_CHANGE as readonly string[]).includes(penugasanInfo.roleAwal)) {
        showToast('Perubahan role hanya berlaku untuk Pramujasa, Timer, PPA, dan PPT.', 'warn');
        return;
      }
      const alasanText = alasanPerubahan.trim();
      if (!alasanText) {
        showToast('Silakan isi Alasan Perubahan terlebih dahulu.', 'warn');
        return;
      }
      roleAktif = roleBaru;
      formTukar = {
        nama: pendingUser.nama || pendingUser.username,
        tanggal: penugasanInfo.tanggal,
        roleAwal: penugasanInfo.roleAwal,
        roleBaru,
        shiftAwal: penugasanInfo.shift,
        shiftBaru: shiftBaru || penugasanInfo.shift,
        lambung: penugasanInfo.noLambung || '',
        alasanPergantianRole,
        alasanPerubahan: alasanText,
      };
    }

    try {
      localStorage.setItem(
        LOGIN_INFO_STORAGE_KEY,
        JSON.stringify({
          username: pendingUser.username,
          nama: pendingUser.nama || pendingUser.username,
          roleAwal: penugasanInfo.roleAwal,
          roleAktif,
          jamMasuk,
          tanggal: penugasanInfo.tanggal,
          formTukar,
        })
      );
    } catch {
      // ignore storage errors
    }

    const chosenRole = toRoleType(roleAktif);
    void kirimAbsensiServer({
      action: 'saveAbsensi',
      tanggal: penugasanInfo.tanggal,
      nama: pendingUser.nama || pendingUser.username,
      username: pendingUser.username,
      role: roleAktif,
      jamMasuk,
      status: 'HADIR',
    });
    setPendingUser(null);
    setPenugasanInfo(null);
    onLoginSuccess(pendingUser, chosenRole);
  };

  const displayBanner = statusMsg
    ? statusMsg
    : usersError
    ? { text: usersError, tone: 'err' as const }
    : usersLoaded
    ? { text: 'Siap. Silakan masukkan Nama / Username & Password.', tone: 'ok' as const }
    : { text: 'Memuat data USER_LOGIN dari database...', tone: 'info' as const };

  const canChangeRole = penugasanInfo
    ? (ALLOWED_ROLE_CHANGE as readonly string[]).includes(penugasanInfo.roleAwal)
    : false;

  return (
    <div
      className={`min-h-screen flex items-center justify-center p-4 transition-colors duration-200 ${
        isNight ? 'bg-[#060d18]' : 'bg-slate-100'
      }`}
    >
      <div
        className={`w-full max-w-md rounded-3xl shadow-lg border p-6 sm:p-8 transition-colors duration-200 ${
          isNight
            ? 'bg-[#0c1829] border-[#1e3554] text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div className="flex flex-col items-center text-center mb-6">
          <BrandLogo
            className={`w-24 h-24 p-1 border-2 shadow-sm mb-3 ${
              isNight ? 'border-[#2b4c78] bg-white' : 'border-slate-100 bg-white'
            }`}
          />
          <h1
            className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${
              isNight ? 'text-white' : 'text-slate-900'
            }`}
          >
            TEMAN ANTENG
          </h1>
          <p
            className={`text-sm font-bold mt-1 ${
              isNight ? 'text-slate-300' : 'text-slate-600'
            }`}
          >
            Teknologi Manajemen Transjateng
          </p>
          <p className={`text-xs font-medium ${isNight ? 'text-sky-400' : 'text-slate-400'}`}>
            BRT Trans Jateng · KOR01
          </p>

          {onToggleTheme && (
            <div className="mt-3 inline-flex rounded-xl p-1 border border-[#1e3554]/60 bg-black/10">
              <button
                type="button"
                onClick={() => theme !== 'night' && onToggleTheme()}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  isNight
                    ? 'bg-[#0284c7] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Moon className="w-3.5 h-3.5" /> Night
              </button>
              <button
                type="button"
                onClick={() => theme !== 'light' && onToggleTheme()}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  !isNight
                    ? 'bg-[#0284c7] text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Sun className="w-3.5 h-3.5" /> Light
              </button>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              className={`block text-sm font-bold mb-1.5 ${
                isNight ? 'text-slate-200' : 'text-slate-800'
              }`}
              htmlFor="login-user"
            >
              Nama / User Name
            </label>
            <input
              id="login-user"
              type="text"
              autoComplete="username"
              placeholder="Masukkan Nama atau Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className={`w-full px-4 py-3.5 border-2 rounded-xl text-lg font-bold text-center focus:outline-none focus:ring-2 focus:ring-sky-500 ${
                isNight
                  ? 'border-[#2b4c78] bg-[#091322] text-white placeholder:text-slate-500'
                  : 'border-slate-300 bg-white text-slate-900 placeholder:text-slate-400'
              }`}
            />
          </div>

          <div>
            <label
              className={`block text-sm font-bold mb-1.5 ${
                isNight ? 'text-slate-200' : 'text-slate-800'
              }`}
              htmlFor="login-pass"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="login-pass"
                type={showPass ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Masukkan Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`w-full px-12 py-3.5 border-2 rounded-xl text-lg font-bold text-center focus:outline-none focus:ring-2 focus:ring-sky-500 ${
                  isNight
                    ? 'border-[#2b4c78] bg-[#091322] text-white placeholder:text-slate-500'
                    : 'border-slate-300 bg-white text-slate-900 placeholder:text-slate-400'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                aria-label={showPass ? 'Sembunyikan password' : 'Tampilkan password'}
                className={`absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-lg ${
                  isNight
                    ? 'text-slate-400 hover:text-white'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {showPass ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-4 rounded-2xl bg-[#0284c7] hover:bg-[#0ea5e9] active:scale-[0.99] text-white font-extrabold text-lg shadow-md shadow-sky-950/30 transition-colors disabled:opacity-60 cursor-pointer"
          >
            {submitting ? 'MEMVERIFIKASI...' : 'MASUK'}
          </button>
        </form>

        <div
          className={`mt-4 p-3 rounded-xl text-sm font-semibold text-center border ${
            displayBanner.tone === 'ok'
              ? isNight
                ? 'bg-emerald-950/60 border-emerald-700/60 text-emerald-300'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : displayBanner.tone === 'err'
              ? isNight
                ? 'bg-red-950/60 border-red-700/60 text-red-300'
                : 'bg-red-50 border-red-200 text-red-800'
              : isNight
              ? 'bg-sky-950/60 border-sky-700/60 text-sky-300'
              : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}
        >
          {displayBanner.text}
          {usersError && (
            <button
              type="button"
              onClick={() => void onReloadUsers()}
              className="inline-flex items-center gap-1 ml-2 underline font-bold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Muat ulang
            </button>
          )}
        </div>
      </div>

      {/* Box Informasi Konfirmasi Penugasan & Perubahan Role */}
      {pendingUser && penugasanInfo && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="w-full max-w-[370px] rounded-[22px] border-2 border-red-600 bg-gradient-to-b from-[#fff59d] via-[#ffee58] to-[#9ccc65] px-4 py-5 text-center shadow-2xl text-black max-h-[92vh] overflow-y-auto [color-scheme:light] [&_*]:!text-black" style={{ colorScheme: "light", color: "#000000" }}>
            <h3 className="m-0 mb-2.5 text-xl font-extrabold text-black">Selamat Datang,</h3>

            {pendingUser.foto && !fotoError && (
              <img
                src={pendingUser.foto}
                alt="Foto Petugas"
                referrerPolicy="no-referrer"
                onError={() => setFotoError(true)}
                className="w-[92px] h-[112px] mx-auto object-cover rounded-lg border-2 border-white bg-orange-600 shadow-md"
              />
            )}

            <div className="mt-2 mb-1.5 text-base font-extrabold uppercase text-black">
              {pendingUser.nama || pendingUser.username},
            </div>

            <div className="text-[13.5px] leading-snug mb-2 text-black">
              Role anda hari ini
              <strong className="block text-[16px] font-black mt-0.5 text-black">
                {penugasanInfo.ringkasanLabel}
              </strong>
            </div>

            <div className="!bg-white rounded-xl px-3 py-2 text-xs leading-relaxed mb-2.5 text-left text-black font-semibold">
              {penugasanInfo.roleAwal === 'PRAMUJASA' && (
                <>
                  <div>
                    • <b>No. Lambung:</b> {penugasanInfo.noLambung} ({penugasanInfo.shift})
                  </div>
                  <div>
                    • <b>Pramudi Bertugas:</b> {penugasanInfo.namaPramudi}
                  </div>
                  <div>
                    • <b>Pola Operasional:</b> {penugasanInfo.polaOperasional}
                  </div>
                </>
              )}
              {penugasanInfo.roleAwal === 'TIMER' && (
                <>
                  <div>
                    • <b>Terminal / Shift:</b> {penugasanInfo.posLokasi} ({penugasanInfo.shift})
                  </div>
                  <div>
                    • <b>Pola Operasional:</b> {penugasanInfo.polaOperasional}
                  </div>
                  <div>
                    • <b>Tanggal:</b> {penugasanInfo.tanggal}
                  </div>
                </>
              )}
              {penugasanInfo.roleAwal === 'PPA' && (
                <>
                  <div>
                    • <b>Pos Pantau:</b> {penugasanInfo.posLokasi} ({penugasanInfo.shift})
                  </div>
                  <div>
                    • <b>Pola Operasional:</b> {penugasanInfo.polaOperasional}
                  </div>
                </>
              )}
              {penugasanInfo.roleAwal === 'KASIR' && (
                <>
                  <div>
                    • <b>Terminal / Shift:</b> {penugasanInfo.posLokasi} ({penugasanInfo.shift})
                  </div>
                  <div>
                    • <b>Pola Operasional:</b> {penugasanInfo.polaOperasional}
                  </div>
                </>
              )}
              {penugasanInfo.roleAwal === 'PPT' && (
                <>
                  <div>
                    • <b>Penugasan Halte:</b> {penugasanInfo.posLokasi} ({penugasanInfo.shift})
                  </div>
                  <div>
                    • <b>Tugas:</b> Penjualan Tiket di Halte (Non-Armada)
                  </div>
                  <div>
                    • <b>Pola Operasional:</b> {penugasanInfo.polaOperasional}
                  </div>
                  <div>
                    • <b>Tanggal:</b> {penugasanInfo.tanggal}
                  </div>
                </>
              )}
              {!penugasanInfo.jadwalTerdeteksi && (
                <div className="mt-1 text-[11px] font-bold">
                  • <b>Info DATA_MANIFEST:</b> Belum ada jadwal tugas pada tanggal{' '}
                  {penugasanInfo.tanggal}
                </div>
              )}
            </div>

            <p className="text-[11.8px] leading-snug mb-3 text-black font-semibold">
              Apabila sudah sesuai <b>Lanjutkan</b> dan apabila tidak sesuai, pilih{' '}
              <b>Perubahan Role</b>.
              <br />
              Jangan lupa isi <b>Jam Masuk</b> terlebih dahulu.
            </p>

            {overrideOpen && (
              <div className="!bg-white border border-black rounded-xl p-2.5 mb-3 text-left space-y-2 text-black">
                <div className="text-[11.5px] font-extrabold text-black">
                  Role Awal: {penugasanInfo.roleAwal} → Role Baru:
                </div>

                <div>
                  <select
                    value={roleBaru}
                    onChange={(e) => setRoleBaru(e.target.value)}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-500 text-xs font-bold !bg-white text-black"
                  >
                    {ALLOWED_ROLE_CHANGE.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold mb-0.5 text-black">
                      Shift Awal
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={penugasanInfo.shift}
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-400 text-xs font-semibold !bg-white text-black"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold mb-0.5 text-black">
                      Shift Baru (jika beda)
                    </label>
                    <select
                      value={shiftBaru}
                      onChange={(e) => setShiftBaru(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-500 text-xs font-semibold !bg-white text-black"
                    >
                      <option value="">Sama (Tidak Berubah)</option>
                      <option value="SHIFT 1">SHIFT 1</option>
                      <option value="SHIFT 2">SHIFT 2</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold mb-0.5 text-black">
                    Alasan Pergantian Role
                  </label>
                  <select
                    value={alasanPergantianRole}
                    onChange={(e) => setAlasanPergantianRole(e.target.value)}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-500 text-xs font-semibold !bg-white text-black"
                  >
                    <option value="Tukar Shift">Tukar Shift</option>
                    <option value="Tukar Lambung">Tukar Lambung</option>
                    <option value="Tukar Off">Tukar Off</option>
                    <option value="Penyesuaian Operasional">Penyesuaian Operasional</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold mb-0.5 text-black">
                    Alasan Perubahan
                  </label>
                  <input
                    type="text"
                    placeholder="Tuliskan alasan perubahan..."
                    value={alasanPerubahan}
                    onChange={(e) => setAlasanPerubahan(e.target.value)}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-500 text-xs font-semibold !bg-white text-black"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-[1.05fr_0.95fr_1fr] gap-1.5 items-stretch">
              <div
                style={{ backgroundColor: '#ffffff', color: '#000000', colorScheme: 'light' }}
                className="!bg-white border-[1.5px] border-slate-700 rounded-[9px] px-1.5 py-1 text-left"
              >
                <label
                  htmlFor="cf-jam-masuk"
                  style={{ color: '#000000' }}
                  className="block text-[10px] font-bold !text-black"
                >
                  Jam Masuk
                </label>
                <input
                  id="cf-jam-masuk"
                  type="time"
                  value={jamMasuk}
                  onChange={(e) => setJamMasuk(e.target.value)}
                  style={{ color: '#000000', backgroundColor: '#ffffff', colorScheme: 'light' }}
                  className="w-full border-0 p-0 text-[13px] font-extrabold !text-black !bg-white focus:outline-none [&::-webkit-datetime-edit]:!text-black [&::-webkit-datetime-edit-fields-wrapper]:!text-black [&::-webkit-datetime-edit-text]:!text-black [&::-webkit-datetime-edit-hour-field]:!text-black [&::-webkit-datetime-edit-minute-field]:!text-black"
                />
              </div>

              <button
                type="button"
                onClick={handleLanjutkan}
                className="!bg-white hover:!bg-white border-[1.5px] border-slate-700 rounded-[9px] px-1.5 py-1.5 text-[11.5px] font-extrabold text-black cursor-pointer leading-tight"
              >
                Lanjutkan
              </button>

              <button
                type="button"
                onClick={handleTogglePerubahanRole}
                disabled={!canChangeRole}
                title={
                  canChangeRole
                    ? 'Ubah Role / Shift dan isi Form Tukar'
                    : 'Perubahan role hanya untuk Pramujasa, Timer, PPA, dan PPT'
                }
                className="!bg-white hover:!bg-white disabled:opacity-50 disabled:cursor-not-allowed border-[1.5px] border-slate-700 rounded-[9px] px-1.5 py-1.5 text-[11.5px] font-extrabold text-black cursor-pointer leading-tight"
              >
                Perubahan Role
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setPendingUser(null);
                setPenugasanInfo(null);
              }}
              className="mt-3 text-[11px] font-extrabold text-black underline underline-offset-2 cursor-pointer"
            >
              Ganti Akun / Batal
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
