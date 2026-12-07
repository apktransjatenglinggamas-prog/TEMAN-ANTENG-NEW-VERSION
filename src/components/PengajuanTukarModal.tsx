import { useEffect, useState } from 'react';
import {
  ManifestRecord,
  MasterPetugasItem,
  MasterPramudiItem,
  MasterPramujasaItem,
  OperasionalMap,
  ToastType,
  UserLoginRecord,
} from '../types/anteng';
import {
  getLabelPihakRole,
  jamSekarangHHMM,
  kirimPerubahanRoleServer,
  KOLOM_PANEL_PIHAK_1,
  KOLOM_PANEL_PIHAK_2,
  normalRoleLogin,
  PerubahanRolePayload,
  readCachedUserLogin,
  tglHariIni,
} from '../utils/anteng';

interface PengajuanTukarModalProps {
  isOpen: boolean;
  onClose: () => void;
  petugasNama: string;
  currentRole?: string;
  showToast: (msg: string, type?: ToastType) => void;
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

function combineShiftLabels(hasS1: boolean, hasS2: boolean): string {
  if (hasS1 && hasS2) return 'SHIFT 1 & 2';
  if (hasS1) return 'SHIFT 1';
  if (hasS2) return 'SHIFT 2';
  return '-';
}

interface StoredLoginInfo {
  username?: string;
  nama?: string;
  roleAwal?: string;
  roleAktif?: string;
  shiftAwal?: string;
  shiftAktif?: string;
  jamMasuk?: string;
  tanggal?: string;
  catatan?: string;
  formTukar?: Record<string, string> | null;
}

export function PengajuanTukarModal({
  isOpen,
  onClose,
  petugasNama,
  currentRole,
  showToast,
  dataManifest = [],
  masterPramudi = [],
  masterPramujasa = [],
}: PengajuanTukarModalProps) {
  const [user, setUser] = useState<UserLoginRecord | null>(null);
  const [fotoError, setFotoError] = useState(false);
  // Default open for Perubahan Role since user opened "PENGAJUAN TUKAR"
  const [overrideOpen, setOverrideOpen] = useState(true);
  const [jamMasuk, setJamMasuk] = useState(jamSekarangHHMM());

  // Form Tukar states
  const [roleAwal, setRoleAwal] = useState('PRAMUJASA');
  const [roleBaru, setRoleBaru] = useState('PRAMUJASA');
  const [shiftAwal, setShiftAwal] = useState('SHIFT 1');
  const [shiftBaru, setShiftBaru] = useState('');
  const [lambungPihak1, setLambungPihak1] = useState('');
  const [tanggalPihak1, setTanggalPihak1] = useState(tglHariIni());

  const [namaPihak2, setNamaPihak2] = useState('');
  const [rolePihak2, setRolePihak2] = useState('PRAMUJASA');
  const [shiftPihak2, setShiftPihak2] = useState('');
  const [lambungPihak2, setLambungPihak2] = useState('');
  const [tanggalPihak2, setTanggalPihak2] = useState(tglHariIni());
  const [jamPihak2, setJamPihak2] = useState('');

  const [alasanPergantianRole, setAlasanPergantianRole] = useState('Tukar Shift');
  const [alasanPerubahan, setAlasanPerubahan] = useState('');
  const [menyimpanTukerRole, setMenyimpanTukerRole] = useState(false);
  const [tukerRoleTersimpan, setTukerRoleTersimpan] = useState(false);

  // Penugasan details summary
  const [penugasanSummary, setPenugasanSummary] = useState({
    ringkasanLabel: 'PRAMUJASA',
    noLambung: '-',
    shift: 'SHIFT 1',
    namaPramudi: '-',
    polaOperasional: 'REGULER',
    posLokasi: '-',
    tanggal: tglHariIni(),
    jadwalTerdeteksi: true,
  });

  useEffect(() => {
    if (!isOpen) return;

    let stored: StoredLoginInfo | null = null;
    try {
      const raw = localStorage.getItem(LOGIN_INFO_STORAGE_KEY);
      if (raw) stored = JSON.parse(raw);
    } catch {
      // ignore
    }

    const cachedUsers = readCachedUserLogin();
    const query = normText(petugasNama || stored?.nama || stored?.username || '');
    const matchedUser =
      cachedUsers.find((u) => {
        const uNama = normText(u.nama || '');
        const uUser = normText(u.username || '');
        return uNama === query || uUser === query;
      }) ||
      ({
        username: stored?.username || petugasNama,
        nama: stored?.nama || petugasNama,
        role: currentRole || stored?.roleAktif || stored?.roleAwal || 'PRAMUJASA',
      } as UserLoginRecord);

    setUser(matchedUser);
    setFotoError(false);
    setOverrideOpen(true); // Default open per user request

    const initialRole = normalRoleLogin(
      stored?.roleAwal || currentRole || matchedUser.role || 'PRAMUJASA'
    );
    setRoleAwal(initialRole);
    setRoleBaru(initialRole);
    setRolePihak2(initialRole);

    const today = stored?.tanggal || tglHariIni();
    setTanggalPihak1(today);
    setTanggalPihak2(today);

    if (stored?.jamMasuk) {
      setJamMasuk(stored.jamMasuk);
    } else {
      setJamMasuk(jamSekarangHHMM());
    }

    const sAwal = stored?.shiftAwal || 'SHIFT 1';
    setShiftAwal(sAwal);

    let summary = {
      ringkasanLabel: `${initialRole} - AKTIF`,
      noLambung: '-',
      shift: sAwal,
      namaPramudi: '-',
      polaOperasional: 'REGULER',
      posLokasi: '-',
      tanggal: today,
      jadwalTerdeteksi: true,
    };

    if (initialRole === 'PRAMUJASA') {
      const userNorm = normText(matchedUser.nama || matchedUser.username);
      const matchedPj = masterPramujasa.find(
        (p) => normText(p.id) === userNorm || normText(p.nama) === userNorm
      );
      const pjKeyNorm = matchedPj ? normText(matchedPj.id) : userNorm;

      const s1Rows = dataManifest.filter((m) => normText(m.idPramujasaShift1) === pjKeyNorm);
      const s2Rows = dataManifest.filter((m) => normText(m.idPramujasaShift2) === pjKeyNorm);
      const allRows = [...s1Rows, ...s2Rows];

      if (allRows.length > 0) {
        const busList = Array.from(new Set(allRows.map((m) => m.idArmada).filter(Boolean)));
        const noLambung = busList.join(' / ') || '-';
        const shift = combineShiftLabels(s1Rows.length > 0, s2Rows.length > 0);
        const pola = allRows[0]?.polaOperasional || 'REGULER';
        const pramudiNames = Array.from(
          new Set(
            allRows
              .map((m) => {
                const pid = m.idPramudi || '';
                const pr = masterPramudi.find((p) => normText(p.id) === normText(pid));
                return pr?.nama || pid;
              })
              .filter(Boolean)
          )
        );
        summary = {
          ringkasanLabel: noLambung !== '-' ? `PRAMUJASA ${noLambung}` : 'PRAMUJASA',
          noLambung,
          shift,
          namaPramudi: pramudiNames.join(' / ') || '-',
          polaOperasional: pola,
          posLokasi: '-',
          tanggal: today,
          jadwalTerdeteksi: true,
        };
        setLambungPihak1(noLambung !== '-' ? busList[0] || '' : '');
        setShiftAwal(shift);
      } else {
        summary = {
          ringkasanLabel: 'PRAMUJASA',
          noLambung: '-',
          shift: sAwal,
          namaPramudi: '-',
          polaOperasional: 'REGULER',
          posLokasi: '-',
          tanggal: today,
          jadwalTerdeteksi: false,
        };
      }
    } else if (initialRole === 'TIMER') {
      summary = {
        ringkasanLabel: 'TIMER - TERMINAL',
        noLambung: '',
        shift: sAwal,
        namaPramudi: '',
        polaOperasional: 'REGULER',
        posLokasi: 'TERMINAL BULUPITU / BUKATEJA',
        tanggal: today,
        jadwalTerdeteksi: true,
      };
    } else if (initialRole === 'PPA') {
      summary = {
        ringkasanLabel: 'PPA - POS PANTAU',
        noLambung: '',
        shift: sAwal,
        namaPramudi: '',
        polaOperasional: 'REGULER',
        posLokasi: 'POS PANTAU',
        tanggal: today,
        jadwalTerdeteksi: true,
      };
    } else if (initialRole === 'KASIR') {
      summary = {
        ringkasanLabel: 'KASIR - TERMINAL',
        noLambung: '',
        shift: sAwal,
        namaPramudi: '',
        polaOperasional: 'REGULER',
        posLokasi: 'TERMINAL BULUPITU / BUKATEJA',
        tanggal: today,
        jadwalTerdeteksi: true,
      };
    } else if (initialRole === 'PPT') {
      summary = {
        ringkasanLabel: 'PPT (PENJUAL TIKET HALTE)',
        noLambung: '',
        shift: sAwal,
        namaPramudi: '',
        polaOperasional: 'REGULER',
        posLokasi: 'HALTE (NON-ARMADA)',
        tanggal: today,
        jadwalTerdeteksi: true,
      };
    }

    setPenugasanSummary(summary);
  }, [isOpen, petugasNama, currentRole, dataManifest, masterPramudi, masterPramujasa]);

  if (!isOpen) return null;

  const handleTogglePerubahanRole = () => {
    const isAllowed = (ALLOWED_ROLE_CHANGE as readonly string[]).includes(roleAwal as typeof ALLOWED_ROLE_CHANGE[number]);
    if (!isAllowed) {
      showToast('Perubahan role hanya berlaku untuk Pramujasa, Timer, PPA, dan PPT.', 'warn');
      return;
    }
    setOverrideOpen((prev) => !prev);
  };

  const buildPayload = (alasanText: string): PerubahanRolePayload => {
    const namaP1 = user?.nama || user?.username || petugasNama;
    const shiftFinalBaru = shiftBaru || shiftAwal;
    return {
      action: 'saveDataTukerRole',
      sheet: 'DATA_TUKER_ROLE',
      tanggalPengajuan: penugasanSummary.tanggal,
      pihak1: {
        pihak: 'PIHAK_1',
        labelPihak: getLabelPihakRole('PIHAK_1'),
        nama: namaP1,
        username: user?.username || namaP1,
        role: roleAwal,
        shift: shiftAwal,
        lambung: lambungPihak1.trim(),
        tanggal: tanggalPihak1 || penugasanSummary.tanggal,
        jam: jamMasuk,
      },
      pihak2: {
        pihak: 'PIHAK_2',
        labelPihak: getLabelPihakRole('PIHAK_2'),
        nama: namaPihak2.trim(),
        username: namaPihak2.trim(),
        role: rolePihak2 || roleBaru,
        shift: shiftPihak2 || shiftFinalBaru,
        lambung: lambungPihak2.trim(),
        tanggal: tanggalPihak2 || penugasanSummary.tanggal,
        jam: jamPihak2.trim(),
      },
      nama: namaP1,
      username: user?.username || namaP1,
      roleAwal,
      roleBaru,
      shiftAwal,
      shiftBaru: shiftFinalBaru,
      lambung: lambungPihak1.trim() || lambungPihak2.trim(),
      jenisPenukaran: alasanPergantianRole,
      alasan: alasanText,
      jamMasuk,
      statusPersetujuan: 'DIAJUKAN',
    };
  };

  const handleSimpanTukerRole = async () => {
    const alasanText = alasanPerubahan.trim();
    if (!alasanText) {
      showToast('Silakan isi Alasan Perubahan terlebih dahulu.', 'warn');
      return;
    }
    const payload = buildPayload(alasanText);

    setMenyimpanTukerRole(true);
    const res = await kirimPerubahanRoleServer(payload);
    setMenyimpanTukerRole(false);

    if (res.ok) {
      setTukerRoleTersimpan(true);
      showToast('Data tukar role berhasil dikirim ke DATA_TUKER_ROLE.', 'ok');
    } else {
      showToast(res.error || 'Gagal mengirim data ke DATA_TUKER_ROLE.', 'err');
    }
  };

  const handleLanjutkan = () => {
    if (!jamMasuk) {
      showToast('Jangan lupa isi Jam Masuk terlebih dahulu.', 'warn');
      return;
    }

    try {
      const raw = localStorage.getItem(LOGIN_INFO_STORAGE_KEY);
      const existing = raw ? JSON.parse(raw) : {};
      const updated = {
        ...existing,
        jamMasuk,
        roleAktif: overrideOpen ? roleBaru : existing.roleAktif || roleAwal,
        shiftAktif: overrideOpen && shiftBaru ? shiftBaru : existing.shiftAktif || shiftAwal,
      };
      localStorage.setItem(LOGIN_INFO_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }

    showToast('Konfirmasi penugasan disimpan.', 'ok');
    onClose();
  };

  const canChangeRole = (ALLOWED_ROLE_CHANGE as readonly string[]).includes(roleAwal as typeof ALLOWED_ROLE_CHANGE[number]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
    >
      <div
        className="w-full max-w-[370px] rounded-[22px] border-2 border-red-600 bg-gradient-to-b from-[#fff59d] via-[#ffee58] to-[#9ccc65] px-4 py-5 text-center shadow-2xl text-black max-h-[92vh] overflow-y-auto [color-scheme:light] [&_*]:!text-black"
        style={{ colorScheme: 'light', color: '#000000' }}
      >
        <h3 className="m-0 mb-2.5 text-xl font-extrabold text-black">Selamat Datang,</h3>

        {user?.foto && !fotoError && (
          <img
            src={user.foto}
            alt="Foto Petugas"
            referrerPolicy="no-referrer"
            onError={() => setFotoError(true)}
            className="w-[92px] h-[112px] mx-auto object-cover rounded-lg border-2 border-white bg-orange-600 shadow-md"
          />
        )}

        <div className="mt-2 mb-1.5 text-base font-extrabold uppercase text-black">
          {user?.nama || user?.username || petugasNama},
        </div>

        <div className="text-[13.5px] leading-snug mb-2 text-black">
          Role anda hari ini
          <strong className="block text-[16px] font-black mt-0.5 text-black">
            {penugasanSummary.ringkasanLabel}
          </strong>
        </div>

        <div className="!bg-white rounded-xl px-3 py-2 text-xs leading-relaxed mb-2.5 text-left text-black font-semibold">
          {roleAwal === 'PRAMUJASA' && (
            <>
              <div>
                • <b>No. Lambung:</b> {penugasanSummary.noLambung} ({penugasanSummary.shift})
              </div>
              <div>
                • <b>Pramudi Bertugas:</b> {penugasanSummary.namaPramudi}
              </div>
              <div>
                • <b>Pola Operasional:</b> {penugasanSummary.polaOperasional}
              </div>
            </>
          )}
          {roleAwal === 'TIMER' && (
            <>
              <div>
                • <b>Terminal / Shift:</b> {penugasanSummary.posLokasi} ({penugasanSummary.shift})
              </div>
              <div>
                • <b>Pola Operasional:</b> {penugasanSummary.polaOperasional}
              </div>
              <div>
                • <b>Tanggal:</b> {penugasanSummary.tanggal}
              </div>
            </>
          )}
          {roleAwal === 'PPA' && (
            <>
              <div>
                • <b>Pos Pantau:</b> {penugasanSummary.posLokasi} ({penugasanSummary.shift})
              </div>
              <div>
                • <b>Pola Operasional:</b> {penugasanSummary.polaOperasional}
              </div>
            </>
          )}
          {roleAwal === 'KASIR' && (
            <>
              <div>
                • <b>Terminal / Shift:</b> {penugasanSummary.posLokasi} ({penugasanSummary.shift})
              </div>
              <div>
                • <b>Pola Operasional:</b> {penugasanSummary.polaOperasional}
              </div>
            </>
          )}
          {roleAwal === 'PPT' && (
            <>
              <div>
                • <b>Penugasan Halte:</b> {penugasanSummary.posLokasi} ({penugasanSummary.shift})
              </div>
              <div>
                • <b>Tugas:</b> Penjualan Tiket di Halte (Non-Armada)
              </div>
              <div>
                • <b>Pola Operasional:</b> {penugasanSummary.polaOperasional}
              </div>
              <div>
                • <b>Tanggal:</b> {penugasanSummary.tanggal}
              </div>
            </>
          )}
          {!penugasanSummary.jadwalTerdeteksi && (
            <div className="mt-1 text-[11px] font-bold">
              • <b>Info DATA_MANIFEST:</b> Belum ada jadwal tugas pada tanggal{' '}
              {penugasanSummary.tanggal}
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
          <div className="!bg-white border border-black rounded-xl p-2.5 mb-3 text-left space-y-2.5 text-black">
            {/* PANEL PIHAK 1 */}
            <div className="rounded-lg border border-sky-700 bg-sky-50/70 p-2 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="inline-block rounded bg-sky-700 px-2 py-0.5 text-[10px] font-black uppercase !text-white">
                  {getLabelPihakRole('PIHAK_1')}
                </span>
                <span className="text-[10.5px] font-bold text-black">Data Pihak 1</span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {KOLOM_PANEL_PIHAK_1.map((kol) => {
                  const isReadOnly =
                    kol.field === 'nama' || kol.field === 'role' || kol.field === 'shift';
                  const val =
                    kol.field === 'nama'
                      ? user?.nama || user?.username || petugasNama
                      : kol.field === 'role'
                      ? roleAwal
                      : kol.field === 'shift'
                      ? shiftAwal
                      : kol.field === 'lambung'
                      ? lambungPihak1
                      : kol.field === 'tanggal'
                      ? tanggalPihak1 || penugasanSummary.tanggal
                      : jamMasuk;

                  return (
                    <div key={kol.key} className={kol.field === 'nama' ? 'col-span-2' : ''}>
                      <label className="block text-[10.5px] font-bold mb-0.5 text-black">
                        {kol.label}
                      </label>
                      <input
                        type={kol.field === 'tanggal' ? 'date' : 'text'}
                        readOnly={isReadOnly}
                        placeholder={kol.placeholder}
                        value={val}
                        onChange={(e) => {
                          if (kol.field === 'lambung') setLambungPihak1(e.target.value);
                          if (kol.field === 'tanggal') setTanggalPihak1(e.target.value);
                          if (kol.field === 'jam') setJamMasuk(e.target.value);
                          setTukerRoleTersimpan(false);
                        }}
                        className={`w-full px-2 py-1 rounded-lg border border-slate-500 text-xs font-semibold text-black ${
                          isReadOnly ? '!bg-slate-100' : '!bg-white'
                        }`}
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* PANEL PIHAK 2 */}
            <div className="rounded-lg border border-amber-700 bg-amber-50/80 p-2 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="inline-block rounded bg-amber-700 px-2 py-0.5 text-[10px] font-black uppercase !text-white">
                  {getLabelPihakRole('PIHAK_2')}
                </span>
                <span className="text-[10.5px] font-bold text-black">Data Pihak 2</span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {KOLOM_PANEL_PIHAK_2.map((kol) => {
                  const val =
                    kol.field === 'nama'
                      ? namaPihak2
                      : kol.field === 'role'
                      ? rolePihak2
                      : kol.field === 'shift'
                      ? shiftPihak2
                      : kol.field === 'lambung'
                      ? lambungPihak2
                      : kol.field === 'tanggal'
                      ? tanggalPihak2
                      : jamPihak2;

                  return (
                    <div key={kol.key} className={kol.field === 'nama' ? 'col-span-2' : ''}>
                      <label className="block text-[10.5px] font-bold mb-0.5 text-black">
                        {kol.label}
                      </label>
                      {kol.field === 'role' ? (
                        <select
                          value={roleBaru}
                          onChange={(e) => {
                            setRoleBaru(e.target.value);
                            setRolePihak2(e.target.value);
                            setTukerRoleTersimpan(false);
                          }}
                          className="w-full px-2 py-1 rounded-lg border border-slate-500 text-xs font-bold !bg-white text-black"
                        >
                          {ALLOWED_ROLE_CHANGE.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      ) : kol.field === 'shift' ? (
                        <select
                          value={shiftBaru}
                          onChange={(e) => {
                            setShiftBaru(e.target.value);
                            setShiftPihak2(e.target.value);
                            setTukerRoleTersimpan(false);
                          }}
                          className="w-full px-2 py-1 rounded-lg border border-slate-500 text-xs font-semibold !bg-white text-black"
                        >
                          <option value="">Sama (Tidak Berubah)</option>
                          <option value="SHIFT 1">SHIFT 1</option>
                          <option value="SHIFT 2">SHIFT 2</option>
                        </select>
                      ) : (
                        <input
                          type={kol.field === 'tanggal' ? 'date' : 'text'}
                          placeholder={kol.placeholder}
                          value={val}
                          onChange={(e) => {
                            if (kol.field === 'nama') setNamaPihak2(e.target.value);
                            if (kol.field === 'lambung') setLambungPihak2(e.target.value);
                            if (kol.field === 'tanggal') setTanggalPihak2(e.target.value);
                            if (kol.field === 'jam') setJamPihak2(e.target.value);
                            setTukerRoleTersimpan(false);
                          }}
                          className="w-full px-2 py-1 rounded-lg border border-slate-500 text-xs font-semibold !bg-white text-black"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* JENIS & ALASAN PERUBAHAN */}
            <div className="space-y-2">
              <div>
                <label className="block text-[11px] font-bold mb-0.5 text-black">
                  Alasan Pergantian Role
                </label>
                <select
                  value={alasanPergantianRole}
                  onChange={(e) => {
                    setAlasanPergantianRole(e.target.value);
                    setTukerRoleTersimpan(false);
                  }}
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
                  onChange={(e) => {
                    setAlasanPerubahan(e.target.value);
                    setTukerRoleTersimpan(false);
                  }}
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-500 text-xs font-semibold !bg-white text-black"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={menyimpanTukerRole}
              onClick={() => void handleSimpanTukerRole()}
              className="w-full py-2 px-3 rounded-lg border border-black !bg-emerald-600 hover:!bg-emerald-700 disabled:opacity-60 text-xs font-extrabold uppercase !text-white cursor-pointer"
            >
              {menyimpanTukerRole
                ? 'MENGIRIM KE DATA_TUKER_ROLE...'
                : tukerRoleTersimpan
                ? 'Tersimpan ke DATA_TUKER_ROLE (Kirim Ulang)'
                : 'Simpan ke DATA_TUKER_ROLE'}
            </button>
          </div>
        )}

        <div className="grid grid-cols-[1.05fr_0.95fr_1fr] gap-1.5 items-stretch">
          <div
            style={{ backgroundColor: '#ffffff', color: '#000000', colorScheme: 'light' }}
            className="!bg-white border-[1.5px] border-slate-700 rounded-[9px] px-1.5 py-1 text-left"
          >
            <label
              htmlFor="pt-jam-masuk"
              style={{ color: '#000000' }}
              className="block text-[10px] font-bold !text-black"
            >
              Jam Masuk
            </label>
            <input
              id="pt-jam-masuk"
              type="time"
              value={jamMasuk}
              onChange={(e) => setJamMasuk(e.target.value)}
              style={{ color: '#000000', backgroundColor: '#ffffff', colorScheme: 'light' }}
              className="w-full border-0 p-0 text-[13px] font-extrabold !text-black !bg-white focus:outline-none"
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
            className="!bg-white hover:!bg-white disabled:opacity-50 disabled:cursor-not-allowed border-[1.5px] border-slate-700 rounded-[9px] px-1.5 py-1.5 text-[11.5px] font-extrabold text-black cursor-pointer leading-tight"
          >
            Perubahan Role
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-3 text-[11px] font-extrabold text-black underline underline-offset-2 cursor-pointer"
        >
          Tutup / Batal
        </button>
      </div>
    </div>
  );
}
