import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bus,
  ChevronRight,
  Lock,
  RefreshCw,
  Zap,
} from 'lucide-react';
import {
  DataPramujasaDbItem,
  MasterJadwalMap,
  MasterRitMap,
  MasterUrutItem,
  OperasionalMap,
  TimerLookupData,
  TimerRecord,
  ToastType,
} from '../types/anteng';
import { UrutOverrideModal } from './UrutOverrideModal';
import {
  API_TIMER,
  IDS_TIMER_KEY,
  LIST_KORIDOR,
  LIST_LB,
  LIST_RIT,
  STORAGE_TIMER_KEY,
  bacaStorage,
  fetchPramujasaPnpTurunAkhir,
  findOperasionalRecord,
  getAppsScriptJson,
  getDefaultUrutHarian,
  getMissingSequence,
  getTerminalAkhirFromMasterRit,
  getTerminalAwalFromMasterRit,
  handleLogoutAbsensi,
  hasSavedIdPerjalanan,
  jamKeMenit,
  jamSekarangHHMM,
  markSavedIdPerjalanan,
  normalKunciJS,
  normalisasiJamHHMM,
  pad2,
  postAppsScriptJson,
  resolveNextLockedQueueSlot,
  tglHariIni,
  tulisStorage,
} from '../utils/anteng';
import { LogoutModal } from './LogoutModal';
import { ModuleBottomBar } from './ModuleBottomBar';
import { ModuleCornerDecor, ModuleHeader } from './ModuleHeader';
import { PengajuanTukarModal } from './PengajuanTukarModal';
import { WhatsAppShareBox } from './WhatsAppShareBox';

export type MasterPegawaiItem =
  | string
  | {
      id?: string;
      idPegawai?: string;
      id_pegawai?: string;
      idPramudi?: string;
      id_pramudi?: string;
      ID_PRAMUDI?: string;
      idPramujasa?: string;
      id_pramujasa?: string;
      ID_PRAMUJASA?: string;
      kode?: string;
      nama?: string;
      namaLengkap?: string;
      nama_lengkap?: string;
      namaPramudi?: string;
      nama_pramudi?: string;
      namaPramujasa?: string;
      nama_pramujasa?: string;
      petugas?: string;
    };

export type MasterPegawaiSumber = MasterPegawaiMap | Array<Record<string, unknown>>;
export type MasterPegawaiMap = Record<string, MasterPegawaiItem>;
export type DataManifestRow = Record<string, unknown>;
export type DataManifestSumber =
  | Array<DataManifestRow>
  | Record<string, DataManifestRow>
  | undefined;

interface TimerScreenProps {
  petugasNama: string;
  masterJadwal: MasterJadwalMap;
  masterRit: MasterRitMap;
  dataOperasional?: OperasionalMap;
  dataManifest?: DataManifestSumber;
  masterPramudi?: MasterPegawaiSumber;
  masterPetugasPramujasa?: MasterPegawaiSumber;
  masterUrutHarian?: MasterUrutItem[];
  dataPramujasaDb?: Record<string, DataPramujasaDbItem>;
  onReloadMaster: () => Promise<void>;
  onBackToLogin: () => void;
  onOpenLostFound: () => void;
  showToast: (msg: string, type?: ToastType) => void;
  setGlobalLoading: (loading: boolean) => void;
}

const isKodeIdPegawai = (val: string) =>
  /^(P[RJMGD]|EMP|PEG|ID)[-_]?\d+$/i.test(val.trim());

const bersihkanNamaPegawai = (val: unknown): string => {
  const s = String(val ?? '').trim();
  if (!s || s === '-' || isKodeIdPegawai(s)) return '';
  const parts = s.split(' - ');
  return (parts.length > 1 ? parts.slice(1).join(' - ').trim() : s) || '';
};

const ekstrakNamaDariItem = (item: unknown): string => {
  if (!item) return '';
  if (typeof item === 'string') return bersihkanNamaPegawai(item);
  if (typeof item === 'object') {
    const obj = item as Record<string, unknown>;
    const kandidat = [
      obj.nama,
      obj.namaLengkap,
      obj.nama_lengkap,
      obj.namaPramudi,
      obj.nama_pramudi,
      obj.namaPramujasa,
      obj.nama_pramujasa,
      obj.petugas,
    ];
    for (const c of kandidat) {
      const bersih = bersihkanNamaPegawai(c);
      if (bersih) return bersih;
    }
  }
  return '';
};

const bangunLookupPegawai = (sumber?: MasterPegawaiSumber): Map<string, string> => {
  const map = new Map<string, string>();
  if (!sumber) return map;

  const simpan = (rawKey: unknown, rawNama: unknown) => {
    const key = String(rawKey ?? '').trim().toUpperCase();
    const nama = ekstrakNamaDariItem(rawNama) || bersihkanNamaPegawai(rawNama);
    if (!key || !nama) return;
    map.set(key, nama);
  };

  if (Array.isArray(sumber)) {
    for (const row of sumber) {
      if (!row || typeof row !== 'object') continue;
      const r = row as Record<string, unknown>;
      const nama = ekstrakNamaDariItem(r);
      const keys = [
        r.id,
        r.kode,
        r.idPegawai,
        r.id_pegawai,
        r.idPramudi,
        r.id_pramudi,
        r.ID_PRAMUDI,
        r.idPramujasa,
        r.id_pramujasa,
        r.ID_PRAMUJASA,
      ];
      for (const k of keys) {
        simpan(k, nama);
      }
    }
    return map;
  }

  for (const [k, v] of Object.entries(sumber)) {
    simpan(k, v);
    if (v && typeof v === 'object') {
      const r = v as Record<string, unknown>;
      simpan(r.id, v);
      simpan(r.kode, v);
      simpan(r.idPramudi ?? r.id_pramudi ?? r.ID_PRAMUDI, v);
      simpan(r.idPramujasa ?? r.id_pramujasa ?? r.ID_PRAMUJASA, v);
    }
  }

  return map;
};

const formatNamaValidasi = (
  rawVal: unknown,
  lookupMaster?: Map<string, string>,
  fallback?: string
): string => {
  const kandidatList = [rawVal, fallback];
  for (const cand of kandidatList) {
    const cleaned = String(cand ?? '').trim();
    if (!cleaned || cleaned === '-') continue;

    const fromMap = lookupMaster?.get(cleaned.toUpperCase());
    const bersihMap = bersihkanNamaPegawai(fromMap);
    if (bersihMap) return bersihMap;

    const bersihCand = bersihkanNamaPegawai(cleaned);
    if (bersihCand) return bersihCand;
  }
  return '-';
};

export function TimerScreen({
  petugasNama,
  masterJadwal,
  masterRit,
  dataOperasional,
  dataManifest,
  dataPramujasaDb = {},
  masterPramudi,
  masterPetugasPramujasa,
  masterUrutHarian,
  onReloadMaster,
  onBackToLogin,
  onOpenLostFound,
  showToast,
  setGlobalLoading,
}: TimerScreenProps) {
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showTukarModal, setShowTukarModal] = useState(false);
  const [tanggal, setTanggal] = useState(tglHariIni());
  const [koridor, setKoridor] = useState('KOR01');
  const [terminalTimer, setTerminalTimer] = useState<string>(() => {
    try {
      return localStorage.getItem('anteng_timer_terminal') || 'BUKATEJA';
    } catch {
      return 'BUKATEJA';
    }
  });
  const [manualOverrideSlot, setManualOverrideSlot] = useState<MasterUrutItem | null>(null);
  const [isLbcActive, setIsLbcActive] = useState(false);
  const [showOverrideModal, setShowOverrideModal] = useState(false);
  const [justSavedSlot, setJustSavedSlot] = useState<{ lb: string; rit: string; idPerj: string } | null>(null);
  const [lb, setLb] = useState('LB01');
  const [rit, setRit] = useState('R01');
  const [statusPerjalanan, setStatusPerjalanan] = useState('NORMAL');
  const [idPerjalananAsal, setIdPerjalananAsal] = useState('');
  const [titikGanti, setTitikGanti] = useState('TERMINAL_AWAL');
  const [halteTitikGanti, setHalteTitikGanti] = useState('');
  const isCadangan = lb === 'LBC01';
  const tampilPanelCadangan = isCadangan || statusPerjalanan === 'LANJUTAN_SETELAH_PERBAIKAN';
  const statusPerjalananEfektif = tampilPanelCadangan ? statusPerjalanan : 'NORMAL';
  const [jadwal, setJadwal] = useState('');
  const [aktual, setAktual] = useState(jamSekarangHHMM());
  const [totPnp, setTotPnp] = useState('4');
  const [trPnp, setTrPnp] = useState('0');
  const [turPnp, setTurPnp] = useState('0');
  const [kendala, setKendala] = useState('-');
  const [catatan, setCatatan] = useState('');
  const [riwayat, setRiwayat] = useState<TimerRecord[]>(() =>
    bacaStorage<TimerRecord>(STORAGE_TIMER_KEY)
  );
  const [showRiwayat, setShowRiwayat] = useState(false);
  const [lastWaMsg, setLastWaMsg] = useState('');
  const [reloadingMaster, setReloadingMaster] = useState(false);
  const [sending, setSending] = useState(false);
  const [serverDuplicate, setServerDuplicate] = useState(false);
  const [serverConfirmedAbsent, setServerConfirmedAbsent] = useState(false);
  const [loadingPramTurun, setLoadingPramTurun] = useState(false);
  const [pramTurunInfo, setPramTurunInfo] = useState<{
    found: boolean;
    namaHalte?: string;
    source?: string;
  } | null>(null);
  const [pramReloadTick, setPramReloadTick] = useState(0);
  const turPnpManualRef = useRef(false);

  const idPerjalanan = useMemo(
    () =>
      isCadangan && idPerjalananAsal.trim()
        ? `${koridor}-LBC01${rit}${tanggal.split('-').join('')}-GANTI-${idPerjalananAsal.trim()}`
        : `${koridor}-${lb}${rit}${tanggal.split('-').join('')}`,
    [koridor, lb, rit, tanggal, isCadangan, idPerjalananAsal]
  );

  const operasionalRecord = useMemo(() => {
    const fallbackId =
      isCadangan && idPerjalananAsal.trim()
        ? `${koridor}-${idPerjalananAsal.trim()}${rit}${tanggal.split('-').join('')}`
        : undefined;
    return findOperasionalRecord(dataOperasional, idPerjalanan, fallbackId);
  }, [dataOperasional, idPerjalanan, isCadangan, idPerjalananAsal, koridor, rit, tanggal]);

  const polaDariOperasional = (operasionalRecord?.polaOperasional || '').toUpperCase().trim();
  const pola = polaDariOperasional || 'REGULER';

  const effectiveUrutList = useMemo<MasterUrutItem[]>(() => {
    const base =
      masterUrutHarian && masterUrutHarian.length > 0
        ? masterUrutHarian
        : getDefaultUrutHarian(pola);
    const termUp = terminalTimer.toUpperCase().trim();
    const filtered = base.filter((item) => {
      if (termUp && item.terminalAwal && item.terminalAwal.toUpperCase().trim() !== termUp) {
        return false;
      }
      return true;
    });
    return filtered.length > 0 ? filtered : base;
  }, [masterUrutHarian, pola, terminalTimer]);

  const autoResolvedSlot = useMemo<MasterUrutItem | null>(() => {
    return resolveNextLockedQueueSlot({
      queue: effectiveUrutList,
      tanggal,
      koridor,
      terminalAwal: terminalTimer,
      pola,
      doneEntries: riwayat,
      dataPramujasaDb,
    });
  }, [effectiveUrutList, tanggal, koridor, terminalTimer, pola, riwayat, dataPramujasaDb]);

  const handleInputBusBerikutnya = () => {
    setManualOverrideSlot(null);
    setIsLbcActive(false);
    setJustSavedSlot(null);
    setLastWaMsg('');
    setServerDuplicate(false);
    setServerConfirmedAbsent(false);
    setAktual(jamSekarangHHMM());
    setTotPnp('4');
    setTrPnp('0');
    turPnpManualRef.current = false;
    setTurPnp('0');
    setPramReloadTick((v) => v + 1);
    setKendala('-');
    setCatatan('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast('Siap input bus berikutnya!', 'ok');
  };

  const activeSlot = useMemo<MasterUrutItem>(() => {
    if (manualOverrideSlot) return manualOverrideSlot;
    if (autoResolvedSlot) return autoResolvedSlot;
    return (
      effectiveUrutList[0] || {
        noUrut: 1,
        idArmada: 'LB01',
        rit: 'R01',
        terminalAwal: terminalTimer,
        terminalAkhir: terminalTimer === 'BUKATEJA' ? 'BULUPITU' : 'BUKATEJA',
      }
    );
  }, [manualOverrideSlot, autoResolvedSlot, effectiveUrutList, terminalTimer]);

  useEffect(() => {
    if (isLbcActive) {
      setLb('LBC01');
      setRit(activeSlot.rit);
      setIdPerjalananAsal(activeSlot.idArmada);
      setStatusPerjalanan('PENGGANTI');
    } else {
      setLb(activeSlot.idArmada);
      setRit(activeSlot.rit);
      setIdPerjalananAsal('');
      setStatusPerjalanan('NORMAL');
    }
  }, [activeSlot, isLbcActive]);

  const isSlotDoneForTimer = (slot: MasterUrutItem) => {
    const expectedId = `KOR01-${slot.idArmada}${slot.rit}${tanggal.split('-').join('')}`;
    return (
      riwayat.some(
        (r) =>
          r &&
          r.tanggal === tanggal &&
          (r.noLambung === slot.idArmada || r.idPerjalananAsal === slot.idArmada) &&
          r.rit === slot.rit &&
          r.status !== 'GAGAL_KIRIM'
      ) || hasSavedIdPerjalanan(IDS_TIMER_KEY, expectedId)
    );
  };

  const handleChangeTerminal = (term: string) => {
    setTerminalTimer(term);
    try {
      localStorage.setItem('anteng_timer_terminal', term);
    } catch {}
    setManualOverrideSlot(null);
    setIsLbcActive(false);
  };

  const lookupPramujasa = useMemo(
    () => bangunLookupPegawai(masterPetugasPramujasa),
    [masterPetugasPramujasa]
  );

  const lookupPramudi = useMemo(
    () => bangunLookupPegawai(masterPramudi),
    [masterPramudi]
  );

  const sumberManifestGabungan = useMemo<DataManifestSumber>(() => {
    if (dataManifest) return dataManifest;
    const op = operasionalRecord as Record<string, unknown> | undefined;
    if (op && typeof op === 'object') {
      if (Array.isArray(op.DATA_MANIFEST)) return op.DATA_MANIFEST as Array<DataManifestRow>;
      if (Array.isArray(op.dataManifest)) return op.dataManifest as Array<DataManifestRow>;
      return [op];
    }
    return undefined;
  }, [dataManifest, operasionalRecord]);

  const cariDariDataManifest = (
    sumber: DataManifestSumber,
    target: {
      idPerjalanan: string;
      idManifest?: string;
      noLambung: string;
      rit: string;
      tanggal: string;
    },
    role: 'PRAMUDI' | 'PRAMUJASA'
  ): string => {
    if (!sumber) return '';

    const rows: DataManifestRow[] = Array.isArray(sumber)
      ? sumber
      : Object.values(sumber).filter((v): v is DataManifestRow =>
          Boolean(v && typeof v === 'object')
        );

    const idPerjUp = target.idPerjalanan.trim().toUpperCase();
    const idManUp = String(target.idManifest ?? '').trim().toUpperCase();
    const lbUp = target.noLambung.trim().toUpperCase();
    const ritUp = target.rit.trim().toUpperCase();
    const tglTrim = target.tanggal.trim();

    const numRit = parseInt(target.rit.replace(/[^0-9]/g, ''), 10);
    const isShift2 = !isNaN(numRit) && numRit >= 5;

    const keysNama =
      role === 'PRAMUDI'
        ? ['namaPramudi', 'nama_pramudi', 'NAMA_PRAMUDI', 'pramudi', 'PRAMUDI']
        : isShift2
        ? ['namaPramujasaShift2', 'nama_pramujasa_shift2', 'NAMA_PRAMUJASA_SHIFT2', 'idPramujasaShift2', 'id_pramujasa_shift2']
        : ['namaPramujasaShift1', 'nama_pramujasa_shift1', 'NAMA_PRAMUJASA_SHIFT1', 'idPramujasaShift1', 'id_pramujasa_shift1', 'namaPramujasa', 'nama_pramujasa', 'NAMA_PRAMUJASA', 'pramujasa', 'PRAMUJASA'];

    const keysId =
      role === 'PRAMUDI'
        ? ['idPramudi', 'id_pramudi', 'ID_PRAMUDI']
        : isShift2
        ? ['idPramujasaShift2', 'id_pramujasa_shift2', 'ID_PRAMUJASA_SHIFT2']
        : ['idPramujasaShift1', 'id_pramujasa_shift1', 'ID_PRAMUJASA_SHIFT1', 'idPramujasa', 'id_pramujasa', 'ID_PRAMUJASA'];

    const ambilDariRow = (row: DataManifestRow): string => {
      for (const k of keysNama) {
        const nama = bersihkanNamaPegawai(row[k]);
        if (nama) return nama;
      }
      for (const k of keysId) {
        const rawId = String(row[k] ?? '').trim().toUpperCase();
        if (rawId) {
          const mapped =
            role === 'PRAMUDI' ? lookupPramudi.get(rawId) : lookupPramujasa.get(rawId);
          const bersih = bersihkanNamaPegawai(mapped);
          if (bersih) return bersih;
        }
      }
      return '';
    };

    for (const row of rows) {
      const rowIdPerj = String(
        row.ID_PERJALANAN ?? row.idPerjalanan ?? row.id_perjalanan ?? ''
      )
        .trim()
        .toUpperCase();
      const rowIdMan = String(
        row.ID_MANIFEST ?? row.idManifest ?? row.id_manifest ?? ''
      )
        .trim()
        .toUpperCase();
      if ((idPerjUp && rowIdPerj === idPerjUp) || (idManUp && rowIdMan === idManUp)) {
        const ketemu = ambilDariRow(row);
        if (ketemu) return ketemu;
      }
    }

    for (const row of rows) {
      const rowLb = String(
        row.ID_ARMADA ?? row.noLambung ?? row.no_lambung ?? row.lb ?? ''
      )
        .trim()
        .toUpperCase();
      const rowRit = String(row.ID_RIT ?? row.rit ?? '').trim().toUpperCase();
      const rowTgl = String(
        row.TANGGAL_OPERASIONAL ?? row.tanggal ?? row.TANGGAL ?? ''
      ).trim();

      if (rowLb === lbUp && rowRit === ritUp && (!rowTgl || rowTgl === tglTrim)) {
        const ketemu = ambilDariRow(row);
        if (ketemu) return ketemu;
      }
    }

    return '';
  };

  const namaPramudi = useMemo(() => {
    const fromManifest = cariDariDataManifest(
      sumberManifestGabungan,
      { idPerjalanan, noLambung: lb, rit, tanggal },
      'PRAMUDI'
    );
    if (fromManifest) return fromManifest;

    const op = operasionalRecord as Record<string, unknown> | undefined;
    const raw =
      op?.namaPramudi ??
      op?.nama_pramudi ??
      op?.ID_PRAMUDI ??
      op?.idPramudi ??
      op?.id_pramudi ??
      op?.pramudi ??
      '';
    return formatNamaValidasi(raw, lookupPramudi, '-');
  }, [sumberManifestGabungan, idPerjalanan, lb, rit, tanggal, operasionalRecord, lookupPramudi]);

  const namaPramujasa = useMemo(() => {
    const numRit = parseInt(rit.replace(/[^0-9]/g, ''), 10);
    const isShift2 = !isNaN(numRit) && numRit >= 5;

    const fromManifest = cariDariDataManifest(
      sumberManifestGabungan,
      { idPerjalanan, noLambung: lb, rit, tanggal },
      'PRAMUJASA'
    );
    if (fromManifest) return fromManifest;

    const op = operasionalRecord as Record<string, unknown> | undefined;
    const raw = isShift2
      ? (op?.idPramujasaShift2 ?? op?.namaPramujasaShift2 ?? op?.idPramujasa ?? '')
      : (op?.idPramujasaShift1 ?? op?.namaPramujasaShift1 ?? op?.idPramujasa ?? '');
    return formatNamaValidasi(raw, lookupPramujasa, '-');
  }, [
    sumberManifestGabungan,
    idPerjalanan,
    lb,
    rit,
    tanggal,
    operasionalRecord,
    lookupPramujasa,
  ]);

  const targetBusForRit = isCadangan && idPerjalananAsal.trim() ? idPerjalananAsal.trim() : lb;

  const ritInfo = useMemo(() => {
    const kunci = normalKunciJS(`${targetBusForRit}-${rit}`) || `${targetBusForRit}-${rit}`;
    return masterRit[kunci] || masterRit[rit] || null;
  }, [targetBusForRit, rit, masterRit]);

  const terminalAwal = useMemo(() => {
    const kunci = `${lb}-${rit}`;
    const info = masterRit[kunci] || masterRit[rit];
    if (info?.terminal) return info.terminal;
    return getTerminalAwalFromMasterRit(lb, rit);
  }, [lb, rit, masterRit]);

  const terminalAkhir = useMemo(() => {
    if (ritInfo?.terminalAkhir) return ritInfo.terminalAkhir;
    if (terminalAwal) {
      const up = terminalAwal.toUpperCase();
      if (up.includes('BUKATEJA')) return 'BULUPITU';
      if (up.includes('BULUPITU')) return 'BUKATEJA';
    }
    return getTerminalAkhirFromMasterRit(targetBusForRit, rit);
  }, [ritInfo, terminalAwal, targetBusForRit, rit]);

  const arahTimer = useMemo(() => {
    const upAkhir = terminalAkhir.toUpperCase();
    if (upAkhir.includes('BUKATEJA')) return 'BK';
    if (upAkhir.includes('BULUPITU')) return 'BP';
    if (ritInfo?.arah === 'BK' || ritInfo?.arah === 'BP') return ritInfo.arah;
    return '';
  }, [terminalAkhir, ritInfo]);

  const prevLbRef = useRef(lb);

  useEffect(() => {
    const today = tglHariIni();
    setTanggal(today);
    const kunci = `${lb}-${rit}`;
    const switchedToCadangan = prevLbRef.current !== 'LBC01' && lb === 'LBC01';
    prevLbRef.current = lb;
    if (lb === 'LBC01') {
      setJadwal((prev) => (switchedToCadangan || !prev ? jamSekarangHHMM() : prev));
    } else {
      const pUpper = pola.toUpperCase().trim();
      let jamPola = masterJadwal[pUpper]?.[kunci] || '';
      if (!jamPola) {
        for (const p of Object.keys(masterJadwal)) {
          if (masterJadwal[p]?.[kunci]) {
            jamPola = masterJadwal[p][kunci];
            break;
          }
        }
      }
      setJadwal(normalisasiJamHHMM(jamPola));
    }
    setAktual(jamSekarangHHMM());
  }, [koridor, lb, rit, pola, masterJadwal]);

  const jamBerbeda = useMemo(() => {
    if (!jadwal || !aktual) return false;
    const mJd = jamKeMenit(jadwal);
    const mAk = jamKeMenit(aktual);
    if (mJd === null || mAk === null) {
      return normalisasiJamHHMM(jadwal) !== normalisasiJamHHMM(aktual);
    }
    return mJd !== mAk;
  }, [jadwal, aktual]);

  const statusSelisihLabel = useMemo(() => {
    if (!jadwal || !aktual) return '';
    const mJd = jamKeMenit(jadwal);
    const mAk = jamKeMenit(aktual);
    if (mJd === null || mAk === null) return 'Jam berbeda dari TimeTable';
    let diff = mAk - mJd;
    if (diff < -720) diff += 1440;
    else if (diff > 720) diff -= 1440;
    if (diff > 0) return `Telat ${diff} menit — WAJIB isi Keterangan`;
    if (diff < 0) return `Lebih awal ${Math.abs(diff)} menit — WAJIB isi Keterangan`;
    return '';
  }, [jadwal, aktual]);

  useEffect(() => {
    let cancelled = false;
    setServerDuplicate(false);
    setServerConfirmedAbsent(false);
    void getAppsScriptJson<TimerLookupData>(
      `${API_TIMER}?idPerjalanan=${encodeURIComponent(idPerjalanan)}&t=${Date.now()}`,
      8000
    ).then((tm) => {
      if (cancelled || !tm) return;
      if (tm.tidakKetemu) {
        setServerConfirmedAbsent(true);
        setServerDuplicate(false);
        return;
      }
      if (
        !tm.tidakKetemu &&
        !tm.error &&
        (tm.jadwal || tm.aktual || tm.terminal || tm.pnpNaik !== undefined)
      ) {
        setServerDuplicate(true);
        setServerConfirmedAbsent(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [idPerjalanan]);

  useEffect(() => {
    turPnpManualRef.current = false;
    setTurPnp('0');
    setPramTurunInfo(null);
  }, [idPerjalanan]);

  useEffect(() => {
    let cancelled = false;
    const ambilPnpTurunPramujasa = async () => {
      setLoadingPramTurun(true);
      const res = await fetchPramujasaPnpTurunAkhir(idPerjalanan, arahTimer, terminalAkhir);
      if (cancelled) return;
      setLoadingPramTurun(false);
      if (res.found) {
        setPramTurunInfo({
          found: true,
          namaHalte: res.namaHalte || res.idHalte || terminalAkhir,
          source: res.source,
        });
        if (!turPnpManualRef.current) {
          setTurPnp(String(res.pnpTurun));
        }
      } else {
        setPramTurunInfo({ found: false });
      }
    };

    void ambilPnpTurunPramujasa();

    const onSync = () => {
      if (!cancelled && !turPnpManualRef.current) {
        void ambilPnpTurunPramujasa();
      }
    };
    window.addEventListener('focus', onSync);
    window.addEventListener('storage', onSync);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', onSync);
      window.removeEventListener('storage', onSync);
    };
  }, [idPerjalanan, arahTimer, terminalAkhir, pramReloadTick]);

  useEffect(() => {
    for (const r of riwayat) {
      if (r?.idPerjalanan && r.status !== 'GAGAL_KIRIM') {
        markSavedIdPerjalanan(IDS_TIMER_KEY, r.idPerjalanan);
      }
    }
  }, [riwayat]);

  const existingRecord = useMemo(
    () => riwayat.find((r) => r.idPerjalanan === idPerjalanan),
    [riwayat, idPerjalanan]
  );

  const sudahTerkirim = Boolean(
    serverDuplicate ||
      (!serverConfirmedAbsent &&
        ((existingRecord && existingRecord.status !== 'GAGAL_KIRIM') ||
          hasSavedIdPerjalanan(IDS_TIMER_KEY, idPerjalanan)))
  );

  const todayRiwayat = useMemo(
    () => riwayat.filter((r) => r.tanggal === tanggal),
    [riwayat, tanggal]
  );

  const handleCekUlangMaster = async () => {
    setReloadingMaster(true);
    turPnpManualRef.current = false;
    setPramReloadTick((v) => v + 1);
    await onReloadMaster();
    setReloadingMaster(false);
    showToast('Data Master Jadwal & Terminal diperbarui.', 'ok');
  };

  const buildWaMessage = (pl: TimerRecord) => {
    const rec = pl as TimerRecord & {
      petugas?: string;
      pramudi?: string;
      pramujasa?: string;
      idManifest?: string;
    };

    const petugasValidasi =
      bersihkanNamaPegawai(rec.petugas) ||
      bersihkanNamaPegawai(petugasNama) ||
      String(rec.petugas || petugasNama || '-').trim() ||
      '-';

    const manifestCtx = {
      idPerjalanan: pl.idPerjalanan,
      idManifest: rec.idManifest,
      noLambung: pl.noLambung,
      rit: pl.rit,
      tanggal: pl.tanggal,
    };

    const pramudiVal =
      cariDariDataManifest(sumberManifestGabungan, manifestCtx, 'PRAMUDI') ||
      formatNamaValidasi(rec.pramudi, lookupPramudi, namaPramudi);

    const pramujasaVal =
      cariDariDataManifest(sumberManifestGabungan, manifestCtx, 'PRAMUJASA') ||
      formatNamaValidasi(rec.pramujasa, lookupPramujasa, namaPramujasa);

    return (
      `✅ *TEMAN ANTENG - VALIDASI TIMER*\n` +
      `ID_PERJALANAN: ${pl.idPerjalanan}\n` +
      `Koridor: ${pl.koridor}\n` +
      `Pola: ${pl.polaOperasional}\n` +
      `Tanggal: ${pl.tanggal}\n` +
      `Petugas: ${petugasValidasi}\n` +
      `Bus: ${pl.noLambung} | Rit: ${pl.rit}\n` +
      `Terminal: ${pl.terminal}\n` +
      `Jadwal: ${pl.jadwal}\n` +
      `Aktual: ${pl.aktual}\n` +
      `PNP: Total ${pl.pnpNaik}\n` +
      `Transit ${pl.pnpTransit} | Turun ${pl.pnpTurun}\n` +
      `Pramudi : ${pramudiVal}\n` +
      `Pramujasa : ${pramujasaVal}\n` +
      `Kendala: ${pl.kendala}\n` +
      `Catatan: ${pl.catatan}`
    );
  };

  const activeWaMsg = useMemo(() => {
    if (lastWaMsg) return lastWaMsg;
    if (existingRecord && existingRecord.status !== 'GAGAL_KIRIM') {
      return buildWaMessage(existingRecord);
    }
    return '';
  }, [
    lastWaMsg,
    existingRecord,
    petugasNama,
    namaPramujasa,
    namaPramudi,
    lookupPramujasa,
    lookupPramudi,
    sumberManifestGabungan,
  ]);

  const kirimKeServer = async (pl: TimerRecord) => {
    setSending(true);
    setGlobalLoading(true);
    try {
      const res = await postAppsScriptJson(API_TIMER, pl, 25000);

      if (res.duplicate) {
        markSavedIdPerjalanan(IDS_TIMER_KEY, pl.idPerjalanan);
        setServerDuplicate(true);
        setServerConfirmedAbsent(false);
        showToast('ID_PERJALANAN SUDAH ADA di database Timer.', 'err');
        return;
      }

      if (!res.ok) {
        const current = bacaStorage<TimerRecord>(STORAGE_TIMER_KEY).filter(
          (r) => r.idPerjalanan !== pl.idPerjalanan
        );
        const failedRec: TimerRecord = { ...pl, status: 'GAGAL_KIRIM' };
        const updated = [failedRec, ...current];
        tulisStorage(STORAGE_TIMER_KEY, updated);
        setRiwayat(updated);
        showToast(
          res.networkError
            ? 'Gagal terhubung ke server. Data disimpan lokal dan dapat dikirim ulang.'
            : `Gagal simpan ke database Timer: ${res.error || 'Server error'}`,
          'err'
        );
        return;
      }

      const current = bacaStorage<TimerRecord>(STORAGE_TIMER_KEY).filter(
        (r) => r.idPerjalanan !== pl.idPerjalanan
      );
      const saved: TimerRecord = { ...pl, status: 'PENDING' };
      const updated = [saved, ...current];
      markSavedIdPerjalanan(IDS_TIMER_KEY, pl.idPerjalanan);
      tulisStorage(STORAGE_TIMER_KEY, updated);
      setRiwayat(updated);
      setServerDuplicate(true);
      setServerConfirmedAbsent(false);
      setLastWaMsg(buildWaMessage(saved));
      setManualOverrideSlot(null);
      setIsLbcActive(false);
      setJustSavedSlot({ lb: pl.noLambung, rit: pl.rit, idPerj: pl.idPerjalanan });
      showToast('Data Timer berhasil dikirim ke database!', 'ok');
    } finally {
      setSending(false);
      setGlobalLoading(false);
    }
  };

  const [missingSequenceModal, setMissingSequenceModal] = useState<string[] | null>(null);

  const handleSimpanCore = async () => {
    if (sending) return;
    if (isCadangan && !idPerjalananAsal.trim()) {
      showToast('Pilih dulu No. Lambung yang diganti untuk LBC01.', 'warn');
      return;
    }
    if (!jadwal) {
      showToast('Jadwal TimeTable masih kosong. Tekan "Cek Ulang Master" terlebih dahulu.', 'warn');
      return;
    }
    if (!aktual) {
      showToast('Jam Aktual masih kosong.', 'warn');
      return;
    }
    const catTrim = catatan.trim();
    if (jamBerbeda && (!catTrim || catTrim === '-' || catTrim.length < 3)) {
      showToast('Jam berbeda dari jadwal! Wajib isi Keterangan minimal 3 huruf.', 'err');
      return;
    }

    let confirmedAbsentOnServer = serverConfirmedAbsent;
    const tm = await getAppsScriptJson<TimerLookupData>(
      `${API_TIMER}?idPerjalanan=${encodeURIComponent(idPerjalanan)}&t=${Date.now()}`,
      3500
    );
    if (tm && tm.tidakKetemu) {
      confirmedAbsentOnServer = true;
      setServerConfirmedAbsent(true);
      setServerDuplicate(false);
    } else if (
      tm &&
      !tm.tidakKetemu &&
      !tm.error &&
      (tm.jadwal || tm.aktual || tm.terminal || tm.pnpNaik !== undefined)
    ) {
      markSavedIdPerjalanan(IDS_TIMER_KEY, idPerjalanan);
      setServerDuplicate(true);
      setServerConfirmedAbsent(false);
      showToast('ID_PERJALANAN SUDAH ADA', 'err');
      return;
    }

    if (!confirmedAbsentOnServer) {
      const freshRiwayat = bacaStorage<TimerRecord>(STORAGE_TIMER_KEY);
      const localDup = freshRiwayat.find(
        (r) => r.idPerjalanan === idPerjalanan && r.status !== 'GAGAL_KIRIM'
      );
      if (localDup || hasSavedIdPerjalanan(IDS_TIMER_KEY, idPerjalanan) || serverDuplicate) {
        showToast('ID_PERJALANAN SUDAH ADA', 'err');
        return;
      }
    }

    const now = new Date();
    const kodeUnik =
      `${pad2(now.getHours())}${pad2(now.getMinutes())}${pad2(now.getSeconds())}-` +
      String(Math.floor(Math.random() * 900) + 100);

    const pl: TimerRecord & { pramujasa?: string; pramudi?: string } = {
      petugas: petugasNama,
      pramudi: namaPramudi,
      pramujasa: namaPramujasa,
      tanggal,
      koridor,
      noLambung: lb,
      rit,
      polaOperasional: pola,
      idPerjalanan,
      idTransaksi: `${idPerjalanan}-T${kodeUnik}`,
      terminal: terminalAwal,
      jadwal,
      aktual,
      pnpNaik: parseInt(totPnp, 10) || 0,
      pnpTransit: parseInt(trPnp, 10) || 0,
      pnpTurun: parseInt(turPnp, 10) || 0,
      kendala,
      catatan: catTrim || '-',
      status: 'PENDING',
      waktuKirim: `${pad2(now.getHours())}:${pad2(now.getMinutes())}`,
      statusPerjalanan: statusPerjalananEfektif,
      idPerjalananAsal: tampilPanelCadangan ? idPerjalananAsal.trim() : '',
      titikGanti: tampilPanelCadangan ? titikGanti : '',
      halteTitikGanti: tampilPanelCadangan ? halteTitikGanti : '',
    };

    await kirimKeServer(pl);
  };

  const handleSimpan = async () => {
    if (sending) return;
    const missing = getMissingSequence(lb, rit, tanggal, riwayat);
    if (missing.length > 0) {
      setMissingSequenceModal(missing);
      return;
    }
    await handleSimpanCore();
  };

  const handleReset = () => {
    setTanggal(tglHariIni());
    setKoridor('KOR01');
    setManualOverrideSlot(null);
    setIsLbcActive(false);
    setJustSavedSlot(null);
    setAktual(jamSekarangHHMM());
    setTotPnp('4');
    setTrPnp('0');
    turPnpManualRef.current = false;
    setTurPnp('0');
    setPramReloadTick((v) => v + 1);
    setKendala('-');
    setCatatan('');
    setLastWaMsg('');
    setShowRiwayat(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const ketKurang =
    jamBerbeda && (catatan.trim() === '' || catatan.trim() === '-' || catatan.trim().length < 3);

  return (
    <div className="relative min-h-screen bg-slate-50 pb-28 overflow-x-hidden [color-scheme:light]">
      <ModuleCornerDecor />

      <div className="relative z-10 max-w-xl mx-auto min-h-screen flex flex-col">
        <ModuleHeader
          petugasNama={petugasNama}
          roleTitle="Petugas Timer"
          keterangan="Harap isi jadwal dan jam aktual sesuai dengan keadaan lapangan!"
          onBackToLogin={onBackToLogin}
        />

        {showLogoutModal && (
          <LogoutModal
            petugasNama={petugasNama}
            role="Timer"
            onConfirmLogout={(jp) => {
              setShowLogoutModal(false);
              handleLogoutAbsensi('TIMER', jp);
              onBackToLogin();
            }}
            onCancel={() => setShowLogoutModal(false)}
            showToast={showToast}
          />
        )}

        <div className="p-4 sm:p-5 space-y-4">
          {justSavedSlot && (
            <div className="rounded-2xl border-2 border-emerald-500 bg-emerald-50 p-4 space-y-3 shadow-md animate-fade-in">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-black text-sm shadow-xs">
                    ✓
                  </span>
                  <div>
                    <div className="text-sm font-black text-emerald-950">Data Timer Berhasil Disimpan!</div>
                    <div className="text-xs font-bold text-emerald-800">
                      {justSavedSlot.lb} · {justSavedSlot.rit} ({justSavedSlot.idPerj})
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleInputBusBerikutnya}
                className="w-full py-3.5 px-4 rounded-xl bg-[#005ea6] hover:bg-[#004e8a] text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md transition-transform active:scale-[0.98] cursor-pointer"
              >
                <Bus className="w-4 h-4 text-sky-200" />
                <span>Input Bus Berikutnya ({autoResolvedSlot?.idArmada || 'Berikutnya'} · {autoResolvedSlot?.rit || ''}) ➡️</span>
              </button>
            </div>
          )}

          <div>
            <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
              Tanggal Operasional
            </label>
            <input
              type="date"
              value={tanggal}
              readOnly
              className="w-full px-3 py-3 rounded-2xl border-2 border-[#005ea6] bg-white text-slate-900 font-black text-center text-xl shadow-xs"
            />
          </div>

          {/* Pemilihan Terminal Keberangkatan Timer */}
          <div>
            <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
              Terminal Keberangkatan Timer
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleChangeTerminal('BUKATEJA')}
                className={`py-2.5 px-3 rounded-2xl font-black text-xs sm:text-sm border-2 transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  terminalTimer === 'BUKATEJA'
                    ? 'border-[#005ea6] bg-[#005ea6] text-white shadow-md'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span>📍 Terminal Bukateja</span>
              </button>
              <button
                type="button"
                onClick={() => handleChangeTerminal('BULUPITU')}
                className={`py-2.5 px-3 rounded-2xl font-black text-xs sm:text-sm border-2 transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  terminalTimer === 'BULUPITU'
                    ? 'border-[#005ea6] bg-[#005ea6] text-white shadow-md'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span>📍 Terminal Bulupitu</span>
              </button>
            </div>
          </div>

          {/* No Lambung & Rit Terkunci (Tanpa Dropdown) */}
          <div className="rounded-2xl border-2 border-[#005ea6] bg-blue-50/50 p-3 sm:p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-[#005ea6] uppercase tracking-wider flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" /> Armada & Rit (Terkunci Otomatis)
              </span>
              {manualOverrideSlot ? (
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-500 text-white">
                  OVERRIDE MANUAL
                </span>
              ) : isCadangan ? (
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-600 text-white">
                  CADANGAN LBC01
                </span>
              ) : (
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-600 text-white flex items-center gap-1">
                  <Zap className="w-3 h-3" /> OTOMATIS URUTAN #{activeSlot.noUrut || 1}
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] font-black text-slate-600 mb-1">Koridor</label>
                <div className="w-full py-2.5 px-2 rounded-xl border border-slate-300 bg-white font-black text-center text-slate-800 text-sm shadow-2xs">
                  {koridor}
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-black text-slate-600 mb-1">No. Lambung</label>
                <div className="w-full py-2.5 px-2 rounded-xl border-2 border-[#005ea6] bg-white font-black text-center text-[#005ea6] text-base sm:text-lg shadow-2xs flex items-center justify-center gap-1">
                  <Lock className="w-3.5 h-3.5 text-slate-400" />
                  <span>{lb}</span>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-black text-slate-600 mb-1">Rit Ke</label>
                <div className="w-full py-2.5 px-2 rounded-xl border-2 border-[#005ea6] bg-white font-black text-center text-[#005ea6] text-base sm:text-lg shadow-2xs flex items-center justify-center gap-1">
                  <Lock className="w-3.5 h-3.5 text-slate-400" />
                  <span>{rit}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <div>
                <label className="block text-[11px] font-black text-slate-600 mb-1">Pramudi (Manifest)</label>
                <div className="w-full py-2.5 px-3 rounded-xl border border-slate-300 bg-white font-black text-slate-800 text-xs sm:text-sm shadow-2xs flex items-center justify-between gap-1">
                  <span className="truncate">{namaPramudi || '-'}</span>
                  <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-black text-slate-600 mb-1">Pramujasa (Manifest)</label>
                <div className="w-full py-2.5 px-3 rounded-xl border border-slate-300 bg-white font-black text-slate-800 text-xs sm:text-sm shadow-2xs flex items-center justify-between gap-1">
                  <span className="truncate">{namaPramujasa || '-'}</span>
                  <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </div>
              </div>
            </div>

            {/* Tombol Khusus untuk Lewati Urutan atau Aktifkan LBC01 */}
            <button
              type="button"
              onClick={() => setShowOverrideModal(true)}
              className="w-full mt-1 py-2.5 px-3.5 rounded-xl border-2 border-amber-400 bg-linear-to-r from-amber-100 via-amber-200 to-amber-100 hover:from-amber-200 hover:to-amber-200 text-amber-950 font-black text-xs sm:text-sm flex items-center justify-between shadow-xs transition-all cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-lg bg-amber-500 text-white flex items-center justify-center text-xs shadow-xs font-black">
                  ⚠️
                </span>
                <span>Tombol Khusus: Armada Terlewat / LBC01</span>
              </span>
              <span className="text-[11px] font-extrabold text-amber-900 bg-white/70 px-2 py-0.5 rounded-md flex items-center gap-0.5">
                Buka <ChevronRight className="w-3 h-3" />
              </span>
            </button>
          </div>

          {tampilPanelCadangan && (
            <div className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-3.5 space-y-2.5">
              <p className="font-extrabold text-amber-900">🚌 ARMADA CADANGAN AKTIF — {lb}</p>
              <p className="text-xs text-amber-800">
                Bus ini menggantikan bus reguler. Lengkapi keterangan pengganti di bawah.
              </p>
              <div>
                <label className="block text-xs font-extrabold text-slate-700 mb-1">
                  Status Perjalanan
                </label>
                <select
                  value={statusPerjalanan}
                  onChange={(e) => setStatusPerjalanan(e.target.value)}
                  className="w-full px-2 py-3 rounded-xl border-2 border-slate-800 font-bold text-center bg-white"
                >
                  <option value="PENGGANTI">PENGGANTI</option>
                  <option value="LANJUTAN_SETELAH_PERBAIKAN">LANJUTAN_SETELAH_PERBAIKAN</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-extrabold text-slate-700 mb-1">
                  Menggantikan No. Lambung (Bus Reguler)
                </label>
                <select
                  value={idPerjalananAsal}
                  onChange={(e) => setIdPerjalananAsal(e.target.value)}
                  className="w-full px-2 py-3 rounded-xl border-2 border-slate-800 font-bold text-center bg-white"
                >
                  <option value="">-- Pilih No. Lambung yang Diganti --</option>
                  {LIST_LB.filter((b) => b !== 'LBC01' && b !== 'LBCO1').map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1">
                    Titik Ganti
                  </label>
                  <select
                    value={titikGanti}
                    onChange={(e) => setTitikGanti(e.target.value)}
                    className="w-full px-2 py-3 rounded-xl border-2 border-slate-800 font-bold text-center bg-white"
                  >
                    <option value="TERMINAL_AWAL">TERMINAL_AWAL</option>
                    <option value="TENGAH_JALAN">TENGAH_JALAN</option>
                    <option value="AKHIR_RIT">AKHIR_RIT</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1">
                    Halte Titik Ganti
                  </label>
                  <input
                    type="text"
                    placeholder="Nama halte (jika tengah jalan)"
                    value={halteTitikGanti}
                    onChange={(e) => setHalteTitikGanti(e.target.value)}
                    className="w-full px-3 py-3 rounded-xl border-2 border-slate-800 bg-white font-bold text-center"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
            <div>
              <label className="block text-xs font-black text-slate-800 mb-1.5">
                Pola Operasional{' '}
                <span className="text-[11px] font-semibold text-slate-500">
                  {polaDariOperasional
                    ? '(DB_OPERASIONAL)'
                    : Object.keys(dataOperasional || {}).length === 0
                    ? '(Memuat DB_OPERASIONAL...)'
                    : '(Belum ada di DB_OPERASIONAL)'}
                </span>
              </label>
              <input
                type="text"
                value={
                  polaDariOperasional ||
                  (Object.keys(dataOperasional || {}).length === 0 ? 'Memuat...' : 'REGULER')
                }
                readOnly
                className="w-full px-3 py-2.5 rounded-2xl border-2 border-[#005ea6] bg-slate-50 font-black text-center text-slate-900 shadow-xs cursor-not-allowed"
              />
            </div>
            <div>
              <label className="block text-xs font-black text-slate-800 mb-1.5">
                Terminal Awal
              </label>
              <input
                type="text"
                value={terminalAwal}
                readOnly
                placeholder="-"
                className="w-full px-3 py-2.5 rounded-2xl border-2 border-[#005ea6] bg-slate-50 font-black text-center text-slate-900 shadow-xs"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-black text-slate-800">ID_PERJALANAN</label>
              <button
                type="button"
                onClick={() => void handleCekUlangMaster()}
                disabled={reloadingMaster}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#005ea6] hover:underline cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${reloadingMaster ? 'animate-spin' : ''}`} />
                Cek Ulang Master
              </button>
            </div>
            <input
              type="text"
              value={idPerjalanan}
              readOnly
              className="w-full px-3 py-3 rounded-2xl border-2 border-[#005ea6] bg-sky-50 font-mono-num font-black text-center text-slate-900 text-base shadow-xs"
            />
            {sudahTerkirim && (
              <div className="mt-2 rounded-xl border-2 border-red-300 bg-red-50 px-3 py-2 text-center text-xs font-extrabold text-red-800">
                ID_PERJALANAN SUDAH ADA ({idPerjalanan})
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            <div>
              <label className="block text-xs font-black text-slate-800 mb-1.5">
                TimeTable{' '}
                <span className="text-[11px] font-semibold text-slate-500">
                  {lb === 'LBC01' ? '(Manual - Cadangan)' : `(Master - ${pola})`}
                </span>
              </label>
              <input
                type="time"
                value={jadwal}
                readOnly={lb !== 'LBC01'}
                onChange={(e) => setJadwal(e.target.value)}
                className="w-full px-3 py-2.5 rounded-2xl border-2 border-[#005ea6] bg-white font-mono-num font-black text-center text-slate-900 shadow-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-black text-slate-800 mb-1.5">Aktual</label>
              <input
                type="time"
                value={aktual}
                onChange={(e) => setAktual(e.target.value)}
                className="w-full px-3 py-2.5 rounded-2xl border-2 border-[#005ea6] bg-white font-mono-num font-black text-center text-slate-900 shadow-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
            <div>
              <label className="block text-xs font-black text-slate-800 mb-1.5">Total PNP</label>
              <input
                type="number"
                min={0}
                value={totPnp}
                onChange={(e) => setTotPnp(e.target.value)}
                className="w-full px-2 py-2.5 rounded-2xl border-2 border-[#005ea6] bg-white font-mono-num font-black text-center text-slate-900 shadow-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-black text-slate-800 mb-1.5">PNP Transit</label>
              <input
                type="number"
                min={0}
                value={trPnp}
                onChange={(e) => setTrPnp(e.target.value)}
                className="w-full px-2 py-2.5 rounded-2xl border-2 border-[#005ea6] bg-white font-mono-num font-black text-center text-slate-900 shadow-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-black text-slate-800 mb-1.5">PNP Turun</label>
              <input
                type="number"
                min={0}
                value={turPnp}
                onChange={(e) => {
                  turPnpManualRef.current = true;
                  setTurPnp(e.target.value);
                }}
                className="w-full px-2 py-2.5 rounded-2xl border-2 border-[#005ea6] bg-white font-mono-num font-black text-center text-slate-900 shadow-xs"
              />
            </div>
          </div>

          <div className="text-[11px] font-semibold text-slate-600 -mt-2 px-1 flex items-center justify-between gap-2">
            <span>
              {loadingPramTurun
                ? 'Memuat PNP Turun halte terakhir dari DB Pramujasa...'
                : pramTurunInfo?.found
                ? `PNP Turun otomatis dari DB Pramujasa (${pramTurunInfo.namaHalte || terminalAkhir || 'Halte Terakhir'})`
                : `PNP Turun DB Pramujasa (${terminalAkhir || 'Halte Terakhir'}) belum tersedia`}
            </span>
            <button
              type="button"
              onClick={() => {
                turPnpManualRef.current = false;
                setPramReloadTick((v) => v + 1);
              }}
              className="shrink-0 font-bold text-[#005ea6] hover:underline cursor-pointer"
            >
              Muat Ulang
            </button>
          </div>

          <div>
            <label className="block text-xs font-extrabold text-slate-700 mb-1">Kendala Bus</label>
            <select
              value={kendala}
              onChange={(e) => setKendala(e.target.value)}
              className="w-full px-3 py-3 rounded-xl border-2 border-slate-800 bg-rose-50 font-bold text-center"
            >
              <option value="-">Tidak Ada Kendala</option>
              <option value="Mesin Mogok">Mesin Mogok</option>
              <option value="Ban Bocor">Ban Bocor</option>
              <option value="AC Mati">AC Mati</option>
              <option value="Rem Bermasalah">Rem Bermasalah</option>
              <option value="Pintu Rusak">Pintu Rusak</option>
              <option value="Macet Parah">Macet Parah</option>
              <option value="Kecelakaan">Kecelakaan</option>
              <option value="Lainnya">Lainnya</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-extrabold text-slate-700 mb-1">
              Keterangan{' '}
              {jamBerbeda && (
                <span className="text-red-600 font-bold">({statusSelisihLabel})</span>
              )}
            </label>
            <div
              className={`rounded-xl p-1 ${
                jamBerbeda
                  ? 'bg-amber-100 border-2 border-red-600'
                  : 'bg-amber-100 border border-amber-300'
              }`}
            >
              <input
                type="text"
                placeholder="Catatan..."
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                className="w-full px-3 py-2.5 bg-transparent font-bold text-center text-slate-900 focus:outline-none text-lg"
              />
            </div>
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              disabled={sending}
              onClick={() => void handleSimpan()}
              className={`w-full py-4 rounded-2xl font-extrabold text-lg text-white transition-colors cursor-pointer disabled:cursor-not-allowed ${
                sudahTerkirim
                  ? 'bg-red-700 hover:bg-red-800'
                  : ketKurang
                  ? 'bg-red-600 hover:bg-red-700'
                  : 'bg-emerald-500 hover:bg-emerald-600'
              }`}
            >
              {sending
                ? 'MENGIRIM KE DATABASE...'
                : sudahTerkirim
                ? 'ID_PERJALANAN SUDAH ADA'
                : existingRecord?.status === 'GAGAL_KIRIM'
                ? 'KIRIM ULANG KE DATABASE'
                : ketKurang
                ? 'ISI KETERANGAN DULU - JAM BERBEDA'
                : 'SIMPAN KE DATABASE'}
            </button>

            {activeWaMsg && (
              <WhatsAppShareBox
                message={activeWaMsg}
                onCopied={(ok) =>
                  showToast(
                    ok ? 'Pesan validasi WA berhasil disalin.' : 'Gagal menyalin pesan WA.',
                    ok ? 'ok' : 'err'
                  )
                }
              />
            )}

            {lastWaMsg && (
              <button
                type="button"
                onClick={handleReset}
                className="w-full py-3.5 rounded-2xl bg-sky-500 hover:bg-sky-600 text-white font-extrabold text-base cursor-pointer"
              >
                INPUT BUS BERIKUTNYA
              </button>
            )}
          </div>

          <div className="pt-2 text-center">
            <button
              type="button"
              onClick={() => setShowRiwayat((v) => !v)}
              className="text-blue-600 font-extrabold underline text-sm cursor-pointer"
            >
              {showRiwayat ? 'Sembunyikan Riwayat Validasi' : 'Lihat Riwayat Validasi'}
            </button>
            <span className="ml-2 text-xs font-bold text-slate-600">
              ({todayRiwayat.length} data hari ini)
            </span>
          </div>

          {showRiwayat && (
            <div className="bg-slate-50 border-2 border-slate-200 rounded-2xl p-4 space-y-2.5">
              <div className="flex justify-between items-center">
                <span className="font-extrabold text-slate-900">RIWAYAT VALIDASI</span>
                <span className="text-xs font-bold text-slate-600">{todayRiwayat.length} data</span>
              </div>
              {todayRiwayat.length === 0 ? (
                <p className="text-center text-sm text-slate-400 py-4">Belum ada data hari ini</p>
              ) : (
                todayRiwayat.map((d) => (
                  <div
                    key={d.idTransaksi}
                    className="bg-white border border-slate-300 rounded-xl p-3 text-sm space-y-1"
                  >
                    <div className="flex justify-between items-center gap-2">
                      <span className="font-extrabold text-slate-900">
                        {d.noLambung} | {d.rit}
                      </span>
                      <span
                        className={`text-xs font-extrabold ${
                          d.status === 'GAGAL_KIRIM'
                            ? 'text-red-700'
                            : d.status === 'TERVALIDASI'
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {d.status}
                      </span>
                    </div>
                    <div className="text-xs font-mono-num text-slate-500">{d.idPerjalanan}</div>
                    <div className="text-xs text-slate-700">
                      Jadwal {d.jadwal} | Aktual {d.aktual} · Total {d.pnpNaik} | Transit{' '}
                      {d.pnpTransit} | Turun {d.pnpTurun}
                    </div>
                    {d.status === 'GAGAL_KIRIM' && (
                      <button
                        type="button"
                        onClick={() => void kirimKeServer(d)}
                        className="mt-1 text-xs font-extrabold text-blue-700 underline cursor-pointer"
                      >
                        Kirim Ulang Sekarang
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      <ModuleBottomBar
        onOpenLostFound={onOpenLostFound}
        onSave={() => {
          if (justSavedSlot) {
            handleInputBusBerikutnya();
          } else {
            void handleSimpan();
          }
        }}
        onOpenTukar={() => setShowTukarModal(true)}
        onLogout={() => setShowLogoutModal(true)}
        isSaving={sending}
        saveLabel={justSavedSlot ? 'INPUT BUS BERIKUTNYA ➡️' : 'SIMPAN DATABASE'}
      />

      <PengajuanTukarModal
        isOpen={showTukarModal}
        onClose={() => setShowTukarModal(false)}
        petugasNama={petugasNama}
        currentRole="TIMER"
        showToast={showToast}
        dataOperasional={dataOperasional}
      />

      <UrutOverrideModal
        isOpen={showOverrideModal}
        onClose={() => setShowOverrideModal(false)}
        title="Menu Khusus Urutan & Armada Timer"
        subtitle={`Jadwal keberangkatan Terminal ${terminalTimer}`}
        tanggal={tanggal}
        activeSlot={activeSlot}
        isLbcActive={isLbcActive}
        effectiveQueue={effectiveUrutList}
        isSlotDone={isSlotDoneForTimer}
        dataPramujasaDb={dataPramujasaDb}
        onSelectSlot={(slot) => {
          setManualOverrideSlot(slot);
          setIsLbcActive(false);
          showToast(`Urutan disetel manual ke ${slot.idArmada} - ${slot.rit}`, 'ok');
        }}
        onToggleLbc={(active) => {
          setIsLbcActive(active);
          if (active) {
            showToast(`Armada cadangan LBC01 aktif menggantikan ${activeSlot.idArmada}`, 'warn');
          } else {
            showToast(`Kembali ke armada reguler ${activeSlot.idArmada}`, 'ok');
          }
        }}
        onResetToAuto={() => {
          setManualOverrideSlot(null);
          setIsLbcActive(false);
          showToast('Kembali ke urutan otomatis.', 'ok');
        }}
        isAutoActive={!manualOverrideSlot && !isLbcActive}
      />

      {missingSequenceModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <h3 className="font-extrabold text-base text-amber-950 flex items-center gap-2">
              ⚠️ Peringatan Urutan Terlewat
            </h3>
            <p className="text-xs font-bold text-slate-700 leading-relaxed">
              Armada sebelumnya (
              <span className="text-red-700 font-extrabold">
                {missingSequenceModal.join(', ')}
              </span>
              ) pada rit <span className="font-extrabold">{rit}</span> belum diinput/diperiksa.
              Apakah Anda yakin ingin melewati dan melanjutkan input untuk{' '}
              <span className="font-extrabold">{lb}</span>?
            </p>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setMissingSequenceModal(null)}
                className="flex-1 py-2.5 rounded-xl border border-slate-300 bg-white font-bold text-slate-700 hover:bg-slate-50 cursor-pointer text-xs"
              >
                Batal (Input Dulu)
              </button>
              <button
                type="button"
                onClick={async () => {
                  setMissingSequenceModal(null);
                  await handleSimpanCore();
                }}
                className="flex-1 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 font-extrabold text-white cursor-pointer text-xs shadow-sm"
              >
                Tetap Lanjutkan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}