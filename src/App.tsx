import { useCallback, useEffect, useRef, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { KasirScreen } from './components/KasirScreen';
import { LoginScreen } from './components/LoginScreen';
import { LostFoundScreen } from './components/LostFoundScreen';
import { PpaScreen } from './components/PpaScreen';
import { PptScreen } from './components/PptScreen';
import { PramujasaScreen } from './components/PramujasaScreen';
import { OfflineIndicator } from './components/PwaHelpers';
import { TimerScreen } from './components/TimerScreen';
import {
  DataPramujasaDbItem,
  ManifestRecord,
  MasterHalteItem,
  MasterJadwalMap,
  MasterPetugasItem,
  MasterPosItem,
  MasterPramudiItem,
  MasterPramujasaItem,
  MasterRitMap,
  MasterUrutItem,
  OperasionalMap,
  RoleType,
  ScreenId,
  ToastType,
  UserLoginRecord,
} from './types/anteng';
import {
  fetchDataManifest,
  fetchDataOperasional,
  fetchDataPramujasaDb,
  fetchMasterData,
  fetchMasterHalte,
  fetchMasterKasir,
  fetchMasterNoUrutHarian,
  fetchMasterPetugasPpa,
  fetchMasterPetugasTimer,
  fetchMasterPos,
  fetchMasterPramudi,
  fetchMasterPramujasa,
  fetchUserLoginSheet,
  normalRoleLogin,
  readCachedUserLogin,
  tglHariIni,
} from './utils/anteng';

const ACTIVE_SESSION_KEY = 'anteng_active_session';
const THEME_STORAGE_KEY = 'anteng_theme_mode';

export type ThemeMode = 'night' | 'light';

function readSavedTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'night') return saved;
  } catch {
    // ignore storage errors
  }
  return 'night';
}

interface SavedSession {
  screen: ScreenId;
  asalLost: ScreenId;
  petugasNama: string;
  tanggal: string;
}

function readSavedSession(): SavedSession | null {
  try {
    const raw =
      sessionStorage.getItem(ACTIVE_SESSION_KEY) || localStorage.getItem(ACTIVE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedSession>;
    if (
      parsed &&
      parsed.tanggal === tglHariIni() &&
      parsed.petugasNama &&
      parsed.screen &&
      parsed.screen !== 's1'
    ) {
      return {
        screen: parsed.screen,
        asalLost: parsed.asalLost || 's2',
        petugasNama: parsed.petugasNama,
        tanggal: parsed.tanggal,
      };
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeSavedSession(session: SavedSession | null) {
  try {
    if (!session || session.screen === 's1' || !session.petugasNama) {
      sessionStorage.removeItem(ACTIVE_SESSION_KEY);
      localStorage.removeItem(ACTIVE_SESSION_KEY);
      return;
    }
    const serialized = JSON.stringify(session);
    sessionStorage.setItem(ACTIVE_SESSION_KEY, serialized);
    localStorage.setItem(ACTIVE_SESSION_KEY, serialized);
  } catch {
    // ignore storage errors
  }
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => readSavedTheme());
  const [initialSession] = useState<SavedSession | null>(() => readSavedSession());
  const [screen, setScreen] = useState<ScreenId>(() => initialSession?.screen || 's1');
  const [asalLost, setAsalLost] = useState<ScreenId>(() => initialSession?.asalLost || 's2');
  const [petugasNama, setPetugasNama] = useState(() => initialSession?.petugasNama || '');

  const [users, setUsers] = useState<UserLoginRecord[]>(() => readCachedUserLogin());
  const [usersLoaded, setUsersLoaded] = useState(() => readCachedUserLogin().length > 0);
  const [usersError, setUsersError] = useState<string | null>(null);

  const [masterJadwal, setMasterJadwal] = useState<MasterJadwalMap>({});
  const [masterRit, setMasterRit] = useState<MasterRitMap>({});
  const [masterPramudi, setMasterPramudi] = useState<MasterPramudiItem[]>([]);
  const [masterPramujasa, setMasterPramujasa] = useState<MasterPramujasaItem[]>([]);
  const [masterHalte, setMasterHalte] = useState<MasterHalteItem[]>([]);
  const [masterPos, setMasterPos] = useState<MasterPosItem[]>([]);
  const [masterPetugasTimer, setMasterPetugasTimer] = useState<MasterPetugasItem[]>([]);
  const [masterPetugasPpa, setMasterPetugasPpa] = useState<MasterPetugasItem[]>([]);
  const [masterKasir, setMasterKasir] = useState<MasterPetugasItem[]>([]);
  const [dataOperasional, setDataOperasional] = useState<OperasionalMap>({});
  const [dataManifest, setDataManifest] = useState<ManifestRecord[]>([]);
  const [masterUrutHarian, setMasterUrutHarian] = useState<MasterUrutItem[]>([]);
  const [dataPramujasaDb, setDataPramujasaDb] = useState<Record<string, DataPramujasaDbItem>>({});

  const [globalLoading, setGlobalLoading] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: ToastType } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'night' ? 'light' : 'night'));
  }, []);

  useEffect(() => {
    writeSavedSession(
      screen !== 's1' && petugasNama
        ? { screen, asalLost, petugasNama, tanggal: tglHariIni() }
        : null
    );
  }, [screen, asalLost, petugasNama]);

  const showToast = useCallback((msg: string, type: ToastType = '') => {
    setToast({ msg, type });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3800);
  }, []);

  const loadUsers = useCallback(async (): Promise<UserLoginRecord[]> => {
    try {
      setUsersError(null);
      const list = await fetchUserLoginSheet();
      setUsers(list);
      setUsersLoaded(true);
      return list;
    } catch {
      const cached = readCachedUserLogin();
      if (cached.length === 0) {
        setUsersLoaded(false);
        setUsersError('Koneksi database USER_LOGIN tertunda. Klik MASUK atau Muat ulang.');
      }
      return [];
    }
  }, []);

  const loadMaster = useCallback(async () => {
    const [
      { jadwal, rit },
      pramudiList,
      pramujasaList,
      halteList,
      posList,
      timerList,
      ppaList,
      kasirList,
      operasionalMap,
      manifestList,
      urutList,
      pramDb,
    ] = await Promise.all([
      fetchMasterData(),
      fetchMasterPramudi(),
      fetchMasterPramujasa(),
      fetchMasterHalte(),
      fetchMasterPos(),
      fetchMasterPetugasTimer(),
      fetchMasterPetugasPpa(),
      fetchMasterKasir(),
      fetchDataOperasional(),
      fetchDataManifest(),
      fetchMasterNoUrutHarian(),
      fetchDataPramujasaDb(),
    ]);
    if (Object.keys(jadwal).length > 0) {
      setMasterJadwal(jadwal);
    }
    if (Object.keys(rit).length > 0) {
      setMasterRit(rit);
    }
    if (pramudiList.length > 0) {
      setMasterPramudi(pramudiList);
    }
    if (pramujasaList.length > 0) {
      setMasterPramujasa(pramujasaList);
    }
    if (halteList.length > 0) {
      setMasterHalte(halteList);
    }
    if (posList.length > 0) {
      setMasterPos(posList);
    }
    if (timerList.length > 0) {
      setMasterPetugasTimer(timerList);
    }
    if (ppaList.length > 0) {
      setMasterPetugasPpa(ppaList);
    }
    if (kasirList.length > 0) {
      setMasterKasir(kasirList);
    }
    if (Object.keys(operasionalMap).length > 0) {
      setDataOperasional(operasionalMap);
    }
    if (manifestList.length > 0) {
      setDataManifest(manifestList);
    }
    if (urutList.length > 0) {
      setMasterUrutHarian(urutList);
    }
    if (Object.keys(pramDb || {}).length > 0) {
      setDataPramujasaDb(pramDb);
    }
  }, []);

  const reloadOperasional = useCallback(async (): Promise<OperasionalMap> => {
    const [map, pramDb] = await Promise.all([
      fetchDataOperasional(),
      fetchDataPramujasaDb(),
    ]);
    if (Object.keys(map).length > 0) {
      setDataOperasional(map);
    }
    if (Object.keys(pramDb || {}).length > 0) {
      setDataPramujasaDb(pramDb);
    }
    return map;
  }, []);

  const reloadManifest = useCallback(async (): Promise<ManifestRecord[]> => {
    const list = await fetchDataManifest();
    if (list.length > 0) {
      setDataManifest(list);
    }
    return list;
  }, []);

  useEffect(() => {
    void loadUsers();
    void loadMaster();
  }, [loadUsers, loadMaster]);

  const handleLoginSuccess = (user: UserLoginRecord, roleSelected: RoleType) => {
    const nama = (user.nama || user.username).trim();
    const roleNorm = normalRoleLogin(roleSelected || user.role);
    setPetugasNama(nama);

    if (roleNorm === 'TIMER') {
      setAsalLost('s2');
      setScreen('s2');
      showToast(`Selamat bekerja, ${nama}!`, 'ok');
    } else if (roleNorm === 'PPA') {
      setAsalLost('s4');
      setScreen('s4');
      showToast(`Selamat bekerja, ${nama}!`, 'ok');
    } else if (roleNorm === 'PRAMUJASA') {
      setAsalLost('s5');
      setScreen('s5');
      showToast(`Selamat bekerja, ${nama}!`, 'ok');
    } else if (roleNorm === 'KASIR') {
      setAsalLost('s6');
      setScreen('s6');
      showToast(`Selamat bekerja, ${nama}!`, 'ok');
    } else if (roleNorm === 'PPT') {
      setAsalLost('s7');
      setScreen('s7');
      showToast(`Selamat bekerja, ${nama}!`, 'ok');
    } else {
      showToast(`Role ${roleSelected} belum tersedia di aplikasi.`, 'warn');
    }
  };

  const openLostFound = (from: ScreenId) => {
    setAsalLost(from);
    setScreen('s3');
    window.scrollTo({ top: 0 });
  };

  const backToLogin = () => {
    writeSavedSession(null);
    try {
      sessionStorage.removeItem('anteng_kasir_draft');
      localStorage.removeItem('anteng_kasir_draft');
    } catch {
      // ignore
    }
    setPetugasNama('');
    setScreen('s1');
    window.scrollTo({ top: 0 });
  };

  return (
    <div
      className={`min-h-screen transition-colors duration-200 ${
        theme === 'night' ? 'bg-[#060d18] text-slate-100' : 'bg-slate-100 text-slate-900'
      }`}
    >
      {/* Tombol Switch Night / Light Mode yang selalu mudah dijangkau */}
      <div className="fixed top-3 right-3 z-40">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'night' ? 'Ubah ke Light Mode' : 'Ubah ke Night Mode'}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold border shadow-md backdrop-blur-md transition-all cursor-pointer ${
            theme === 'night'
              ? 'bg-[#0c1829]/90 border-[#2b4c78] text-sky-300 hover:bg-[#11223a]'
              : 'bg-white/95 border-slate-300 text-slate-800 hover:bg-slate-50'
          }`}
        >
          {theme === 'night' ? (
            <>
              <Moon className="w-3.5 h-3.5 text-sky-400" />
              <span>Night Mode</span>
            </>
          ) : (
            <>
              <Sun className="w-3.5 h-3.5 text-amber-500" />
              <span>Light Mode</span>
            </>
          )}
        </button>
      </div>

      {screen === 's1' && (
        <LoginScreen
          users={users}
          usersLoaded={usersLoaded}
          usersError={usersError}
          onReloadUsers={loadUsers}
          onReloadOperasional={reloadOperasional}
          onReloadManifest={reloadManifest}
          onLoginSuccess={handleLoginSuccess}
          showToast={showToast}
          theme={theme}
          onToggleTheme={toggleTheme}
          dataOperasional={dataOperasional}
          dataManifest={dataManifest}
          masterPramudi={masterPramudi}
          masterPramujasa={masterPramujasa}
          masterPetugasTimer={masterPetugasTimer}
          masterPetugasPpa={masterPetugasPpa}
          masterKasir={masterKasir}
        />
      )}

      {screen === 's2' && (
        <TimerScreen
          petugasNama={petugasNama}
          masterJadwal={masterJadwal}
          masterRit={masterRit}
          dataOperasional={dataOperasional}
          dataManifest={dataManifest}
          dataPramujasaDb={dataPramujasaDb}
          masterPramudi={masterPramudi}
          masterPetugasPramujasa={masterPramujasa}
          masterUrutHarian={masterUrutHarian}
          onReloadMaster={loadMaster}
          onBackToLogin={backToLogin}
          onOpenLostFound={() => openLostFound('s2')}
          showToast={showToast}
          setGlobalLoading={setGlobalLoading}
        />
      )}

      {screen === 's3' && (
        <LostFoundScreen
          onBack={() => {
            setScreen(asalLost);
            window.scrollTo({ top: 0 });
          }}
        />
      )}

   {screen === 's4' && (
        <PpaScreen
          petugasNama={petugasNama}
          masterRit={masterRit}
          masterPos={masterPos}
          dataOperasional={dataOperasional}
          dataManifest={dataManifest}
          dataPramujasaDb={dataPramujasaDb}
          masterPramudi={masterPramudi}
          masterPramujasa={masterPramujasa}
          masterUrutHarian={masterUrutHarian}
          onBackToLogin={backToLogin}
          onOpenLostFound={() => openLostFound('s4')}
          showToast={showToast}
          setGlobalLoading={setGlobalLoading}
        />
      )}

      {screen === 's5' && (
        <PramujasaScreen
          petugasNama={petugasNama}
          masterRit={masterRit}
          masterPramudi={masterPramudi}
          masterHalte={masterHalte}
          dataOperasional={dataOperasional}
          onBackToLogin={backToLogin}
          onOpenLostFound={() => openLostFound('s5')}
          showToast={showToast}
          setGlobalLoading={setGlobalLoading}
        />
      )}

      {screen === 's6' && (
        <KasirScreen
          petugasNama={petugasNama}
          dataOperasional={dataOperasional}
          masterPramujasa={masterPramujasa}
          onBackToLogin={backToLogin}
          onOpenLostFound={() => openLostFound('s6')}
          showToast={showToast}
        />
      )}

      {screen === 's7' && (
        <PptScreen
          petugasNama={petugasNama}
          masterRit={masterRit}
          masterPramudi={masterPramudi}
          masterHalte={masterHalte}
          dataOperasional={dataOperasional}
          onBackToLogin={backToLogin}
          onOpenLostFound={() => openLostFound('s7')}
          showToast={showToast}
          setGlobalLoading={setGlobalLoading}
        />
      )}

      {globalLoading && (
        <div
          className={`fixed inset-0 z-50 flex items-center justify-center font-extrabold text-lg ${
            theme === 'night'
              ? 'bg-[#060d18]/90 text-slate-100'
              : 'bg-white/90 text-slate-900'
          }`}
        >
          Mengirim ke Database...
        </div>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-1/2 bottom-5 -translate-x-1/2 max-w-md w-[calc(100%-28px)] z-50 px-4 py-3.5 rounded-2xl text-sm font-bold text-center text-white shadow-xl border ${
            toast.type === 'ok'
              ? 'bg-emerald-900 border-emerald-400'
              : toast.type === 'warn'
              ? 'bg-amber-900 border-amber-400'
              : toast.type === 'err'
              ? 'bg-red-900 border-red-400'
              : 'bg-slate-900 border-slate-700'
          }`}
        >
          {toast.msg}
        </div>
      )}
      <footer
        className={`py-3 text-center text-[11px] font-semibold transition-colors ${
          theme === 'night'
            ? 'text-slate-400 bg-[#060d18]'
            : 'text-slate-500 bg-slate-100'
        }`}
      >
        Dibuat Oleh Ali Setiadi
      </footer>
      <OfflineIndicator />
    </div>
  );
}
