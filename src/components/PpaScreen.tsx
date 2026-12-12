import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Bus, ChevronRight, Lock, Zap } from 'lucide-react';
import {
  DataPramujasaDbItem,
  ManifestRecord,
  MasterPosItem,
  MasterPramudiItem,
  MasterPramujasaItem,
  MasterRitMap,
  MasterUrutItem,
  OperasionalMap,
  OperasionalRecord,
  PpaRecord,
  TimerLookupData,
  TimerRecord,
  ToastType,
} from '../types/anteng';
import {
  API_PPA,
  API_TIMER,
  IDS_PPA_KEY,
  LIST_KORIDOR,
  LIST_LB,
  LIST_POS_PPA,
  LIST_RIT,
  STORAGE_PPA_KEY,
  STORAGE_TIMER_KEY,
  bacaStorage,
  getAppsScriptJson,
  getDefaultUrutHarian,
  getMissingSequence,
  handleLogoutAbsensi,
  hitungSelisihMenit,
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
import { UrutOverrideModal } from './UrutOverrideModal';
import { WhatsAppShareBox } from './WhatsAppShareBox';

interface PpaScreenProps {
  petugasNama: string;
  // MASTER_RIT — sumber ARAH. Dikirim dari App, sama seperti di PramujasaScreen.
  // JANGAN ambil arah dari MASTER_JADWAL. Kunci: LB + RIT -> { arah, terminal, terminalAkhir }.
  masterRit: MasterRitMap;
  masterPos?: MasterPosItem[];
  dataOperasional?: OperasionalMap;
  dataManifest?: ManifestRecord[];
  masterPramudi?: MasterPramudiItem[];
  masterPramujasa?: MasterPramujasaItem[];
  masterUrutHarian?: MasterUrutItem[];
  dataPramujasaDb?: Record<string, DataPramujasaDbItem>;
  onBackToLogin: () => void;
  onOpenLostFound: () => void;
  showToast: (msg: string, type?: ToastType) => void;
  setGlobalLoading: (loading: boolean) => void;
}

const KODE_ID_PEGAWAI_REGEX = /^(P[RJMGD]|EMP|PEG|ID)[-_]?\d+$/i;

function normalisasiKodePegawai(val: unknown): string {
  return String(val ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

function ekstrakNamaPegawai(val: unknown): string {
  const raw = String(val ?? '').trim();
  if (!raw || raw === '-' || KODE_ID_PEGAWAI_REGEX.test(raw)) return '';
  const parts = raw.split(' - ');
  const nama = parts.length > 1 ? parts.slice(1).join(' - ').trim() : raw;
  return nama && nama !== '-' ? nama : '';
}

function bangunLookupPegawai(
  items?: Array<{ id?: string; nama?: string }>
): Map<string, string> {
  const map = new Map<string, string>();
  if (!Array.isArray(items)) return map;
  for (const item of items) {
    if (!item) continue;
    const nama = ekstrakNamaPegawai(item.nama);
    if (!nama) continue;
    const idRaw = String(item.id ?? '').trim().toUpperCase();
    const idNorm = normalisasiKodePegawai(item.id);
    if (idRaw) map.set(idRaw, nama);
    if (idNorm) map.set(idNorm, nama);
    map.set(nama.toUpperCase(), nama);
  }
  return map;
}

function selesaikanNamaPegawai(
  kandidatList: Array<unknown>,
  lookupMap: Map<string, string>
): string {
  for (const kandidat of kandidatList) {
    const str = String(kandidat ?? '').trim();
    if (!str || str === '-') continue;
    const up = str.toUpperCase();
    const norm = normalisasiKodePegawai(str);
    if (lookupMap.has(up)) return lookupMap.get(up) || '-';
    if (norm && lookupMap.has(norm)) return lookupMap.get(norm) || '-';
    const namaLangsung = ekstrakNamaPegawai(str);
    if (namaLangsung) return namaLangsung;
  }
  return '-';
}

export function PpaScreen({
  petugasNama,
  masterRit,
  masterPos = [],
  dataOperasional = {},
  dataManifest = [],
  masterPramudi = [],
  masterPramujasa = [],
  masterUrutHarian,
  dataPramujasaDb = {},
  onBackToLogin,
  onOpenLostFound,
  showToast,
  setGlobalLoading,
}: PpaScreenProps) {
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showTukarModal, setShowTukarModal] = useState(false);
  const [tanggal, setTanggal] = useState(tglHariIni());
  const [pos, setPos] = useState(LIST_POS_PPA[0].value);
  const [koridor, setKoridor] = useState('KOR01');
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
  const [allPnp, setAllPnp] = useState('0');
  const [naikPnp, setNaikPnp] = useState('0');
  const [turunPnp, setTurunPnp] = useState('0');
  const [jamTiba, setJamTiba] = useState(jamSekarangHHMM());
  const [ket, setKet] = useState('');
  const [timerData, setTimerData] = useState<TimerLookupData | null>(null);
  const [loadingTimer, setLoadingTimer] = useState(false);
  const [timerErr, setTimerErr] = useState(false);
  const [riwayat, setRiwayat] = useState<PpaRecord[]>(() =>
    bacaStorage<PpaRecord>(STORAGE_PPA_KEY)
  );
  const [showRiwayat, setShowRiwayat] = useState(false);
  const [lastWaMsg, setLastWaMsg] = useState('');
  const [sending, setSending] = useState(false);

  const idPerjalanan = useMemo(
    () =>
      isCadangan && idPerjalananAsal.trim()
        ? `${koridor}-LBC01${rit}${tanggal.split('-').join('')}-GANTI-${idPerjalananAsal.trim()}`
        : `${koridor}-${lb}${rit}${tanggal.split('-').join('')}`,
    [koridor, lb, rit, tanggal, isCadangan, idPerjalananAsal]
  );

  const targetTerminalPpa = useMemo(() => {
    const up = String(pos || '').toUpperCase();
    if (up.includes('BK_BP') || up.endsWith('_BP')) return 'BUKATEJA';
    if (up.includes('BP_BK') || up.endsWith('_BK')) return 'BULUPITU';
    return 'BUKATEJA';
  }, [pos]);

  const effectiveUrutList = useMemo<MasterUrutItem[]>(() => {
    const base =
      masterUrutHarian && masterUrutHarian.length > 0
        ? masterUrutHarian
        : getDefaultUrutHarian('REGULER');
    const filtered = base.filter((item) => {
      if (item.terminalAwal && item.terminalAwal.toUpperCase().trim() !== targetTerminalPpa) {
        return false;
      }
      return true;
    });
    return filtered.length > 0 ? filtered : base;
  }, [masterUrutHarian, targetTerminalPpa]);

  const autoResolvedSlot = useMemo<MasterUrutItem | null>(() => {
    return resolveNextLockedQueueSlot({
      queue: effectiveUrutList,
      tanggal,
      koridor,
      targetPos: pos,
      doneEntries: riwayat,
      dataPramujasaDb,
    });
  }, [effectiveUrutList, tanggal, koridor, pos, riwayat, dataPramujasaDb]);

  const handleInputBusBerikutnya = () => {
    setManualOverrideSlot(null);
    setIsLbcActive(false);
    setJustSavedSlot(null);
    setLastWaMsg('');
    setJamTiba(jamSekarangHHMM());
    setAllPnp('0');
    setNaikPnp('0');
    setTurunPnp('0');
    setKet('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast('Siap validasi bus berikutnya!', 'ok');
  };

  const activeSlot = useMemo<MasterUrutItem>(() => {
    if (manualOverrideSlot) return manualOverrideSlot;
    if (autoResolvedSlot) return autoResolvedSlot;
    return (
      effectiveUrutList[0] || {
        noUrut: 1,
        idArmada: 'LB01',
        rit: 'R01',
        terminalAwal: targetTerminalPpa,
        terminalAkhir: targetTerminalPpa === 'BUKATEJA' ? 'BULUPITU' : 'BUKATEJA',
      }
    );
  }, [manualOverrideSlot, autoResolvedSlot, effectiveUrutList, targetTerminalPpa]);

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

  const isSlotDoneForPpa = (slot: MasterUrutItem) => {
    return riwayat.some(
      (r) =>
        r &&
        r.tanggal === tanggal &&
        r.pos === pos &&
        (r.noLambung === slot.idArmada || r.idPerjalananAsal === slot.idArmada) &&
        r.rit === slot.rit &&
        r.status !== 'GAGAL_KIRIM'
    );
  };

  const pramudiMap = useMemo(() => bangunLookupPegawai(masterPramudi), [masterPramudi]);
  const pramujasaMap = useMemo(() => bangunLookupPegawai(masterPramujasa), [masterPramujasa]);

  const operasionalCocok = useMemo((): OperasionalRecord | null => {
    const entries = Object.values(dataOperasional || {});
    if (entries.length === 0) return null;
    const targetId = idPerjalanan.trim().toUpperCase();
    const targetLb = lb.trim().toUpperCase();
    const targetRit = rit.trim().toUpperCase();
    const targetKor = koridor.trim().toUpperCase();

    return (
      entries.find(
        (item) => item && String(item.idPerjalanan || '').trim().toUpperCase() === targetId
      ) ||
      entries.find(
        (item) =>
          item &&
          String(item.idArmada || '').trim().toUpperCase() === targetLb &&
          String(item.rit || '').trim().toUpperCase() === targetRit &&
          (!item.koridor || String(item.koridor).trim().toUpperCase() === targetKor)
      ) ||
      entries.find(
        (item) =>
          item &&
          String(item.idArmada || '').trim().toUpperCase() === targetLb &&
          String(item.tanggalOperasional || '').trim() === tanggal
      ) ||
      null
    );
  }, [dataOperasional, idPerjalanan, lb, rit, koridor, tanggal]);

  const manifestCocok = useMemo((): ManifestRecord | null => {
    if (!Array.isArray(dataManifest) || dataManifest.length === 0) return null;
    const targetManifestId = String(operasionalCocok?.idManifest || '').trim().toUpperCase();
    const targetLb = lb.trim().toUpperCase();
    const targetKor = koridor.trim().toUpperCase();

    return (
      (targetManifestId
        ? dataManifest.find(
            (m) => m && String(m.idManifest || '').trim().toUpperCase() === targetManifestId
          )
        : undefined) ||
      dataManifest.find(
        (m) =>
          m &&
          String(m.idArmada || '').trim().toUpperCase() === targetLb &&
          String(m.tanggalOperasional || '').trim() === tanggal &&
          (!m.koridor || String(m.koridor).trim().toUpperCase() === targetKor)
      ) ||
      dataManifest.find(
        (m) => m && String(m.idArmada || '').trim().toUpperCase() === targetLb
      ) ||
      null
    );
  }, [dataManifest, operasionalCocok, lb, koridor, tanggal]);

  const namaPramudiAktif = useMemo(
    () =>
      selesaikanNamaPegawai(
        [
          operasionalCocok?.idPramudi,
          manifestCocok?.idPramudi,
          timerData?.pramudi,
        ],
        pramudiMap
      ),
    [operasionalCocok, manifestCocok, timerData, pramudiMap]
  );

  const namaPramujasaAktif = useMemo(() => {
    const timerRec = timerData as (TimerLookupData & { pramujasa?: string }) | null;
    const numRit = parseInt(rit.replace(/[^0-9]/g, ''), 10);
    const isShift2 = !isNaN(numRit) && numRit >= 5;

    const kandidat = isShift2
      ? [manifestCocok?.idPramujasaShift2, operasionalCocok?.idPramujasa, timerRec?.pramujasa]
      : [operasionalCocok?.idPramujasa, manifestCocok?.idPramujasaShift1, timerRec?.pramujasa];

    return selesaikanNamaPegawai(kandidat, pramujasaMap);
  }, [operasionalCocok, manifestCocok, timerData, pramujasaMap, rit]);

  // ===== ARAH dari MASTER_RIT (bukan MASTER_JADWAL, bukan ketikan manual) =====
  const ritInfo = useMemo(() => {
    const kunci = normalKunciJS(`${lb}-${rit}`) || `${lb}-${rit}`;
    return masterRit?.[kunci] || masterRit?.[rit] || null;
  }, [lb, rit, masterRit]);

  const arahDariPos = useMemo(() => {
    const up = String(pos || '').toUpperCase();
    if (up.endsWith('_BK_BP') || up.endsWith('_BP')) return 'BP';
    if (up.endsWith('_BP_BK') || up.endsWith('_BK')) return 'BK';
    if (up.includes('BK_BP')) return 'BP';
    if (up.includes('BP_BK')) return 'BK';
    return '';
  }, [pos]);

  const arahAktif = useMemo(() => {
    const rawArah = String(ritInfo?.arah || '').toUpperCase().trim().replace(/[^A-Z]+/g, '_');
    if (rawArah === 'BP' || rawArah === 'BK_BP') return 'BP';
    if (rawArah === 'BK' || rawArah === 'BP_BK') return 'BK';
    if (ritInfo?.terminalAkhir) {
      const upAk = String(ritInfo.terminalAkhir).toUpperCase();
      if (upAk.includes('BULUPITU')) return 'BP';
      if (upAk.includes('BUKATEJA')) return 'BK';
    }
    return arahDariPos;
  }, [ritInfo, arahDariPos]);

  const arahRuteMaster = useMemo(() => {
    const rawArah = String(ritInfo?.arah || '').toUpperCase().trim().replace(/[^A-Z]+/g, '_');
    if (rawArah === 'BK_BP' || rawArah === 'BP') return 'BK_BP';
    if (rawArah === 'BP_BK' || rawArah === 'BK') return 'BP_BK';
    if (ritInfo?.terminalAkhir) {
      const upAk = String(ritInfo.terminalAkhir).toUpperCase();
      if (upAk.includes('BULUPITU')) return 'BK_BP';
      if (upAk.includes('BUKATEJA')) return 'BP_BK';
    }
    return '';
  }, [ritInfo]);

  const posSearah = useMemo(() => {
    const sumberPos: MasterPosItem[] =
      masterPos.length > 0
        ? masterPos
        : LIST_POS_PPA.map((p) => ({
            pos: p.value.split('_')[0] || p.value,
            arah: p.value.includes('BP_BK') ? 'BP_BK' : 'BK_BP',
            lokasiPosPpa: p.value,
          }));
    if (!arahRuteMaster) return sumberPos;
    const cocok = sumberPos.filter(
      (item) => String(item.arah || '').toUpperCase().replace(/[^A-Z]+/g, '_') === arahRuteMaster
    );
    return cocok.length > 0 ? cocok : sumberPos;
  }, [masterPos, arahRuteMaster]);

  useEffect(() => {
    if (posSearah.length === 0) return;
    if (posSearah.some((p) => p.lokasiPosPpa === pos)) return;
    const basePos = String(pos || '').split('_')[0].toUpperCase();
    const sameBase = posSearah.find((p) => String(p.pos || '').toUpperCase() === basePos);
    setPos((sameBase || posSearah[0]).lokasiPosPpa);
  }, [posSearah, pos]);

  const arahKetemu = Boolean(arahAktif);
  const arahLabel = useMemo(() => {
    if (ritInfo?.terminal && ritInfo?.terminalAkhir) {
      return `${arahAktif} (${ritInfo.terminal} \u2192 ${ritInfo.terminalAkhir})`;
    }
    if (arahAktif === 'BP') return 'BP (Arah Bulupitu)';
    if (arahAktif === 'BK') return 'BK (Arah Bukateja)';
    return '-';
  }, [arahAktif, ritInfo]);

  const arahOfRecord = (item: PpaRecord): string => {
    const rec = item as unknown as Record<string, unknown>;
    const a = String(rec.arah || rec.arahPerjalanan || '').toUpperCase();
    if (a === 'BP' || a === 'BK') return a;
    const up = String(item.pos || '').toUpperCase();
    if (up.endsWith('_BK_BP') || up.endsWith('_BP') || up.includes('BK_BP')) return 'BP';
    if (up.endsWith('_BP_BK') || up.endsWith('_BK') || up.includes('BP_BK')) return 'BK';
    return '';
  };

  useEffect(() => {
    let cancelled = false;
    const today = tglHariIni();
    setTanggal(today);
    setJamTiba(jamSekarangHHMM());

    const bacaTimerLokal = (): TimerLookupData | null => {
      const targetKey = normalKunciJS(`${lb}-${rit}`);
      const tglCompact = today.split('-').join('');
      const cadanganId =
        isCadangan && idPerjalananAsal.trim()
          ? `${koridor}-LBC01${rit}${tglCompact}-GANTI-${idPerjalananAsal.trim()}`
          : '';
      const semuaTimer = bacaStorage<TimerRecord>(STORAGE_TIMER_KEY).filter(
        (r) => r && r.status !== 'GAGAL_KIRIM'
      );

      const match =
        semuaTimer.find((r) => r.idPerjalanan === idPerjalanan) ||
        (cadanganId ? semuaTimer.find((r) => r.idPerjalanan === cadanganId) : undefined) ||
        semuaTimer.find(
          (r) =>
            String(r.koridor || '').toUpperCase().trim() === String(koridor || '').toUpperCase().trim() &&
            String(r.noLambung || '').toUpperCase().trim() === String(lb || '').toUpperCase().trim() &&
            String(r.rit || '').toUpperCase().trim() === String(rit || '').toUpperCase().trim() &&
            r.tanggal === today
        ) ||
        (targetKey
          ? semuaTimer.find(
              (r) =>
                normalKunciJS(`${r.noLambung}-${r.rit}`) === targetKey &&
                r.tanggal === today
            )
          : undefined);

      if (!match) return null;
      return {
        idPerjalanan: match.idPerjalanan || idPerjalanan,
        terminal: match.terminal,
        polaOperasional: match.polaOperasional,
        jadwal: match.jadwal,
        aktual: match.aktual,
        pnpNaik: match.pnpNaik,
        pnpTransit: match.pnpTransit,
        pnpTurun: match.pnpTurun,
      };
    };

    const parseTimerServer = (raw: unknown): TimerLookupData | null => {
      if (!raw || typeof raw !== 'object') return null;

      const extractFromObj = (obj: Record<string, unknown>): TimerLookupData | null => {
        if (obj.tidakKetemu || obj.error) return null;
        const jadwalVal = (obj.jadwal ?? obj.JAM_JADWAL ?? obj.jamJadwal ?? '') as string;
        const aktualVal = (obj.aktual ??
          obj.jamBerangkatAktual ??
          obj.jam_berangkat_aktual ??
          obj.JAM_AKTUAL ??
          '') as string;
        const terminalVal = (obj.terminal ??
          obj.terminalAwal ??
          obj.terminal_awal ??
          obj.TERMINAL_AWAL ??
          '') as string;
        const polaVal = (obj.polaOperasional ??
          obj.pola_operasional ??
          obj.pola ??
          obj.POLA_OPERASIONAL ??
          '') as string;
        const pnpNaikRaw = obj.pnpNaik ?? obj.pnp_naik ?? obj.totalPnp ?? obj.PNP_NAIK;
        const pnpTransitRaw = obj.pnpTransit ?? obj.pnp_transit ?? obj.PNP_TRANSIT;
        const pnpTurunRaw = obj.pnpTurun ?? obj.pnp_turun ?? obj.PNP_TURUN;

        if (!jadwalVal && !aktualVal && !terminalVal && pnpNaikRaw === undefined) {
          return null;
        }
        const jadwalNorm = normalisasiJamHHMM(jadwalVal) || String(jadwalVal || '').trim();
        const aktualNorm = normalisasiJamHHMM(aktualVal) || String(aktualVal || '').trim();

        return {
          idPerjalanan: String(obj.idPerjalanan ?? obj.id_perjalanan ?? idPerjalanan),
          terminal: terminalVal || undefined,
          polaOperasional: polaVal || undefined,
          jadwal: jadwalNorm || undefined,
          aktual: aktualNorm || undefined,
          pnpNaik: pnpNaikRaw !== undefined ? Number(pnpNaikRaw) || 0 : undefined,
          pnpTransit: pnpTransitRaw !== undefined ? Number(pnpTransitRaw) || 0 : undefined,
          pnpTurun: pnpTurunRaw !== undefined ? Number(pnpTurunRaw) || 0 : undefined,
          pramudi: obj.pramudi ? String(obj.pramudi) : undefined,
        };
      };

      if (Array.isArray(raw)) {
        const found = raw.find(
          (item) =>
            item &&
            typeof item === 'object' &&
            ((item as Record<string, unknown>).idPerjalanan === idPerjalanan ||
              (item as Record<string, unknown>).id_perjalanan === idPerjalanan)
        ) as Record<string, unknown> | undefined;
        return found ? extractFromObj(found) : null;
      }

      const rec = raw as Record<string, unknown>;
      const direct = extractFromObj(rec);
      if (direct) return direct;

      for (const key of ['data', 'timer', 'record', 'result']) {
        const nested = rec[key];
        if (nested && typeof nested === 'object') {
          const parsed = Array.isArray(nested)
            ? parseTimerServer(nested)
            : extractFromObj(nested as Record<string, unknown>);
          if (parsed) return parsed;
        }
      }

      return null;
    };

    setTimerData(null);
    setTimerErr(false);
    setLoadingTimer(true);

    const ambilDariServer = () => {
      const queryId =
        isCadangan && idPerjalananAsal.trim()
          ? `${koridor}-LBC01${rit}${today.split('-').join('')}-GANTI-${idPerjalananAsal.trim()}`
          : idPerjalanan;

      void getAppsScriptJson<Record<string, unknown>>(
        `${API_TIMER}?idPerjalanan=${encodeURIComponent(queryId)}&t=${Date.now()}`,
        8000
      )
        .then((rawJson) => {
          if (cancelled) return;
          if (rawJson) {
            if (rawJson.tidakKetemu === true) {
              setTimerData(null);
              setTimerErr(true);
              return;
            }
            const serverMatch = parseTimerServer(rawJson);
            if (serverMatch) {
              setTimerData(serverMatch);
              setTimerErr(false);
              return;
            }
          }
          const latestLocal = bacaTimerLokal();
          if (latestLocal) {
            setTimerData(latestLocal);
            setTimerErr(false);
          } else {
            setTimerData(null);
            setTimerErr(true);
          }
        })
        .finally(() => {
          if (!cancelled) setLoadingTimer(false);
        });
    };

    ambilDariServer();

    const onSyncEvent = () => {
      if (cancelled) return;
      ambilDariServer();
    };
    window.addEventListener('storage', onSyncEvent);
    window.addEventListener('focus', onSyncEvent);

    return () => {
      cancelled = true;
      window.removeEventListener('storage', onSyncEvent);
      window.removeEventListener('focus', onSyncEvent);
    };
  }, [idPerjalanan, koridor, lb, rit, isCadangan, idPerjalananAsal]);

  const jamInvalid = useMemo(() => {
    const mPPA = jamKeMenit(jamTiba);
    const mBerangkat = timerData?.aktual ? jamKeMenit(timerData.aktual) : null;
    return (
      mPPA !== null &&
      mBerangkat !== null &&
      mPPA < mBerangkat &&
      mBerangkat - mPPA <= 720
    );
  }, [jamTiba, timerData]);

  const waktuTempuhMenit = useMemo(() => {
    if (!timerData?.aktual || !jamTiba) return null;
    return hitungSelisihMenit(timerData.aktual, jamTiba);
  }, [timerData, jamTiba]);

  const waktuTempuh = useMemo(() => {
    return waktuTempuhMenit !== null ? `${waktuTempuhMenit} menit` : '-';
  }, [waktuTempuhMenit]);

  const headwayInfo = useMemo(() => {
    const mSekarang = jamKeMenit(jamTiba);
    let busDepan: PpaRecord | null = null;
    let mTerdekat = -1;
    for (const item of riwayat) {
      if (
        item &&
        item.tanggal === tanggal &&
        item.pos === pos &&
        arahOfRecord(item) === arahAktif &&
        arahAktif !== '' &&
        item.idPerjalanan !== idPerjalanan &&
        item.status !== 'GAGAL_KIRIM' &&
        item.jamTiba
      ) {
        const mItem = jamKeMenit(item.jamTiba);
        if (mItem !== null && (mSekarang === null || mItem <= mSekarang)) {
          if (mItem >= mTerdekat) {
            mTerdekat = mItem;
            busDepan = item;
          }
        }
      }
    }
    if (!busDepan) return { menit: null as number | null, teks: 'BUS PERTAMA', busDepan: null as PpaRecord | null };
    const selisih = hitungSelisihMenit(busDepan.jamTiba, jamTiba);
    if (selisih === null) return { menit: null, teks: 'BUS PERTAMA', busDepan: null };
    return {
      menit: selisih,
      teks: `${selisih} menit (dari ${busDepan.noLambung} ${busDepan.rit} jam ${busDepan.jamTiba})`,
      busDepan,
    };
  }, [riwayat, tanggal, pos, arahAktif, idPerjalanan, jamTiba]);

  const headwayPos = headwayInfo.teks;

  useEffect(() => {
    for (const r of riwayat) {
      if (r?.idPerjalanan && r.status !== 'GAGAL_KIRIM') {
        markSavedIdPerjalanan(IDS_PPA_KEY, r.idPerjalanan);
      }
    }
  }, [riwayat]);

  const existingValidRecord = useMemo(
    () =>
      Boolean(
        riwayat.find(
          (r) =>
            r.idPerjalanan === idPerjalanan &&
            r.pos === pos &&
            arahOfRecord(r) === arahAktif &&
            arahAktif !== '' &&
            r.status !== 'GAGAL_KIRIM'
        )
      ),
    [riwayat, idPerjalanan, pos, arahAktif]
  );

  const existingFailedRecord = useMemo(
    () =>
      riwayat.find(
        (r) =>
          r.idPerjalanan === idPerjalanan &&
          r.pos === pos &&
          arahOfRecord(r) === arahAktif &&
          arahAktif !== '' &&
          r.status === 'GAGAL_KIRIM'
      ),
    [riwayat, idPerjalanan, pos, arahAktif]
  );

  const todayRiwayat = useMemo(
    () => riwayat.filter((r) => r.tanggal === tanggal),
    [riwayat, tanggal]
  );

  const buildWaPpa = (pl: PpaRecord) => {
    const rec = pl as unknown as Record<string, unknown>;
    const pramudiVal = String(rec.pramudi ?? namaPramudiAktif ?? '-').trim() || '-';
    const pramujasaVal = String(rec.pramujasa ?? namaPramujasaAktif ?? '-').trim() || '-';
    const jamAktualVal = normalisasiJamHHMM(pl.aktual) || pl.aktual || '-';
    const jamTibaVal = normalisasiJamHHMM(pl.jamTiba) || pl.jamTiba || '-';

    return (
      `\u2705 *TEMAN ANTENG - VALIDASI PPA*\n` +
      `ID_PERJALANAN: ${pl.idPerjalanan}\n` +
      `Koridor: ${pl.koridor}\n` +
      `Pola: ${pl.polaOperasional}\n` +
      `Tanggal: ${pl.tanggal}\n` +
      `Petugas PPA: ${pl.petugas}\n` +
      `Bus: ${pl.noLambung} | Rit: ${pl.rit}\n` +
      `POS: ${pl.pos}\n` +
      `Arah: ${String(rec.arah || '-')}\n` +
      `JAM BERANGKAT AKTUAL (Timer): ${jamAktualVal}\n` +
      `Jam Tiba di POS: ${jamTibaVal}\n` +
      `Waktu Tempuh ke POS: ${pl.waktuTempuhKePos}\n` +
      `Headway dengan Bus Depan: ${pl.headwayPos}\n` +
      `Pramudi : ${pramudiVal}\n` +
      `Pramujasa : ${pramujasaVal}\n` +
      `All: ${pl.all} | Naik: ${pl.naik} | Turun: ${pl.turun}\n` +
      `Ket: ${pl.keterangan}\n` +
      `Status: ${pl.status}`
    );
  };

  const kirimKeServer = async (pl: PpaRecord) => {
    setSending(true);
    setGlobalLoading(true);
    try {
      const res = await postAppsScriptJson(API_PPA, pl, 25000);

      if (res.duplicate) {
        showToast(
          res.error || 'ID_PERJALANAN + POS + ARAH SUDAH ADA di database PPA.',
          'err'
        );
        return;
      }

      if (!res.ok) {
        const current = bacaStorage<PpaRecord>(STORAGE_PPA_KEY).filter(
          (r) =>
            !(
              r.idPerjalanan === pl.idPerjalanan &&
              r.pos === pl.pos &&
              arahOfRecord(r) === arahAktif
            )
        );
        const failed: PpaRecord = { ...pl, status: 'GAGAL_KIRIM' };
        const updated = [failed, ...current];
        tulisStorage(STORAGE_PPA_KEY, updated);
        setRiwayat(updated);
        showToast(
          res.networkError
            ? 'Gagal terhubung ke server. Data PPA disimpan lokal untuk dikirim ulang.'
            : `Gagal simpan ke database PPA: ${res.error || 'Server error'}`,
          'err'
        );
        return;
      }

      const current = bacaStorage<PpaRecord>(STORAGE_PPA_KEY).filter(
        (r) =>
          !(
            r.idPerjalanan === pl.idPerjalanan &&
            r.pos === pl.pos &&
            arahOfRecord(r) === arahAktif
          )
      );
      const saved: PpaRecord = { ...pl, status: 'Tervalidasi' };
      const updated = [saved, ...current];
      markSavedIdPerjalanan(IDS_PPA_KEY, pl.idPerjalanan);
      tulisStorage(STORAGE_PPA_KEY, updated);
      setRiwayat(updated);
      setManualOverrideSlot(null);
      setIsLbcActive(false);
      setJustSavedSlot({ lb: pl.noLambung, rit: pl.rit, idPerj: pl.idPerjalanan });
      setLastWaMsg(buildWaPpa(saved));
      showToast('Validasi PPA berhasil dikirim ke database!', 'ok');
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
    const freshRiw = bacaStorage<PpaRecord>(STORAGE_PPA_KEY);
    if (
      freshRiw.some(
        (r) =>
          r.idPerjalanan === idPerjalanan &&
          r.pos === pos &&
          arahOfRecord(r) === arahAktif &&
          arahAktif !== '' &&
          r.status !== 'GAGAL_KIRIM'
      )
    ) {
      showToast('ID_PERJALANAN + POS + ARAH SUDAH ADA', 'err');
      return;
    }
    if (!arahKetemu) {
      showToast('ARAH tidak ketemu di MASTER_RIT untuk LB + RIT ini. Cek LB / RIT.', 'warn');
      return;
    }
    if (jamInvalid) {
      showToast('Jam tiba di POS tidak boleh lebih cepat dari jam berangkat aktual.', 'warn');
      return;
    }

    const now = new Date();
    const jamAktualTimer = normalisasiJamHHMM(timerData?.aktual) || timerData?.aktual || '-';
    const polaVal = timerData?.polaOperasional || 'REGULER';
    const ketVal = ket.trim() || '-';
    const allN = parseInt(allPnp, 10) || 0;
    const naikN = parseInt(naikPnp, 10) || 0;
    const turunN = parseInt(turunPnp, 10) || 0;

    const pl: PpaRecord = {
      tanggal,
      idPerjalanan,
      pos,
      posPPA: pos,
      arah: arahAktif,
      arahPerjalanan: arahAktif,
      pramudi: namaPramudiAktif,
      pramujasa: namaPramujasaAktif,
      jamTiba,
      jamTibaPos: jamTiba,
      aktual: jamAktualTimer,
      jamBerangkatAktual: jamAktualTimer,
      waktuTempuhKePos: waktuTempuh,
      waktuTempuhMenit: waktuTempuhMenit,
      headwayPos,
      headwayMenit: headwayInfo.menit,
      all: allN,
      allPnp: allN,
      naik: naikN,
      pnpNaik: naikN,
      turun: turunN,
      pnpTurun: turunN,
      keterangan: ketVal,
      ket: ketVal,
      petugas: petugasNama,
      waktuKirim: `${pad2(now.getHours())}:${pad2(now.getMinutes())}`,
      koridor,
      noLambung: lb,
      rit,
      polaOperasional: polaVal,
      status: 'Tervalidasi',
      statusPerjalanan: statusPerjalananEfektif,
      idPerjalananAsal: tampilPanelCadangan ? idPerjalananAsal.trim() : '',
      titikGanti: tampilPanelCadangan ? titikGanti : '',
      halteTitikGanti: tampilPanelCadangan ? halteTitikGanti : '',
    } as PpaRecord;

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
    setManualOverrideSlot(null);
    setIsLbcActive(false);
    setJustSavedSlot(null);
    setAllPnp('0');
    setNaikPnp('0');
    setTurunPnp('0');
    setKet('');
    setJamTiba(jamSekarangHHMM());
    setLastWaMsg('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="relative min-h-screen bg-slate-50 pb-28 overflow-x-hidden [color-scheme:light]">
      <ModuleCornerDecor />

      <div className="relative z-10 max-w-xl mx-auto min-h-screen flex flex-col">
        <ModuleHeader
          petugasNama={petugasNama}
          roleTitle="Petugas Pengawas Angkutan (PPA)"
          keterangan="Validasi setelah bus sampai di POS. Pastikan jam tiba sesuai keadaan lapangan!"
          onBackToLogin={onBackToLogin}
        />

        {showLogoutModal && (
          <LogoutModal
            petugasNama={petugasNama}
            role="PPA"
            onConfirmLogout={(jp) => {
              setShowLogoutModal(false);
              handleLogoutAbsensi('PPA', jp);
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
                    <div className="text-sm font-black text-emerald-950">Validasi PPA Berhasil Disimpan!</div>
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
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
            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
                Lokasi POS PPA
              </label>
              <select
                value={pos}
                onChange={(e) => {
                  setPos(e.target.value);
                  setManualOverrideSlot(null);
                  setIsLbcActive(false);
                }}
                className="w-full px-3 py-3 rounded-2xl border-2 border-[#005ea6] font-black text-center bg-white text-slate-900 text-base shadow-xs"
              >
                {posSearah.map((p) => (
                  <option key={p.lokasiPosPpa} value={p.lokasiPosPpa}>
                    {p.lokasiPosPpa}
                  </option>
                ))}
              </select>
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
                  <span className="truncate">{namaPramudiAktif || '-'}</span>
                  <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-black text-slate-600 mb-1">Pramujasa (Manifest)</label>
                <div className="w-full py-2.5 px-3 rounded-xl border border-slate-300 bg-white font-black text-slate-800 text-xs sm:text-sm shadow-2xs flex items-center justify-between gap-1">
                  <span className="truncate">{namaPramujasaAktif || '-'}</span>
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
              <p className="text-xs text-amber-800">Bus ini menggantikan bus reguler. Lengkapi keterangan pengganti di bawah.</p>
              <div>
                <label className="block text-xs font-extrabold text-slate-700 mb-1">Status Perjalanan</label>
                <select value={statusPerjalanan} onChange={(e) => setStatusPerjalanan(e.target.value)} className="w-full px-2 py-3 rounded-xl border-2 border-slate-800 font-bold text-center bg-white">
                  <option value="PENGGANTI">PENGGANTI</option>
                  <option value="LANJUTAN_SETELAH_PERBAIKAN">LANJUTAN_SETELAH_PERBAIKAN</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-extrabold text-slate-700 mb-1">Menggantikan No. Lambung (Bus Reguler)</label>
                <select value={idPerjalananAsal} onChange={(e) => setIdPerjalananAsal(e.target.value)} className="w-full px-2 py-3 rounded-xl border-2 border-slate-800 font-bold text-center bg-white">
                  <option value="">-- Pilih No. Lambung yang Diganti --</option>
                  {LIST_LB.filter((b) => b !== 'LBC01' && b !== 'LBCO1').map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1">Titik Ganti</label>
                  <select value={titikGanti} onChange={(e) => setTitikGanti(e.target.value)} className="w-full px-2 py-3 rounded-xl border-2 border-slate-800 font-bold text-center bg-white">
                    <option value="TERMINAL_AWAL">TERMINAL_AWAL</option>
                    <option value="TENGAH_JALAN">TENGAH_JALAN</option>
                    <option value="AKHIR_RIT">AKHIR_RIT</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1">Halte Titik Ganti</label>
                  <input type="text" placeholder="Nama halte (jika tengah jalan)" value={halteTitikGanti} onChange={(e) => setHalteTitikGanti(e.target.value)} className="w-full px-3 py-3 rounded-xl border-2 border-slate-800 bg-white font-bold text-center" />
                </div>
              </div>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-black text-slate-800">ID_PERJALANAN</label>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#005ea6]">
                DB_OPERASIONAL
              </span>
            </div>
            <input
              type="text"
              value={idPerjalanan}
              readOnly
              className="w-full px-3 py-3 rounded-2xl border-2 border-[#005ea6] bg-sky-50 font-mono-num font-black text-center text-slate-900 text-base shadow-xs"
            />
            {existingValidRecord && (
              <div className="mt-2 rounded-xl border-2 border-red-300 bg-red-50 px-3 py-2 text-center text-xs font-extrabold text-red-800">
                ID + POS + ARAH SUDAH ADA ({idPerjalanan} | {pos} | {arahAktif})
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-black text-slate-800">ARAH (MASTER_RIT)</label>
              <span className={`inline-flex items-center gap-1 text-xs font-bold ${arahKetemu ? 'text-[#005ea6]' : 'text-red-600'}`}>
                {arahKetemu ? 'MASTER_RIT' : 'BELUM KETEMU'}
              </span>
            </div>
            <input
              type="text"
              value={arahLabel}
              readOnly
              className="w-full px-3 py-3 rounded-2xl border-2 border-[#005ea6] bg-sky-50 font-mono-num font-black text-center text-slate-900 text-base shadow-xs"
            />
            {!arahKetemu && (
              <p className="text-xs mt-1 text-red-600 font-semibold">ARAH tidak ketemu di MASTER_RIT untuk {lb} + {rit}. Cek LB / RIT atau isi MASTER_RIT.</p>
            )}
            {ritInfo && !ritInfo.arah && (
              <p className="text-xs mt-1 text-amber-700 font-semibold">MASTER_RIT ketemu tapi kolom arah kosong — arah diambil dari nama POS sebagai fallback.</p>
            )}
          </div>

          <div
            className={`rounded-2xl border-2 p-3.5 text-sm leading-relaxed ${
              loadingTimer
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : timerErr || !timerData
                ? 'bg-red-50 border-red-200 text-red-900'
                : 'bg-blue-50 border-blue-200 text-slate-800'
            }`}
          >
            {loadingTimer ? (
              <p className="font-bold">Mengambil data Timer dari Database Timer...</p>
            ) : timerData ? (
              <div>
                <p className="font-extrabold text-blue-900">DATA TIMER DITEMUKAN (Sheet Timer)</p>
                <p>
                  Bus {lb} | Rit {rit} | Terminal <b>{timerData.terminal || '-'}</b>
                </p>
                <p>
                  Pola: <b>{timerData.polaOperasional || 'REGULER'}</b> | Jadwal:{' '}
                  <b>{normalisasiJamHHMM(timerData.jadwal) || timerData.jadwal || '-'}</b>
                </p>
                <p className="font-extrabold text-blue-900">
                  Jam Berangkat Aktual: {normalisasiJamHHMM(timerData.aktual) || timerData.aktual || '-'}
                </p>
                <p>
                  Total <b>{timerData.pnpNaik ?? 0}</b> | Transit <b>{timerData.pnpTransit ?? 0}</b>{' '}
                  | Turun <b>{timerData.pnpTurun ?? 0}</b>
                </p>
              </div>
            ) : (
              <div>
                <p className="font-extrabold">BELUM ADA DATA TIMER untuk ID ini.</p>
                <p className="text-xs mt-1">
                  ID: {idPerjalanan}. Minta Timer kirim dulu, atau cek No. Lambung / Rit.
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
            <div>
              <label className="block text-xs font-black text-slate-800 mb-1.5">All Pnp</label>
              <input
                type="number"
                min={0}
                value={allPnp}
                onChange={(e) => setAllPnp(e.target.value)}
                className="w-full px-2 py-2.5 rounded-2xl border-2 border-[#005ea6] font-mono-num font-black text-center text-slate-900 text-base bg-white shadow-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-black text-slate-800 mb-1.5">Pnp Naik</label>
              <input
                type="number"
                min={0}
                value={naikPnp}
                onChange={(e) => setNaikPnp(e.target.value)}
                className="w-full px-2 py-2.5 rounded-2xl border-2 border-[#005ea6] font-mono-num font-black text-center text-slate-900 text-base bg-white shadow-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-black text-slate-800 mb-1.5">Pnp Turun</label>
              <input
                type="number"
                min={0}
                value={turunPnp}
                onChange={(e) => setTurunPnp(e.target.value)}
                className="w-full px-2 py-2.5 rounded-2xl border-2 border-[#005ea6] font-mono-num font-black text-center text-slate-900 text-base bg-white shadow-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-black text-slate-800 mb-1.5">
              Jam Tiba di POS PPA (Manual)
            </label>
            <input
              type="time"
              value={jamTiba}
              onChange={(e) => setJamTiba(e.target.value)}
              className="w-full px-3 py-2.5 rounded-2xl border-2 border-[#005ea6] bg-white font-mono-num font-black text-center text-slate-900 text-base shadow-xs"
            />
          </div>

          {jamInvalid && (
            <div className="rounded-xl border-2 border-red-200 bg-red-50 text-red-800 p-3 text-sm font-bold">
              Jam tiba di POS PPA ({jamTiba}) tidak boleh lebih cepat dari jam berangkat aktual (
              {timerData?.aktual}).
            </div>
          )}

          <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50 p-3.5 text-sm space-y-1">
            <div>
              <b>Arah:</b> {arahLabel}
            </div>
            <div>
              <b>Waktu Tempuh ke POS:</b> {waktuTempuh}
            </div>
            <div>
              <b>Headway dengan Bus Depan (grup Tanggal + POS + Arah):</b> {headwayPos}
            </div>
            <div>
              <b>Pramudi :</b> {namaPramudiAktif}
            </div>
            <div>
              <b>Pramujasa :</b> {namaPramujasaAktif}
            </div>
            <div className="text-xs text-slate-600">
              Headway resmi dihitung ulang di server dari seluruh Sheet — angka di sini preview dari HP ini.
            </div>
          </div>

          <div>
            <label className="block text-xs font-extrabold text-slate-700 mb-1">
              Keterangan POS
            </label>
            <div className="rounded-xl bg-amber-100 border border-amber-300 p-1">
              <input
                type="text"
                placeholder="Catatan pengawas..."
                value={ket}
                onChange={(e) => setKet(e.target.value)}
                className="w-full px-3 py-2.5 bg-transparent font-bold text-center text-slate-900 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              disabled={sending}
              onClick={() => void handleSimpan()}
              className={`w-full py-4 rounded-2xl font-extrabold text-lg text-white cursor-pointer disabled:cursor-not-allowed ${
                existingValidRecord
                  ? 'bg-red-700 hover:bg-red-800'
                  : jamInvalid || !arahKetemu
                  ? 'bg-red-400'
                  : 'bg-[#004080] hover:bg-blue-950'
              }`}
            >
              {sending
                ? 'MENGIRIM VALIDASI...'
                : existingValidRecord
                ? 'ID + POS + ARAH SUDAH ADA'
                : existingFailedRecord
                ? 'KIRIM ULANG VALIDASI PPA'
                : 'SIMPAN DAN KIRIM VALIDASI'}
            </button>

            {lastWaMsg && (
              <>
                <WhatsAppShareBox
                  message={lastWaMsg}
                  onCopied={(ok) =>
                    showToast(
                      ok ? 'Pesan validasi WA berhasil disalin.' : 'Gagal menyalin pesan WA.',
                      ok ? 'ok' : 'err'
                    )
                  }
                />
                <button
                  type="button"
                  onClick={handleReset}
                  className="w-full py-3.5 rounded-2xl bg-sky-500 hover:bg-sky-600 text-white font-extrabold text-base cursor-pointer"
                >
                  INPUT BUS BERIKUTNYA
                </button>
              </>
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
                <span className="font-extrabold text-slate-900">RIWAYAT VALIDASI PPA</span>
                <span className="text-xs font-bold text-slate-600">{todayRiwayat.length} data</span>
              </div>
              {todayRiwayat.length === 0 ? (
                <p className="text-center text-sm text-slate-400 py-4">
                  Belum ada data PPA hari ini
                </p>
              ) : (
                todayRiwayat.map((d, idx) => (
                  <div
                    key={`${d.idPerjalanan}-${d.pos}-${arahOfRecord(d)}-${idx}`}
                    className="bg-white border border-slate-300 rounded-xl p-3 text-sm space-y-1"
                  >
                    <div className="flex justify-between items-center gap-2">
                      <span className="font-extrabold text-slate-900">
                        {d.noLambung} | {d.rit} ({d.pos} | {arahOfRecord(d) || '-'})
                      </span>
                      <span
                        className={`text-xs font-extrabold ${
                          d.status === 'GAGAL_KIRIM' ? 'text-red-700' : 'text-emerald-700'
                        }`}
                      >
                        {d.status}
                      </span>
                    </div>
                    <div className="text-xs font-mono-num text-slate-500">{d.idPerjalanan}</div>
                    <div className="text-xs text-slate-700">
                      Berangkat {d.aktual} | Tiba POS {d.jamTiba} | Tempuh {d.waktuTempuhKePos}
                    </div>
                    <div className="text-xs text-slate-700">Headway: {d.headwayPos}</div>
                    <div className="text-xs text-slate-700">
                      All {d.all} | Naik {d.naik} | Turun {d.turun}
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
        currentRole="PPA"
        showToast={showToast}
      />

      <UrutOverrideModal
        isOpen={showOverrideModal}
        onClose={() => setShowOverrideModal(false)}
        title="Menu Khusus Urutan & Armada PPA"
        subtitle={`Jadwal urutan POS ${pos}`}
        tanggal={tanggal}
        activeSlot={activeSlot}
        isLbcActive={isLbcActive}
        effectiveQueue={effectiveUrutList}
        isSlotDone={isSlotDoneForPpa}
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
              Armada sebelumnya (<span className="text-red-700 font-extrabold">{missingSequenceModal.join(', ')}</span>) pada rit <span className="font-extrabold">{rit}</span> belum diinput/diperiksa. Apakah Anda yakin ingin melewati dan melanjutkan validasi untuk <span className="font-extrabold">{lb}</span>?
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