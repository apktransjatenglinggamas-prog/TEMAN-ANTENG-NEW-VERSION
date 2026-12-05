// PramujasaScreen.tsx — 4 JENIS (Tunai, Non-Tunai, Manual, PPT) + LMB 4 kolom.
// Total Naik = Tunai + Non-Tunai + Manual. PPT terpisah, tidak masuk Total Naik.
// Manual & PPT per kategori disimpan di record (field manual/ppt).
// BLOK JENIS BISA DILIPAT: tiap jenis punya tombol Lihat / Sembunyikan
// supaya halaman pendek di HP. Menutup blok TIDAK menghapus isi input.
import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, PackageSearch, Trash2 } from 'lucide-react';
import {
  KategoriCounts,
  KategoriKey,
  MasterHalteItem,
  MasterPramudiItem,
  MasterRitMap,
  OperasionalMap,
  PramujasaRecord,
  TimerLookupData,
  ToastType,
} from '../types/anteng';
import {
  API_PRAMUJASA,
  API_TIMER,
  IDS_PRAM_KEY,
  KATEGORI_LIST,
  LIST_HALTE,
  LIST_KORIDOR,
  LIST_LB,
  LIST_RIT,
  STORAGE_PRAM_KEY,
  bacaStorage,
  emptyKategoriCounts,
  findOperasionalRecord,
  getAppsScriptJson,
  handleLogoutAbsensi,
  hasSavedIdPerjalanan,
  jamSekarangHHMM,
  markSavedIdPerjalanan,
  normalKunciJS,
  normalizePramRecord,
  postAppsScriptJson,
  timestampSekarang,
  tglHariIni,
  tulisStorage,
} from '../utils/anteng';
import { BrandLogo } from './BrandLogo';
import { LogoutModal } from './LogoutModal';
import { WhatsAppShareBox } from './WhatsAppShareBox';

interface PramujasaScreenProps {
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

export function PramujasaScreen({
  petugasNama,
  masterRit,
  masterPramudi,
  masterHalte,
  dataOperasional,
  onBackToLogin,
  onOpenLostFound,
  showToast,
  setGlobalLoading,
}: PramujasaScreenProps) {
  const [showLogoutModal, setShowLogoutModal] = useState(false);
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
  const [shift, setShift] = useState('SHIFT 1');
  // Shift otomatis ngikut rit, biar rekap tidak 0 kalau petugas lupa ganti dropdown
  // R01-R04 = SHIFT 1, R05-R08 = SHIFT 2
  useEffect(() => {
    const num = parseInt(rit.replace(/[^0-9]/g, ''), 10);
    if (!isNaN(num)) {
      setShift(num >= 5 ? 'SHIFT 2' : 'SHIFT 1');
    }
  }, [rit]);
  const [jamTiba, setJamTiba] = useState(jamSekarangHHMM());
  const [jamManual, setJamManual] = useState(false);

  // Arah manual fallback khusus LBC01 (jika tidak ada di MASTER_RIT)
  const [manualArah, setManualArah] = useState<'BP' | 'BK'>('BP');
  const [selectedHalteId, setSelectedHalteId] = useState('');

  // Input 4 jenis per kategori: Tunai, Non-Tunai, Manual, PPT.
  // Per jenis dulu, baru per kategori di bawahnya (BAGIAN 1).
  const [tunaiInputs, setTunaiInputs] = useState<KategoriCounts>(emptyKategoriCounts);
  const [nonTunaiInputs, setNonTunaiInputs] = useState<KategoriCounts>(emptyKategoriCounts);
  const [manualInputs, setManualInputs] = useState<KategoriCounts>(emptyKategoriCounts);
  const [pptInputs, setPptInputs] = useState<KategoriCounts>(emptyKategoriCounts);
  const [turunHalte, setTurunHalte] = useState('');
  const [transitHalte, setTransitHalte] = useState('');
  const [ket, setKet] = useState('');

  const [riwayat, setRiwayat] = useState<PramujasaRecord[]>(() =>
    bacaStorage<PramujasaRecord>(STORAGE_PRAM_KEY)
  );
  const [showSementara, setShowSementara] = useState(false);
  const [showRiwayat, setShowRiwayat] = useState(false);
  const [lastWaMsg, setLastWaMsg] = useState('');
  const [sending, setSending] = useState(false);
  const [errorTotal, setErrorTotal] = useState<{ pnp: number; turun: number } | null>(null);
  const [showPrintModal, setShowPrintModal] = useState(false);

  // === BARU: lipat/buka tiap blok jenis (biar halaman pendek di HP) ===
  // Default: hanya TUNAI terbuka, 3 lainnya tertutup.
  const [openJenis, setOpenJenis] = useState({
    tunai: true,
    nonTunai: false,
    manual: false,
    ppt: false,
  });
  const toggleJenis = (jenis: 'tunai' | 'nonTunai' | 'manual' | 'ppt') =>
    setOpenJenis((prev) => ({ ...prev, [jenis]: !prev[jenis] }));

  const idPerjalanan = useMemo(
    () =>
      isCadangan && idPerjalananAsal.trim()
        ? `${koridor}-LBC01${rit}${tanggal.split('-').join('')}-GANTI-${idPerjalananAsal.trim()}`
        : `${koridor}-${lb}${rit}${tanggal.split('-').join('')}`,
    [koridor, lb, rit, tanggal, isCadangan, idPerjalananAsal]
  );

  // Acuan arah dari MASTER_RIT berdasarkan bus + rit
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
    return arahAktif === 'BP'
      ? 'BP (Arah Bulupitu)'
      : 'BK (Arah Bukateja)';
  }, [arahAktif, ritInfo]);

  // Daftar Halte searah dari MASTER_HALTE berdasarkan koridor & arahAktif
  const halteSearah = useMemo(() => {
    if (masterHalte.length > 0) {
      const byKorAndArah = masterHalte.filter(
        (h) =>
          (!h.koridor || h.koridor === koridor) &&
          (!arahAktif || h.arah === arahAktif)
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

  // Pastikan selectedHalteId selalu valid mengikuti halte searah saat ganti bus/rit/arah
  useEffect(() => {
    if (halteSearah.length === 0) return;
    const stillValid = halteSearah.some((h) => h.id === selectedHalteId);
    if (!stillValid) {
      setSelectedHalteId(halteSearah[0].id);
    }
  }, [halteSearah, selectedHalteId]);

  // Pramudi otomatis dari DB_OPERASIONAL (ID_PRAMUDI) -> MASTER_PRAMUDI (NAMA_PRAMUDI), tidak bisa diubah manual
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

  const selectedHalte = useMemo(
    () => halteSearah.find((h) => h.id === selectedHalteId) || halteSearah[0],
    [halteSearah, selectedHalteId]
  );

  useEffect(() => {
    setTanggal(tglHariIni());
    if (!jamManual) {
      setJamTiba(jamSekarangHHMM());
    }
  }, [koridor, lb, rit, jamManual]);

  // ===== Helper 4 jenis (Tunai, Non-Tunai, Manual, PPT) =====
  // normalizePramRecord() lama hanya kenal Tunai/Non-Tunai, jadi Manual &
  // PPT per kategori dibaca dari field manual/ppt di record (ditambah
  // saat simpan). Kalau record lama belum punya, dianggap 0.
  // Total PPT memakai jumlah PPT per kategori; kalau itu 0 tapi record
  // lama masih punya penumpangPPT total, total lama itu dipakai sebagai
  // fallback supaya total lama tidak hilang.
  const toNum = (v: unknown): number => Math.max(0, parseInt(String(v ?? ''), 10) || 0);
  const catFrom = (src: unknown): KategoriCounts => {
    const out = emptyKategoriCounts();
    const s = (src || {}) as Record<string, unknown>;
    for (const k of KATEGORI_LIST) out[k.key] = toNum(s[k.key]);
    return out;
  };
  const normPramLocal = (d: PramujasaRecord) => {
    const base = normalizePramRecord(d) as unknown as Record<string, unknown>;
    const rec = d as unknown as Record<string, unknown>;
    const tunai = catFrom(base.tunai ?? (d as unknown as { tunai?: unknown }).tunai);
    const nonTunai = catFrom(base.nonTunai ?? (d as unknown as { nonTunai?: unknown }).nonTunai);
    const manual = catFrom(rec.manual);
    const ppt = catFrom(rec.ppt);
    const totalTunai = KATEGORI_LIST.reduce((a, k) => a + tunai[k.key], 0);
    const totalNonTunai = KATEGORI_LIST.reduce((a, k) => a + nonTunai[k.key], 0);
    const totalManual = KATEGORI_LIST.reduce((a, k) => a + manual[k.key], 0);
    const sumPptKat = KATEGORI_LIST.reduce((a, k) => a + ppt[k.key], 0);
    const totalPPT = sumPptKat > 0 ? sumPptKat : toNum(d.penumpangPPT);
    return {
      tunai, nonTunai, manual, ppt,
      totalTunai, totalNonTunai, totalManual, totalPPT,
      totalHalte: totalTunai + totalNonTunai + totalManual,
    };
  };
  const hitungRingkasanLokal = (list: PramujasaRecord[]) => {
    const tunai = emptyKategoriCounts();
    const nonTunai = emptyKategoriCounts();
    const manual = emptyKategoriCounts();
    const ppt = emptyKategoriCounts();
    let totalRit = 0, totalTurunRit = 0, totalTransitRit = 0, totalPPTRit = 0;
    for (const d of list) {
      if (!d || d.idPerjalanan !== idPerjalanan) continue;
      const n = normPramLocal(d);
      for (const k of KATEGORI_LIST) {
        tunai[k.key] += n.tunai[k.key];
        nonTunai[k.key] += n.nonTunai[k.key];
        manual[k.key] += n.manual[k.key];
        ppt[k.key] += n.ppt[k.key];
      }
      totalRit += n.totalHalte;
      totalTurunRit += toNum(d.penumpangTurun);
      totalTransitRit += toNum(d.penumpangTransit);
      totalPPTRit += n.totalPPT;
    }
    return {
      tunai, nonTunai, manual, ppt,
      totalTunai: KATEGORI_LIST.reduce((a, k) => a + tunai[k.key], 0),
      totalNonTunai: KATEGORI_LIST.reduce((a, k) => a + nonTunai[k.key], 0),
      totalManual: KATEGORI_LIST.reduce((a, k) => a + manual[k.key], 0),
      totalPPT: KATEGORI_LIST.reduce((a, k) => a + ppt[k.key], 0),
      totalRit, totalTurunRit, totalTransitRit, totalPPTRit,
    };
  };

  const subtotalHalte = useMemo(() => {
    let subTunai = 0;
    let subNonTunai = 0;
    let subManual = 0;
    let subPPT = 0;
    for (const k of KATEGORI_LIST) {
      subTunai += Math.max(0, tunaiInputs[k.key] || 0);
      subNonTunai += Math.max(0, nonTunaiInputs[k.key] || 0);
      subManual += Math.max(0, manualInputs[k.key] || 0);
      subPPT += Math.max(0, pptInputs[k.key] || 0);
    }
    return {
      subTunai, subNonTunai, subManual, subPPT,
      // PPT TIDAK masuk Total Naik. Total Naik = Tunai + Non-Tunai + Manual.
      total: subTunai + subNonTunai + subManual,
    };
  }, [tunaiInputs, nonTunaiInputs, manualInputs, pptInputs]);

  // Akumulasi selama 1 Rit (data tersimpan di rit ini)
  const ringkasRitTersimpan = useMemo(
    () => hitungRingkasanLokal(riwayat),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [riwayat, idPerjalanan]
  );

  // REKAP 1 SHIFT: total gabungan semua rit dalam 1 shift
  // Bisa dilihat walau baru jalan 1, 2, atau 3 rit - totalnya nambah live
  // Shift 1 = R01-R04, Shift 2 = R05-R08
  // UPGRADE dari file _2: ditambah totalTransit & totalPPT + perRit transit/ppt
  const [showLmb, setShowLmb] = useState(false);

  // Data LMB: Filter riwayat persis 1 rit aktif (idPerjalanan)
  // dan hanya halte yang bertransaksi (adaTransaksi)
  const lmbData = useMemo(() => {
    const listRaw = riwayat.filter((d) => {
      if (!d) return false;
      if (d.idPerjalanan !== idPerjalanan) return false;
      return true;
    });

    // Filter hanya halte yang punya transaksi (adaTransaksi)
    const filteredHalte: Array<PramujasaRecord & { norm: ReturnType<typeof normPramLocal> }> = [];
    let totalNaik = 0, totalTurun = 0, totalTransit = 0, totalPPT = 0;
    const catTotalTunai = emptyKategoriCounts();
    const catTotalNonTunai = emptyKategoriCounts();
    const catTotalManual = emptyKategoriCounts();
    const catTotalPPT = emptyKategoriCounts();

    for (const d of listRaw) {
      const norm = normPramLocal(d);
      const adaTx =
        (norm.totalHalte || 0) > 0 ||
        (d.penumpangTurun || 0) > 0 ||
        (d.penumpangTransit || 0) > 0 ||
        (d.penumpangPPT || 0) > 0;

      if (adaTx) {
        filteredHalte.push({ ...d, norm });
        totalNaik += norm.totalHalte || 0;
        totalTurun += d.penumpangTurun || 0;
        totalTransit += d.penumpangTransit || 0;
        totalPPT += norm.totalPPT || 0;

        for (const k of KATEGORI_LIST) {
          catTotalTunai[k.key] += norm.tunai[k.key] || 0;
          catTotalNonTunai[k.key] += norm.nonTunai[k.key] || 0;
          catTotalManual[k.key] += norm.manual[k.key] || 0;
          catTotalPPT[k.key] += norm.ppt[k.key] || 0;
        }
      }
    }

    return {
      list: filteredHalte,
      jumlahHalte: filteredHalte.length,
      totalNaik,
      totalTurun,
      totalTransit,
      totalPPT,
      catTotalTunai,
      catTotalNonTunai,
      catTotalManual,
      catTotalPPT,
      totalTunaiGlobal: Object.values(catTotalTunai).reduce((a, b) => a + b, 0),
      totalNonTunaiGlobal: Object.values(catTotalNonTunai).reduce((a, b) => a + b, 0),
      totalManualGlobal: Object.values(catTotalManual).reduce((a, b) => a + b, 0),
      totalPPTGlobal: totalPPT,
    };
  }, [riwayat, idPerjalanan]);

  // Transaksi sementara per halte (SEMENTARA / GAGAL_KIRIM) untuk rit aktif / hari ini
  const transaksiSementaraPerHalte = useMemo(
    () =>
      riwayat.filter(
        (d) =>
          (!d.tanggal || d.tanggal === tanggal) &&
          d.idPerjalanan === idPerjalanan &&
          d.status !== 'TERVALIDASI'
      ),
    [riwayat, tanggal, idPerjalanan]
  );

  const todayRiwayat = useMemo(
    () => riwayat.filter((d) => !d.tanggal || d.tanggal === tanggal),
    [riwayat, tanggal]
  );

  const unsentCountRit = transaksiSementaraPerHalte.length;

  useEffect(() => {
    for (const r of riwayat) {
      if (r?.idPerjalanan && r.status === 'TERVALIDASI') {
        markSavedIdPerjalanan(IDS_PRAM_KEY, r.idPerjalanan);
      }
    }
  }, [riwayat]);

  const sudahTersimpan = useMemo(
    () =>
      riwayat.some((d) => d && d.idPerjalanan === idPerjalanan && d.status === 'TERVALIDASI') ||
      hasSavedIdPerjalanan(IDS_PRAM_KEY, idPerjalanan),
    [riwayat, idPerjalanan]
  );

  const updateKategoriInput = (
    jenis: 'tunai' | 'nonTunai' | 'manual' | 'ppt',
    key: KategoriKey,
    rawVal: string
  ) => {
    const num = Math.max(0, parseInt(rawVal, 10) || 0);
    if (jenis === 'tunai') {
      setTunaiInputs((prev) => ({ ...prev, [key]: num }));
    } else if (jenis === 'nonTunai') {
      setNonTunaiInputs((prev) => ({ ...prev, [key]: num }));
    } else if (jenis === 'manual') {
      setManualInputs((prev) => ({ ...prev, [key]: num }));
    } else {
      setPptInputs((prev) => ({ ...prev, [key]: num }));
    }
  };

  const bersihkanInputHalte = () => {
    setTunaiInputs(emptyKategoriCounts());
    setNonTunaiInputs(emptyKategoriCounts());
    setManualInputs(emptyKategoriCounts());
    setPptInputs(emptyKategoriCounts());
    setTurunHalte('');
    setTransitHalte('');
    setKet('');
    setJamManual(false);
  };

  const handleSimpanSementara = () => {
    const freshRiw = bacaStorage<PramujasaRecord>(STORAGE_PRAM_KEY);
    if (
      freshRiw.some((r) => r.idPerjalanan === idPerjalanan && r.status === 'TERVALIDASI') ||
      hasSavedIdPerjalanan(IDS_PRAM_KEY, idPerjalanan)
    ) {
      showToast('ID_PERJALANAN SUDAH ADA', 'err');
      return;
    }

    const turunNum = Math.max(0, parseInt(turunHalte, 10) || 0);
    const transitNum = Math.max(0, parseInt(transitHalte, 10) || 0);
    const pptNum = subtotalHalte.subPPT;
    if (subtotalHalte.total === 0 && turunNum === 0 && transitNum === 0 && pptNum === 0) {
      showToast('Isi jumlah penumpang (Tunai, Non-Tunai, Manual, atau PPT) halte terlebih dahulu.', 'warn');
      return;
    }

    const nowMs = Date.now();
    const jam = jamTiba || jamSekarangHHMM();
    const halteId = selectedHalte?.id || 'HT01';
    const halteNama = selectedHalte?.nama || 'Halte';

    const itemBaru: PramujasaRecord = {
      idTransaksi: `PJT_${nowMs}`,
      idDetail: `TJD_${nowMs}`,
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
      nonTunai: { ...nonTunaiInputs },
      totalTunai: subtotalHalte.subTunai,
      totalNonTunai: subtotalHalte.subNonTunai,
      totalHalte: subtotalHalte.total,
      penumpangTurun: turunNum,
      penumpangTransit: transitNum,
      penumpangPPT: pptNum,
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
    } as PramujasaRecord;
    // Manual & PPT per kategori (field tambahan; dibaca normPramLocal).
    (itemBaru as unknown as Record<string, unknown>).manual = { ...manualInputs };
    (itemBaru as unknown as Record<string, unknown>).ppt = { ...pptInputs };
    (itemBaru as unknown as Record<string, unknown>).totalManual = subtotalHalte.subManual;
    (itemBaru as unknown as Record<string, unknown>).totalPPT = pptNum;

    const current = bacaStorage<PramujasaRecord>(STORAGE_PRAM_KEY);
    const updated = [itemBaru, ...current];
    tulisStorage(STORAGE_PRAM_KEY, updated);
    setRiwayat(updated);
    bersihkanInputHalte();

    const ringkasBaru = hitungRingkasanLokal(updated);
    showToast(
      `Disimpan SEMENTARA (${halteNama}). Akumulasi rit: ${ringkasBaru.totalRit} pnp (Tunai ${ringkasBaru.totalTunai} | Non-Tunai ${ringkasBaru.totalNonTunai} | Manual ${ringkasBaru.totalManual} | PPT ${ringkasBaru.totalPPTRit}).`,
      'warn'
    );
  };

  const handleHapusDraft = (idDetail: string) => {
    const current = bacaStorage<PramujasaRecord>(STORAGE_PRAM_KEY);
    const updated = current.filter(
      (item) => !(item.idDetail === idDetail && item.status !== 'TERVALIDASI')
    );
    tulisStorage(STORAGE_PRAM_KEY, updated);
    setRiwayat(updated);
    showToast('Transaksi sementara halte dihapus.', 'ok');
  };

  const handleValidasiKirim = async () => {
    if (sending) return;
    if (isCadangan && !idPerjalananAsal.trim()) {
      showToast('Pilih dulu No. Lambung yang diganti untuk LBC01.', 'warn');
      return;
    }

    let currentRiw = bacaStorage<PramujasaRecord>(STORAGE_PRAM_KEY);
    const ringkasCek = hitungRingkasanLokal(currentRiw);
    const turunInputCek = Math.max(0, parseInt(turunHalte, 10) || 0);
    const totalPnpRit = ringkasCek.totalRit + ringkasCek.totalPPTRit + subtotalHalte.total + subtotalHalte.subPPT;
    const totalTurunRit = ringkasCek.totalTurunRit + turunInputCek;
    if (totalTurunRit !== totalPnpRit) {
      setErrorTotal({ pnp: totalPnpRit, turun: totalTurunRit });
      showToast(
        `Total PNP 1 rit (${totalPnpRit}) tidak sama dengan Total Turun 1 rit (${totalTurunRit}). Perbaiki data terlebih dahulu: samakan Total Turun dengan Total PNP (termasuk PPT).`,
        'err'
      );
      return;
    }
    setErrorTotal(null);

    if (
      currentRiw.some((r) => r.idPerjalanan === idPerjalanan && r.status === 'TERVALIDASI') ||
      hasSavedIdPerjalanan(IDS_PRAM_KEY, idPerjalanan)
    ) {
      showToast('ID_PERJALANAN SUDAH ADA', 'err');
      return;
    }

    const turunNum = Math.max(0, parseInt(turunHalte, 10) || 0);
    const transitNum = Math.max(0, parseInt(transitHalte, 10) || 0);
    const pptNum = subtotalHalte.subPPT;
    const jam = jamTiba || jamSekarangHHMM();
    const ketVal = ket.trim() || '-';
    const nowTs = timestampSekarang();
    const nowMs = Date.now();
    const tglCompact = tanggal.split('-').join('');
    const idPramTransaksi = `PJT_${nowMs}`;
    const halteId = selectedHalte?.id || 'HT01';
    const halteNama = selectedHalte?.nama || 'Halte';

    if (subtotalHalte.total > 0 || turunNum > 0 || transitNum > 0 || pptNum > 0) {
      const itemHalteAkhir: PramujasaRecord = {
        idTransaksi: idPramTransaksi,
        idDetail: `TJD_${nowMs}`,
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
        nonTunai: { ...nonTunaiInputs },
        totalTunai: subtotalHalte.subTunai,
        totalNonTunai: subtotalHalte.subNonTunai,
        totalHalte: subtotalHalte.total,
        penumpangTurun: turunNum,
        penumpangTransit: transitNum,
        penumpangPPT: pptNum,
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
      } as PramujasaRecord;
      (itemHalteAkhir as unknown as Record<string, unknown>).manual = { ...manualInputs };
      (itemHalteAkhir as unknown as Record<string, unknown>).ppt = { ...pptInputs };
      (itemHalteAkhir as unknown as Record<string, unknown>).totalManual = subtotalHalte.subManual;
      (itemHalteAkhir as unknown as Record<string, unknown>).totalPPT = pptNum;
      currentRiw = [itemHalteAkhir, ...currentRiw];
      tulisStorage(STORAGE_PRAM_KEY, currentRiw);
      setRiwayat(currentRiw);
      bersihkanInputHalte();
    }

    const unsentItems = currentRiw.filter(
      (item) => item && item.idPerjalanan === idPerjalanan && item.status !== 'TERVALIDASI'
    );

    if (unsentItems.length === 0) {
      showToast('Belum ada data halte baru (belum tervalidasi) untuk rit ini.', 'warn');
      return;
    }

    const listDetailKirim = unsentItems.map((item) => {
      const norm = normPramLocal(item);
      return {
        ID_DETAIL: item.idDetail || `TJD_${Math.random()}`,
        ID_PRAMUJASA_TRANSAKSI: idPramTransaksi,
        ID_PERJALANAN: idPerjalanan,
        ID_HALTE: item.idHalte || 'HT01',
        TUNAI_UMUM: norm.tunai.umum,
        TUNAI_PELAJAR: norm.tunai.pelajar,
        TUNAI_BURUH: norm.tunai.buruh,
        TUNAI_LANSIA: norm.tunai.lansia,
        TUNAI_VETERAN: norm.tunai.veteran,
        TUNAI_DISABILITAS: norm.tunai.disabilitas,
        NONTUNAI_UMUM: norm.nonTunai.umum,
        NONTUNAI_PELAJAR: norm.nonTunai.pelajar,
        NONTUNAI_BURUH: norm.nonTunai.buruh,
        NONTUNAI_LANSIA: norm.nonTunai.lansia,
        NONTUNAI_VETERAN: norm.nonTunai.veteran,
        NONTUNAI_DISABILITAS: norm.nonTunai.disabilitas,
        MANUAL_UMUM: norm.manual.umum,
        MANUAL_PELAJAR: norm.manual.pelajar,
        MANUAL_BURUH: norm.manual.buruh,
        MANUAL_LANSIA: norm.manual.lansia,
        MANUAL_VETERAN: norm.manual.veteran,
        MANUAL_DISABILITAS: norm.manual.disabilitas,
        PPT_UMUM: norm.ppt.umum,
        PPT_PELAJAR: norm.ppt.pelajar,
        PPT_BURUH: norm.ppt.buruh,
        PPT_LANSIA: norm.ppt.lansia,
        PPT_VETERAN: norm.ppt.veteran,
        PPT_DISABILITAS: norm.ppt.disabilitas,
        TOTAL_TURUN: item.penumpangTurun || 0,
        TOTAL_TRANSIT: item.penumpangTransit || 0,
        TOTAL_PPT: norm.totalPPT,
        KETERANGAN: item.keterangan || '-',
        CREATED_AT: nowTs,
        CREATED_BY: petugasNama,
        UPDATED_AT: nowTs,
        UPDATED_BY: petugasNama,
      };
    });

    const ringkasRit = hitungRingkasanLokal(currentRiw);

    // Gunakan Pramudi yang dipilih di Box Pramudi; fallback ke lookup Timer jika kosong
    let namaPramudiFinal = selectedPramudi?.nama || '';
    if (!namaPramudiFinal) {
      const tmJson = await getAppsScriptJson<TimerLookupData>(
        `${API_TIMER}?idPerjalanan=${encodeURIComponent(idPerjalanan)}&t=${Date.now()}`,
        4000
      );
      if (tmJson?.pramudi) namaPramudiFinal = tmJson.pramudi;
    }

    const globalRow = {
      ID_PRAMUJASA_TRANSAKSI: idPramTransaksi,
      ID_PERJALANAN: idPerjalanan,
      ID_PRAMUJASA: petugasNama,
      ID_PRAMUDI: selectedPramudi?.id || '',
      PRAMUDI: namaPramudiFinal,
      SHIFT: shift,
      ID_LOKASI: halteId,
      JAM_TIBA: jam,
      TOTAL_PNP_NAIK: ringkasRit.totalRit,
      TOTAL_PNP_TURUN: ringkasRit.totalTurunRit,
      TOTAL_PNP_TRANSIT: ringkasRit.totalTransitRit || 0,
      TOTAL_PNP_PPT: ringkasRit.totalPPTRit || 0,
      TOTAL_TUNAI: ringkasRit.totalTunai,
      TOTAL_NON_TUNAI: ringkasRit.totalNonTunai,
      TOTAL_MANUAL: ringkasRit.totalManual,
      STATUS_VALIDASI: 'TERVALIDASI',
      CREATED_AT: nowTs,
      CREATED_BY: petugasNama,
      KETERANGAN: ketVal,
      UPDATED_AT: nowTs,
      UPDATED_BY: petugasNama,
      statusPerjalanan: statusPerjalananEfektif,
      idPerjalananAsal: tampilPanelCadangan ? idPerjalananAsal.trim() : '',
      titikGanti: tampilPanelCadangan ? titikGanti : '',
      halteTitikGanti: tampilPanelCadangan ? halteTitikGanti : '',
    };

    const payload = {
      action: 'savePramujasa',
      tanggal,
      sheetGlobal: 'DATA_PRAMUJASA',
      sheetDetail: `DETAIL_${tglCompact}`,
      globalData: globalRow,
      detailList: listDetailKirim,
    };

    setSending(true);
    setGlobalLoading(true);

    let lokasiTiba = ritInfo?.terminalAkhir || '';
    if (!lokasiTiba && ritInfo?.terminal) {
      const upAwal = ritInfo.terminal.toUpperCase().trim();
      if (upAwal === 'BUKATEJA') lokasiTiba = 'BULUPITU';
      else if (upAwal === 'BULUPITU') lokasiTiba = 'BUKATEJA';
    }
    if (!lokasiTiba) {
      lokasiTiba = arahAktif === 'BP' ? 'BULUPITU' : 'BUKATEJA';
    }

    const ritNum = parseInt(rit.replace(/[^0-9]/g, ''), 10);
    const ritTampil = isNaN(ritNum) ? rit : String(ritNum);
    const busTampil = lb;
    const halteAkhirItem =
      unsentItems.find((item) => {
        const idUp = String(item.idHalte || '').toUpperCase().trim();
        const namaUp = String(item.namaHalte || '').toUpperCase();
        if (arahAktif === 'BP') {
          return idUp === 'HT66' || namaUp.includes('BULUPITU');
        }
        return idUp === 'HT24' || namaUp.includes('BUKATEJA');
      }) || unsentItems[0];
    const turunHalteAkhir = halteAkhirItem ? halteAkhirItem.penumpangTurun || 0 : 0;
    const jamTibaAkhir = (halteAkhirItem?.jamTiba || halteAkhirItem?.waktuKirim || jam).replace(':', '.');

    const waText =
      `✅ *TEMAN ANTENG - VALIDASI PRAMUJASA*\n` +
      `Lokasi tiba : ${lokasiTiba}\n` +
      `Rit : ${ritTampil} | Bus : ${busTampil}\n` +
      `ID_PERJALANAN ${idPerjalanan}\n` +
      `Pnp E-ticketing : ${ringkasRit.totalTunai + ringkasRit.totalNonTunai}\n` +
      `Pnp Manual : ${ringkasRit.totalManual}\n` +
      `Pnp Transit : ${ringkasRit.totalTransitRit || 0}\n` +
      `Pnp PPT : ${ringkasRit.totalPPTRit || 0}\n` +
      `Total pnp : ${ringkasRit.totalRit}\n` +
      `Pnp Turun : ${turunHalteAkhir}\n` +
      `Jam tiba : ${jamTibaAkhir}\n` +
      `Pramujasa : ${petugasNama}\n` +
      `Pramudi : ${namaPramudiFinal}\n` +
      `Ket : ${ketVal !== '-' ? ketVal : ''}`;

    try {
      const res = await postAppsScriptJson(API_PRAMUJASA, payload, 25000);

      if (res.duplicate) {
        markSavedIdPerjalanan(IDS_PRAM_KEY, idPerjalanan);
        const latest = bacaStorage<PramujasaRecord>(STORAGE_PRAM_KEY);
        const unsentIds = new Set(unsentItems.map((u) => u.idDetail));
        const updated = latest.map((item) =>
          item.idPerjalanan === idPerjalanan && unsentIds.has(item.idDetail)
            ? { ...item, status: 'GAGAL_KIRIM' as const }
            : item
        );
        tulisStorage(STORAGE_PRAM_KEY, updated);
        setRiwayat(updated);
        showToast(res.error || 'ID_PERJALANAN SUDAH ADA di database Pramujasa.', 'err');
        return;
      }

      if (!res.ok) {
        const latest = bacaStorage<PramujasaRecord>(STORAGE_PRAM_KEY);
        const unsentIds = new Set(unsentItems.map((u) => u.idDetail));
        const updated = latest.map((item) =>
          item.idPerjalanan === idPerjalanan && unsentIds.has(item.idDetail)
            ? { ...item, status: 'GAGAL_KIRIM' as const }
            : item
        );
        tulisStorage(STORAGE_PRAM_KEY, updated);
        setRiwayat(updated);
        showToast(
          res.networkError
            ? 'Gagal terhubung ke server. Data tersimpan di transaksi sementara (GAGAL_KIRIM) dan siap dikirim ulang.'
            : `Gagal simpan ke database Pramujasa: ${res.error || 'Server error'}`,
          'err'
        );
        return;
      }

      const latest = bacaStorage<PramujasaRecord>(STORAGE_PRAM_KEY);
      const sentIds = new Set(unsentItems.map((u) => u.idDetail));
      const updated = latest.map((item) =>
        item.idPerjalanan === idPerjalanan && sentIds.has(item.idDetail)
          ? { ...item, idTransaksi: idPramTransaksi, status: 'TERVALIDASI' as const }
          : item
      );
      markSavedIdPerjalanan(IDS_PRAM_KEY, idPerjalanan);
      tulisStorage(STORAGE_PRAM_KEY, updated);
      setRiwayat(updated);
      setLastWaMsg(waText);
      showToast(
        `Data 1 rit (${listDetailKirim.length} halte) tervalidasi & dikirim ke database!`,
        'ok'
      );
    } finally {
      setSending(false);
      setGlobalLoading(false);
    }
  };

  const handleReset = () => {
    setTanggal(tglHariIni());
    bersihkanInputHalte();
    setJamTiba(jamSekarangHHMM());
    setLastWaMsg('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Render 1 blok jenis: TOMBOL judul (Lihat/Sembunyikan) + 6 kategori di bawahnya.
  // Kalau blok tertutup, hanya tombol + subtotal yang kelihatan — halaman jadi pendek.
  // PERBAIKAN LEBAR (input meluber di HP):
  // - Baris kategori pakai grid 2 kolom terkunci [label 92px | input 1fr],
  //   bukan flex + flex-1 (flex-1 tanpa min-w-0 tidak mau mengecil).
  // - Input wajib min-w-0 + w-full + box-border supaya tidak pernah
  //   lebih lebar dari kolomnya. Label di-truncate supaya tidak mendorong.
  // - Kartu blok dikunci overflow-hidden + min-w-0.
  const renderBlokJenis = (
    jenis: 'tunai' | 'nonTunai' | 'manual' | 'ppt',
    judul: string,
    values: KategoriCounts,
    judulClass: string,
    boxClass: string,
    subtotal: number,
    terbuka: boolean,
    onToggle: () => void
  ) => (
    <div className={`w-full min-w-0 box-border overflow-hidden border-2 rounded-xl p-2.5 ${boxClass}`}>
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex justify-between items-center gap-2 cursor-pointer text-left"
      >
        <span className={`text-sm font-extrabold ${judulClass}`}>{judul}</span>
        <span className="flex items-center gap-2 text-xs font-extrabold text-slate-700 shrink-0">
          <span className="font-mono-num">{subtotal} org</span>
          <span>{terbuka ? '▲ Sembunyikan' : '▼ Lihat'}</span>
        </span>
      </button>
      {terbuka && (
        <>
          <div className="space-y-1.5 mt-2">
            {KATEGORI_LIST.map((kat) => (
              <div key={kat.key} className="grid grid-cols-[92px_minmax(0,1fr)] items-center gap-2">
                <label className="truncate text-xs font-extrabold text-slate-700">{kat.label}</label>
                <input
                  type="number"
                  min={0}
                  placeholder="0"
                  value={values[kat.key] || ''}
                  onChange={(e) => updateKategoriInput(jenis, kat.key, e.target.value)}
                  className="w-full min-w-0 box-border px-2 py-2 rounded-xl border-2 border-slate-700 bg-white font-mono-num font-extrabold text-center text-base text-slate-900"
                />
              </div>
            ))}
          </div>
          <div className="flex justify-between gap-2 pt-2 mt-2 border-t border-slate-300 text-xs font-extrabold text-slate-800">
            <span>Subtotal {judul.replace('PNP ', '')}:</span>
            <span className="font-mono-num">{subtotal} org</span>
          </div>
        </>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-100 pb-10">
      <div className="max-w-xl mx-auto bg-white min-h-screen shadow-sm border-x border-slate-200 flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-br from-emerald-500 to-emerald-700 text-white p-5 rounded-b-3xl flex items-center gap-4 relative shadow-sm">
          <BrandLogo className="w-16 h-16 p-1 border-2 border-white/80" />
          <div className="pr-10">
            <h2 className="text-xl font-extrabold leading-tight">Selamat Bekerja {petugasNama}</h2>
            <p className="text-sm text-white/90 font-medium">
              Isi jumlah penumpang Tunai, Non-Tunai, Manual &amp; PPT di kolom kategori halte!
            </p>
          </div>
          <div className="absolute top-3 right-3 flex flex-col gap-1">
            <button
              type="button"
              onClick={onBackToLogin}
              className="w-10 h-10 rounded-full bg-slate-900/90 text-white flex items-center justify-center hover:bg-slate-900 cursor-pointer shadow"
              aria-label="Kembali ke Menu Utama"
              title="Kembali ke Menu Utama"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setShowLogoutModal(true)}
              className="w-10 h-10 rounded-full bg-red-800 text-white flex items-center justify-center hover:bg-red-900 cursor-pointer shadow text-[10px] font-bold"
              aria-label="Keluar / Logout"
              title="Keluar / Logout"
            >
              OUT
            </button>
          </div>
        </div>

        {showLogoutModal && (
          <LogoutModal
            petugasNama={petugasNama}
            role="Pramujasa"
            onConfirmLogout={(jp) => {
              setShowLogoutModal(false);
              handleLogoutAbsensi('PRAMUJASA', jp);
              onBackToLogin();
            }}
            onCancel={() => setShowLogoutModal(false)}
            showToast={showToast}
          />
        )}

        <div className="p-5 space-y-4">
          <div className="text-center">
            <h3 className="text-2xl font-extrabold text-slate-900">{petugasNama}</h3>
            <p className="text-sm font-bold text-slate-500">Petugas Pramujasa</p>
          </div>

          <div>
            <label className="block text-xs font-extrabold uppercase text-slate-700 mb-1">
              Tanggal Operasional
            </label>
            <input
              type="date"
              value={tanggal}
              readOnly
              className="w-full px-3 py-3 rounded-xl border-2 border-slate-400 bg-slate-200 text-slate-700 font-bold text-center text-lg"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1">Koridor</label>
              <select
                value={koridor}
                onChange={(e) => setKoridor(e.target.value)}
                className="w-full px-2 py-3 rounded-xl border-2 border-slate-800 font-bold text-center bg-white"
              >
                {LIST_KORIDOR.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1">No. Lambung</label>
              <select
                value={lb}
                onChange={(e) => setLb(e.target.value)}
                className="w-full px-2 py-3 rounded-xl border-2 border-slate-800 font-bold text-center bg-white"
              >
                {LIST_LB.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1">Rit Ke</label>
              <select
                value={rit}
                onChange={(e) => setRit(e.target.value)}
                className="w-full px-2 py-3 rounded-xl border-2 border-slate-800 font-bold text-center bg-white"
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
            <label className="block text-xs font-extrabold text-center text-slate-700 mb-1">
              ID_PERJALANAN
            </label>
            <input
              type="text"
              value={idPerjalanan}
              readOnly
              className="w-full px-3 py-3 rounded-xl border-2 border-emerald-600 bg-emerald-50 font-mono-num font-extrabold text-center text-emerald-950 text-lg"
            />
            {sudahTersimpan && (
              <div className="mt-2 rounded-xl border-2 border-red-300 bg-red-50 px-3 py-2 text-center text-xs font-extrabold text-red-800">
                ID_PERJALANAN SUDAH ADA ({idPerjalanan})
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

          {/* DROPDOWN NAMA HALTE SEARAH (MASTER_HALTE + ACUAN ARAH MASTER_RIT) */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <label className="text-xs font-extrabold text-slate-700">
                Nama Halte (Searah · {halteSearah.length} halte)
              </label>
              <span className="text-xs font-extrabold text-emerald-800">
                Arah: {arahLabel}
              </span>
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

          {/* INPUT PENUMPANG HALTE INI (PER JENIS) */}
          <div className="bg-white border-2 border-slate-300 rounded-2xl p-3.5 space-y-2.5">
            <div className="text-center">
              <h4 className="text-sm font-extrabold text-slate-900">
                INPUT PENUMPANG HALTE INI (PER JENIS)
              </h4>
              <p className="text-xs font-semibold text-slate-500 mt-0.5">
                Ketuk jenis untuk membuka / menutup isinya
              </p>
            </div>

            {renderBlokJenis('tunai', 'PNP TUNAI', tunaiInputs, 'text-emerald-800', 'border-emerald-300 bg-emerald-50', subtotalHalte.subTunai, openJenis.tunai, () => toggleJenis('tunai'))}
            {renderBlokJenis('nonTunai', 'PNP NON-TUNAI', nonTunaiInputs, 'text-emerald-800', 'border-emerald-300 bg-emerald-50', subtotalHalte.subNonTunai, openJenis.nonTunai, () => toggleJenis('nonTunai'))}
            {renderBlokJenis('manual', 'PNP MANUAL', manualInputs, 'text-amber-800', 'border-amber-300 bg-amber-50', subtotalHalte.subManual, openJenis.manual, () => toggleJenis('manual'))}
            {renderBlokJenis('ppt', 'PNP PPT', pptInputs, 'text-sky-800', 'border-sky-300 bg-sky-50', subtotalHalte.subPPT, openJenis.ppt, () => toggleJenis('ppt'))}

            <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs font-extrabold text-blue-950 space-y-1">
              <div className="flex justify-between">
                <span>Subtotal Tunai Halte Ini:</span>
                <span className="font-mono-num">{subtotalHalte.subTunai} org</span>
              </div>
              <div className="flex justify-between">
                <span>Subtotal Non-Tunai Halte Ini:</span>
                <span className="font-mono-num">{subtotalHalte.subNonTunai} org</span>
              </div>
              <div className="flex justify-between">
                <span>Subtotal Manual Halte Ini:</span>
                <span className="font-mono-num">{subtotalHalte.subManual} org</span>
              </div>
              <div className="flex justify-between">
                <span>Subtotal PPT Halte Ini:</span>
                <span className="font-mono-num">{subtotalHalte.subPPT} org</span>
              </div>
              <div className="flex justify-between pt-1 border-t border-blue-200 text-sm text-red-700">
                <span>Total Naik Halte Ini:</span>
                <span className="font-mono-num">{subtotalHalte.total} org</span>
              </div>
              <div className="flex justify-between text-sm text-sky-800">
                <span>Total PPT Halte Ini:</span>
                <span className="font-mono-num">{subtotalHalte.subPPT} org</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:gap-3">
            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1">
                Pnp Turun
              </label>
              <input
                type="number"
                min={0}
                placeholder="0"
                value={turunHalte}
                onChange={(e) => setTurunHalte(e.target.value)}
                className="w-full px-2 sm:px-3 py-3 rounded-xl border-2 border-slate-800 bg-rose-50 font-mono-num font-bold text-center text-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1">
                Pnp Transit
              </label>
              <input
                type="number"
                min={0}
                placeholder="0"
                value={transitHalte}
                onChange={(e) => setTransitHalte(e.target.value)}
                className="w-full px-2 sm:px-3 py-3 rounded-xl border-2 border-slate-800 bg-amber-50 font-mono-num font-bold text-center text-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-extrabold text-slate-700 mb-1">
              Keterangan (Opsional)
            </label>
            <input
              type="text"
              placeholder="Catatan halte..."
              value={ket}
              onChange={(e) => setKet(e.target.value)}
              className="w-full px-3 py-3 rounded-xl border-2 border-slate-800 bg-white font-bold text-left text-base"
            />
          </div>

          {/* AKUMULASI TOTAL SELAMA 1 RIT */}
          <div className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-4 space-y-3">
            <div className="text-center font-extrabold text-emerald-900 text-sm">
              AKUMULASI TOTAL SELAMA 1 RIT ({idPerjalanan})
            </div>

            <div>
              <div className="text-xs font-extrabold text-emerald-800 mb-1.5">
                Rincian Pnp Tunai (Tersimpan: {ringkasRitTersimpan.totalTunai})
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {KATEGORI_LIST.map((k) => (
                  <div
                    key={`t-${k.key}`}
                    className="bg-white border border-emerald-200 rounded-lg px-2.5 py-1.5 flex justify-between items-center text-xs font-bold"
                  >
                    <span>{k.label}</span>
                    <span className="font-mono-num font-extrabold">
                      {ringkasRitTersimpan.tunai[k.key]}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-extrabold text-emerald-800 mb-1.5">
                Rincian Pnp Non-Tunai (Tersimpan: {ringkasRitTersimpan.totalNonTunai})
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {KATEGORI_LIST.map((k) => (
                  <div
                    key={`nt-${k.key}`}
                    className="bg-white border border-emerald-200 rounded-lg px-2.5 py-1.5 flex justify-between items-center text-xs font-bold"
                  >
                    <span>{k.label}</span>
                    <span className="font-mono-num font-extrabold">
                      {ringkasRitTersimpan.nonTunai[k.key]}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-extrabold text-emerald-800 mb-1.5">
                Rincian Pnp Manual (Tersimpan: {ringkasRitTersimpan.totalManual})
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {KATEGORI_LIST.map((k) => (
                  <div
                    key={`m-${k.key}`}
                    className="bg-white border border-emerald-200 rounded-lg px-2.5 py-1.5 flex justify-between items-center text-xs font-bold"
                  >
                    <span>{k.label}</span>
                    <span className="font-mono-num font-extrabold">
                      {ringkasRitTersimpan.manual[k.key]}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-extrabold text-emerald-800 mb-1.5">
                Rincian Pnp PPT (Tersimpan: {ringkasRitTersimpan.totalPPTRit})
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {KATEGORI_LIST.map((k) => (
                  <div
                    key={`p-${k.key}`}
                    className="bg-white border border-emerald-200 rounded-lg px-2.5 py-1.5 flex justify-between items-center text-xs font-bold"
                  >
                    <span>{k.label}</span>
                    <span className="font-mono-num font-extrabold">
                      {ringkasRitTersimpan.ppt[k.key]}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-emerald-200/80 border-2 border-emerald-500 rounded-xl p-2.5 text-center font-extrabold text-emerald-950 text-base">
              Total Rit Tersimpan:{' '}
              <span className="font-mono-num">{ringkasRitTersimpan.totalRit}</span> org · Manual:{' '}
              <span className="font-mono-num">{ringkasRitTersimpan.totalManual}</span> org · Turun:{' '}
              <span className="font-mono-num">{ringkasRitTersimpan.totalTurunRit}</span> org · Transit:{' '}
              <span className="font-mono-num">{ringkasRitTersimpan.totalTransitRit || 0}</span> org · PPT:{' '}
              <span className="font-mono-num">{ringkasRitTersimpan.totalPPTRit || 0}</span> org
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
              {sudahTersimpan ? 'ID_PERJALANAN SUDAH ADA' : 'SIMPAN SEMENTARA (Halte Ini)'}
            </button>

            {/* TEKS KLIK: LIHAT TRANSAKSI SEMENTARA PER HALTE */}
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
                ({transaksiSementaraPerHalte.length} halte sementara)
              </span>
            </div>

            {showSementara && (
              <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 space-y-2.5">
                <div className="flex justify-between items-center">
                  <span className="font-extrabold text-amber-950 text-sm">
                    TRANSAKSI SEMENTARA PER HALTE ({idPerjalanan})
                  </span>
                  <span className="text-xs font-bold text-amber-900">
                    {transaksiSementaraPerHalte.length} halte
                  </span>
                </div>

                {transaksiSementaraPerHalte.length === 0 ? (
                  <p className="text-center text-sm text-amber-800/80 py-3 font-medium">
                    Belum ada transaksi sementara per halte pada rit ini
                  </p>
                ) : (
                  transaksiSementaraPerHalte.map((d) => {
                    const norm = normPramLocal(d);
                    return (
                      <div
                        key={d.idDetail}
                        className="bg-white border border-amber-200 rounded-xl p-3 text-xs space-y-1.5"
                      >
                        <div className="flex justify-between items-start gap-2">
                          <div>
                            <div className="font-extrabold text-sm text-slate-900">
                              {d.namaHalte} ({d.idHalte})
                            </div>
                            <div className="text-slate-500 font-mono-num">
                              {d.noLambung} | {d.rit} · Jam {d.jamTiba || d.waktuKirim}
                              {d.namaPramudi ? ` · Pramudi: ${d.namaPramudi}` : ''}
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

                        <div className="grid grid-cols-2 gap-2 bg-slate-50 rounded-lg p-2 border border-slate-200">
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
                            <div className="font-extrabold text-violet-800 mb-0.5">
                              Non-Tunai ({norm.totalNonTunai} org)
                            </div>
                            <div className="text-[11px] text-slate-700 leading-relaxed">
                              Umum {norm.nonTunai.umum} · Buruh {norm.nonTunai.buruh} · Pelajar{' '}
                              {norm.nonTunai.pelajar} · Lansia {norm.nonTunai.lansia} · Disab{' '}
                              {norm.nonTunai.disabilitas} · Vet {norm.nonTunai.veteran}
                            </div>
                          </div>
                          <div>
                            <div className="font-extrabold text-amber-800 mb-0.5">
                              Manual ({norm.totalManual} org)
                            </div>
                            <div className="text-[11px] text-slate-700 leading-relaxed">
                              Umum {norm.manual.umum} · Buruh {norm.manual.buruh} · Pelajar{' '}
                              {norm.manual.pelajar} · Lansia {norm.manual.lansia} · Disab{' '}
                              {norm.manual.disabilitas} · Vet {norm.manual.veteran}
                            </div>
                          </div>
                          <div>
                            <div className="font-extrabold text-sky-800 mb-0.5">
                              PPT ({norm.totalPPT} org)
                            </div>
                            <div className="text-[11px] text-slate-700 leading-relaxed">
                              Umum {norm.ppt.umum} · Buruh {norm.ppt.buruh} · Pelajar{' '}
                              {norm.ppt.pelajar} · Lansia {norm.ppt.lansia} · Disab{' '}
                              {norm.ppt.disabilitas} · Vet {norm.ppt.veteran}
                            </div>
                          </div>
                        </div>

                        <div className="flex justify-between items-center pt-0.5">
                          <span className="font-bold text-slate-700">
                            Total Naik: <b>{norm.totalHalte}</b> org · Turun:{' '}
                            <b>{d.penumpangTurun}</b> org · Transit:{' '}
                            <b>{d.penumpangTransit || 0}</b> org · PPT:{' '}
                            <b>{norm.totalPPT}</b> org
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

            {errorTotal && (
              <div className="rounded-2xl border-2 border-red-400 bg-red-50 p-4 space-y-2 text-red-900">
                <p className="font-extrabold text-sm">TOTAL TIDAK SAMA</p>
                <p className="text-xs font-extrabold font-mono-num">
                  Total PNP 1 rit: {errorTotal.pnp} | Total Turun 1 rit: {errorTotal.turun} | Selisih: {errorTotal.turun - errorTotal.pnp}
                </p>
                <p className="text-xs font-semibold">
                  Perbaiki data terlebih dahulu: samakan Total Turun dengan Total PNP (termasuk PPT).
                </p>
                <button
                  type="button"
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                  className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-sm cursor-pointer"
                >
                  PERBAIKI DATA
                </button>
              </div>
            )}

            <button
              type="button"
              disabled={sending}
              onClick={() => void handleValidasiKirim()}
              className={`w-full py-4 rounded-2xl text-white font-extrabold text-lg cursor-pointer disabled:opacity-60 ${
                sudahTersimpan
                  ? 'bg-red-700 hover:bg-red-800'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              {sending
                ? 'MENGIRIM KE DATABASE...'
                : sudahTersimpan
                ? 'ID_PERJALANAN SUDAH ADA'
                : `VALIDASI & KIRIM (${unsentCountRit} Draft${subtotalHalte.total > 0 || Number(turunHalte) > 0 || Number(transitHalte) > 0 || subtotalHalte.subPPT > 0 ? ' + Halte Ini' : ''})`}
            </button>

            {/* FITUR BARU: LMB (Lembar Muatan Bus) MENGGANTIKAN LIHAT TRANSAKSI PER RIT */}
            <button
              type="button"
              onClick={() => setShowLmb((v) => !v)}
              className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-base flex items-center justify-center gap-2 cursor-pointer"
            >
              {showLmb ? '▲ Sembunyikan LMB' : '🧾 Lihat LMB (Lembar Muatan Bus)'}
            </button>

            {showLmb && (
              <div className="bg-white border-2 border-slate-300 rounded-2xl p-4 space-y-4 shadow-sm text-slate-800 font-sans">
                {/* Preview Struk Thermal 80mm */}
                <div id="print-lmb-area" className="bg-amber-50/40 border border-slate-300 rounded-xl p-4 font-mono text-xs leading-relaxed space-y-3">
                  <div className="text-center font-bold text-sm tracking-wide border-b border-dashed border-slate-400 pb-2">
                    LEMBAR MUATAN BUS (LMB)<br/>
                    <span className="text-xs font-normal">TEMAN ANTENG</span>
                  </div>

                  <div className="space-y-0.5 text-[11px] border-b border-dashed border-slate-400 pb-2">
                    <div><b>Petugas:</b> {petugasNama}</div>
                    <div><b>No. Lambung:</b> {lb}</div>
                    <div><b>Shift:</b> {shift}</div>
                    <div><b>Terminal Awal:</b> {ritInfo?.terminal || (arahAktif === 'BP' ? 'BUKATEJA' : arahAktif === 'BK' ? 'BULUPITU' : '-')}</div>
                    <div><b>ID_PERJALANAN:</b> {idPerjalanan}</div>
                    <div><b>Koridor:</b> {koridor} | <b>Rit:</b> {rit} | <b>Tanggal:</b> {tanggal}</div>
                    <div><b>Jam Tiba:</b> {jamTiba} | <b>Arah:</b> {arahLabel}</div>
                  </div>

                  {lmbData.jumlahHalte === 0 ? (
                    <div className="text-center text-slate-500 py-3 font-sans text-xs">
                      Belum ada halte bertransaksi di rit ini.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="text-[11px] font-bold border-b border-slate-300 pb-1">RINCIAN HALTE BERTRANSAKSI:</div>
                      {lmbData.list.map((h, idx) => {
                        const hNorm = h.norm;
                        return (
                          <div key={h.idPerjalanan + '-' + h.namaHalte + '-' + idx} className="border-b border-dashed border-slate-300 pb-2.5 space-y-1">
                            <div className="font-bold">
                              {idx + 1}. {h.namaHalte} {h.idHalte ? `(${h.idHalte})` : ''}
                            </div>
                            <table className="w-full text-[11px] border-collapse">
                              <thead>
                                <tr className="border-b border-slate-300 text-left">
                                  <th className="py-0.5 font-normal text-slate-600">Kategori</th>
                                  <th className="py-0.5 text-right font-normal text-slate-600">Tunai</th>
                                  <th className="py-0.5 text-right font-normal text-slate-600">Non-Tunai</th>
                                  <th className="py-0.5 text-right font-normal text-slate-600">Manual</th>
                                  <th className="py-0.5 text-right font-normal text-slate-600">PPT</th>
                                </tr>
                              </thead>
                              <tbody>
                                {KATEGORI_LIST.map((kat) => {
                                  const tVal = hNorm.tunai[kat.key] || 0;
                                  const ntVal = hNorm.nonTunai[kat.key] || 0;
                                  const mVal = hNorm.manual[kat.key] || 0;
                                  const pVal = hNorm.ppt[kat.key] || 0;
                                  return (
                                    <tr key={kat.key}>
                                      <td className="py-0.5">{kat.label}</td>
                                      <td className="py-0.5 text-right font-mono-num">{tVal}</td>
                                      <td className="py-0.5 text-right font-mono-num">{ntVal}</td>
                                      <td className="py-0.5 text-right font-mono-num">{mVal}</td>
                                      <td className="py-0.5 text-right font-mono-num">{pVal}</td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                            <div className="pt-1 text-[11px] space-y-0.5">
                              <div>Subtotal Naik: Tunai <b>{hNorm.totalTunai}</b> · Non-Tunai <b>{hNorm.totalNonTunai}</b> · Manual <b>{hNorm.totalManual}</b> · <b>Total {hNorm.totalHalte} org</b></div>
                              <div className="text-slate-600">Turun: {h.penumpangTurun || 0} · Transit: {h.penumpangTransit || 0} · PPT: {hNorm.totalPPT}</div>
                              {h.keterangan && h.keterangan !== '-' && (
                                <div className="text-slate-600 italic">Ket: {h.keterangan}</div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {lmbData.jumlahHalte > 0 && (
                    <div className="space-y-2 pt-1 border-t border-slate-400">
                      <div className="font-bold text-[11px]">REKAP AKHIR 1 RIT:</div>
                      <table className="w-full text-[11px] border-collapse">
                        <thead>
                          <tr className="border-b border-slate-300 text-left">
                            <th className="py-0.5 font-normal text-slate-600">Kategori</th>
                            <th className="py-0.5 text-right font-normal text-slate-600">Tunai</th>
                            <th className="py-0.5 text-right font-normal text-slate-600">Non-Tunai</th>
                            <th className="py-0.5 text-right font-normal text-slate-600">Manual</th>
                            <th className="py-0.5 text-right font-normal text-slate-600">PPT</th>
                            <th className="py-0.5 text-right font-normal text-slate-600">Total</th>
                          </tr>
                        </thead>
                        <tbody>
                          {KATEGORI_LIST.map((kat) => {
                            const tVal = lmbData.catTotalTunai[kat.key] || 0;
                            const ntVal = lmbData.catTotalNonTunai[kat.key] || 0;
                            const mVal = lmbData.catTotalManual[kat.key] || 0;
                            const pVal = lmbData.catTotalPPT[kat.key] || 0;
                            const totCat = tVal + ntVal + mVal;
                            return (
                              <tr key={kat.key} className="border-b border-slate-100">
                                <td className="py-0.5">{kat.label}</td>
                                <td className="py-0.5 text-right font-mono-num">{tVal}</td>
                                <td className="py-0.5 text-right font-mono-num">{ntVal}</td>
                                <td className="py-0.5 text-right font-mono-num">{mVal}</td>
                                <td className="py-0.5 text-right font-mono-num">{pVal}</td>
                                <td className="py-0.5 text-right font-mono-num font-bold">{totCat}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>

                      <div className="bg-amber-100/60 rounded-lg p-2.5 space-y-1 text-[11px]">
                        <div><b>Total Naik:</b> {lmbData.totalNaik} org</div>
                        <div><b>Total Tunai:</b> {lmbData.totalTunaiGlobal} org</div>
                        <div><b>Total Non-Tunai (E-ticketing):</b> {lmbData.totalNonTunaiGlobal} org</div>
                        <div><b>Total Manual:</b> {lmbData.totalManualGlobal} org</div>
                        <div><b>Total Turun:</b> {lmbData.totalTurun} org</div>
                        <div><b>Total Transit:</b> {lmbData.totalTransit} org</div>
                        <div><b>Total PPT:</b> {lmbData.totalPPT} org</div>
                        <div><b>Jumlah Halte Tercatat:</b> {lmbData.jumlahHalte} halte</div>
                      </div>
                    </div>
                  )}

                  <div className="pt-4 space-y-6 text-center text-[11px] border-t border-dashed border-slate-400">
                    <div className="flex justify-around pt-2">
                      <div className="text-center space-y-10">
                        <div>Pramujasa:</div>
                        <div className="font-bold">............</div>
                      </div>
                    </div>
                    <div className="text-[10px] text-slate-500">
                      Dicetak: {tanggal} {new Date().toLocaleTimeString()}
                    </div>
                  </div>
                </div>

                {/* Tombol Cetak / Print */}
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    disabled={lmbData.jumlahHalte === 0}
                    onClick={() => {
                      if (lmbData.jumlahHalte === 0) return;
                      setShowPrintModal(true);
                    }}
                    className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                  >
                    🖨️ CETAK LMB (Thermal 80mm)
                  </button>
                </div>
              </div>
            )}

            {showPrintModal && (
              <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
                <style>{`
                  @media print {
                    body * { visibility: hidden; }
                    #print-modal-content, #print-modal-content * { visibility: visible; }
                    #print-modal-content { position: absolute; left: 0; top: 0; width: 100%; background: #fff !important; padding: 0 !important; }
                  }
                `}</style>
                <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 max-h-[90vh] flex flex-col">
                  <div className="flex items-center justify-between border-b pb-3">
                    <h3 className="font-extrabold text-base text-slate-900">Preview Struk Thermal 80mm</h3>
                    <button
                      type="button"
                      onClick={() => setShowPrintModal(false)}
                      className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center font-bold text-slate-600 cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                  <div
                    id="print-modal-content"
                    className="flex-1 overflow-y-auto bg-amber-50/40 border border-slate-300 rounded-xl p-4 font-mono text-xs leading-relaxed space-y-3"
                    dangerouslySetInnerHTML={{ __html: document.getElementById('print-lmb-area')?.innerHTML || '' }}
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
                  INPUT HALTE / BUS BERIKUTNYA
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onOpenLostFound}
              className="w-full py-3.5 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white font-extrabold text-base flex items-center justify-center gap-2 cursor-pointer"
            >
              <PackageSearch className="w-5 h-5" /> BARANG TERTINGGAL
            </button>
          </div>

          <div className="pt-2 text-center">
            <button
              type="button"
              onClick={() => setShowRiwayat((v) => !v)}
              className="text-blue-600 font-extrabold underline text-sm cursor-pointer"
            >
              {showRiwayat ? 'Sembunyikan Riwayat Pramujasa' : 'Lihat Riwayat Pramujasa'}
            </button>
            <span className="ml-2 text-xs font-bold text-slate-600">
              ({todayRiwayat.length} data hari ini)
            </span>
          </div>

          {showRiwayat && (
            <div className="bg-slate-50 border-2 border-slate-200 rounded-2xl p-4 space-y-2.5">
              <div className="flex justify-between items-center">
                <span className="font-extrabold text-slate-900">RIWAYAT PRAMUJASA</span>
                <span className="text-xs font-bold text-slate-600">{todayRiwayat.length} data</span>
              </div>
              {todayRiwayat.length === 0 ? (
                <p className="text-center text-sm text-slate-400 py-4">
                  Belum ada data Pramujasa hari ini
                </p>
              ) : (
                todayRiwayat.map((d) => {
                  const norm = normPramLocal(d);
                  return (
                    <div
                      key={d.idDetail}
                      className="bg-white border border-slate-300 rounded-xl p-3 text-sm space-y-1"
                    >
                      <div className="flex justify-between items-center gap-2">
                        <span className="font-extrabold text-slate-900">
                          {d.noLambung} | {d.rit} - {d.namaHalte}
                        </span>
                        <span
                          className={`text-xs font-extrabold ${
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
                      <div className="text-xs font-mono-num text-slate-500">
                        {d.idPerjalanan} · Jam {d.waktuKirim}
                        {d.namaPramudi ? ` · Pramudi: ${d.namaPramudi}` : ''}
                      </div>
                      <div className="text-xs text-slate-700 font-semibold">
                        Tunai: <b>{norm.totalTunai}</b> · Non-Tunai: <b>{norm.totalNonTunai}</b> ·
                        Total Naik: <b>{norm.totalHalte}</b> · Turun: <b>{d.penumpangTurun}</b> · Transit: <b>{d.penumpangTransit || 0}</b> · Manual: <b>{norm.totalManual}</b> · PPT: <b>{norm.totalPPT}</b>
                      </div>
                      {d.status !== 'TERVALIDASI' && (
                        <button
                          type="button"
                          onClick={() => handleHapusDraft(d.idDetail)}
                          className="inline-flex items-center gap-1 text-xs font-bold text-red-600 hover:underline mt-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Hapus Draft Lokal
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
