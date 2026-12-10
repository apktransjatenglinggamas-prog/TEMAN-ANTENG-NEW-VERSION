import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, PackageSearch, Trash2 } from 'lucide-react';
import {
  KategoriCounts,
  KategoriKey,
  MasterHalteItem,
  MasterPramudiItem,
  MasterRitMap,
  OperasionalMap,
  PptRecord,
  TimerLookupData,
  ToastType,
} from '../types/anteng';
import {
  API_PPT,
  API_TIMER,
  IDS_PPT_KEY,
  KATEGORI_LIST,
  LIST_HALTE,
  LIST_KORIDOR,
  LIST_LB,
  LIST_RIT,
  STORAGE_PPT_KEY,
  bacaStorage,
  emptyKategoriCounts,
  findOperasionalRecord,
  formatRupiah,
  getAppsScriptJson,
  getMissingSequence,
  handleLogoutAbsensi,
  hasSavedIdPerjalanan,
  jamSekarangHHMM,
  markSavedIdPerjalanan,
  normalKunciJS,
  postAppsScriptJson,
  timestampSekarang,
  tglHariIni,
  tulisStorage,
} from '../utils/anteng';
import { BrandLogo } from './BrandLogo';
import { LogoutModal } from './LogoutModal';
import { ModuleBottomBar } from './ModuleBottomBar';
import { ModuleCornerDecor, ModuleHeader } from './ModuleHeader';
import { PengajuanTukarModal } from './PengajuanTukarModal';
import { WhatsAppShareBox } from './WhatsAppShareBox';

interface PptScreenProps {
  petugasNama: string;
  masterRit: MasterRitMap;
  masterPramudi: MasterPramudiItem[];
  masterHalte: MasterHalteItem[];
  dataOperasional?: OperasionalMap;
  onBackToLogin: () => void;
  onOpenLostFound: () => void;
  showToast: (msg: string, type?: ToastType) => void;
  setGlobalLoading: (loading: boolean) => void;
}

const toNum = (v: unknown): number => Math.max(0, parseInt(String(v ?? ''), 10) || 0);

const catFrom = (src: unknown): KategoriCounts => {
  const out = emptyKategoriCounts();
  const s = (src || {}) as Record<string, unknown>;
  for (const k of KATEGORI_LIST) out[k.key] = toNum(s[k.key]);
  return out;
};

function sumCounts(c: KategoriCounts): number {
  return KATEGORI_LIST.reduce((acc, k) => acc + (c[k.key] || 0), 0);
}

function sumCountsRp(c: KategoriCounts): number {
  return KATEGORI_LIST.reduce((acc, k) => acc + (c[k.key] || 0) * k.tarif, 0);
}

function normPptRecord(d: PptRecord) {
  const tunai = catFrom(d.tunai);
  const qris = catFrom(d.qris);
  const tapping = catFrom(d.tapping);
  const siAnteng = catFrom(d.siAnteng);
  const manual = catFrom(d.manual);
  const nonTunai = emptyKategoriCounts();
  for (const k of KATEGORI_LIST) {
    const subSum = qris[k.key] + tapping[k.key] + siAnteng[k.key];
    nonTunai[k.key] = subSum > 0 ? subSum : toNum(d.nonTunai?.[k.key]);
  }
  const totalTunai = sumCounts(tunai);
  const totalQris = sumCounts(qris);
  const totalTapping = sumCounts(tapping);
  const totalSiAnteng = sumCounts(siAnteng);
  const totalNonTunai = sumCounts(nonTunai);
  const totalManual = sumCounts(manual);
  return {
    tunai,
    qris,
    tapping,
    siAnteng,
    manual,
    nonTunai,
    totalTunai,
    totalQris,
    totalTapping,
    totalSiAnteng,
    totalNonTunai,
    totalManual,
    totalPenumpang: totalTunai + totalNonTunai + totalManual,
    totalTunaiRp: sumCountsRp(tunai),
    totalNonTunaiRp: sumCountsRp(nonTunai),
    totalManualRp: sumCountsRp(manual),
    totalRp: sumCountsRp(tunai) + sumCountsRp(nonTunai) + sumCountsRp(manual),
  };
}

export function PptScreen({
  petugasNama,
  masterRit,
  masterPramudi,
  masterHalte,
  dataOperasional,
  onBackToLogin,
  onOpenLostFound,
  showToast,
  setGlobalLoading,
}: PptScreenProps) {
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showTukarModal, setShowTukarModal] = useState(false);
  const [tanggal, setTanggal] = useState(tglHariIni());
  const [koridor, setKoridor] = useState('KOR01');
  const [lb, setLb] = useState('LB01');
  const [rit, setRit] = useState('R01');
  const [statusPerjalanan, setStatusPerjalanan] = useState('NORMAL');
  const [idPerjalananAsal, setIdPerjalananAsal] = useState('');
  const [titikGanti, setTitikGanti] = useState('TERMINAL_AWAL');
  const [halteTitikGanti, setHalteTitikGanti] = useState('');
  const isCadangan = lb === 'LBC01';
  const tampilPanelCadangan = isCadangan || statusPerjalanan === 'LANJUTAN_SETELAH_PERBAIKAN';
  const statusPerjalananEfektif = tampilPanelCadangan ? statusPerjalanan : 'NORMAL';

  const [shift, setShift] = useState(() => (new Date().getHours() >= 13 ? 'SHIFT 2' : 'SHIFT 1'));
  const [jamTiba, setJamTiba] = useState(jamSekarangHHMM());
  const [jamManual, setJamManual] = useState(false);

  const [manualArah, setManualArah] = useState<'BP' | 'BK'>('BP');
  const [selectedHalteId, setSelectedHalteId] = useState('');

  // Input 2 jenis: Tunai & Non-Tunai (QRIS, Tapping, SiAnteng)
  const [tunaiInputs, setTunaiInputs] = useState<KategoriCounts>(emptyKategoriCounts);
  const [qrisInputs, setQrisInputs] = useState<KategoriCounts>(emptyKategoriCounts);
  const [tappingInputs, setTappingInputs] = useState<KategoriCounts>(emptyKategoriCounts);
  const [siAntengInputs, setSiAntengInputs] = useState<KategoriCounts>(emptyKategoriCounts);
  const [manualInputs, setManualInputs] = useState<KategoriCounts>(emptyKategoriCounts);
  const [ket, setKet] = useState('');

  const [riwayat, setRiwayat] = useState<PptRecord[]>(() =>
    bacaStorage<PptRecord>(STORAGE_PPT_KEY)
  );
  const [showSementara, setShowSementara] = useState(false);
  const [showRiwayat, setShowRiwayat] = useState(false);
  const [filterArmadaRiwayat, setFilterArmadaRiwayat] = useState('SEMUA');
  const [showLmb, setShowLmb] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [lastWaMsg, setLastWaMsg] = useState('');
  const [sending, setSending] = useState(false);

  const [openJenis, setOpenJenis] = useState({
    tunai: true,
    nonTunai: false,
    manual: false,
  });
  const toggleJenis = (jenis: 'tunai' | 'nonTunai' | 'manual') =>
    setOpenJenis((prev) => ({ ...prev, [jenis]: !prev[jenis] }));

  const idPerjalanan = useMemo(
    () =>
      isCadangan && idPerjalananAsal.trim()
        ? `${koridor}-LBC01${rit}${tanggal.split('-').join('')}-GANTI-${idPerjalananAsal.trim()}`
        : `${koridor}-${lb}${rit}${tanggal.split('-').join('')}`,
    [koridor, lb, rit, tanggal, isCadangan, idPerjalananAsal]
  );

  const ritInfo = useMemo(() => {
    const kunci = normalKunciJS(`${lb}-${rit}`) || `${lb}-${rit}`;
    return masterRit[kunci] || masterRit[rit] || null;
  }, [lb, rit, masterRit]);

  const arahAktif = useMemo(() => {
    if (ritInfo?.arah === 'BP' || ritInfo?.arah === 'BK') {
      return ritInfo.arah;
    }
    if (ritInfo?.terminalAkhir) {
      const upAk = ritInfo.terminalAkhir.toUpperCase();
      if (upAk.includes('BULUPITU')) return 'BP';
      if (upAk.includes('BUKATEJA')) return 'BK';
    }
    return manualArah;
  }, [ritInfo, manualArah]);

  const butuhArahManual = !ritInfo?.arah && !ritInfo?.terminalAkhir;

  const arahLabel = useMemo(() => {
    if (ritInfo?.terminal && ritInfo?.terminalAkhir) {
      return `${arahAktif} (${ritInfo.terminal} → ${ritInfo.terminalAkhir})`;
    }
    return arahAktif === 'BP' ? 'BP (Arah Bulupitu)' : 'BK (Arah Bukateja)';
  }, [arahAktif, ritInfo]);

  const halteSearah = useMemo(() => {
    if (masterHalte.length > 0) {
      const byKorAndArah = masterHalte.filter(
        (h) => (!h.koridor || h.koridor === koridor) && (!arahAktif || h.arah === arahAktif)
      );
      if (byKorAndArah.length > 0) return byKorAndArah;

      const byKorOnly = masterHalte.filter((h) => !h.koridor || h.koridor === koridor);
      if (byKorOnly.length > 0) return byKorOnly;
      return masterHalte;
    }

    return LIST_HALTE.map((h) => ({
      id: h.id,
      koridor: 'KOR01',
      nama: h.value,
      arah: arahAktif,
      status: 'AKTIF',
    }));
  }, [masterHalte, koridor, arahAktif]);

  useEffect(() => {
    if (halteSearah.length === 0) return;
    const stillValid = halteSearah.some((h) => h.id === selectedHalteId);
    if (!stillValid) {
      const prevHalte = masterHalte.find((h) => h.id === selectedHalteId);
      const sameName = prevHalte
        ? halteSearah.find(
            (h) => h.nama.toUpperCase().trim() === prevHalte.nama.toUpperCase().trim()
          )
        : undefined;
      setSelectedHalteId(sameName ? sameName.id : halteSearah[0].id);
    }
  }, [halteSearah, selectedHalteId, masterHalte]);

  const selectedHalte = useMemo(
    () => halteSearah.find((h) => h.id === selectedHalteId) || halteSearah[0],
    [halteSearah, selectedHalteId]
  );

  const operasionalRecord = useMemo(() => {
    const fallbackId =
      isCadangan && idPerjalananAsal.trim()
        ? `${koridor}-${idPerjalananAsal.trim()}${rit}${tanggal.split('-').join('')}`
        : undefined;
    return findOperasionalRecord(dataOperasional, idPerjalanan, fallbackId);
  }, [dataOperasional, idPerjalanan, isCadangan, idPerjalananAsal, koridor, rit, tanggal]);

  const idPramudiOperasional = (operasionalRecord?.idPramudi || '').trim();

  const selectedPramudi = useMemo(() => {
    if (!idPramudiOperasional) return null;
    const idUp = idPramudiOperasional.toUpperCase();
    return (
      masterPramudi.find((p) => p.id.toUpperCase().trim() === idUp) || {
        id: idPramudiOperasional,
        nama: '',
        status: 'AKTIF',
      }
    );
  }, [masterPramudi, idPramudiOperasional]);

  const pramudiDisplayText = useMemo(() => {
    if (!dataOperasional || Object.keys(dataOperasional).length === 0) {
      return 'Memuat dari DB_OPERASIONAL...';
    }
    if (!idPramudiOperasional) {
      return 'Belum ditentukan di DB_OPERASIONAL';
    }
    if (selectedPramudi?.nama) {
      return `${selectedPramudi.id} - ${selectedPramudi.nama}`;
    }
    if (masterPramudi.length === 0) {
      return `${idPramudiOperasional} (Memuat MASTER_PRAMUDI...)`;
    }
    return `${idPramudiOperasional} (Nama belum ada di MASTER_PRAMUDI)`;
  }, [dataOperasional, idPramudiOperasional, selectedPramudi, masterPramudi.length]);

  useEffect(() => {
    setTanggal(tglHariIni());
    if (!jamManual) {
      setJamTiba(jamSekarangHHMM());
    }
  }, [koridor, lb, rit, jamManual]);

  const nonTunaiInputs = useMemo(() => {
    const out = emptyKategoriCounts();
    for (const k of KATEGORI_LIST) {
      out[k.key] = (qrisInputs[k.key] || 0) + (tappingInputs[k.key] || 0) + (siAntengInputs[k.key] || 0);
    }
    return out;
  }, [qrisInputs, tappingInputs, siAntengInputs]);

  const subtotalInput = useMemo(() => {
    const subTunai = sumCounts(tunaiInputs);
    const subQris = sumCounts(qrisInputs);
    const subTapping = sumCounts(tappingInputs);
    const subSiAnteng = sumCounts(siAntengInputs);
    const subNonTunai = subQris + subTapping + subSiAnteng;
    const subManual = sumCounts(manualInputs);
    return {
      subTunai,
      subQris,
      subTapping,
      subSiAnteng,
      subNonTunai,
      subManual,
      total: subTunai + subNonTunai + subManual,
    };
  }, [tunaiInputs, qrisInputs, tappingInputs, siAntengInputs, manualInputs]);

  // Akumulasi 1 Shift: seluruh transaksi PPT pada tanggal & shift aktif
  const hitungRingkasanShift = (list: PptRecord[]) => {
    const tunai = emptyKategoriCounts();
    const qris = emptyKategoriCounts();
    const tapping = emptyKategoriCounts();
    const siAnteng = emptyKategoriCounts();
    const manual = emptyKategoriCounts();
    const nonTunai = emptyKategoriCounts();
    const idSet = new Set<string>();
    let totalTunaiRp = 0;
    let totalNonTunaiRp = 0;
    let totalManualRp = 0;

    for (const d of list) {
      if (!d) continue;
      if (d.tanggal && d.tanggal !== tanggal) continue;
      if (d.shift && d.shift !== shift) continue;
      const n = normPptRecord(d);
      for (const k of KATEGORI_LIST) {
        tunai[k.key] += n.tunai[k.key];
        qris[k.key] += n.qris[k.key];
        tapping[k.key] += n.tapping[k.key];
        siAnteng[k.key] += n.siAnteng[k.key];
        manual[k.key] += n.manual[k.key];
        nonTunai[k.key] += n.nonTunai[k.key];
      }
      totalTunaiRp += n.totalTunaiRp;
      totalNonTunaiRp += n.totalNonTunaiRp;
      totalManualRp += n.totalManualRp;
      if (d.idPerjalanan) idSet.add(d.idPerjalanan);
    }

    const totalTunai = sumCounts(tunai);
    const totalQris = sumCounts(qris);
    const totalTapping = sumCounts(tapping);
    const totalSiAnteng = sumCounts(siAnteng);
    const totalNonTunai = sumCounts(nonTunai);
    const totalManual = sumCounts(manual);

    return {
      tunai,
      qris,
      tapping,
      siAnteng,
      manual,
      nonTunai,
      totalTunai,
      totalQris,
      totalTapping,
      totalSiAnteng,
      totalNonTunai,
      totalManual,
      totalShift: totalTunai + totalNonTunai + totalManual,
      totalTunaiRp,
      totalNonTunaiRp,
      totalManualRp,
      totalRp: totalTunaiRp + totalNonTunaiRp + totalManualRp,
      jumlahIdPerjalanan: idSet.size,
    };
  };

  const ringkasShiftTersimpan = useMemo(
    () => hitungRingkasanShift(riwayat),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [riwayat, tanggal, shift]
  );

  // Transaksi sementara (SEMENTARA / GAGAL_KIRIM) pada tanggal & shift aktif
  const transaksiSementaraShift = useMemo(
    () =>
      riwayat.filter(
        (d) =>
          (!d.tanggal || d.tanggal === tanggal) &&
          (!d.shift || d.shift === shift) &&
          d.status !== 'TERVALIDASI'
      ),
    [riwayat, tanggal, shift]
  );

  const unsentCountShift = transaksiSementaraShift.length;

  const todayRiwayat = useMemo(
    () => riwayat.filter((d) => !d.tanggal || d.tanggal === tanggal),
    [riwayat, tanggal]
  );

  // Data LMB PPT (1 Shift, Per Armada / ID_PERJALANAN)
  const lmbPptData = useMemo(() => {
    const listRaw = riwayat.filter(
      (d) =>
        d &&
        (!d.tanggal || d.tanggal === tanggal) &&
        (!d.shift || d.shift === shift)
    );
    const listNorm = listRaw
      .map((d) => ({ ...d, norm: normPptRecord(d) }))
      .filter((d) => d.norm.totalPenumpang > 0);

    const armadaSet = new Set(listNorm.map((d) => d.noLambung));
    return {
      list: listNorm,
      jumlahTransaksi: listNorm.length,
      jumlahArmada: armadaSet.size,
      ...ringkasShiftTersimpan,
    };
  }, [riwayat, tanggal, shift, ringkasShiftTersimpan]);

  // Riwayat Transaksi Per Armada (hari ini)
  const riwayatPerArmada = useMemo(() => {
    const groups: Record<
      string,
      {
        noLambung: string;
        items: Array<PptRecord & { norm: ReturnType<typeof normPptRecord> }>;
        totalTunai: number;
        totalQris: number;
        totalTapping: number;
        totalSiAnteng: number;
        totalNonTunai: number;
        totalPenumpang: number;
      }
    > = {};

    for (const d of todayRiwayat) {
      if (!d) continue;
      const lbKey = d.noLambung || 'TANPA_ARMADA';
      if (filterArmadaRiwayat !== 'SEMUA' && lbKey !== filterArmadaRiwayat) continue;
      const n = normPptRecord(d);
      if (!groups[lbKey]) {
        groups[lbKey] = {
          noLambung: lbKey,
          items: [],
          totalTunai: 0,
          totalQris: 0,
          totalTapping: 0,
          totalSiAnteng: 0,
          totalNonTunai: 0,
          totalPenumpang: 0,
        };
      }
      groups[lbKey].items.push({ ...d, norm: n });
      groups[lbKey].totalTunai += n.totalTunai;
      groups[lbKey].totalQris += n.totalQris;
      groups[lbKey].totalTapping += n.totalTapping;
      groups[lbKey].totalSiAnteng += n.totalSiAnteng;
      groups[lbKey].totalNonTunai += n.totalNonTunai;
      groups[lbKey].totalPenumpang += n.totalPenumpang;
    }

    const orderIndex = (code: string) => {
      const idx = LIST_LB.indexOf(code);
      return idx >= 0 ? idx : 999;
    };

    return Object.values(groups).sort(
      (a, b) => orderIndex(a.noLambung) - orderIndex(b.noLambung) || a.noLambung.localeCompare(b.noLambung)
    );
  }, [todayRiwayat, filterArmadaRiwayat]);

  const armadaTersediaHariIni = useMemo(() => {
    const set = new Set<string>();
    for (const d of todayRiwayat) {
      if (d?.noLambung) set.add(d.noLambung);
    }
    return Array.from(set).sort((a, b) => LIST_LB.indexOf(a) - LIST_LB.indexOf(b));
  }, [todayRiwayat]);

  useEffect(() => {
    for (const r of riwayat) {
      if (r?.idPerjalanan && r.status === 'TERVALIDASI') {
        markSavedIdPerjalanan(IDS_PPT_KEY, r.idPerjalanan);
      }
    }
  }, [riwayat]);

  const sudahTersimpan = useMemo(
    () =>
      riwayat.some((d) => d && d.idPerjalanan === idPerjalanan && d.status === 'TERVALIDASI') ||
      hasSavedIdPerjalanan(IDS_PPT_KEY, idPerjalanan),
    [riwayat, idPerjalanan]
  );

  const sudahAdaDiSementara = useMemo(
    () =>
      riwayat.some((d) => d && d.idPerjalanan === idPerjalanan && d.status !== 'TERVALIDASI'),
    [riwayat, idPerjalanan]
  );

  const updateInput = (
    jenis: 'tunai' | 'qris' | 'tapping' | 'siAnteng' | 'manual',
    key: KategoriKey,
    rawVal: string
  ) => {
    const num = Math.max(0, parseInt(rawVal, 10) || 0);
    if (jenis === 'tunai') setTunaiInputs((prev) => ({ ...prev, [key]: num }));
    else if (jenis === 'qris') setQrisInputs((prev) => ({ ...prev, [key]: num }));
    else if (jenis === 'tapping') setTappingInputs((prev) => ({ ...prev, [key]: num }));
    else if (jenis === 'siAnteng') setSiAntengInputs((prev) => ({ ...prev, [key]: num }));
    else setManualInputs((prev) => ({ ...prev, [key]: num }));
  };

  const bersihkanInput = () => {
    setTunaiInputs(emptyKategoriCounts());
    setQrisInputs(emptyKategoriCounts());
    setTappingInputs(emptyKategoriCounts());
    setSiAntengInputs(emptyKategoriCounts());
    setManualInputs(emptyKategoriCounts());
    setKet('');
    setJamManual(false);
  };

  const handleSimpanSementara = () => {
    const freshRiw = bacaStorage<PptRecord>(STORAGE_PPT_KEY);
    if (
      freshRiw.some((r) => r.idPerjalanan === idPerjalanan && r.status === 'TERVALIDASI') ||
      hasSavedIdPerjalanan(IDS_PPT_KEY, idPerjalanan)
    ) {
      showToast('ID_PERJALANAN SUDAH ADA', 'err');
      return;
    }

    if (subtotalInput.total === 0) {
      showToast('Isi jumlah penumpang (Tunai, Non-Tunai, atau Manual) terlebih dahulu.', 'warn');
      return;
    }

    const nowMs = Date.now();
    const jam = jamTiba || jamSekarangHHMM();
    const halteId = selectedHalte?.id || 'HT01';
    const halteNama = selectedHalte?.nama || 'Halte';

    const itemBaru: PptRecord = {
      idTransaksi: `PPT_${nowMs}`,
      idDetail: `PPTD_${nowMs}`,
      tanggal,
      koridor,
      noLambung: lb,
      rit,
      idPerjalanan,
      shift,
      jamTiba: jam,
      idHalte: halteId,
      namaHalte: halteNama,
      tunai: { ...tunaiInputs },
      qris: { ...qrisInputs },
      tapping: { ...tappingInputs },
      siAnteng: { ...siAntengInputs },
      manual: { ...manualInputs },
      nonTunai: { ...nonTunaiInputs },
      totalTunai: subtotalInput.subTunai,
      totalQris: subtotalInput.subQris,
      totalTapping: subtotalInput.subTapping,
      totalSiAnteng: subtotalInput.subSiAnteng,
      totalNonTunai: subtotalInput.subNonTunai,
      totalManual: subtotalInput.subManual,
      totalPenumpang: subtotalInput.total,
      keterangan: ket.trim() || '-',
      petugas: petugasNama,
      idPramudi: selectedPramudi?.id || '',
      namaPramudi: selectedPramudi?.nama || '',
      status: 'SEMENTARA',
      waktuKirim: jam,
      statusPerjalanan: statusPerjalananEfektif,
      idPerjalananAsal: tampilPanelCadangan ? idPerjalananAsal.trim() : '',
      titikGanti: tampilPanelCadangan ? titikGanti : '',
      halteTitikGanti: tampilPanelCadangan ? halteTitikGanti : '',
    };

    const updated = [itemBaru, ...freshRiw];
    tulisStorage(STORAGE_PPT_KEY, updated);
    setRiwayat(updated);
    bersihkanInput();

    const ringkasBaru = hitungRingkasanShift(updated);
    showToast(
      `Disimpan SEMENTARA (${idPerjalanan}). Akumulasi ${shift}: ${ringkasBaru.totalShift} pnp (Tunai ${ringkasBaru.totalTunai} | Non-Tunai ${ringkasBaru.totalNonTunai} | Manual ${ringkasBaru.totalManual}).`,
      'warn'
    );
  };

  const handleHapusDraft = (idDetail: string) => {
    const current = bacaStorage<PptRecord>(STORAGE_PPT_KEY);
    const updated = current.filter(
      (item) => !(item.idDetail === idDetail && item.status !== 'TERVALIDASI')
    );
    tulisStorage(STORAGE_PPT_KEY, updated);
    setRiwayat(updated);
    showToast('Transaksi sementara PPT dihapus.', 'ok');
  };

  const [missingSequenceModal, setMissingSequenceModal] = useState<string[] | null>(null);

  const handleValidasiKirimCore = async () => {
    if (sending) return;
    if (isCadangan && !idPerjalananAsal.trim()) {
      showToast('Pilih dulu No. Lambung yang diganti untuk LBC01.', 'warn');
      return;
    }

    let currentRiw = bacaStorage<PptRecord>(STORAGE_PPT_KEY);
    if (
      subtotalInput.total > 0 &&
      (currentRiw.some((r) => r.idPerjalanan === idPerjalanan && r.status === 'TERVALIDASI') ||
        hasSavedIdPerjalanan(IDS_PPT_KEY, idPerjalanan))
    ) {
      showToast('ID_PERJALANAN SUDAH ADA', 'err');
      return;
    }

    const jam = jamTiba || jamSekarangHHMM();
    const ketVal = ket.trim() || '-';
    const nowTs = timestampSekarang();
    const nowMs = Date.now();
    const tglCompact = tanggal.split('-').join('');
    const idPptTransaksi = `PPT_${nowMs}`;
    const halteId = selectedHalte?.id || 'HT01';
    const halteNama = selectedHalte?.nama || 'Halte';

    if (subtotalInput.total > 0) {
      const itemAktif: PptRecord = {
        idTransaksi: idPptTransaksi,
        idDetail: `PPTD_${nowMs}`,
        tanggal,
        koridor,
        noLambung: lb,
        rit,
        idPerjalanan,
        shift,
        jamTiba: jam,
        idHalte: halteId,
        namaHalte: halteNama,
        tunai: { ...tunaiInputs },
        qris: { ...qrisInputs },
        tapping: { ...tappingInputs },
        siAnteng: { ...siAntengInputs },
        nonTunai: { ...nonTunaiInputs },
        totalTunai: subtotalInput.subTunai,
        totalQris: subtotalInput.subQris,
        totalTapping: subtotalInput.subTapping,
        totalSiAnteng: subtotalInput.subSiAnteng,
        totalNonTunai: subtotalInput.subNonTunai,
        totalPenumpang: subtotalInput.total,
        keterangan: ketVal,
        petugas: petugasNama,
        idPramudi: selectedPramudi?.id || '',
        namaPramudi: selectedPramudi?.nama || '',
        status: 'SEMENTARA',
        waktuKirim: jam,
        statusPerjalanan: statusPerjalananEfektif,
        idPerjalananAsal: tampilPanelCadangan ? idPerjalananAsal.trim() : '',
        titikGanti: tampilPanelCadangan ? titikGanti : '',
        halteTitikGanti: tampilPanelCadangan ? halteTitikGanti : '',
      };
      currentRiw = [itemAktif, ...currentRiw];
      tulisStorage(STORAGE_PPT_KEY, currentRiw);
      setRiwayat(currentRiw);
      bersihkanInput();
    }

    const unsentItems = currentRiw.filter(
      (item) =>
        item &&
        (!item.tanggal || item.tanggal === tanggal) &&
        (!item.shift || item.shift === shift) &&
        item.status !== 'TERVALIDASI'
    );

    if (unsentItems.length === 0) {
      showToast(`Belum ada transaksi PPT baru (belum tervalidasi) pada ${shift}.`, 'warn');
      return;
    }

    let namaPramudiFinal = selectedPramudi?.nama || '';
    if (!namaPramudiFinal && API_TIMER) {
      const tmJson = await getAppsScriptJson<TimerLookupData>(
        `${API_TIMER}?idPerjalanan=${encodeURIComponent(idPerjalanan)}&t=${Date.now()}`,
        4000
      );
      if (tmJson?.pramudi) namaPramudiFinal = tmJson.pramudi;
    }

    const listDetailKirim = unsentItems.map((item) => {
      const norm = normPptRecord(item);
      return {
        ID_DETAIL: item.idDetail,
        ID_PPT_TRANSAKSI: idPptTransaksi,
        ID_PERJALANAN: item.idPerjalanan,
        ID_ARMADA: item.noLambung,
        RIT: item.rit,
        SHIFT: item.shift || shift,
        PRAMUDI: item.namaPramudi || namaPramudiFinal || '',
        ID_HALTE: item.idHalte || halteId,
        NAMA_HALTE: item.namaHalte || halteNama,
        TUNAI_UMUM: norm.tunai.umum,
        TUNAI_PELAJAR: norm.tunai.pelajar,
        TUNAI_BURUH: norm.tunai.buruh,
        TUNAI_LANSIA: norm.tunai.lansia,
        TUNAI_VETERAN: norm.tunai.veteran,
        TUNAI_DISABILITAS: norm.tunai.disabilitas,
        QRIS_UMUM: norm.qris.umum,
        QRIS_PELAJAR: norm.qris.pelajar,
        QRIS_BURUH: norm.qris.buruh,
        QRIS_LANSIA: norm.qris.lansia,
        QRIS_VETERAN: norm.qris.veteran,
        QRIS_DISABILITAS: norm.qris.disabilitas,
        TAP_UMUM: norm.tapping.umum,
        TAP_PELAJAR: norm.tapping.pelajar,
        TAP_BURUH: norm.tapping.buruh,
        TAP_LANSIA: norm.tapping.lansia,
        TAP_VETERAN: norm.tapping.veteran,
        TAP_DISABILITAS: norm.tapping.disabilitas,
        SI_ANTENG_UMUM: norm.siAnteng.umum,
        SI_ANTENG_PELAJAR: norm.siAnteng.pelajar,
        SI_ANTENG_BURUH: norm.siAnteng.buruh,
        SI_ANTENG_LANSIA: norm.siAnteng.lansia,
        SI_ANTENG_VETERAN: norm.siAnteng.veteran,
        SI_ANTENG_DISABILITAS: norm.siAnteng.disabilitas,
        MANUAL_UMUM: norm.manual.umum,
        MANUAL_PELAJAR: norm.manual.pelajar,
        MANUAL_BURUH: norm.manual.buruh,
        MANUAL_LANSIA: norm.manual.lansia,
        MANUAL_VETERAN: norm.manual.veteran,
        MANUAL_DISABILITAS: norm.manual.disabilitas,
        TOTAL_TUNAI: norm.totalTunai,
        TOTAL_QRIS: norm.totalQris,
        TOTAL_TAPPING: norm.totalTapping,
        TOTAL_SI_ANTENG: norm.totalSiAnteng,
        TOTAL_NON_TUNAI: norm.totalNonTunai,
        TOTAL_MANUAL: norm.totalManual,
        TOTAL_PENUMPANG: norm.totalPenumpang,
        KETERANGAN: item.keterangan || '-',
        CREATED_AT: nowTs,
        CREATED_BY: petugasNama,
        UPDATED_AT: nowTs,
        UPDATED_BY: petugasNama,
      };
    });

    const ringkasShift = hitungRingkasanShift(currentRiw);
    const unsentNorm = unsentItems.reduce(
      (acc, it) => {
        const n = normPptRecord(it);
        return {
          tunai: acc.tunai + n.totalTunai,
          qris: acc.qris + n.totalQris,
          tapping: acc.tapping + n.totalTapping,
          siAnteng: acc.siAnteng + n.totalSiAnteng,
          manual: acc.manual + n.totalManual,
          nonTunai: acc.nonTunai + n.totalNonTunai,
          total: acc.total + n.totalPenumpang,
        };
      },
      { tunai: 0, qris: 0, tapping: 0, siAnteng: 0, manual: 0, nonTunai: 0, total: 0 }
    );

    const payload = {
      action: 'savePpt',
      tanggal,
      shift,
      sheetGlobal: 'DATA_PPT',
      sheetDetail: `DETAIL_PPT_${tglCompact}`,
      globalData: {
        ID_PPT_TRANSAKSI: idPptTransaksi,
        TANGGAL: tanggal,
        SHIFT: shift,
        ID_PPT: petugasNama,
        ID_LOKASI: halteId,
        NAMA_HALTE: halteNama,
        TOTAL_TUNAI: unsentNorm.tunai,
        TOTAL_QRIS: unsentNorm.qris,
        TOTAL_TAPPING: unsentNorm.tapping,
        TOTAL_SI_ANTENG: unsentNorm.siAnteng,
        TOTAL_NON_TUNAI: unsentNorm.nonTunai,
        TOTAL_MANUAL: unsentNorm.manual,
        TOTAL_PENUMPANG: unsentNorm.total,
        JUMLAH_ARMADA: new Set(unsentItems.map((u) => u.noLambung)).size,
        STATUS_VALIDASI: 'TERVALIDASI',
        CREATED_AT: nowTs,
        CREATED_BY: petugasNama,
      },
      detailList: listDetailKirim,
    };

    const armadaRitLines = unsentItems.map((u) => `${u.noLambung}  | ${u.rit}`).join('\n');
    const waText =
      `✅ *TEMAN ANTENG - VALIDASI PPT HALTE*\n` +
      `Halte : ${halteNama} (${halteId})\n` +
      `Petugas PPT : ${petugasNama}\n` +
      `Tanggal : ${tanggal} | ${shift}\n` +
      `${armadaRitLines}\n` +
      `Armada Tervalidasi : ${unsentItems.length} ID_PERJALANAN\n` +
      `Pnp Tunai : ${ringkasShift.totalTunai} org\n` +
      `  • Umum : ${ringkasShift.tunai.umum} org\n` +
      `  • Pelajar : ${ringkasShift.tunai.pelajar} org\n` +
      `  • Buruh : ${ringkasShift.tunai.buruh} org\n` +
      `  • Lansia : ${ringkasShift.tunai.lansia} org\n` +
      `  • Veteran : ${ringkasShift.tunai.veteran} org\n` +
      `  • Disabilitas : ${ringkasShift.tunai.disabilitas} org\n` +
      `Pnp Non-Tunai : ${ringkasShift.totalNonTunai} org\n` +
      `  • QRIS : ${ringkasShift.totalQris} org\n` +
      `  • Tapping : ${ringkasShift.totalTapping} org\n` +
      `  • SiAnteng : ${ringkasShift.totalSiAnteng} org\n` +
      `*Total Pnp : ${ringkasShift.totalShift} org*\n` +
      `Ket : ${ketVal !== '-' ? ketVal : '-'}`;

    setSending(true);
    setGlobalLoading(true);

    try {
      if (API_PPT) {
        const res = await postAppsScriptJson(API_PPT, payload, 25000);

        if (res.duplicate) {
          const latest = bacaStorage<PptRecord>(STORAGE_PPT_KEY);
          const sentIds = new Set(unsentItems.map((u) => u.idDetail));
          const updated = latest.map((item) =>
            sentIds.has(item.idDetail) ? { ...item, status: 'GAGAL_KIRIM' as const } : item
          );
          tulisStorage(STORAGE_PPT_KEY, updated);
          setRiwayat(updated);
          setLastWaMsg(waText);
          showToast(res.error || 'ID_PERJALANAN SUDAH ADA di database PPT.', 'err');
          return;
        }

        if (!res.ok) {
          const latest = bacaStorage<PptRecord>(STORAGE_PPT_KEY);
          const sentIds = new Set(unsentItems.map((u) => u.idDetail));
          const updated = latest.map((item) =>
            sentIds.has(item.idDetail) ? { ...item, status: 'GAGAL_KIRIM' as const } : item
          );
          tulisStorage(STORAGE_PPT_KEY, updated);
          setRiwayat(updated);
          setLastWaMsg(waText);
          showToast(
            res.networkError
              ? 'Gagal terhubung ke server. Data tersimpan di transaksi sementara (GAGAL_KIRIM).'
              : `Gagal simpan ke database PPT: ${res.error || 'Server error'}`,
            'err'
          );
          return;
        }
      }

      const latest = bacaStorage<PptRecord>(STORAGE_PPT_KEY);
      const sentIds = new Set(unsentItems.map((u) => u.idDetail));
      const updated = latest.map((item) =>
        sentIds.has(item.idDetail)
          ? { ...item, idTransaksi: idPptTransaksi, status: 'TERVALIDASI' as const }
          : item
      );
      for (const u of unsentItems) {
        if (u.idPerjalanan) markSavedIdPerjalanan(IDS_PPT_KEY, u.idPerjalanan);
      }
      tulisStorage(STORAGE_PPT_KEY, updated);
      setRiwayat(updated);
      setLastWaMsg(waText);
      showToast(
        API_PPT
          ? `Data PPT (${listDetailKirim.length} ID_PERJALANAN) tervalidasi & dikirim ke database!`
          : `Data PPT (${listDetailKirim.length} ID_PERJALANAN) tervalidasi & tersimpan di perangkat!`,
        'ok'
      );
    } finally {
      setSending(false);
      setGlobalLoading(false);
    }
  };

  const handleValidasiKirim = async () => {
    if (sending) return;
    const missing = getMissingSequence(lb, rit, tanggal, riwayat);
    if (missing.length > 0) {
      setMissingSequenceModal(missing);
      return;
    }
    await handleValidasiKirimCore();
  };

  const handleReset = () => {
    setTanggal(tglHariIni());
    bersihkanInput();
    setJamTiba(jamSekarangHHMM());
    setLastWaMsg('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="relative min-h-screen bg-slate-50 pb-28 overflow-x-hidden [color-scheme:light]">
      <ModuleCornerDecor />

      <div className="relative z-10 max-w-xl mx-auto min-h-screen flex flex-col">
        {/* Header Biru + Subheader */}
        <ModuleHeader
          petugasNama={petugasNama}
          roleTitle="Petugas Penjual Tiket (PPT)"
          keterangan="Isi penjualan tiket halte (Tunai & Non-Tunai: QRIS, Tapping, SiAnteng)!"
          onBackToLogin={onBackToLogin}
        />

        {showLogoutModal && (
          <LogoutModal
            petugasNama={petugasNama}
            role="PPT"
            onConfirmLogout={(jp) => {
              setShowLogoutModal(false);
              handleLogoutAbsensi('PPT', jp);
              onBackToLogin();
            }}
            onCancel={() => setShowLogoutModal(false)}
            showToast={showToast}
          />
        )}

        <div className="p-4 sm:p-5 space-y-4">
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

          <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
            <div>
              <label className="block text-xs font-black text-slate-800 mb-1.5">Koridor</label>
              <select
                value={koridor}
                onChange={(e) => setKoridor(e.target.value)}
                className="w-full px-2 py-2.5 rounded-2xl border-2 border-[#005ea6] font-black text-center bg-white text-slate-900 text-base shadow-xs"
              >
                {LIST_KORIDOR.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-black text-slate-800 mb-1.5">No. Lambung</label>
              <select
                value={lb}
                onChange={(e) => setLb(e.target.value)}
                className="w-full px-2 py-2.5 rounded-2xl border-2 border-[#005ea6] font-black text-center bg-white text-slate-900 text-base shadow-xs"
              >
                {LIST_LB.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-black text-slate-800 mb-1.5">Rit Ke</label>
              <select
                value={rit}
                onChange={(e) => setRit(e.target.value)}
                className="w-full px-2 py-2.5 rounded-2xl border-2 border-[#005ea6] font-black text-center bg-white text-slate-900 text-base shadow-xs"
              >
                {LIST_RIT.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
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

          <div>
            <label className="block text-xs font-extrabold text-center text-slate-700 mb-1">
              ID_PERJALANAN
            </label>
            <input
              type="text"
              value={idPerjalanan}
              readOnly
              className="w-full px-3 py-3 rounded-xl border-2 border-cyan-600 bg-emerald-50 font-mono-num font-extrabold text-center text-emerald-950 text-lg"
            />
            {sudahTersimpan && (
              <div className="mt-2 rounded-xl border-2 border-red-300 bg-red-50 px-3 py-2 text-center text-xs font-extrabold text-red-800">
                ID_PERJALANAN SUDAH ADA ({idPerjalanan})
              </div>
            )}
            {!sudahTersimpan && sudahAdaDiSementara && (
              <div className="mt-2 rounded-xl border-2 border-amber-300 bg-amber-50 px-3 py-2 text-center text-xs font-extrabold text-amber-900">
                ID_PERJALANAN ini sudah memiliki data di Simpan Sementara.
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1">Shift</label>
              <select
                value={shift}
                onChange={(e) => setShift(e.target.value)}
                className="w-full px-3 py-3 rounded-xl border-2 border-slate-800 font-bold text-center bg-white"
              >
                <option value="SHIFT 1">Shift 1</option>
                <option value="SHIFT 2">Shift 2</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1">
                Jam Tiba Halte
              </label>
              <input
                type="time"
                value={jamTiba}
                onChange={(e) => {
                  setJamTiba(e.target.value);
                  setJamManual(true);
                }}
                className="w-full px-3 py-3 rounded-xl border-2 border-slate-800 bg-rose-50 font-mono-num font-bold text-center"
              />
            </div>
          </div>

          {/* BOX PRAMUDI (OTOMATIS DARI DB_OPERASIONAL -> MASTER_PRAMUDI, READ-ONLY) */}
          <div>
            <label className="block text-xs font-extrabold text-slate-700 mb-1">
              Pramudi{' '}
              <span className="text-[11px] font-semibold text-slate-500">
                (Otomatis DB_OPERASIONAL → MASTER_PRAMUDI)
              </span>
            </label>
            <input
              type="text"
              value={pramudiDisplayText}
              readOnly
              className="w-full px-3 py-3 rounded-xl border-2 border-slate-800 bg-slate-100 font-bold text-center text-slate-900 cursor-not-allowed"
            />
          </div>

          {/* DROPDOWN NAMA HALTE SEARAH */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <label className="text-xs font-extrabold text-slate-700">
                Nama Halte (Searah · {halteSearah.length} halte)
              </label>
              <span className="text-xs font-extrabold text-emerald-800">Arah: {arahLabel}</span>
            </div>

            {butuhArahManual && (
              <div className="grid grid-cols-2 gap-2 mb-2">
                <button
                  type="button"
                  onClick={() => setManualArah('BP')}
                  className={`py-2 px-3 rounded-xl text-xs font-extrabold border-2 cursor-pointer ${
                    manualArah === 'BP'
                      ? 'bg-emerald-600 text-white border-emerald-700'
                      : 'bg-white text-slate-700 border-slate-300'
                  }`}
                >
                  Arah BP (Bulupitu)
                </button>
                <button
                  type="button"
                  onClick={() => setManualArah('BK')}
                  className={`py-2 px-3 rounded-xl text-xs font-extrabold border-2 cursor-pointer ${
                    manualArah === 'BK'
                      ? 'bg-emerald-600 text-white border-emerald-700'
                      : 'bg-white text-slate-700 border-slate-300'
                  }`}
                >
                  Arah BK (Bukateja)
                </button>
              </div>
            )}

            <select
              value={selectedHalte?.id || ''}
              onChange={(e) => setSelectedHalteId(e.target.value)}
              className="w-full px-3 py-3 rounded-xl border-2 border-slate-800 font-bold text-center bg-white"
            >
              {halteSearah.map((h, idx) => (
                <option key={h.id} value={h.id}>
                  {idx + 1}. {h.nama} ({h.id} · {h.arah})
                </option>
              ))}
            </select>
          </div>

          {/* INPUT PENUMPANG HALTE INI (2 JENIS: PNP TUNAI & PNP NON-TUNAI) */}
          <div className="bg-white border-2 border-slate-300 rounded-2xl p-3.5 space-y-2.5">
            <div className="text-center">
              <h4 className="text-sm font-extrabold text-slate-900">
                INPUT PENUMPANG HALTE INI (PER JENIS)
              </h4>
              <p className="text-xs font-semibold text-slate-500 mt-0.5">
                Ketuk jenis untuk membuka / menutup isinya
              </p>
            </div>

            {/* 1. PNP TUNAI */}
            <div className="w-full min-w-0 box-border overflow-hidden border-2 rounded-xl p-2.5 border-emerald-300 bg-emerald-50">
              <button
                type="button"
                onClick={() => toggleJenis('tunai')}
                className="w-full flex justify-between items-center gap-2 cursor-pointer text-left"
              >
                <span className="text-sm font-extrabold text-emerald-800">PNP TUNAI</span>
                <span className="flex items-center gap-2 text-xs font-extrabold text-slate-700 shrink-0">
                  <span className="font-mono-num">{subtotalInput.subTunai} org</span>
                  <span>{openJenis.tunai ? '▲ Sembunyikan' : '▼ Lihat'}</span>
                </span>
              </button>
              {openJenis.tunai && (
                <>
                  <div className="space-y-1.5 mt-2">
                    {KATEGORI_LIST.map((kat) => (
                      <div
                        key={`tunai-${kat.key}`}
                        className="grid grid-cols-[92px_minmax(0,1fr)] items-center gap-2"
                      >
                        <label className="truncate text-xs font-extrabold text-slate-700">
                          {kat.label}
                        </label>
                        <input
                          type="number"
                          min={0}
                          placeholder="0"
                          value={tunaiInputs[kat.key] || ''}
                          onChange={(e) => updateInput('tunai', kat.key, e.target.value)}
                          className="w-full min-w-0 box-border px-2 py-2 rounded-xl border-2 border-slate-700 bg-white font-mono-num font-extrabold text-center text-base text-slate-900"
                        />
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-between gap-2 pt-2 mt-2 border-t border-slate-300 text-xs font-extrabold text-slate-800">
                    <span>Subtotal TUNAI:</span>
                    <span className="font-mono-num">{subtotalInput.subTunai} org</span>
                  </div>
                </>
              )}
            </div>

            {/* 2. PNP NON-TUNAI (QRIS, Tapping, SiAnteng) */}
            <div className="w-full min-w-0 box-border overflow-hidden border-2 rounded-xl p-2.5 border-emerald-300 bg-emerald-50">
              <button
                type="button"
                onClick={() => toggleJenis('nonTunai')}
                className="w-full flex justify-between items-center gap-2 cursor-pointer text-left"
              >
                <span className="text-sm font-extrabold text-emerald-800">PNP NON-TUNAI</span>
                <span className="flex items-center gap-2 text-xs font-extrabold text-slate-700 shrink-0">
                  <span className="font-mono-num">{subtotalInput.subNonTunai} org</span>
                  <span>{openJenis.nonTunai ? '▲ Sembunyikan' : '▼ Lihat'}</span>
                </span>
              </button>
              {openJenis.nonTunai && (
                <>
                  <div className="space-y-2 mt-2">
                    {KATEGORI_LIST.map((kat) => {
                      const catSub = nonTunaiInputs[kat.key] || 0;
                      return (
                        <div
                          key={`nt-${kat.key}`}
                          className="bg-white border border-emerald-200 rounded-xl p-2 space-y-1.5"
                        >
                          <div className="flex justify-between items-center text-xs font-extrabold text-slate-800">
                            <span>{kat.label}</span>
                            <span className="font-mono-num text-emerald-800">
                              {catSub} org
                            </span>
                          </div>
                          <div className="grid grid-cols-3 gap-1.5">
                            <div>
                              <label className="block text-[10px] font-extrabold text-slate-600 text-center mb-0.5">
                                QRIS
                              </label>
                              <input
                                type="number"
                                min={0}
                                placeholder="0"
                                value={qrisInputs[kat.key] || ''}
                                onChange={(e) => updateInput('qris', kat.key, e.target.value)}
                                className="w-full min-w-0 box-border px-1.5 py-2 rounded-xl border-2 border-slate-700 bg-white font-mono-num font-extrabold text-center text-sm text-slate-900"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-extrabold text-slate-600 text-center mb-0.5">
                                Tapping
                              </label>
                              <input
                                type="number"
                                min={0}
                                placeholder="0"
                                value={tappingInputs[kat.key] || ''}
                                onChange={(e) => updateInput('tapping', kat.key, e.target.value)}
                                className="w-full min-w-0 box-border px-1.5 py-2 rounded-xl border-2 border-slate-700 bg-white font-mono-num font-extrabold text-center text-sm text-slate-900"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-extrabold text-slate-600 text-center mb-0.5">
                                SiAnteng
                              </label>
                              <input
                                type="number"
                                min={0}
                                placeholder="0"
                                value={siAntengInputs[kat.key] || ''}
                                onChange={(e) => updateInput('siAnteng', kat.key, e.target.value)}
                                className="w-full min-w-0 box-border px-1.5 py-2 rounded-xl border-2 border-slate-700 bg-white font-mono-num font-extrabold text-center text-sm text-slate-900"
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="pt-2 mt-2 border-t border-slate-300 space-y-1 text-xs font-extrabold text-slate-800">
                    <div className="flex justify-between text-[11px] font-bold text-slate-600">
                      <span>QRIS: {subtotalInput.subQris} · Tapping: {subtotalInput.subTapping} · SiAnteng: {subtotalInput.subSiAnteng}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Subtotal NON-TUNAI:</span>
                      <span className="font-mono-num">{subtotalInput.subNonTunai} org</span>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* 3. PNP MANUAL */}
            <div className="w-full min-w-0 box-border overflow-hidden border-2 rounded-xl p-2.5 border-amber-300 bg-amber-50">
              <button
                type="button"
                onClick={() => toggleJenis('manual')}
                className="w-full flex justify-between items-center gap-2 cursor-pointer text-left"
              >
                <span className="text-sm font-extrabold text-amber-800">PNP MANUAL</span>
                <span className="flex items-center gap-2 text-xs font-extrabold text-slate-700 shrink-0">
                  <span className="font-mono-num">{subtotalInput.subManual} org</span>
                  <span>{openJenis.manual ? '▲ Sembunyikan' : '▼ Lihat'}</span>
                </span>
              </button>
              {openJenis.manual && (
                <>
                  <div className="space-y-1.5 mt-2">
                    {KATEGORI_LIST.map((kat) => (
                      <div
                        key={`manual-${kat.key}`}
                        className="grid grid-cols-[92px_minmax(0,1fr)] items-center gap-2"
                      >
                        <label className="truncate text-xs font-extrabold text-slate-700">
                          {kat.label}
                        </label>
                        <input
                          type="number"
                          min={0}
                          placeholder="0"
                          value={manualInputs[kat.key] || ''}
                          onChange={(e) => updateInput('manual', kat.key, e.target.value)}
                          className="w-full min-w-0 box-border px-2 py-2 rounded-xl border-2 border-slate-700 bg-white font-mono-num font-extrabold text-center text-base text-slate-900"
                        />
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-between gap-2 pt-2 mt-2 border-t border-slate-300 text-xs font-extrabold text-slate-800">
                    <span>Subtotal MANUAL:</span>
                    <span className="font-mono-num">{subtotalInput.subManual} org</span>
                  </div>
                </>
              )}
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs font-extrabold text-blue-900 space-y-1">
              <div className="flex justify-between">
                <span>Subtotal Tunai (ID_PERJALANAN Ini):</span>
                <span className="font-mono-num">{subtotalInput.subTunai} org</span>
              </div>
              <div className="flex justify-between">
                <span>Subtotal Non-Tunai (ID_PERJALANAN Ini):</span>
                <span className="font-mono-num">{subtotalInput.subNonTunai} org</span>
              </div>
              <div className="flex justify-between">
                <span>Subtotal Manual (ID_PERJALANAN Ini):</span>
                <span className="font-mono-num">{subtotalInput.subManual} org</span>
              </div>
              <div className="flex justify-between text-[11px] font-bold text-slate-600">
                <span>Rincian Non-Tunai:</span>
                <span className="font-mono-num">
                  QRIS {subtotalInput.subQris} · Tapping {subtotalInput.subTapping} · SiAnteng {subtotalInput.subSiAnteng}
                </span>
              </div>
              <div className="flex justify-between pt-1 border-t border-blue-200 text-sm text-blue-900">
                <span>Total Penumpang (ID_PERJALANAN Ini):</span>
                <span className="font-mono-num">{subtotalInput.total} org</span>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-extrabold text-slate-700 mb-1">
              Keterangan (Opsional)
            </label>
            <input
              type="text"
              placeholder="Catatan halte / penjualan..."
              value={ket}
              onChange={(e) => setKet(e.target.value)}
              className="w-full px-3 py-3 rounded-xl border-2 border-slate-800 bg-white font-bold text-left text-base"
            />
          </div>

          {/* AKUMULASI TOTAL SELAMA 1 SHIFT */}
          <div className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-4 space-y-3">
            <div className="text-center font-extrabold text-emerald-900 text-sm">
              AKUMULASI TOTAL SELAMA 1 SHIFT ({shift} · {tanggal})
            </div>

            <div>
              <div className="text-xs font-extrabold text-emerald-800 mb-1.5">
                Rincian Pnp Tunai (Tersimpan 1 Shift: {ringkasShiftTersimpan.totalTunai} org)
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {KATEGORI_LIST.map((k) => (
                  <div
                    key={`shift-t-${k.key}`}
                    className="bg-white border border-emerald-200 rounded-lg px-2.5 py-1.5 flex justify-between items-center text-xs font-bold"
                  >
                    <span>{k.label}</span>
                    <span className="font-mono-num font-extrabold">
                      {ringkasShiftTersimpan.tunai[k.key]}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-extrabold text-emerald-800 mb-1.5">
                Rincian Pnp Non-Tunai (Tersimpan 1 Shift: {ringkasShiftTersimpan.totalNonTunai} org)
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {KATEGORI_LIST.map((k) => (
                  <div
                    key={`shift-nt-${k.key}`}
                    className="bg-white border border-emerald-200 rounded-lg px-2.5 py-1.5 flex justify-between items-center text-xs font-bold"
                  >
                    <span>{k.label}</span>
                    <span className="font-mono-num font-extrabold">
                      {ringkasShiftTersimpan.nonTunai[k.key]}
                    </span>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-1.5 mt-1.5">
                <div className="bg-white border border-emerald-200 rounded-lg px-2 py-1.5 text-center text-xs font-bold">
                  <div className="text-[10px] text-slate-500">QRIS</div>
                  <div className="font-mono-num font-extrabold">{ringkasShiftTersimpan.totalQris} org</div>
                </div>
                <div className="bg-white border border-emerald-200 rounded-lg px-2 py-1.5 text-center text-xs font-bold">
                  <div className="text-[10px] text-slate-500">Tapping</div>
                  <div className="font-mono-num font-extrabold">{ringkasShiftTersimpan.totalTapping} org</div>
                </div>
                <div className="bg-white border border-emerald-200 rounded-lg px-2 py-1.5 text-center text-xs font-bold">
                  <div className="text-[10px] text-slate-500">SiAnteng</div>
                  <div className="font-mono-num font-extrabold">{ringkasShiftTersimpan.totalSiAnteng} org</div>
                </div>
              </div>
            </div>

            <div className="bg-emerald-100 border-2 border-emerald-500 rounded-xl p-2.5 text-center font-extrabold text-emerald-900 text-sm sm:text-base">
              Total 1 Shift Tersimpan:{' '}
              <span className="font-mono-num">{ringkasShiftTersimpan.totalShift}</span> org · Tunai:{' '}
              <span className="font-mono-num">{ringkasShiftTersimpan.totalTunai}</span> org · Non-Tunai:{' '}
              <span className="font-mono-num">{ringkasShiftTersimpan.totalNonTunai}</span> org ·{' '}
              <span className="font-mono-num">{ringkasShiftTersimpan.jumlahIdPerjalanan}</span> ID_PERJALANAN
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              disabled={sending}
              onClick={handleSimpanSementara}
              className={`w-full py-4 rounded-2xl font-extrabold text-base cursor-pointer disabled:opacity-60 ${
                sudahTersimpan
                  ? 'bg-red-700 hover:bg-red-800 text-white'
                  : 'bg-amber-500 hover:bg-amber-600 text-amber-950'
              }`}
            >
              {sudahTersimpan
                ? 'ID_PERJALANAN SUDAH ADA'
                : 'SIMPAN SEMENTARA (ID_PERJALANAN Ini)'}
            </button>

            <div className="text-center py-1">
              <button
                type="button"
                onClick={() => setShowSementara((v) => !v)}
                className="text-amber-800 hover:text-amber-950 font-extrabold underline text-sm cursor-pointer"
              >
                {showSementara
                  ? 'Sembunyikan Transaksi Sementara'
                  : 'Lihat Transaksi Sementara'}
              </button>
              <span className="ml-2 text-xs font-bold text-slate-600">
                ({transaksiSementaraShift.length} ID_PERJALANAN sementara)
              </span>
            </div>

            {showSementara && (
              <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 space-y-2.5">
                <div className="flex justify-between items-center">
                  <span className="font-extrabold text-amber-950 text-sm">
                    TRANSAKSI SEMENTARA PER ID_PERJALANAN ({shift})
                  </span>
                  <span className="text-xs font-bold text-amber-900">
                    {transaksiSementaraShift.length} data
                  </span>
                </div>

                {transaksiSementaraShift.length === 0 ? (
                  <p className="text-center text-sm text-amber-800/80 py-3 font-medium">
                    Belum ada transaksi sementara pada {shift}
                  </p>
                ) : (
                  transaksiSementaraShift.map((d) => {
                    const norm = normPptRecord(d);
                    return (
                      <div
                        key={d.idDetail}
                        className="bg-white border border-amber-200 rounded-xl p-3 text-xs space-y-1.5"
                      >
                        <div className="flex justify-between items-start gap-2">
                          <div>
                            <div className="font-extrabold text-sm text-slate-900">
                              {d.noLambung} | {d.rit} — {d.namaHalte}
                            </div>
                            <div className="text-slate-500 font-mono-num">
                              {d.idPerjalanan} · Jam {d.jamTiba || d.waktuKirim}
                            </div>
                          </div>
                          <span
                            className={`font-extrabold ${
                              d.status === 'GAGAL_KIRIM' ? 'text-red-700' : 'text-amber-700'
                            }`}
                          >
                            {d.status}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-slate-50 rounded-lg p-2 border border-slate-200">
                          <div>
                            <div className="font-extrabold text-emerald-800 mb-0.5">
                              Tunai ({norm.totalTunai} org)
                            </div>
                            <div className="text-[11px] text-slate-700 leading-relaxed">
                              Umum {norm.tunai.umum} · Buruh {norm.tunai.buruh} · Pelajar{' '}
                              {norm.tunai.pelajar} · Lansia {norm.tunai.lansia} · Disab{' '}
                              {norm.tunai.disabilitas} · Vet {norm.tunai.veteran}
                            </div>
                          </div>
                          <div>
                            <div className="font-extrabold text-emerald-800 mb-0.5">
                              Non-Tunai ({norm.totalNonTunai} org)
                            </div>
                            <div className="text-[11px] text-slate-700 leading-relaxed">
                              QRIS: <b>{norm.totalQris}</b> · Tapping: <b>{norm.totalTapping}</b> ·
                              SiAnteng: <b>{norm.totalSiAnteng}</b>
                            </div>
                          </div>
                        </div>

                        <div className="flex justify-between items-center pt-0.5">
                          <span className="font-bold text-slate-700">
                            Total: <b>{norm.totalPenumpang}</b> org
                            {d.keterangan && d.keterangan !== '-' ? ` · Ket: ${d.keterangan}` : ''}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleHapusDraft(d.idDetail)}
                            className="inline-flex items-center gap-1 font-bold text-red-600 hover:underline cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Hapus
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            <button
              type="button"
              disabled={sending}
              onClick={() => void handleValidasiKirim()}
              className={`w-full py-4 rounded-2xl text-white font-extrabold text-lg cursor-pointer disabled:opacity-60 ${
                sudahTersimpan && unsentCountShift === 0
                  ? 'bg-red-700 hover:bg-red-800'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              {sending
                ? 'MENGIRIM KE DATABASE...'
                : `VALIDASI & KIRIM (${unsentCountShift} Draft${subtotalInput.total > 0 ? ' + Input Ini' : ''})`}
            </button>

            {/* KOLOM LMB PPT (FORMAT BERBEDA DENGAN PRAMUJASA: REKAP HALTE PER SHIFT & PER ARMADA) */}
            <button
              type="button"
              onClick={() => setShowLmb((v) => !v)}
              className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-base flex items-center justify-center gap-2 cursor-pointer"
            >
              {showLmb ? '▲ Sembunyikan LMB PPT' : '🧾 Lihat LMB PPT (Rekap Tiket Halte)'}
            </button>

            {showLmb && (
              <div className="bg-white border-2 border-slate-300 rounded-2xl p-4 space-y-4 shadow-sm text-slate-800 font-sans">
                <div
                  id="print-lmb-ppt-area"
                  className="bg-amber-50 border border-slate-300 rounded-xl p-4 font-mono text-xs leading-relaxed space-y-3"
                >
                  <div className="text-center font-bold text-sm tracking-wide border-b border-dashed border-slate-400 pb-2">
                    LEMBAR PENJUALAN TIKET HALTE (LMB PPT)
                    <br />
                    <span className="text-xs font-normal">TEMAN ANTENG · NON-ARMADA</span>
                  </div>

                  <div className="space-y-0.5 text-[11px] border-b border-dashed border-slate-400 pb-2">
                    <div>
                      <b>Petugas PPT:</b> {petugasNama}
                    </div>
                    <div>
                      <b>Halte Tugas:</b> {selectedHalte?.nama || '-'}{' '}
                      {selectedHalte?.id ? `(${selectedHalte.id})` : ''}
                    </div>
                    <div>
                      <b>Koridor:</b> {koridor} | <b>Shift:</b> {shift}
                    </div>
                    <div>
                      <b>Tanggal:</b> {tanggal} | <b>Armada Dilayani:</b>{' '}
                      {lmbPptData.jumlahArmada} Armada ({lmbPptData.jumlahTransaksi} ID_PERJALANAN)
                    </div>
                  </div>

                  {lmbPptData.jumlahTransaksi === 0 ? (
                    <div className="text-center text-slate-500 py-3 font-sans text-xs">
                      Belum ada transaksi PPT pada {shift} hari ini.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="text-[11px] font-bold border-b border-slate-300 pb-1">
                        RINCIAN PENJUALAN PER ARMADA / ID_PERJALANAN:
                      </div>
                      {lmbPptData.list.map((item, idx) => {
                        const n = item.norm;
                        return (
                          <div
                            key={`${item.idDetail}-${idx}`}
                            className="border-b border-dashed border-slate-300 pb-2.5 space-y-1"
                          >
                            <div className="font-bold">
                              {idx + 1}. {item.noLambung} | {item.rit} — Jam {item.jamTiba}
                            </div>
                            <div className="text-[10px] text-slate-600">
                              ID: {item.idPerjalanan} · Halte: {item.namaHalte} ({item.status})
                            </div>
                            <table className="w-full text-[10px] border-collapse">
                              <thead>
                                <tr className="border-b border-slate-300 text-left">
                                  <th className="py-0.5 font-normal text-slate-600">Kategori</th>
                                  <th className="py-0.5 text-right font-normal text-slate-600">
                                    Tunai
                                  </th>
                                  <th className="py-0.5 text-right font-normal text-slate-600">
                                    QRIS
                                  </th>
                                  <th className="py-0.5 text-right font-normal text-slate-600">
                                    Tap
                                  </th>
                                  <th className="py-0.5 text-right font-normal text-slate-600">
                                    SiA
                                  </th>
                                  <th className="py-0.5 text-right font-normal text-slate-600">
                                    Tot
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                {KATEGORI_LIST.map((kat) => {
                                  const tV = n.tunai[kat.key] || 0;
                                  const qV = n.qris[kat.key] || 0;
                                  const tapV = n.tapping[kat.key] || 0;
                                  const siaV = n.siAnteng[kat.key] || 0;
                                  const totV = tV + qV + tapV + siaV;
                                  return (
                                    <tr key={kat.key}>
                                      <td className="py-0.5">{kat.label}</td>
                                      <td className="py-0.5 text-right font-mono-num">{tV}</td>
                                      <td className="py-0.5 text-right font-mono-num">{qV}</td>
                                      <td className="py-0.5 text-right font-mono-num">{tapV}</td>
                                      <td className="py-0.5 text-right font-mono-num">{siaV}</td>
                                      <td className="py-0.5 text-right font-mono-num font-bold">
                                        {totV}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                            <div className="pt-1 text-[10px]">
                              Tunai: <b>{n.totalTunai}</b> · Non-Tunai: <b>{n.totalNonTunai}</b>{' '}
                              (QRIS {n.totalQris}, Tap {n.totalTapping}, SiA {n.totalSiAnteng}) ·{' '}
                              <b>Total {n.totalPenumpang} org</b>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {lmbPptData.jumlahTransaksi > 0 && (
                    <div className="space-y-2 pt-1 border-t border-slate-400">
                      <div className="font-bold text-[11px]">REKAP AKHIR 1 SHIFT ({shift}):</div>
                      <table className="w-full text-[10px] border-collapse">
                        <thead>
                          <tr className="border-b border-slate-300 text-left">
                            <th className="py-0.5 font-normal text-slate-600">Kategori</th>
                            <th className="py-0.5 text-right font-normal text-slate-600">Tunai</th>
                            <th className="py-0.5 text-right font-normal text-slate-600">QRIS</th>
                            <th className="py-0.5 text-right font-normal text-slate-600">Tap</th>
                            <th className="py-0.5 text-right font-normal text-slate-600">SiA</th>
                            <th className="py-0.5 text-right font-normal text-slate-600">Total</th>
                          </tr>
                        </thead>
                        <tbody>
                          {KATEGORI_LIST.map((kat) => {
                            const tV = lmbPptData.tunai[kat.key] || 0;
                            const qV = lmbPptData.qris[kat.key] || 0;
                            const tapV = lmbPptData.tapping[kat.key] || 0;
                            const siaV = lmbPptData.siAnteng[kat.key] || 0;
                            const totCat = tV + lmbPptData.nonTunai[kat.key];
                            return (
                              <tr key={kat.key} className="border-b border-slate-100">
                                <td className="py-0.5">{kat.label}</td>
                                <td className="py-0.5 text-right font-mono-num">{tV}</td>
                                <td className="py-0.5 text-right font-mono-num">{qV}</td>
                                <td className="py-0.5 text-right font-mono-num">{tapV}</td>
                                <td className="py-0.5 text-right font-mono-num">{siaV}</td>
                                <td className="py-0.5 text-right font-mono-num font-bold">
                                  {totCat}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>

                      <div className="bg-amber-100 rounded-lg p-2.5 space-y-1 text-[11px]">
                        <div>
                          <b>Total Penumpang 1 Shift:</b> {lmbPptData.totalShift} org
                        </div>
                        <div>
                          <b>Total Tunai:</b> {lmbPptData.totalTunai} org (
                          {formatRupiah(lmbPptData.totalTunaiRp)})
                        </div>
                        <div>
                          <b>Total Non-Tunai:</b> {lmbPptData.totalNonTunai} org (
                          {formatRupiah(lmbPptData.totalNonTunaiRp)})
                        </div>
                        <div className="pl-2 text-[10px]">
                          • QRIS: {lmbPptData.totalQris} org · Tapping: {lmbPptData.totalTapping}{' '}
                          org · SiAnteng: {lmbPptData.totalSiAnteng} org
                        </div>
                        <div>
                          <b>Total Pendapatan Tiket:</b> {formatRupiah(lmbPptData.totalRp)}
                        </div>
                        <div>
                          <b>Jumlah Armada Dilayani:</b> {lmbPptData.jumlahArmada} armada (
                          {lmbPptData.jumlahTransaksi} ID_PERJALANAN)
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="pt-4 space-y-6 text-center text-[11px] border-t border-dashed border-slate-400">
                    <div className="flex justify-around pt-2">
                      <div className="text-center space-y-10">
                        <div>Petugas PPT:</div>
                        <div className="font-bold">{petugasNama}</div>
                      </div>
                    </div>
                    <div className="text-[10px] text-slate-500">
                      Dicetak: {tanggal} {new Date().toLocaleTimeString()}
                    </div>
                  </div>
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    disabled={lmbPptData.jumlahTransaksi === 0}
                    onClick={() => {
                      if (lmbPptData.jumlahTransaksi === 0) return;
                      setShowPrintModal(true);
                    }}
                    className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                  >
                    🖨️ CETAK LMB PPT (Thermal 80mm)
                  </button>
                </div>
              </div>
            )}

            {showPrintModal && (
              <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
                <style>{`
                  @media print {
                    body * { visibility: hidden; }
                    #print-ppt-modal-content, #print-ppt-modal-content * { visibility: visible; color: #000 !important; }
                    #print-ppt-modal-content { position: absolute; left: 0; top: 0; width: 100%; background: #fff !important; padding: 0 !important; }
                  }
                `}</style>
                <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 max-h-[90vh] flex flex-col">
                  <div className="flex items-center justify-between border-b pb-3">
                    <h3 className="font-extrabold text-base text-slate-900">
                      Preview LMB PPT (Thermal 80mm)
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowPrintModal(false)}
                      className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center font-bold text-slate-600 cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                  <div
                    id="print-ppt-modal-content"
                    className="flex-1 overflow-y-auto bg-amber-50/40 border border-slate-300 rounded-xl p-4 font-mono text-xs leading-relaxed space-y-3"
                    dangerouslySetInnerHTML={{
                      __html: document.getElementById('print-lmb-ppt-area')?.innerHTML || '',
                    }}
                  />
                  <div className="flex gap-3 pt-2 border-t">
                    <button
                      type="button"
                      onClick={() => setShowPrintModal(false)}
                      className="flex-1 py-2.5 rounded-xl border border-slate-300 bg-white font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Tutup
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        window.print();
                      }}
                      className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 font-extrabold text-white cursor-pointer shadow-sm"
                    >
                      🖨️ Cetak Dokumen
                    </button>
                  </div>
                </div>
              </div>
            )}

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
                  INPUT TRANSAKSI BERIKUTNYA
                </button>
              </>
            )}


          </div>

          {/* LIHAT RIWAYAT TRANSAKSI PER ARMADA */}
          <div className="pt-2 text-center">
            <button
              type="button"
              onClick={() => setShowRiwayat((v) => !v)}
              className="text-blue-600 font-extrabold underline text-sm cursor-pointer"
            >
              {showRiwayat
                ? 'Sembunyikan Riwayat Transaksi Per Armada'
                : 'Lihat Riwayat Transaksi Per Armada'}
            </button>
            <span className="ml-2 text-xs font-bold text-slate-600">
              ({todayRiwayat.length} transaksi · {armadaTersediaHariIni.length} armada hari ini)
            </span>
          </div>

          {showRiwayat && (
            <div className="bg-slate-50 border-2 border-slate-200 rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap justify-between items-center gap-2">
                <span className="font-extrabold text-slate-900">
                  RIWAYAT TRANSAKSI PER ARMADA
                </span>
                <select
                  value={filterArmadaRiwayat}
                  onChange={(e) => setFilterArmadaRiwayat(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-extrabold text-slate-800"
                >
                  <option value="SEMUA">Semua Armada ({armadaTersediaHariIni.length})</option>
                  {armadaTersediaHariIni.map((arm) => (
                    <option key={arm} value={arm}>
                      {arm}
                    </option>
                  ))}
                </select>
              </div>

              {riwayatPerArmada.length === 0 ? (
                <p className="text-center text-sm text-slate-400 py-4">
                  Belum ada transaksi PPT hari ini
                </p>
              ) : (
                riwayatPerArmada.map((grp) => (
                  <div
                    key={grp.noLambung}
                    className="bg-white border-2 border-slate-300 rounded-xl p-3 space-y-2"
                  >
                    <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                      <div>
                        <div className="font-extrabold text-base text-slate-900">
                          🚌 {grp.noLambung}
                        </div>
                        <div className="text-[11px] font-bold text-slate-600">
                          Tunai: {grp.totalTunai} · Non-Tunai: {grp.totalNonTunai} (QRIS{' '}
                          {grp.totalQris} | Tap {grp.totalTapping} | SiAnteng {grp.totalSiAnteng})
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono-num font-extrabold text-sm text-emerald-700">
                          {grp.totalPenumpang} org
                        </div>
                        <div className="text-[11px] font-bold text-slate-500">
                          {grp.items.length} ID_PERJALANAN
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {grp.items.map((d) => {
                        const n = d.norm;
                        return (
                          <div
                            key={d.idDetail}
                            className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs space-y-1"
                          >
                            <div className="flex justify-between items-center gap-2">
                              <span className="font-extrabold text-slate-900">
                                {d.rit} · {d.namaHalte}
                              </span>
                              <span
                                className={`text-[11px] font-extrabold ${
                                  d.status === 'TERVALIDASI'
                                    ? 'text-emerald-700'
                                    : d.status === 'GAGAL_KIRIM'
                                    ? 'text-red-700'
                                    : 'text-amber-700'
                                }`}
                              >
                                {d.status}
                              </span>
                            </div>
                            <div className="text-[11px] font-mono-num text-slate-500">
                              {d.idPerjalanan} · {d.shift} · Jam {d.waktuKirim}
                            </div>
                            <div className="text-[11px] text-slate-700 font-semibold">
                              Tunai: <b>{n.totalTunai}</b> · Non-Tunai: <b>{n.totalNonTunai}</b>{' '}
                              (QRIS {n.totalQris}, Tap {n.totalTapping}, SiAnteng {n.totalSiAnteng}
                              ) · Total: <b>{n.totalPenumpang} org</b>
                            </div>
                            {d.status !== 'TERVALIDASI' && (
                              <button
                                type="button"
                                onClick={() => handleHapusDraft(d.idDetail)}
                                className="inline-flex items-center gap-1 text-xs font-bold text-red-600 hover:underline mt-0.5 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" /> Hapus Draft Lokal
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Navigasi Bar Bawah Fixed */}
      <ModuleBottomBar
        onOpenLostFound={onOpenLostFound}
        onSave={() => void handleValidasiKirim()}
        onOpenTukar={() => setShowTukarModal(true)}
        onLogout={() => setShowLogoutModal(true)}
        isSaving={sending}
        saveLabel="SIMPAN DATABASE"
      />

      {/* Modal Pengajuan Tukar Role (Persis Kotak Konfirmasi Login) */}
      <PengajuanTukarModal
        isOpen={showTukarModal}
        onClose={() => setShowTukarModal(false)}
        petugasNama={petugasNama}
        currentRole="PPT"
        showToast={showToast}
        dataOperasional={dataOperasional}
        masterPramudi={masterPramudi}
      />

      {missingSequenceModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <h3 className="font-extrabold text-base text-amber-950 flex items-center gap-2">
              ⚠️ Peringatan Urutan Terlewat
            </h3>
            <p className="text-xs font-bold text-slate-700 leading-relaxed">
              Armada sebelumnya (<span className="text-red-700 font-extrabold">{missingSequenceModal.join(', ')}</span>) pada rit <span className="font-extrabold">{rit}</span> belum diinput/divalidasi. Apakah Anda yakin ingin melewati dan melanjutkan validasi untuk <span className="font-extrabold">{lb}</span>?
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
                  await handleValidasiKirimCore();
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
