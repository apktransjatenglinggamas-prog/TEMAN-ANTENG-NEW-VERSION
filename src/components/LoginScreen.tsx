import { FormEvent, useState } from 'react';
import { Eye, EyeOff, Moon, RefreshCw, Sun } from 'lucide-react';
import { ThemeMode } from '../App';
import {
  MasterPramudiItem,
  MasterPramujasaItem,
  OperasionalMap,
  OperasionalRecord,
  RoleType,
  ToastType,
  UserLoginRecord,
} from '../types/anteng';
import { jamSekarangHHMM, normalRoleLogin, tglHariIni } from '../utils/anteng';
import { BrandLogo } from './BrandLogo';

interface LoginScreenProps {
  users: UserLoginRecord[];
  usersLoaded: boolean;
  usersError: string | null;
  onReloadUsers: () => Promise<UserLoginRecord[]>;
  onLoginSuccess: (user: UserLoginRecord, role: RoleType) => void;
  showToast: (msg: string, type?: ToastType) => void;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  dataOperasional?: OperasionalMap;
  masterPramudi?: MasterPramudiItem[];
  masterPramujasa?: MasterPramujasaItem[];
}

const ALLOWED_ROLE_CHANGE = ['PRAMUJASA', 'TIMER', 'PPA'] as const;
const LOGIN_INFO_STORAGE_KEY = 'anteng_login_info';

function normText(v: string | undefined | null): string {
  return String(v || '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function toRoleType(roleNorm: string): RoleType {
  if (roleNorm === 'TIMER') return 'Timer';
  if (roleNorm === 'PPA') return 'PPA';
  if (roleNorm === 'PRAMUJASA') return 'Pramujasa';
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

interface PenugasanInfo {
  tanggal: string;
  roleAwal: string;
  ringkasanLabel: string;
  noLambung: string;
  shift: string;
  namaPramudi: string;
  polaOperasional: string;
  posLokasi: string;
  jumlahRitKasir: number;
}

function buildPenugasanInfo(
  user: UserLoginRecord,
  dataOperasional: OperasionalMap,
  masterPramudi: MasterPramudiItem[],
  masterPramujasa: MasterPramujasaItem[]
): PenugasanInfo {
  const today = tglHariIni();
  const todayCompact = today.replace(/-/g, '');
  const roleAwal = normalRoleLogin(user.role);
  const allRows = Object.values(dataOperasional || {});
  const todayRows = allRows.filter((r) =>
    String(r.idPerjalanan || '').toUpperCase().endsWith(todayCompact)
  );
  const refRows = todayRows.length > 0 ? todayRows : allRows;

  const defaultPola =
    refRows.find((r) => r.polaOperasional)?.polaOperasional || 'REGULER';

  const namaNorm = normText(user.nama || user.username);
  const firstWord = namaNorm.split(' ')[0] || '';

  if (roleAwal === 'PRAMUJASA') {
    const matchedPj =
      masterPramujasa.find((p) => normText(p.nama) === namaNorm) ||
      masterPramujasa.find(
        (p) =>
          firstWord.length >= 3 &&
          (normText(p.nama).startsWith(firstWord) || namaNorm.startsWith(normText(p.nama)))
      );

    const pjRows: OperasionalRecord[] = matchedPj
      ? refRows.filter(
          (r) => normText(r.idPramujasa) === normText(matchedPj.id)
        )
      : [];

    const firstRow = pjRows[0];
    const noLambung = firstRow?.idArmada || '-';
    const shift = pjRows.length > 0 ? inferShiftFromRit(pjRows.map((r) => r.rit || '')) : '-';
    const polaOperasional = firstRow?.polaOperasional || defaultPola;
    const pramudiId = firstRow?.idPramudi || '';
    const matchedPr = masterPramudi.find(
      (p) => normText(p.id) === normText(pramudiId)
    );
    const namaPramudi = matchedPr?.nama || pramudiId || '-';

    return {
      tanggal: today,
      roleAwal,
      ringkasanLabel: noLambung !== '-' ? `PRAMUJASA ${noLambung}` : 'PRAMUJASA',
      noLambung,
      shift,
      namaPramudi,
      polaOperasional,
      posLokasi: '-',
      jumlahRitKasir: 0,
    };
  }

  if (roleAwal === 'TIMER') {
    return {
      tanggal: today,
      roleAwal,
      ringkasanLabel: `TIMER - ${defaultPola}`,
      noLambung: '',
      shift: '-',
      namaPramudi: '',
      polaOperasional: defaultPola,
      posLokasi: 'TERMINAL (BP / BK)',
      jumlahRitKasir: 0,
    };
  }

  if (roleAwal === 'PPA') {
    return {
      tanggal: today,
      roleAwal,
      ringkasanLabel: 'PPA',
      noLambung: '',
      shift: '-',
      namaPramudi: '',
      polaOperasional: defaultPola,
      posLokasi: 'POS JOMPO / PURBALINGGA',
      jumlahRitKasir: 0,
    };
  }

  if (roleAwal === 'KASIR') {
    return {
      tanggal: today,
      roleAwal,
      ringkasanLabel: 'ADMIN KASIR',
      noLambung: '',
      shift: '-',
      namaPramudi: '',
      polaOperasional: defaultPola,
      posLokasi: 'KASIR',
      jumlahRitKasir: refRows.length,
    };
  }

  return {
    tanggal: today,
    roleAwal,
    ringkasanLabel: roleAwal || '-',
    noLambung: '',
    shift: '-',
    namaPramudi: '',
    polaOperasional: defaultPola,
    posLokasi: '-',
    jumlahRitKasir: 0,
  };
}

export function LoginScreen({
  users,
  usersLoaded,
  usersError,
  onReloadUsers,
  onLoginSuccess,
  showToast,
  theme = 'night',
  onToggleTheme,
  dataOperasional = {},
  masterPramudi = [],
  masterPramujasa = [],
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
        if (!['TIMER', 'PPA', 'PRAMUJASA', 'KASIR'].includes(roleNorm)) {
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
    setStatusMsg({ text: 'Memverifikasi akun ke Master Login (USER_LOGIN)...', tone: 'info' });
    const freshList = await onReloadUsers();
    setSubmitting(false);

    const daftar = freshList.length > 0 ? freshList : users;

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
        dataOperasional,
        masterPramudi,
        masterPramujasa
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
      showToast('Perubahan role hanya berlaku untuk Pramujasa, Timer, dan PPA.', 'warn');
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
        showToast('Perubahan role hanya berlaku untuk Pramujasa, Timer, dan PPA.', 'warn');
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
                    • <b>Pola Operasional:</b> {penugasanInfo.polaOperasional}
                  </div>
                  <div>
                    • <b>Lokasi / Tanggal:</b> {penugasanInfo.posLokasi} · {penugasanInfo.tanggal}
                  </div>
                </>
              )}
              {penugasanInfo.roleAwal === 'PPA' && (
                <>
                  <div>
                    • <b>Pos Pantau:</b> {penugasanInfo.posLokasi}
                  </div>
                  <div>
                    • <b>Pola Operasional:</b> {penugasanInfo.polaOperasional}
                  </div>
                </>
              )}
              {penugasanInfo.roleAwal === 'KASIR' && (
                <>
                  <div>
                    • <b>Auto-fill Pramujasa:</b> Aktif via ID_PERJALANAN (
                    {penugasanInfo.jumlahRitKasir} rit termuat)
                  </div>
                  <div>
                    • <b>Pola Operasional:</b> {penugasanInfo.polaOperasional}
                  </div>
                </>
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
              <div className="!bg-white border-[1.5px] border-slate-700 rounded-[9px] px-1.5 py-1 text-left">
                <label
                  htmlFor="cf-jam-masuk"
                  className="block text-[10px] font-bold text-black"
                >
                  Jam Masuk
                </label>
                <input
                  id="cf-jam-masuk"
                  type="time"
                  value={jamMasuk}
                  onChange={(e) => setJamMasuk(e.target.value)}
                  style={{ color: '#000000', backgroundColor: '#ffffff', colorScheme: 'light' }}
                  className="w-full border-0 p-0 text-[13px] font-extrabold text-black bg-white focus:outline-none"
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
                    : 'Perubahan role hanya untuk Pramujasa, Timer, dan PPA'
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
