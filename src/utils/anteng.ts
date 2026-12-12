import {
  DataPramujasaDbItem,
  KategoriCounts,
  KategoriKey,
  LostItemDisplay,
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
  OperasionalRecord,
  PramujasaRecord,
  UserLoginRecord,
} from '../types/anteng';

export const API_TIMER =
  'https://script.google.com/macros/s/AKfycbzfadbpi4g7UG7vvAE88KEcLqKY5jYs0wegfzEOf6XY88ygsEl_6TEIQZu-U_uSeFqKkg/exec';
export const API_PPA =
  'https://script.google.com/macros/s/AKfycbzTTc-3AyrZqp6wlEeZ03P61po1oVP8l0eC8fEWw-O9V_oOrP1bRVK7pxwZqLwySlX0/exec';
export const API_PRAMUJASA =
  'https://script.google.com/macros/s/AKfycbxv1xVI_P8jHa5Kq1IlXm0KhjsB-K1Zb46WmLV03cJ3aHwYzb_OgM5UY7YCjjDzAIf5Vg/exec';
export const API_KASIR =
  'https://script.google.com/macros/s/AKfycbyAAF8BnF8aJRg-59JozUbaY-uklQDADoHWMYv_D985O2PVvivwM_d4qKPP-rfw4zMLSA/exec';
export const API_PPT =
  'https://script.google.com/macros/s/AKfycby2oYiMrwoPufuZS9gqgdWcOBYs-9izqvi9dVMciSlHnU9hrEgJqzbgTTrLhlbBl5p5/exec';
export const API_ABSENSI =
  'https://script.google.com/macros/s/AKfycbwIwXIr8aDkLZdhwixzH_1HicmZAgOjZTVh3rTPHdbpgwYFRUm2T-uUbgJoTHu3WM5I/exec';
export const API_TUKER_ROLE =
  (typeof import.meta !== 'undefined' &&
    (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_TUKER_ROLE) ||
  'https://script.google.com/macros/s/AKfycbwcA4Nwh2Gy1LRvK9Pk1njg_aykjJ3oDFKOKd65oA3xKrG0ZFw6jP_qtgTzwpbOySM2_w/exec';

export interface AbsensiPayload {
  action: 'saveAbsensi';
  tanggal: string;
  nama: string;
  username: string;
  role: string;
  shift?: string;
  jamMasuk?: string;
  jamPulang?: string;
  status: string;
  catatan?: string;
}

export type PihakPerubahanRole = 'PIHAK_1' | 'PIHAK_2';

export interface PihakRoleInfo {
  pihak: PihakPerubahanRole;
  labelPihak: string;
  nama: string;
  username: string;
  role: string;
  shift?: string;
  lambung?: string;
  tanggal?: string;
  jam?: string;
}

export interface KolomPanelPihak {
  key: string;
  label: string;
  pihak: PihakPerubahanRole;
  field: keyof PihakRoleInfo;
  placeholder?: string;
}

export interface PerubahanRolePayload {
  action: 'savePerubahanRole' | 'saveDataTukerRole';
  sheet?: 'DATA_TUKER_ROLE';
  tanggalPengajuan: string;
  pihak1?: PihakRoleInfo;
  pihak2?: PihakRoleInfo;
  nama: string;
  username: string;
  roleAwal: string;
  roleBaru: string;
  shiftAwal?: string;
  shiftBaru?: string;
  lambung?: string;
  jenisPenukaran?: string;
  alasan?: string;
  jamMasuk?: string;
  statusPersetujuan?: string;
}

export function getLabelPihakRole(pihak: PihakPerubahanRole): string {
  return pihak === 'PIHAK_1' ? 'Pihak 1 (Pengaju)' : 'Pihak 2 (Pasangan Tukar)';
}

export const KOLOM_PANEL_PIHAK_1: KolomPanelPihak[] = [
  { key: 'p1_nama', label: 'Nama Pihak 1', pihak: 'PIHAK_1', field: 'nama', placeholder: 'Nama Pihak 1' },
  { key: 'p1_role', label: 'Role / Jabatan Asal', pihak: 'PIHAK_1', field: 'role', placeholder: 'Role Pihak 1' },
  { key: 'p1_shift', label: 'Shift Asal', pihak: 'PIHAK_1', field: 'shift', placeholder: 'SHIFT 1 / SHIFT 2' },
  { key: 'p1_lambung', label: 'Lambung Asal', pihak: 'PIHAK_1', field: 'lambung', placeholder: 'LB01' },
  { key: 'p1_tanggal', label: 'Tanggal Asal', pihak: 'PIHAK_1', field: 'tanggal', placeholder: 'YYYY-MM-DD' },
  { key: 'p1_jam', label: 'Jam Masuk', pihak: 'PIHAK_1', field: 'jam', placeholder: 'HH:MM' },
];

export const KOLOM_PANEL_PIHAK_2: KolomPanelPihak[] = [
  { key: 'p2_nama', label: 'Nama Pihak 2', pihak: 'PIHAK_2', field: 'nama', placeholder: 'Nama Pihak 2' },
  { key: 'p2_role', label: 'Role / Jabatan Pengganti', pihak: 'PIHAK_2', field: 'role', placeholder: 'Role Pihak 2' },
  { key: 'p2_shift', label: 'Shift Pengganti', pihak: 'PIHAK_2', field: 'shift', placeholder: 'SHIFT 1 / SHIFT 2' },
  { key: 'p2_lambung', label: 'Lambung Pengganti', pihak: 'PIHAK_2', field: 'lambung', placeholder: 'LB02' },
  { key: 'p2_tanggal', label: 'Tanggal Pengganti', pihak: 'PIHAK_2', field: 'tanggal', placeholder: 'YYYY-MM-DD' },
  { key: 'p2_jam', label: 'Jam Pengganti', pihak: 'PIHAK_2', field: 'jam', placeholder: 'HH:MM' },
];

export function normalisasiPayloadPerubahanRole(
  raw: Partial<PerubahanRolePayload>
): PerubahanRolePayload {
  const tanggalPengajuan = raw.tanggalPengajuan || tglHariIni();
  const pihak1: PihakRoleInfo = {
    pihak: 'PIHAK_1',
    labelPihak: raw.pihak1?.labelPihak || getLabelPihakRole('PIHAK_1'),
    nama: raw.pihak1?.nama || raw.nama || '',
    username: raw.pihak1?.username || raw.username || raw.nama || '',
    role: raw.pihak1?.role || raw.roleAwal || '',
    shift: raw.pihak1?.shift ?? raw.shiftAwal ?? '',
    lambung: raw.pihak1?.lambung ?? raw.lambung ?? '',
    tanggal: raw.pihak1?.tanggal || tanggalPengajuan,
    jam: raw.pihak1?.jam ?? raw.jamMasuk ?? '',
  };

  const pihak2: PihakRoleInfo = {
    pihak: 'PIHAK_2',
    labelPihak: raw.pihak2?.labelPihak || getLabelPihakRole('PIHAK_2'),
    nama: raw.pihak2?.nama || '',
    username: raw.pihak2?.username || raw.pihak2?.nama || '',
    role: raw.pihak2?.role || raw.roleBaru || '',
    shift: raw.pihak2?.shift ?? raw.shiftBaru ?? '',
    lambung: raw.pihak2?.lambung ?? '',
    tanggal: raw.pihak2?.tanggal || tanggalPengajuan,
    jam: raw.pihak2?.jam ?? '',
  };

  return {
    action: raw.action || 'saveDataTukerRole',
    sheet: raw.sheet || 'DATA_TUKER_ROLE',
    tanggalPengajuan,
    pihak1,
    pihak2,
    nama: pihak1.nama,
    username: pihak1.username,
    roleAwal: pihak1.role,
    roleBaru: pihak2.role,
    shiftAwal: pihak1.shift,
    shiftBaru: pihak2.shift,
    lambung: pihak1.lambung || pihak2.lambung,
    jenisPenukaran: raw.jenisPenukaran,
    alasan: raw.alasan,
    jamMasuk: pihak1.jam,
    statusPersetujuan: raw.statusPersetujuan || 'DIAJUKAN',
  };
}

export async function kirimAbsensiServer(payload: AbsensiPayload): Promise<AppsScriptPostResult> {
  if (!API_ABSENSI) {
    return { ok: true };
  }
  return await postAppsScriptJson(API_ABSENSI, payload, 20000);
}

export async function kirimPerubahanRoleServer(
  payload: PerubahanRolePayload
): Promise<AppsScriptPostResult> {
  const normalized = normalisasiPayloadPerubahanRole(payload);
  const targetUrl = API_TUKER_ROLE || API_ABSENSI;

  if (!targetUrl) {
    return { ok: true };
  }

  return await postAppsScriptJson(targetUrl, normalized, 20000);
}

export function handleLogoutAbsensi(defaultRole: string, jamPulang: string): void {
  try {
    const info = JSON.parse(localStorage.getItem('anteng_login_info') || '{}');
    if (info && info.nama) {
      void kirimAbsensiServer({
        action: 'saveAbsensi',
        tanggal: info.tanggal || tglHariIni(),
        nama: info.nama,
        username: info.username || info.nama,
        role: info.roleAktif || info.roleAwal || defaultRole,
        jamMasuk: info.jamMasuk || '',
        jamPulang,
        status: 'SELESAI_SHIFT',
      });
    }
  } catch {
    // ignore
  }
}

export const MASTER_SHEET_ID = '1YV4mBF9uswh2YC5ZLM5aMR_xHS1CzFhFaryTZ-xP8zA';
export const OPERASIONAL_SHEET_ID = '1HjjitWcluc4A4_c_GJIk5UixdfVskB6cGK640RWSgPE';
export const DB_PRAMUJASA_SHEET_ID = '18hJbl_pU9j2VPt3whlo8fF46DWmlUg51ovAizE5wkiA';
export const LOGO_URL = 'https://i.ibb.co.com/xq9KTq7D/IMG-20261116-WA0038.jpg';

export const STORAGE_TIMER_KEY = 'anteng_riwayat';
export const STORAGE_PPA_KEY = 'anteng_riwayat_ppa';
export const STORAGE_PRAM_KEY = 'anteng_riwayat_pramujasa';
export const STORAGE_KASIR_KEY = 'anteng_riwayat_kasir';
export const STORAGE_PPT_KEY = 'anteng_riwayat_ppt';

export const IDS_TIMER_KEY = 'anteng_saved_ids_timer';
export const IDS_PPA_KEY = 'anteng_saved_ids_ppa';
export const IDS_PRAM_KEY = 'anteng_saved_ids_pramujasa';
export const IDS_KASIR_KEY = 'anteng_saved_ids_kasir';
export const IDS_PPT_KEY = 'anteng_saved_ids_ppt';

export const LIST_KORIDOR = ['KOR01'];
export const LIST_RIT = ['R01', 'R02', 'R03', 'R04', 'R05', 'R06', 'R07', 'R08'];
export const LIST_LB: string[] = [
  ...Array.from({ length: 14 }, (_, i) => `LB${String(i + 1).padStart(2, '0')}`),
  'LBC01',
];

export const LIST_HALTE = [
  { id: 'HT01', label: '1. Halte Bukateja', value: 'Halte Bukateja' },
  { id: 'HT02', label: '2. Halte SMA Bukateja', value: 'Halte SMA Bukateja' },
  { id: 'HT03', label: '3. Halte Yuro', value: 'Halte Yuro' },
  { id: 'HT04', label: '4. Halte T. Purbalingga', value: 'Halte T. Purbalingga' },
];

export const LIST_POS_PPA = [
  { value: 'JOMPO_BK_BP', label: '1. JOMPO (BK-BP)' },
  { value: 'JOMPO_BP_BK', label: '2. JOMPO (BP-BK)' },
  { value: 'PURBALINGGA_BK_BP', label: '3. Purbalingga (BK-BP)' },
  { value: 'PURBALINGGA_BP_BK', label: '4. Purbalingga (BP-BK)' },
];

export const KATEGORI_LIST: { key: KategoriKey; label: string; tarif: number }[] = [
  { key: 'umum', label: 'Umum', tarif: 5000 },
  { key: 'buruh', label: 'Buruh', tarif: 1000 },
  { key: 'pelajar', label: 'Pelajar', tarif: 1000 },
  { key: 'lansia', label: 'Lansia', tarif: 1000 },
  { key: 'disabilitas', label: 'Disabilitas', tarif: 1000 },
  { key: 'veteran', label: 'Veteran', tarif: 1000 },
];

export function emptyKategoriCounts(): KategoriCounts {
  return {
    umum: 0,
    buruh: 0,
    pelajar: 0,
    lansia: 0,
    disabilitas: 0,
    veteran: 0,
  };
}

export function pad2(n: number | string): string {
  const num = parseInt(String(n), 10) || 0;
  return (num < 10 ? '0' : '') + num;
}

export function tglHariIni(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function jamSekarangHHMM(): string {
  const n = new Date();
  return `${pad2(n.getHours())}:${pad2(n.getMinutes())}`;
}

export function timestampSekarang(): string {
  const n = new Date();
  return `${n.getFullYear()}-${pad2(n.getMonth() + 1)}-${pad2(n.getDate())} ${pad2(n.getHours())}:${pad2(n.getMinutes())}:${pad2(n.getSeconds())}`;
}

export function normalisasiJamHHMM(j: string | undefined | null): string {
  if (!j) return '';
  const cleaned = String(j).trim().replace(/\./g, ':');
  const match = cleaned.match(/(\d{1,2})\s*:\s*(\d{1,2})/);
  if (!match) return '';
  const hh = parseInt(match[1], 10);
  const mm = parseInt(match[2], 10);
  if (isNaN(hh) || isNaN(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) return '';
  return `${pad2(hh)}:${pad2(mm)}`;
}

export function jamKeMenit(j: string | undefined | null): number | null {
  if (!j) return null;
  const cleaned = String(j).trim().replace(/\./g, ':');
  const match = cleaned.match(/(\d{1,2})\s*:\s*(\d{1,2})/);
  if (!match) return null;
  const jam = parseInt(match[1], 10);
  const menit = parseInt(match[2], 10);
  if (isNaN(jam) || isNaN(menit) || jam < 0 || jam > 29 || menit < 0 || menit > 59) return null;
  return jam * 60 + menit;
}

export function hitungSelisihMenit(jamAwal: string, jamAkhir: string): number | null {
  const m1 = jamKeMenit(jamAwal);
  const m2 = jamKeMenit(jamAkhir);
  if (m1 === null || m2 === null) return null;
  let diff = m2 - m1;
  if (diff < 0) diff += 1440;
  return diff;
}

/**
 * Normalisasi kunci armada-rit sambil mempertahankan prefix LBC (bus cadangan)
 * agar LBC01-R01 tidak tertimpa dengan LB01-R01.
 */
export function normalKunciJS(teks: string | undefined | null): string {
  if (!teks) return '';
  const s = String(teks).toUpperCase();
  const mLBC = s.match(/LB\s*C\s*0*(\d+)/);
  const mLB = mLBC ? null : s.match(/LB\s*0*(\d+)/);
  const mR = s.match(/R\s*0*(\d+)/);
  if ((!mLBC && !mLB) || !mR) return '';
  const prefix = mLBC ? 'LBC' : 'LB';
  const noLB = parseInt((mLBC || mLB)![1], 10);
  const noR = parseInt(mR[1], 10);
  return `${prefix}${pad2(noLB)}-R${pad2(noR)}`;
}

export function formatRupiah(angka: number): string {
  const n = Math.round(Number(angka) || 0);
  return 'Rp ' + n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

const MEM_STORAGE: Record<string, unknown[]> = {};
export const MEM_PHOTO_CACHE: Record<string, string> = {};

export function bacaStorage<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        MEM_STORAGE[key] = parsed.slice();
        return parsed.slice() as T[];
      }
    }
  } catch {
    // ignore storage errors
  }
  const mem = MEM_STORAGE[key];
  return Array.isArray(mem) ? (mem.slice() as T[]) : [];
}

const MEM_SAVED_IDS: Record<string, Record<string, boolean>> = {};

export function readSavedIdSet(idsKey: string): Record<string, boolean> {
  const merged: Record<string, boolean> = { ...(MEM_SAVED_IDS[idsKey] || {}) };
  try {
    const raw = localStorage.getItem(idsKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const id of parsed) {
          if (typeof id === 'string' && id) merged[id] = true;
        }
      } else if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
          if (v && k) merged[k] = true;
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  MEM_SAVED_IDS[idsKey] = merged;
  return merged;
}

export function hasSavedIdPerjalanan(idsKey: string, idPerjalanan: string): boolean {
  if (!idPerjalanan) return false;
  return Boolean(readSavedIdSet(idsKey)[idPerjalanan]);
}

export function markSavedIdPerjalanan(idsKey: string, idPerjalanan: string): void {
  if (!idPerjalanan) return;
  const set = readSavedIdSet(idsKey);
  set[idPerjalanan] = true;
  MEM_SAVED_IDS[idsKey] = set;
  try {
    localStorage.setItem(idsKey, JSON.stringify(Object.keys(set)));
  } catch {
    // ignore storage quota errors
  }
}

const SESSION_PHOTO_PREFIX = 'anteng_lf_foto_';

export function cacheLfPhoto(keyId: string, slot: 1 | 2, url: string | undefined | null): void {
  if (!keyId || !url || url === '-' || url === '[Tersimpan di Sesi]') return;
  const cacheKey = `${keyId}_${slot}`;
  MEM_PHOTO_CACHE[cacheKey] = url;
  try {
    sessionStorage.setItem(`${SESSION_PHOTO_PREFIX}${cacheKey}`, url);
  } catch {
    // ignore session quota
  }
}

export function clearLfPhotoCache(keyId: string, slot: 1 | 2): void {
  if (!keyId) return;
  const cacheKey = `${keyId}_${slot}`;
  delete MEM_PHOTO_CACHE[cacheKey];
  try {
    sessionStorage.removeItem(`${SESSION_PHOTO_PREFIX}${cacheKey}`);
  } catch {
    // ignore storage errors
  }
}

export function resolveLfPhotoUrl(
  keyId: string | undefined | null,
  slot: 1 | 2,
  rawUrl?: string | null
): string {
  if (rawUrl === '-') return '';
  const clean = normalizeImgUrl(rawUrl);
  if (clean) return clean;
  if (!keyId) return '';
  const cacheKey = `${keyId}_${slot}`;
  const mem = normalizeImgUrl(MEM_PHOTO_CACHE[cacheKey]);
  if (mem) return mem;
  try {
    const sess = normalizeImgUrl(sessionStorage.getItem(`${SESSION_PHOTO_PREFIX}${cacheKey}`));
    if (sess) {
      MEM_PHOTO_CACHE[cacheKey] = sess;
      return sess;
    }
  } catch {
    // ignore storage errors
  }
  return '';
}

function stripLfPhotosFromRecord(item: unknown): unknown {
  if (item && typeof item === 'object' && 'lostFoundData' in item) {
    const rec = item as Record<string, unknown>;
    const lf = rec.lostFoundData as Record<string, unknown> | null;
    if (lf && typeof lf === 'object') {
      const idBrg = String(lf.ID_BARANG || '');
      const f1 = typeof lf.FOTO_1 === 'string' ? lf.FOTO_1 : '';
      const f2 = typeof lf.FOTO_2 === 'string' ? lf.FOTO_2 : '';
      if (idBrg && f1.startsWith('data:image/')) {
        cacheLfPhoto(idBrg, 1, f1);
      }
      if (idBrg && f2.startsWith('data:image/')) {
        cacheLfPhoto(idBrg, 2, f2);
      }
      return {
        ...rec,
        lostFoundData: {
          ...lf,
          FOTO_1: f1.startsWith('data:image/') ? '[Tersimpan di Sesi]' : lf.FOTO_1,
          FOTO_2: f2.startsWith('data:image/') ? '[Tersimpan di Sesi]' : lf.FOTO_2,
          foto1: f1.startsWith('data:image/') ? '[Tersimpan di Sesi]' : lf.foto1,
          foto2: f2.startsWith('data:image/') ? '[Tersimpan di Sesi]' : lf.foto2,
        },
      };
    }
  }
  return item;
}

/**
 * Simpan array ke localStorage dengan proteksi QuotaExceededError.
 * Jika penuh, pangkas foto Base64 dari data lama terlebih dahulu agar data terbaru tetap utuh.
 */
export function tulisStorage<T>(key: string, val: T[]): boolean {
  const arrCopy = Array.isArray(val) ? val.slice() : [];
  MEM_STORAGE[key] = arrCopy;
  try {
    localStorage.setItem(key, JSON.stringify(arrCopy));
    return true;
  } catch {
    try {
      const stripOlderOnly = arrCopy.map((item, idx) =>
        idx === 0 ? item : stripLfPhotosFromRecord(item)
      );
      localStorage.setItem(key, JSON.stringify(stripOlderOnly));
      return true;
    } catch {
      try {
        const strippedAll = arrCopy.map((item) => stripLfPhotosFromRecord(item));
        localStorage.setItem(key, JSON.stringify(strippedAll));
        return true;
      } catch {
        return false;
      }
    }
  }
}

interface GvizCell {
  v?: string | number | boolean | null;
  f?: string | null;
}

interface GvizTable {
  cols?: { id?: string; label?: string }[];
  rows?: { c?: (GvizCell | null)[] }[];
}

interface GvizResponse {
  status?: string;
  table?: GvizTable;
}

export async function fetchWithTimeout(
  url: string,
  init?: RequestInit,
  timeoutMs = 12000
): Promise<Response> {
  const ctrl = new AbortController();
  const timerId = window.setTimeout(() => ctrl.abort(), timeoutMs);
  const externalSignal = init?.signal;
  const onExternalAbort = () => ctrl.abort();
  if (externalSignal) {
    if (externalSignal.aborted) ctrl.abort();
    else externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    window.clearTimeout(timerId);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

function isHtmlErrorResponse(txt: string): boolean {
  const trimmed = txt.trim();
  if (!trimmed) return false;
  return (
    /^<!doctype/i.test(trimmed) ||
    /^<html/i.test(trimmed) ||
    /<(head|body|title)\b/i.test(trimmed) ||
    /script function not found|syntaxerror:|referenceerror:|typeerror:|exception:/i.test(trimmed)
  );
}

export interface AppsScriptPostResult {
  ok: boolean;
  duplicate?: boolean;
  networkError?: boolean;
  error?: string;
  data?: Record<string, unknown> | null;
  rawText?: string;
}

export async function getAppsScriptJson<T = Record<string, unknown>>(
  url: string,
  timeoutMs = 8000
): Promise<T | null> {
  if (!url) return null;
  try {
    const res = await fetchWithTimeout(url, { method: 'GET' }, timeoutMs);
    if (!res.ok) return null;
    const txt = await res.text();
    if (!txt || isHtmlErrorResponse(txt)) return null;
    return JSON.parse(txt) as T;
  } catch {
    return null;
  }
}

export async function postAppsScriptJson(
  url: string,
  payload: unknown,
  timeoutMs = 25000
): Promise<AppsScriptPostResult> {
  if (!url) {
    return { ok: false, error: 'URL API server belum dikonfigurasi.' };
  }
  try {
    const res = await fetchWithTimeout(
      url,
      {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify(payload),
      },
      timeoutMs
    );
    const rawText = await res.text();
    let resJson: Record<string, unknown> | null = null;
    try {
      resJson = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      resJson = null;
    }

    if (resJson === null && isHtmlErrorResponse(rawText)) {
      return {
        ok: false,
        error: 'Server Apps Script mengembalikan halaman error.',
        rawText,
      };
    }

    if (!res.ok) {
      return {
        ok: false,
        error: String(
          resJson?.error || resJson?.message || res.statusText || `HTTP ${res.status}`
        ),
        data: resJson,
        rawText,
      };
    }

    if (resJson) {
      const st = String(resJson.status || resJson.result || '').toLowerCase().trim();
      const isDuplicate =
        st === 'duplicate' ||
        st === 'duplikat' ||
        resJson.sudahAda === true ||
        resJson.duplicate === true;
      if (isDuplicate) {
        return {
          ok: false,
          duplicate: true,
          error: String(resJson.error || resJson.message || 'ID_PERJALANAN SUDAH ADA'),
          data: resJson,
          rawText,
        };
      }

      const isErr =
        st === 'error' ||
        st === 'err' ||
        st === 'gagal' ||
        resJson.success === false ||
        resJson.ok === false ||
        Boolean(resJson.error);
      if (isErr) {
        return {
          ok: false,
          error: String(resJson.error || resJson.message || 'Server error'),
          data: resJson,
          rawText,
        };
      }
    } else if (/^(error|gagal|exception)\b/i.test(rawText.trim())) {
      return {
        ok: false,
        error: rawText.trim().slice(0, 140),
        rawText,
      };
    }

    return { ok: true, data: resJson, rawText };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      networkError: true,
      error: isAbort ? 'Koneksi ke server timeout.' : 'Gagal terhubung ke server.',
    };
  }
}

export function parseGvizJson(txt: string): GvizResponse | null {
  if (!txt) return null;
  const m = txt.match(/setResponse\(([\s\S]+)\)\s*;?\s*$/);
  if (m && m[1]) {
    try {
      return JSON.parse(m[1]) as GvizResponse;
    } catch {
      // fall through
    }
  }
  const start = txt.indexOf('{');
  const end = txt.lastIndexOf('}');
  if (start !== -1 && end > start) {
    try {
      return JSON.parse(txt.substring(start, end + 1)) as GvizResponse;
    } catch {
      return null;
    }
  }
  return null;
}

function getGvizCellText(cell: GvizCell | null | undefined, _preserveFormatted = false): string {
  if (!cell || cell.v === null || cell.v === undefined) return '';
  if (cell.f) {
    return String(cell.f).trim();
  }
  return String(cell.v).trim();
}

export function normalRoleLogin(roleRaw: string): string {
  const s = String(roleRaw || '').toUpperCase().replace(/[^A-Z0-9_]/g, '');
  if (s === 'TIMER' || s === 'TMR') return 'TIMER';
  if (s === 'PPA') return 'PPA';
  if (s === 'PRAMUJASA' || s === 'PJS') return 'PRAMUJASA';
  if (s === 'KASIR' || s === 'KSR') return 'KASIR';
  if (s === 'PPT' || s === 'PETUGASPENJUALTIKET' || s === 'PETUGAS_PENJUAL_TIKET') return 'PPT';
  return s;
}

export const USER_LOGIN_CACHE_KEY = 'anteng_user_login_cache';

export function readCachedUserLogin(): UserLoginRecord[] {
  try {
    const raw = localStorage.getItem(USER_LOGIN_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed as UserLoginRecord[];
    }
  } catch {
    // ignore
  }
  return [];
}

export async function fetchUserLoginSheet(): Promise<UserLoginRecord[]> {
  const url = `https://docs.google.com/spreadsheets/d/${MASTER_SHEET_ID}/gviz/tq?tqx=out:json&sheet=USER_LOGIN&t=${Date.now()}`;
  const res = await fetchWithTimeout(url, undefined, 12000);
  if (!res.ok) throw new Error(`HTTP ${res.status} saat membaca USER_LOGIN.`);
  const txt = await res.text();
  const g = parseGvizJson(txt);
  if (!g || g.status === 'error' || !g.table?.rows) {
    throw new Error('Data USER_LOGIN kosong atau tidak terbaca.');
  }

  const cols = g.table.cols || [];
  const rows = g.table.rows || [];

  let idxUser = -1;
  let idxPass = -1;
  let idxRole = -1;
  let idxStatus = -1;
  let idxNama = -1;
  let idxFoto = -1;

  for (let c = 0; c < cols.length; c++) {
    const lbl = String(cols[c]?.label || cols[c]?.id || '').toUpperCase().trim();
    if (lbl === 'USERNAME' || lbl === 'USER_NAME' || lbl === 'USER') idxUser = c;
    else if (lbl === 'PASSWORD' || lbl === 'PASS' || lbl === 'SANDI') idxPass = c;
    else if (lbl === 'ROLE' || lbl === 'JABATAN' || lbl === 'HAK_AKSES') idxRole = c;
    else if (lbl === 'STATUS') idxStatus = c;
    else if (lbl === 'NAMA' || lbl === 'NAMA_PETUGAS' || lbl === 'NAMA_LENGKAP' || lbl === 'FULL_NAME') idxNama = c;
    else if (lbl === 'FOTO' || lbl === 'PHOTO' || lbl === 'GAMBAR') idxFoto = c;
  }

  let dataStartRow = 0;
  if (idxUser === -1 && rows.length > 0) {
    const firstCells = rows[0]?.c || [];
    for (let c = 0; c < firstCells.length; c++) {
      const lbl = getGvizCellText(firstCells[c]).toUpperCase();
      if (lbl === 'USERNAME' || lbl === 'USER_NAME' || lbl === 'USER') idxUser = c;
      else if (lbl === 'PASSWORD' || lbl === 'PASS' || lbl === 'SANDI') idxPass = c;
      else if (lbl === 'ROLE' || lbl === 'JABATAN' || lbl === 'HAK_AKSES') idxRole = c;
      else if (lbl === 'STATUS') idxStatus = c;
      else if (lbl === 'NAMA' || lbl === 'NAMA_PETUGAS' || lbl === 'NAMA_LENGKAP' || lbl === 'FULL_NAME') idxNama = c;
      else if (lbl === 'FOTO' || lbl === 'PHOTO' || lbl === 'GAMBAR') idxFoto = c;
    }
    if (idxUser !== -1) dataStartRow = 1;
  }

  if (idxUser === -1) idxUser = 0;
  if (idxPass === -1) idxPass = 1;
  if (idxRole === -1) idxRole = 2;
  if (idxStatus === -1) idxStatus = 3;

  const parsed: UserLoginRecord[] = [];
  for (let i = dataStartRow; i < rows.length; i++) {
    const cells = rows[i]?.c || [];
    const uname = getGvizCellText(cells[idxUser]);
    if (!uname || uname.toUpperCase() === 'USERNAME') continue;
    const upass = getGvizCellText(cells[idxPass], true);
    const urole = getGvizCellText(cells[idxRole]);
    const ustatus = getGvizCellText(cells[idxStatus]) || 'AKTIF';
    let unama = idxNama >= 0 ? getGvizCellText(cells[idxNama]) : '';
    const ufoto = idxFoto >= 0 ? normalizeImgUrl(getGvizCellText(cells[idxFoto])) : '';
    if (!unama) {
      for (let extra = 4; extra < cells.length; extra++) {
        const cand = getGvizCellText(cells[extra]);
        if (
          cand &&
          !cand.includes('@') &&
          isNaN(Number(cand)) &&
          !['AKTIF', 'ONLINE', 'OFFLINE'].includes(cand.toUpperCase())
        ) {
          unama = cand;
          break;
        }
      }
    }
    parsed.push({
      username: uname,
      password: upass,
      role: urole,
      status: ustatus,
      nama: unama || uname,
      foto: ufoto || undefined,
    });
  }

  if (!parsed.length) throw new Error('Daftar akun USER_LOGIN kosong.');
  try {
    localStorage.setItem(USER_LOGIN_CACHE_KEY, JSON.stringify(parsed));
  } catch {
    // ignore
  }
  return parsed;
}

/**
 * Aturan baku Terminal Awal dan Akhir sesuai Sheet MASTER_RIT:
 * - LB01-LB07: Ganjil (R01, R03, R05, R07) = BUKATEJA, Genap (R02, R04, R06, R08) = BULUPITU
 * - LB08-LB14 & LBC01: Ganjil = BULUPITU, Genap = BUKATEJA
 */
export function getTerminalAwalFromMasterRit(lb: string, rit: string): string {
  const bNum = parseInt(String(lb || '').replace(/\D/g, ''), 10);
  const rNum = parseInt(String(rit || '').replace(/\D/g, ''), 10);
  const isCadangan = String(lb || '').toUpperCase().includes('LBC');
  if (isCadangan || (!isNaN(bNum) && bNum >= 8)) {
    return (rNum % 2 === 1) ? 'BULUPITU' : 'BUKATEJA';
  } else {
    return (rNum % 2 === 1) ? 'BUKATEJA' : 'BULUPITU';
  }
}

export function getTerminalAkhirFromMasterRit(lb: string, rit: string): string {
  const awal = getTerminalAwalFromMasterRit(lb, rit);
  return awal === 'BUKATEJA' ? 'BULUPITU' : 'BUKATEJA';
}

export async function fetchMasterData(): Promise<{
  jadwal: MasterJadwalMap;
  rit: MasterRitMap;
}> {
  const jadwal: MasterJadwalMap = {};
  const rit: MasterRitMap = {};

  for (const b of LIST_LB) {
    for (const r of LIST_RIT) {
      const nk = `${b}-${r}`;
      const awal = getTerminalAwalFromMasterRit(b, r);
      const akhir = getTerminalAkhirFromMasterRit(b, r);
      const arah = awal === 'BUKATEJA' ? 'BK-BP' : 'BP-BK';
      rit[nk] = {
        koridor: 'KOR01',
        pola: 'REGULER',
        arah,
        terminal: awal,
        terminalAkhir: akhir,
      };
    }
  }

  try {
    const urlRit = `https://docs.google.com/spreadsheets/d/${MASTER_SHEET_ID}/gviz/tq?tqx=out:json&sheet=MASTER_RIT&t=${Date.now()}`;
    const resRit = await fetchWithTimeout(urlRit, undefined, 12000);
    if (resRit.ok) {
      const txtRit = await resRit.text();
      const g = parseGvizJson(txtRit);
      if (g && g.status !== 'error' && g.table?.rows) {
        const cols = g.table.cols || [];
        const rows = g.table.rows || [];
        let idxKor = -1;
        let idxIdRit = -1;
        let idxBus = -1;
        let idxRit = -1;
        let idxArah = -1;
        let idxAwal = -1;
        let idxAkhir = -1;

        for (let c = 0; c < cols.length; c++) {
          const lbl = String(cols[c]?.label || cols[c]?.id || '').toUpperCase().trim();
          if (lbl === 'ID_KORIDOR' || lbl === 'KORIDOR') idxKor = c;
          else if (lbl === 'ID_RIT') idxIdRit = c;
          else if (lbl === 'KODE_BUS' || lbl === 'ID_ARMADA') idxBus = c;
          else if (lbl === 'RIT' || lbl === 'ID_RIT_KE') idxRit = c;
          else if (lbl === 'ARAH') idxArah = c;
          else if (lbl === 'TERMINAL_AWAL') idxAwal = c;
          else if (lbl === 'TERMINAL_AKHIR') idxAkhir = c;
        }

        let startRow = 0;
        if (idxIdRit === -1 && rows.length > 0) {
          const fc = rows[0]?.c || [];
          for (let c = 0; c < fc.length; c++) {
            const lbl = getGvizCellText(fc[c]).toUpperCase();
            if (lbl === 'ID_KORIDOR' || lbl === 'KORIDOR') idxKor = c;
            else if (lbl === 'ID_RIT') idxIdRit = c;
            else if (lbl === 'KODE_BUS' || lbl === 'ID_ARMADA') idxBus = c;
            else if (lbl === 'RIT' || lbl === 'ID_RIT_KE') idxRit = c;
            else if (lbl === 'ARAH') idxArah = c;
            else if (lbl === 'TERMINAL_AWAL') idxAwal = c;
            else if (lbl === 'TERMINAL_AKHIR') idxAkhir = c;
          }
          if (idxIdRit !== -1 || idxBus !== -1) startRow = 1;
        }

        if (idxKor === -1) idxKor = 0;
        if (idxIdRit === -1) idxIdRit = 1;
        if (idxBus === -1) idxBus = 2;
        if (idxRit === -1) idxRit = 3;
        if (idxArah === -1) idxArah = 4;
        if (idxAwal === -1) idxAwal = 5;
        if (idxAkhir === -1) idxAkhir = 6;

        for (let i = startRow; i < rows.length; i++) {
          const cells = rows[i]?.c || [];
          const idRitRaw = getGvizCellText(cells[idxIdRit]);
          const busRaw = getGvizCellText(cells[idxBus]);
          const ritRaw = getGvizCellText(cells[idxRit]);
          const nk = normalKunciJS(idRitRaw || `${busRaw}-${ritRaw}`);
          if (!nk) continue;
          const korVal = getGvizCellText(cells[idxKor]).toUpperCase();
          const arahRaw = getGvizCellText(cells[idxArah]).toUpperCase();
          const tAwal = getGvizCellText(cells[idxAwal]);
          let tAkhir = getGvizCellText(cells[idxAkhir]);
          if (!tAkhir && tAwal) {
            const upA = tAwal.toUpperCase();
            if (upA === 'BUKATEJA') tAkhir = 'BULUPITU';
            else if (upA === 'BULUPITU') tAkhir = 'BUKATEJA';
          }
          let arahVal = arahRaw;
          if (!arahVal && tAkhir) {
            const upAk = tAkhir.toUpperCase();
            if (upAk.includes('BULUPITU')) arahVal = 'BP';
            else if (upAk.includes('BUKATEJA')) arahVal = 'BK';
          }
          if (!rit[nk]) rit[nk] = { pola: 'REGULER' };
          if (korVal) rit[nk].koridor = korVal;
          if (arahVal) rit[nk].arah = arahVal;
          if (tAwal) rit[nk].terminal = tAwal;
          if (tAkhir) rit[nk].terminalAkhir = tAkhir;
        }
      }
    }
  } catch {
    // Tetap menggunakan pre-seed baku jika fetch sheet terhambat
  }

  const sheetNamesJadwal = [
    'MASTER_JADWAL',
    'Master_Jadwal',
    'JADWAL',
    'MASTER_JARAK',
    'JARAK',
    'Master_Jarak',
  ];
  for (const sheetName of sheetNamesJadwal) {
    try {
      const urlJadwal = `https://docs.google.com/spreadsheets/d/${MASTER_SHEET_ID}/gviz/tq?tqx=out:json&sheet=${sheetName}&t=${Date.now()}`;
      const resJ = await fetchWithTimeout(urlJadwal, undefined, 12000);
      if (!resJ.ok) continue;
      const txtJ = await resJ.text();
      const gJ = parseGvizJson(txtJ);
      if (!gJ || gJ.status === 'error' || !gJ.table?.rows) continue;
      const cols = gJ.table.cols || [];
      const rows = gJ.table.rows || [];
      let idxBus = -1;
      let idxRit = -1;
      let idxPola = -1;
      let idxJam = -1;
      const polaColMap: Record<string, number> = {};

      for (let c = 0; c < cols.length; c++) {
        const lbl = String(cols[c]?.label || cols[c]?.id || '').toUpperCase().trim();
        if (!lbl) continue;
        if (lbl.includes('BUS') || lbl.includes('ARMADA') || lbl.includes('LAMBUNG') || lbl.includes('LB')) idxBus = c;
        else if (lbl.includes('RIT') && !lbl.includes('HARIAN')) idxRit = c;
        else if (lbl.includes('POLA')) idxPola = c;
        else if (lbl.includes('JAM') || lbl.includes('JADWAL') || lbl.includes('WAKTU') || lbl.includes('BERANGKAT')) idxJam = c;
        else if (lbl.includes('REGULER') || lbl === 'REG') polaColMap['REGULER'] = c;
        else if (lbl.includes('WEEKEND') || lbl.includes('MINGGU') || lbl.includes('LIBUR')) polaColMap['WEEKEND'] = c;
        else if (lbl.includes('LIBUR1') || lbl.includes('LIBUR_1')) polaColMap['LIBUR1'] = c;
        else if (lbl.includes('LIBUR2') || lbl.includes('LIBUR_2')) polaColMap['LIBUR2'] = c;
      }

      let startRow = 0;
      if (idxBus === -1 && idxRit === -1 && rows.length > 0) {
        const fc = rows[0]?.c || [];
        for (let c = 0; c < fc.length; c++) {
          const lbl = getGvizCellText(fc[c]).toUpperCase().trim();
          if (lbl.includes('BUS') || lbl.includes('ARMADA') || lbl.includes('LAMBUNG') || lbl.includes('LB')) idxBus = c;
          else if (lbl.includes('RIT') && !lbl.includes('HARIAN')) idxRit = c;
          else if (lbl.includes('POLA')) idxPola = c;
          else if (lbl.includes('JAM') || lbl.includes('JADWAL') || lbl.includes('WAKTU') || lbl.includes('BERANGKAT')) idxJam = c;
          else if (lbl.includes('REGULER') || lbl === 'REG') polaColMap['REGULER'] = c;
          else if (lbl.includes('WEEKEND') || lbl.includes('MINGGU') || lbl.includes('LIBUR')) polaColMap['WEEKEND'] = c;
          else if (lbl.includes('LIBUR1') || lbl.includes('LIBUR_1')) polaColMap['LIBUR1'] = c;
          else if (lbl.includes('LIBUR2') || lbl.includes('LIBUR_2')) polaColMap['LIBUR2'] = c;
        }
        if (idxBus !== -1 || idxRit !== -1) startRow = 1;
      }

      if (idxBus === -1) idxBus = 2;
      if (idxRit === -1) idxRit = 3;
      if (idxPola === -1) idxPola = 4;
      if (idxJam === -1) idxJam = 5;

      for (let i = startRow; i < rows.length; i++) {
        const cells = rows[i]?.c || [];
        const busRaw = getGvizCellText(cells[idxBus]);
        const ritRaw = getGvizCellText(cells[idxRit]);
        const nk = normalKunciJS(`${busRaw}-${ritRaw}`);
        const rawKey = `${String(busRaw || '').trim().toUpperCase()}-${String(ritRaw || '').trim().toUpperCase()}`;
        if (!nk && !rawKey) continue;

        if (idxPola >= 0 && idxJam >= 0) {
          const polaVal = getGvizCellText(cells[idxPola]).toUpperCase().trim() || 'REGULER';
          const jamVal = getGvizCellText(cells[idxJam]);
          const norm = normalisasiJamHHMM(jamVal);
          if (norm) {
            if (!jadwal[polaVal]) jadwal[polaVal] = {};
            if (nk) jadwal[polaVal][nk] = norm;
            if (rawKey) jadwal[polaVal][rawKey] = norm;
          }
        } else {
          for (const [polaName, colIdx] of Object.entries(polaColMap)) {
            if (colIdx >= 0 && cells[colIdx]) {
              const val = getGvizCellText(cells[colIdx]);
              if (val) {
                const norm = normalisasiJamHHMM(val);
                if (norm) {
                  if (!jadwal[polaName]) jadwal[polaName] = {};
                  if (nk) jadwal[polaName][nk] = norm;
                  if (rawKey) jadwal[polaName][rawKey] = norm;
                }
              }
            }
          }
        }
      }
      if (Object.keys(jadwal).length > 0) break;
    } catch {
      // try next sheet name
    }
  }

  try {
    const j = await getAppsScriptJson<{
      error?: string;
      jadwal?: Record<string, string | Record<string, string>>;
      polaList?: string[];
      rit?: Record<string, Record<string, string>>;
    }>(`${API_TIMER}?action=master&t=${Date.now()}`, 8000);
    if (j && !j.error && j.jadwal && Object.keys(j.jadwal).length > 0) {
      for (const [k, v] of Object.entries(j.jadwal)) {
        if (v && typeof v === 'object') {
          const pola = String(k).toUpperCase().trim();
          if (!jadwal[pola]) jadwal[pola] = {};
          for (const [k2, jamRaw] of Object.entries(v)) {
            const nk = normalKunciJS(k2);
            if (!nk) continue;
            jadwal[pola][nk] = normalisasiJamHHMM(jamRaw) || String(jamRaw || '');
          }
        } else {
          const nk = normalKunciJS(k);
          if (!nk) continue;
          const daftarPola = j.polaList?.length
            ? j.polaList
            : ['REGULER', 'WEEKEND', 'LIBUR1', 'LIBUR2'];
          for (const p of daftarPola) {
            const pp = String(p).toUpperCase().trim();
            if (!jadwal[pp]) jadwal[pp] = {};
            jadwal[pp][nk] = normalisasiJamHHMM(v) || String(v || '');
          }
        }
      }

      if (j.rit) {
        for (const [kr, rObj] of Object.entries(j.rit)) {
          const nkR = normalKunciJS(kr);
          if (!nkR || !rObj) continue;
          if (!rit[nkR]) {
            rit[nkR] = { pola: 'REGULER' };
          }
          if (!rit[nkR].terminal) {
            const tAwal =
              rObj.terminal || rObj.terminalAwal || rObj['Terminal Awal'] || rObj.TERMINAL_AWAL || '';
            if (tAwal) rit[nkR].terminal = tAwal;
          }
          if (!rit[nkR].terminalAkhir) {
            const tAkhir =
              rObj.terminalAkhir ||
              rObj['Terminal Akhir'] ||
              rObj.TERMINAL_AKHIR ||
              rObj.tujuan ||
              rObj['Terminal Tujuan'] ||
              '';
            if (tAkhir) rit[nkR].terminalAkhir = tAkhir;
          }
        }
      }
    }
  } catch {
    // ignore
  }

  const daftarPolaJadwal = ['REGULER', 'WEEKEND', 'LIBUR1', 'LIBUR2'];
  for (const pola of daftarPolaJadwal) {
    if (!jadwal[pola]) jadwal[pola] = {};
    for (let i = 0; i < LIST_LB.length; i++) {
      const b = LIST_LB[i];
      const baseHour = 6 + Math.floor(i * 0.2);
      const baseMin = (i * 12) % 60;
      for (let rIdx = 0; rIdx < LIST_RIT.length; rIdx++) {
        const r = LIST_RIT[rIdx];
        const nk = `${b}-${r}`;
        if (!jadwal[pola][nk]) {
          const totalMin = baseHour * 60 + baseMin + rIdx * 75;
          const hh = Math.floor(totalMin / 60) % 24;
          const mm = totalMin % 60;
          jadwal[pola][nk] = `${pad2(hh)}:${pad2(mm)}`;
        }
      }
    }
  }

  const masterJadwalOverrides: Record<string, string> = {
    'LB01-R01': '05:15',
    'LB01-R02': '06:50',
    'LB01-R03': '08:05',
    'LB01-R04': '10:00',
    'LB01-R05': '11:15',
    'LB01-R06': '13:15',
    'LB01-R07': '14:40',
    'LB01-R08': '16:40',
    'LB02-R01': '05:25',
    'LB02-R02': '07:05',
    'LB02-R03': '08:20',
    'LB02-R04': '10:15',
    'LB02-R05': '11:30',
    'LB02-R06': '13:30',
    'LB02-R07': '14:55',
  };
  for (const pola of daftarPolaJadwal) {
    if (!jadwal[pola]) jadwal[pola] = {};
    for (const [k, v] of Object.entries(masterJadwalOverrides)) {
      jadwal[pola][k] = v;
    }
  }

  return { jadwal, rit };
}

export async function fetchMasterPramudi(): Promise<MasterPramudiItem[]> {
  try {
    const url = `https://docs.google.com/spreadsheets/d/${MASTER_SHEET_ID}/gviz/tq?tqx=out:json&sheet=MASTER_PRAMUDI&t=${Date.now()}`;
    const res = await fetchWithTimeout(url, undefined, 12000);
    if (!res.ok) return [];
    const txt = await res.text();
    const g = parseGvizJson(txt);
    if (!g || g.status === 'error' || !g.table?.rows) return [];

    const cols = g.table.cols || [];
    const rows = g.table.rows || [];
    let idxId = -1;
    let idxNama = -1;
    let idxAwal = -1;
    let idxStatus = -1;

    for (let c = 0; c < cols.length; c++) {
      const lbl = String(cols[c]?.label || cols[c]?.id || '').toUpperCase().trim();
      if (lbl === 'ID_PRAMUDI') idxId = c;
      else if (lbl === 'NAMA_PRAMUDI' || lbl === 'NAMA') idxNama = c;
      else if (lbl === 'AWAL_OPERASIONAL') idxAwal = c;
      else if (lbl === 'STATUS') idxStatus = c;
    }

    let startRow = 0;
    if (idxId === -1 && idxNama === -1 && rows.length > 0) {
      const fc = rows[0]?.c || [];
      for (let c = 0; c < fc.length; c++) {
        const lbl = getGvizCellText(fc[c]).toUpperCase();
        if (lbl === 'ID_PRAMUDI') idxId = c;
        else if (lbl === 'NAMA_PRAMUDI' || lbl === 'NAMA') idxNama = c;
        else if (lbl === 'AWAL_OPERASIONAL') idxAwal = c;
        else if (lbl === 'STATUS') idxStatus = c;
      }
      if (idxId !== -1 || idxNama !== -1) startRow = 1;
    }

    if (idxId === -1) idxId = 0;
    if (idxNama === -1) idxNama = 1;
    if (idxAwal === -1) idxAwal = 2;
    if (idxStatus === -1) idxStatus = 3;

    const list: MasterPramudiItem[] = [];
    for (let i = startRow; i < rows.length; i++) {
      const cells = rows[i]?.c || [];
      const id = getGvizCellText(cells[idxId]);
      const nama = getGvizCellText(cells[idxNama]);
      if (!nama || nama.toUpperCase() === 'NAMA_PRAMUDI' || id.toUpperCase() === 'ID_PRAMUDI') {
        continue;
      }
      const status = (getGvizCellText(cells[idxStatus]) || 'AKTIF').toUpperCase();
      if (status && !['AKTIF', 'ACTIVE'].includes(status)) continue;
      list.push({
        id: id || nama,
        nama,
        awalOperasional: getGvizCellText(cells[idxAwal]),
        status,
      });
    }
    return list;
  } catch {
    return [];
  }
}

export async function fetchMasterPramujasa(): Promise<MasterPramujasaItem[]> {
  try {
    const url = `https://docs.google.com/spreadsheets/d/${MASTER_SHEET_ID}/gviz/tq?tqx=out:json&sheet=MASTER_PRAMUJASA&t=${Date.now()}`;
    const res = await fetchWithTimeout(url, undefined, 12000);
    if (!res.ok) return [];
    const txt = await res.text();
    const g = parseGvizJson(txt);
    if (!g || g.status === 'error' || !g.table?.rows) return [];

    const cols = g.table.cols || [];
    const rows = g.table.rows || [];
    let idxId = -1;
    let idxNama = -1;
    let idxAwal = -1;
    let idxStatus = -1;

    for (let c = 0; c < cols.length; c++) {
      const lbl = String(cols[c]?.label || cols[c]?.id || '').toUpperCase().trim();
      if (lbl === 'ID_PRAMUJASA') idxId = c;
      else if (lbl === 'NAMA_PRAMUJASA' || lbl === 'NAMA') idxNama = c;
      else if (lbl === 'AWAL_OPERASIONAL' || lbl === 'AWAL_OPERSIONAL') idxAwal = c;
      else if (lbl === 'STATUS') idxStatus = c;
    }

    let startRow = 0;
    if (idxId === -1 && idxNama === -1 && rows.length > 0) {
      const fc = rows[0]?.c || [];
      for (let c = 0; c < fc.length; c++) {
        const lbl = getGvizCellText(fc[c]).toUpperCase();
        if (lbl === 'ID_PRAMUJASA') idxId = c;
        else if (lbl === 'NAMA_PRAMUJASA' || lbl === 'NAMA') idxNama = c;
        else if (lbl === 'AWAL_OPERASIONAL' || lbl === 'AWAL_OPERSIONAL') idxAwal = c;
        else if (lbl === 'STATUS') idxStatus = c;
      }
      if (idxId !== -1 || idxNama !== -1) startRow = 1;
    }

    if (idxId === -1) idxId = 0;
    if (idxNama === -1) idxNama = 1;
    if (idxAwal === -1) idxAwal = 2;
    if (idxStatus === -1) idxStatus = 3;

    const list: MasterPramujasaItem[] = [];
    for (let i = startRow; i < rows.length; i++) {
      const cells = rows[i]?.c || [];
      const id = getGvizCellText(cells[idxId]);
      const nama = getGvizCellText(cells[idxNama]);
      if (!nama || nama.toUpperCase() === 'NAMA_PRAMUJASA' || id.toUpperCase() === 'ID_PRAMUJASA') {
        continue;
      }
      const status = (getGvizCellText(cells[idxStatus]) || 'AKTIF').toUpperCase();
      if (status && !['AKTIF', 'ACTIVE'].includes(status)) continue;
      list.push({
        id: id || nama,
        nama,
        awalOperasional: getGvizCellText(cells[idxAwal]),
        status,
      });
    }
    return list;
  } catch {
    return [];
  }
}

export async function fetchDataOperasional(): Promise<OperasionalMap> {
  const map: OperasionalMap = {};
  try {
    const url = `https://docs.google.com/spreadsheets/d/${OPERASIONAL_SHEET_ID}/gviz/tq?tqx=out:json&sheet=DATA_OPERASIONAL&t=${Date.now()}`;
    const res = await fetchWithTimeout(url, undefined, 12000);
    if (!res.ok) return map;
    const txt = await res.text();
    const g = parseGvizJson(txt);
    if (!g || g.status === 'error' || !g.table?.rows) return map;

    const cols = g.table.cols || [];
    const rows = g.table.rows || [];
    const idxMap: Record<string, number> = {};

    for (let c = 0; c < cols.length; c++) {
      const lbl = String(cols[c]?.label || cols[c]?.id || '').toUpperCase().trim();
      if (lbl) idxMap[lbl] = c;
    }

    let startRow = 0;
    if (idxMap['ID_PERJALANAN'] === undefined && rows.length > 0) {
      const fc = rows[0]?.c || [];
      for (let c = 0; c < fc.length; c++) {
        const lbl = getGvizCellText(fc[c]).toUpperCase().trim();
        if (lbl) idxMap[lbl] = c;
      }
      if (idxMap['ID_PERJALANAN'] !== undefined) startRow = 1;
    }

    const iIdPerj = idxMap['ID_PERJALANAN'] ?? 0;
    const iIdMan = idxMap['ID_MANIFEST'] ?? 1;
    const iTgl = idxMap['TANGGAL_OPERASIONAL'] ?? 2;
    const iKor = idxMap['ID_KORIDOR'] ?? 3;
    const iJad = idxMap['ID_JADWAL'] ?? 4;
    const iArm = idxMap['ID_ARMADA'] ?? 5;
    const iRit = idxMap['ID_RIT'] ?? 6;
    const iPola = idxMap['POLA_OPERASIONAL'] ?? 8;
    const iJam = idxMap['JAM_BERANGKAT'] ?? 9;
    const iPramudi = idxMap['ID_PRAMUDI'] ?? 10;
    const iPramujasa = idxMap['ID_PRAMUJASA'] ?? 11;
    const iTimer = idxMap['ID_TIMER'] ?? 12;
    const iKasir = idxMap['ID_KASIR'] ?? 13;
    const iPpa = idxMap['ID_PPA'] ?? 14;
    const iPptBp = idxMap['ID_PPT_BULUPITU'] ?? 15;
    const iPptBk = idxMap['ID_PPT_BUKATEJA'] ?? 16;
    const iStatus = idxMap['STATUS_PERJALANAN'] ?? 17;

    for (let i = startRow; i < rows.length; i++) {
      const cells = rows[i]?.c || [];
      const idPerjalanan = getGvizCellText(cells[iIdPerj]).trim();
      if (!idPerjalanan || idPerjalanan.toUpperCase() === 'ID_PERJALANAN') continue;
      const key = idPerjalanan.toUpperCase();
      map[key] = {
        idPerjalanan,
        idManifest: getGvizCellText(cells[iIdMan]),
        tanggalOperasional: getGvizCellText(cells[iTgl]),
        koridor: getGvizCellText(cells[iKor]).toUpperCase(),
        idJadwal: getGvizCellText(cells[iJad]).toUpperCase(),
        idArmada: getGvizCellText(cells[iArm]).toUpperCase(),
        rit: getGvizCellText(cells[iRit]).toUpperCase(),
        polaOperasional: getGvizCellText(cells[iPola]).toUpperCase().trim(),
        jamBerangkat: getGvizCellText(cells[iJam]),
        idPramudi: getGvizCellText(cells[iPramudi]).trim(),
        idPramujasa: getGvizCellText(cells[iPramujasa]).trim(),
        idTimer: getGvizCellText(cells[iTimer]).trim(),
        idKasir: getGvizCellText(cells[iKasir]).trim(),
        idPpa: getGvizCellText(cells[iPpa]).trim(),
        idPptBulupitu: getGvizCellText(cells[iPptBp]).trim(),
        idPptBukateja: getGvizCellText(cells[iPptBk]).trim(),
        statusPerjalanan: getGvizCellText(cells[iStatus]).trim(),
      };
    }
    return map;
  } catch {
    return map;
  }
}

export async function fetchDataManifest(): Promise<ManifestRecord[]> {
  const list: ManifestRecord[] = [];
  try {
    const url = `https://docs.google.com/spreadsheets/d/${OPERASIONAL_SHEET_ID}/gviz/tq?tqx=out:json&sheet=DATA_MANIFEST&t=${Date.now()}`;
    const res = await fetchWithTimeout(url, undefined, 12000);
    if (!res.ok) return list;
    const txt = await res.text();
    const g = parseGvizJson(txt);
    if (!g || g.status === 'error' || !g.table?.rows) return list;

    const cols = g.table.cols || [];
    const rows = g.table.rows || [];
    const idxMap: Record<string, number> = {};

    for (let c = 0; c < cols.length; c++) {
      const lbl = String(cols[c]?.label || cols[c]?.id || '').toUpperCase().trim();
      if (lbl) idxMap[lbl] = c;
    }

    let startRow = 0;
    if (idxMap['ID_MANIFEST'] === undefined && rows.length > 0) {
      const fc = rows[0]?.c || [];
      for (let c = 0; c < fc.length; c++) {
        const lbl = getGvizCellText(fc[c]).toUpperCase().trim();
        if (lbl) idxMap[lbl] = c;
      }
      if (idxMap['ID_MANIFEST'] !== undefined) startRow = 1;
    }

    const iIdMan = idxMap['ID_MANIFEST'] ?? 0;
    const iTgl = idxMap['TANGGAL_OPERASIONAL'] ?? 1;
    const iKor = idxMap['ID_KORIDOR'] ?? 2;
    const iArm = idxMap['ID_ARMADA'] ?? 3;
    const iPola = idxMap['POLA_OPERASIONAL'] ?? 4;
    const iPramudi = idxMap['ID_PRAMUDI'] ?? 5;
    const iTimer1 = idxMap['ID_TIMER_SHIFT1'] ?? 6;
    const iTimer2 = idxMap['ID_TIMER_SHIFT2'] ?? 7;
    const iPj1 = idxMap['ID_PRAMUJASA_SHIFT1'] ?? 8;
    const iPj2 = idxMap['ID_PRAMUJASA_SHIFT2'] ?? 9;
    const iKasir1 = idxMap['ID_KASIR_SHIFT1'] ?? 10;
    const iKasir2 = idxMap['ID_KASIR_SHIFT2'] ?? 11;
    const iPpa1 = idxMap['ID_PPA_SHIFT1'] ?? 12;
    const iPpa2 = idxMap['ID_PPA_SHIFT2'] ?? 13;
    const iPptBp = idxMap['ID_PPT_BULUPITU'] ?? 14;
    const iPptBk = idxMap['ID_PPT_BUKATEJA'] ?? 15;
    const iStatGen = idxMap['STATUS_GENERATE'] ?? 16;
    const iStatOps = idxMap['STATUS_OPERASIONAL'] ?? 17;

    for (let i = startRow; i < rows.length; i++) {
      const cells = rows[i]?.c || [];
      const idManifest = getGvizCellText(cells[iIdMan]).trim();
      if (!idManifest || idManifest.toUpperCase() === 'ID_MANIFEST') continue;
      list.push({
        idManifest,
        tanggalOperasional: getGvizCellText(cells[iTgl]).trim(),
        koridor: getGvizCellText(cells[iKor]).toUpperCase().trim(),
        idArmada: getGvizCellText(cells[iArm]).toUpperCase().trim(),
        polaOperasional: getGvizCellText(cells[iPola]).toUpperCase().trim(),
        idPramudi: getGvizCellText(cells[iPramudi]).trim(),
        idTimerShift1: getGvizCellText(cells[iTimer1]).trim(),
        idTimerShift2: getGvizCellText(cells[iTimer2]).trim(),
        idPramujasaShift1: getGvizCellText(cells[iPj1]).trim(),
        idPramujasaShift2: getGvizCellText(cells[iPj2]).trim(),
        idKasirShift1: getGvizCellText(cells[iKasir1]).trim(),
        idKasirShift2: getGvizCellText(cells[iKasir2]).trim(),
        idPpaShift1: getGvizCellText(cells[iPpa1]).trim(),
        idPpaShift2: getGvizCellText(cells[iPpa2]).trim(),
        idPptBulupitu: getGvizCellText(cells[iPptBp]).trim(),
        idPptBukateja: getGvizCellText(cells[iPptBk]).trim(),
        statusGenerate: getGvizCellText(cells[iStatGen]).trim(),
        statusOperasional: getGvizCellText(cells[iStatOps]).trim(),
      });
    }
    return list;
  } catch {
    return list;
  }
}

async function fetchMasterPetugasGeneric(
  sheetName: string,
  idHeaders: string[],
  namaHeaders: string[]
): Promise<MasterPetugasItem[]> {
  try {
    const url = `https://docs.google.com/spreadsheets/d/${MASTER_SHEET_ID}/gviz/tq?tqx=out:json&sheet=${sheetName}&t=${Date.now()}`;
    const res = await fetchWithTimeout(url, undefined, 12000);
    if (!res.ok) return [];
    const txt = await res.text();
    const g = parseGvizJson(txt);
    if (!g || g.status === 'error' || !g.table?.rows) return [];

    const cols = g.table.cols || [];
    const rows = g.table.rows || [];
    let idxId = -1;
    let idxNama = -1;
    let idxAwal = -1;
    let idxStatus = -1;

    for (let c = 0; c < cols.length; c++) {
      const lbl = String(cols[c]?.label || cols[c]?.id || '').toUpperCase().trim();
      if (idHeaders.includes(lbl)) idxId = c;
      else if (namaHeaders.includes(lbl)) idxNama = c;
      else if (lbl === 'AWAL_OPERASIONAL' || lbl === 'AWAL_OPERSIONAL') idxAwal = c;
      else if (lbl === 'STATUS') idxStatus = c;
    }

    let startRow = 0;
    if (idxId === -1 && idxNama === -1 && rows.length > 0) {
      const fc = rows[0]?.c || [];
      for (let c = 0; c < fc.length; c++) {
        const lbl = getGvizCellText(fc[c]).toUpperCase().trim();
        if (idHeaders.includes(lbl)) idxId = c;
        else if (namaHeaders.includes(lbl)) idxNama = c;
        else if (lbl === 'AWAL_OPERASIONAL' || lbl === 'AWAL_OPERSIONAL') idxAwal = c;
        else if (lbl === 'STATUS') idxStatus = c;
      }
      if (idxId !== -1 || idxNama !== -1) startRow = 1;
    }

    if (idxId === -1) idxId = 0;
    if (idxNama === -1) idxNama = 1;
    if (idxAwal === -1) idxAwal = 2;
    if (idxStatus === -1) idxStatus = 3;

    const list: MasterPetugasItem[] = [];
    for (let i = startRow; i < rows.length; i++) {
      const cells = rows[i]?.c || [];
      const id = getGvizCellText(cells[idxId]).trim();
      const nama = getGvizCellText(cells[idxNama]).trim();
      if (!nama || namaHeaders.includes(nama.toUpperCase()) || idHeaders.includes(id.toUpperCase())) {
        continue;
      }
      const status = (getGvizCellText(cells[idxStatus]) || 'AKTIF').toUpperCase().trim();
      if (status && !['AKTIF', 'ACTIVE'].includes(status)) continue;
      list.push({
        id: id || nama,
        nama,
        awalOperasional: getGvizCellText(cells[idxAwal]).trim(),
        status,
      });
    }
    return list;
  } catch {
    return [];
  }
}

export function fetchMasterPetugasTimer(): Promise<MasterPetugasItem[]> {
  return fetchMasterPetugasGeneric(
    'MASTER_PETUGAS_TIMER',
    ['ID_TIMER'],
    ['NAMA_TIMER', 'NAMA']
  );
}

export function fetchMasterPetugasPpa(): Promise<MasterPetugasItem[]> {
  return fetchMasterPetugasGeneric(
    'MASTER_PETUGAS_PPA',
    ['ID_PPA'],
    ['NAMA_PPA', 'NAMA']
  );
}

export function fetchMasterKasir(): Promise<MasterPetugasItem[]> {
  return fetchMasterPetugasGeneric(
    'MASTER_KASIR',
    ['ID_KASIR'],
    ['NAMA_KASIR', 'NAMA']
  );
}

export function findOperasionalRecord(
  map: OperasionalMap | undefined,
  idPerjalanan: string,
  fallbackIdPerjalanan?: string
): OperasionalRecord | null {
  if (!map) return null;
  const key = String(idPerjalanan || '').toUpperCase().trim();
  if (key && map[key]) return map[key];
  const fbKey = String(fallbackIdPerjalanan || '').toUpperCase().trim();
  if (fbKey && map[fbKey]) return map[fbKey];
  return null;
}

export async function fetchMasterHalte(): Promise<MasterHalteItem[]> {
  try {
    const url = `https://docs.google.com/spreadsheets/d/${MASTER_SHEET_ID}/gviz/tq?tqx=out:json&sheet=MASTER_HALTE&t=${Date.now()}`;
    const res = await fetchWithTimeout(url, undefined, 12000);
    if (!res.ok) return [];
    const txt = await res.text();
    const g = parseGvizJson(txt);
    if (!g || g.status === 'error' || !g.table?.rows) return [];

    const cols = g.table.cols || [];
    const rows = g.table.rows || [];
    let idxId = -1;
    let idxKor = -1;
    let idxNama = -1;
    let idxArah = -1;
    let idxStatus = -1;

    for (let c = 0; c < cols.length; c++) {
      const lbl = String(cols[c]?.label || cols[c]?.id || '').toUpperCase().trim();
      if (lbl === 'ID_HALTE') idxId = c;
      else if (lbl === 'ID_KORIDOR' || lbl === 'KORIDOR') idxKor = c;
      else if (lbl === 'NAMA_HALTE' || lbl === 'NAMA') idxNama = c;
      else if (lbl === 'ARAH') idxArah = c;
      else if (lbl === 'STATUS') idxStatus = c;
    }

    let startRow = 0;
    if (idxId === -1 && idxNama === -1 && rows.length > 0) {
      const fc = rows[0]?.c || [];
      for (let c = 0; c < fc.length; c++) {
        const lbl = getGvizCellText(fc[c]).toUpperCase();
        if (lbl === 'ID_HALTE') idxId = c;
        else if (lbl === 'ID_KORIDOR' || lbl === 'KORIDOR') idxKor = c;
        else if (lbl === 'NAMA_HALTE' || lbl === 'NAMA') idxNama = c;
        else if (lbl === 'ARAH') idxArah = c;
        else if (lbl === 'STATUS') idxStatus = c;
      }
      if (idxId !== -1 || idxNama !== -1) startRow = 1;
    }

    if (idxId === -1) idxId = 0;
    if (idxKor === -1) idxKor = 1;
    if (idxNama === -1) idxNama = 2;
    if (idxArah === -1) idxArah = 3;
    if (idxStatus === -1) idxStatus = 4;

    const list: MasterHalteItem[] = [];
    for (let i = startRow; i < rows.length; i++) {
      const cells = rows[i]?.c || [];
      const id = getGvizCellText(cells[idxId]);
      const nama = getGvizCellText(cells[idxNama]);
      if (!id || !nama || id.toUpperCase() === 'ID_HALTE' || nama.toUpperCase() === 'NAMA_HALTE') {
        continue;
      }
      const status = (getGvizCellText(cells[idxStatus]) || 'AKTIF').toUpperCase();
      if (status && !['AKTIF', 'ACTIVE'].includes(status)) continue;
      list.push({
        id,
        koridor: getGvizCellText(cells[idxKor]).toUpperCase() || 'KOR01',
        nama,
        arah: getGvizCellText(cells[idxArah]).toUpperCase(),
        status: status || 'AKTIF',
      });
    }
    return list;
  } catch {
    return [];
  }
}

export async function fetchMasterPos(): Promise<MasterPosItem[]> {
  try {
    const url = `https://docs.google.com/spreadsheets/d/${MASTER_SHEET_ID}/gviz/tq?tqx=out:json&sheet=MASTER_POS&t=${Date.now()}`;
    const res = await fetchWithTimeout(url, undefined, 12000);
    if (!res.ok) return [];
    const txt = await res.text();
    const g = parseGvizJson(txt);
    if (!g || g.status === 'error' || !g.table?.rows) return [];

    const cols = g.table.cols || [];
    const rows = g.table.rows || [];
    let idxPos = -1;
    let idxArah = -1;
    let idxLokasi = -1;
    let idxAwal = -1;
    let idxAkhir = -1;

    for (let c = 0; c < cols.length; c++) {
      const lbl = String(cols[c]?.label || cols[c]?.id || '').toUpperCase().trim();
      if (lbl === 'POS') idxPos = c;
      else if (lbl === 'ARAH') idxArah = c;
      else if (lbl === 'LOKASI POS PPA' || lbl === 'LOKASI_POS_PPA' || lbl === 'LOKASI_POS') idxLokasi = c;
      else if (lbl === 'TERMINAL_AWAL') idxAwal = c;
      else if (lbl === 'TERMINAL_AKHIR') idxAkhir = c;
    }

    let startRow = 0;
    if (idxLokasi === -1 && idxPos === -1 && rows.length > 0) {
      const fc = rows[0]?.c || [];
      for (let c = 0; c < fc.length; c++) {
        const lbl = getGvizCellText(fc[c]).toUpperCase().trim();
        if (lbl === 'POS') idxPos = c;
        else if (lbl === 'ARAH') idxArah = c;
        else if (lbl === 'LOKASI POS PPA' || lbl === 'LOKASI_POS_PPA' || lbl === 'LOKASI_POS') idxLokasi = c;
        else if (lbl === 'TERMINAL_AWAL') idxAwal = c;
        else if (lbl === 'TERMINAL_AKHIR') idxAkhir = c;
      }
      if (idxLokasi !== -1 || idxPos !== -1) startRow = 1;
    }

    if (idxPos === -1) idxPos = 0;
    if (idxArah === -1) idxArah = 1;
    if (idxLokasi === -1) idxLokasi = 2;
    if (idxAwal === -1) idxAwal = 3;
    if (idxAkhir === -1) idxAkhir = 4;

    const list: MasterPosItem[] = [];
    for (let i = startRow; i < rows.length; i++) {
      const cells = rows[i]?.c || [];
      const pos = getGvizCellText(cells[idxPos]);
      const arahRaw = getGvizCellText(cells[idxArah]).toUpperCase().trim();
      const lokasiPosPpa = getGvizCellText(cells[idxLokasi]);
      if (
        !lokasiPosPpa ||
        lokasiPosPpa.toUpperCase() === 'LOKASI POS PPA' ||
        lokasiPosPpa.toUpperCase() === 'LOKASI_POS_PPA' ||
        pos.toUpperCase() === 'POS'
      ) {
        continue;
      }
      list.push({
        pos: pos || lokasiPosPpa,
        arah: arahRaw.replace(/[^A-Z]+/g, '_'),
        lokasiPosPpa,
        terminalAwal: getGvizCellText(cells[idxAwal]),
        terminalAkhir: getGvizCellText(cells[idxAkhir]),
      });
    }
    return list;
  } catch {
    return [];
  }
}

export function normalizeImgUrl(url: string | undefined | null): string {
  if (!url || url === '-' || url === '[Tersimpan di Sesi]') return '';
  const s = url.trim();
  if (
    s.startsWith('data:image/') ||
    s.startsWith('blob:') ||
    s.startsWith('http://') ||
    s.startsWith('https://')
  ) {
    const match = s.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([a-zA-Z0-9_-]+)/);
    if (match && match[1]) {
      return `https://drive.google.com/uc?export=view&id=${match[1]}`;
    }
    return s;
  }
  return '';
}

export async function fetchLostFoundSheet(): Promise<LostItemDisplay[]> {
  const sheetNames = ['DATA_LOST_FOUND', 'DB_LOST_FOUND', 'Lost_found'];
  for (const sheetName of sheetNames) {
    try {
      const url = `https://docs.google.com/spreadsheets/d/${MASTER_SHEET_ID}/gviz/tq?tqx=out:json&sheet=${sheetName}&t=${Date.now()}`;
      const res = await fetchWithTimeout(url, undefined, 12000);
      if (!res.ok) continue;
      const txt = await res.text();
      const g = parseGvizJson(txt);
      if (!g || g.status === 'error' || !g.table?.rows) continue;
      const cols = g.table.cols || [];
      const rows = g.table.rows || [];
      const idxMap: Record<string, number> = {};
      for (let c = 0; c < cols.length; c++) {
        const lbl = String(cols[c]?.label || cols[c]?.id || '').toUpperCase().trim();
        if (lbl) idxMap[lbl] = c;
      }
      let startRow = 0;
      if (
        idxMap['NMA_BARANG'] === undefined &&
        idxMap['NAMA_BARANG'] === undefined &&
        rows.length > 0
      ) {
        const fc = rows[0]?.c || [];
        for (let c = 0; c < fc.length; c++) {
          const lbl = getGvizCellText(fc[c]).toUpperCase();
          if (lbl) idxMap[lbl] = c;
        }
        if (idxMap['NMA_BARANG'] !== undefined || idxMap['NAMA_BARANG'] !== undefined) {
          startRow = 1;
        }
      }
      if (
        idxMap['ID_BARANG'] === undefined ||
        (idxMap['NMA_BARANG'] === undefined && idxMap['NAMA_BARANG'] === undefined)
      ) {
        continue;
      }
      const items: LostItemDisplay[] = [];
      for (let rIdx = startRow; rIdx < rows.length; rIdx++) {
        const cells = rows[rIdx]?.c || [];
        const nama = getGvizCellText(cells[idxMap['NMA_BARANG'] ?? idxMap['NAMA_BARANG'] ?? 8]);
        if (!nama || nama.toUpperCase() === 'NMA_BARANG' || nama.toUpperCase() === 'NAMA_BARANG') continue;
        const tglRaw = getGvizCellText(cells[idxMap['TANGGAL'] ?? 1], true);
        const tglFmt = tglRaw.includes('-') && tglRaw.split('-')[0].length === 4
          ? tglRaw.split('-').reverse().join('-')
          : tglRaw;
        const foto1 = normalizeImgUrl(getGvizCellText(cells[idxMap['FOTO_1'] ?? idxMap['FOTO1'] ?? 13]));
        const foto2 = normalizeImgUrl(getGvizCellText(cells[idxMap['FOTO_2'] ?? idxMap['FOTO2'] ?? 14]));
        items.push({
          id: getGvizCellText(cells[idxMap['ID_BARANG'] ?? 0]),
          barang: nama,
          lambung: getGvizCellText(cells[idxMap['ID_ARMADA'] ?? 4]) || '-',
          tgl: tglFmt || '-',
          status: getGvizCellText(cells[idxMap['STATUS'] ?? 17]) || 'DI_KANTOR',
          lokasi: getGvizCellText(cells[idxMap['LOKASI_DITEMUKAN'] ?? 7]) || '-',
          kategori: getGvizCellText(cells[idxMap['KATEGORI'] ?? 9]) || 'Lainnya',
          foto: foto1 || foto2 || '',
          foto2: foto2 && foto1 ? foto2 : undefined,
        });
      }
      if (items.length > 0) return items;
    } catch {
      // try next sheet name
    }
  }
  return [];
}

export function normalizePramRecord(item: PramujasaRecord): {
  tunai: KategoriCounts;
  nonTunai: KategoriCounts;
  totalTunai: number;
  totalNonTunai: number;
  totalHalte: number;
} {
  if (item.tunai && item.nonTunai) {
    const totalTunai = KATEGORI_LIST.reduce((acc, k) => acc + (Number(item.tunai[k.key]) || 0), 0);
    const totalNonTunai = KATEGORI_LIST.reduce((acc, k) => acc + (Number(item.nonTunai[k.key]) || 0), 0);
    return {
      tunai: item.tunai,
      nonTunai: item.nonTunai,
      totalTunai,
      totalNonTunai,
      totalHalte: totalTunai + totalNonTunai,
    };
  }

  const counts: KategoriCounts = {
    umum: Number(item.umum) || 0,
    buruh: Number(item.buruh) || 0,
    pelajar: Number(item.pelajar) || 0,
    lansia: Number(item.lansia) || 0,
    disabilitas: Number(item.disabilitas) || 0,
    veteran: Number(item.veteran) || 0,
  };
  const sum = KATEGORI_LIST.reduce((acc, k) => acc + counts[k.key], 0);
  const isNT = String(item.metodeBayar || '').toUpperCase().includes('NON TUNAI');
  return {
    tunai: isNT ? emptyKategoriCounts() : counts,
    nonTunai: isNT ? counts : emptyKategoriCounts(),
    totalTunai: isNT ? 0 : sum,
    totalNonTunai: isNT ? sum : 0,
    totalHalte: sum,
  };
}

export function hitungRingkasanRitPram(
  riw: PramujasaRecord[],
  tgl: string,
  lb: string,
  rit: string,
  idp: string
) {
  const tunai = emptyKategoriCounts();
  const nonTunai = emptyKategoriCounts();
  let totalTunai = 0;
  let totalNonTunai = 0;
  let totalRit = 0;
  let totalTurunRit = 0;
  let totalTransitRit = 0;
  let totalPPTRit = 0;

  const normRit = (r: string) => {
    const s = String(r || '').toUpperCase().replace(/[^0-9]/g, '');
    return s ? String(parseInt(s, 10)) : String(r || '').toUpperCase();
  };

  for (const item of riw) {
    if (!item) continue;
    let cocok = false;
    if (idp && item.idPerjalanan) {
      cocok = item.idPerjalanan === idp;
    } else {
      const samaLb = !lb || !item.noLambung || item.noLambung === lb;
      const samaRit = !rit || !item.rit || item.rit === rit || normRit(item.rit) === normRit(rit);
      const samaTgl = !tgl || !item.tanggal || item.tanggal === tgl;
      cocok = samaTgl && samaLb && samaRit;
    }
    if (!cocok) continue;

    const norm = normalizePramRecord(item);
    for (const k of KATEGORI_LIST) {
      tunai[k.key] += norm.tunai[k.key];
      nonTunai[k.key] += norm.nonTunai[k.key];
    }
    totalTunai += norm.totalTunai;
    totalNonTunai += norm.totalNonTunai;
    totalRit += norm.totalHalte;
    totalTurunRit += Number(item.penumpangTurun) || 0;
    totalTransitRit += Number(item.penumpangTransit) || 0;
    totalPPTRit += Number(item.penumpangPPT) || 0;
  }

  return {
    tunai,
    nonTunai,
    totalTunai,
    totalNonTunai,
    totalRit,
    totalTurunRit,
    totalTransitRit,
    totalPPTRit,
  };
}

export interface PramujasaTurunAkhirResult {
  found: boolean;
  pnpTurun: number;
  idHalte?: string;
  namaHalte?: string;
  source: 'server' | 'local' | 'none';
}

interface RawPramDetailCandidate {
  idHalte?: unknown;
  ID_HALTE?: unknown;
  namaHalte?: unknown;
  NAMA_HALTE?: unknown;
  pnpTurun?: unknown;
  penumpangTurun?: unknown;
  TOTAL_TURUN?: unknown;
  totalTurun?: unknown;
  PNP_TURUN?: unknown;
  jamTiba?: unknown;
  JAM_TIBA?: unknown;
  waktuKirim?: unknown;
  idDetail?: unknown;
  ID_DETAIL?: unknown;
  createdAt?: unknown;
  CREATED_AT?: unknown;
  updatedAt?: unknown;
  UPDATED_AT?: unknown;
}

function parseDetailSortScore(
  item: RawPramDetailCandidate,
  orderWeight: number
): { tsMs: number; jamMin: number; orderWeight: number } {
  const idDet = String(item.idDetail ?? item.ID_DETAIL ?? '');
  const mId = idDet.match(/(\d{10,13})/);
  let tsMs = mId ? parseInt(mId[1], 10) || 0 : 0;

  const tsRaw = String(
    item.updatedAt ?? item.UPDATED_AT ?? item.createdAt ?? item.CREATED_AT ?? ''
  ).trim();
  if (!tsMs && tsRaw) {
    const parsed = Date.parse(tsRaw.replace(' ', 'T'));
    if (!isNaN(parsed)) tsMs = parsed;
  }

  const jamRaw = String(item.jamTiba ?? item.JAM_TIBA ?? item.waktuKirim ?? '').trim();
  const jamMin = jamKeMenit(jamRaw) ?? -1;

  return { tsMs, jamMin, orderWeight };
}

function compareScoreDesc(
  a: { tsMs: number; jamMin: number; orderWeight: number },
  b: { tsMs: number; jamMin: number; orderWeight: number }
): number {
  if (a.tsMs !== b.tsMs) return b.tsMs - a.tsMs;
  if (a.jamMin !== b.jamMin) return b.jamMin - a.jamMin;
  return b.orderWeight - a.orderWeight;
}

export function pickPramujasaTurunHalteAkhir(
  items: RawPramDetailCandidate[],
  arah?: string,
  terminalAkhir?: string,
  newestLastOrder = true
): { pnpTurun: number; idHalte: string; namaHalte: string } | null {
  if (!Array.isArray(items) || items.length === 0) return null;

  const termUp = String(terminalAkhir || '').toUpperCase().trim();
  const arahUp = String(arah || '').toUpperCase().trim();
  const targetArah: 'BP' | 'BK' | '' =
    termUp.includes('BULUPITU') || arahUp === 'BP'
      ? 'BP'
      : termUp.includes('BUKATEJA') || arahUp === 'BK'
      ? 'BK'
      : '';

  const normalized = items.map((item, idx) => {
    const idHalte = String(item.idHalte ?? item.ID_HALTE ?? '').toUpperCase().trim();
    const namaHalte = String(item.namaHalte ?? item.NAMA_HALTE ?? '').trim();
    const namaUp = namaHalte.toUpperCase();
    const rawTurun =
      item.pnpTurun ??
      item.penumpangTurun ??
      item.TOTAL_TURUN ??
      item.totalTurun ??
      item.PNP_TURUN;
    const pnpTurun = Math.max(0, parseInt(String(rawTurun ?? 0), 10) || 0);
    const orderWeight = newestLastOrder ? idx : items.length - idx;
    return {
      idHalte,
      namaHalte,
      namaUp,
      pnpTurun,
      score: parseDetailSortScore(item, orderWeight),
    };
  });

  const pickBest = (list: typeof normalized) => {
    if (list.length === 0) return null;
    const sorted = list.slice().sort((a, b) => compareScoreDesc(a.score, b.score));
    return sorted[0];
  };

  if (targetArah === 'BK') {
    const matchBk = normalized.filter(
      (x) => x.idHalte === 'HT24' || x.namaUp.includes('BUKATEJA')
    );
    const bestBk = pickBest(matchBk);
    if (bestBk) {
      return {
        pnpTurun: bestBk.pnpTurun,
        idHalte: bestBk.idHalte,
        namaHalte: bestBk.namaHalte || 'TERMINAL BUKATEJA',
      };
    }
  } else if (targetArah === 'BP') {
    const matchBp = normalized.filter(
      (x) => x.idHalte === 'HT01' || x.namaUp.includes('BULUPITU')
    );
    const bestBp = pickBest(matchBp);
    if (bestBp) {
      return {
        pnpTurun: bestBp.pnpTurun,
        idHalte: bestBp.idHalte,
        namaHalte: bestBp.namaHalte || 'TERMINAL BULUPITU',
      };
    }
    const matchHt66 = normalized.filter((x) => x.idHalte === 'HT66');
    const bestHt66 = pickBest(matchHt66);
    if (bestHt66) {
      return {
        pnpTurun: bestHt66.pnpTurun,
        idHalte: bestHt66.idHalte,
        namaHalte: bestHt66.namaHalte || 'HT66',
      };
    }
  }

  const bestFallback = pickBest(normalized);
  if (!bestFallback) return null;
  return {
    pnpTurun: bestFallback.pnpTurun,
    idHalte: bestFallback.idHalte,
    namaHalte: bestFallback.namaHalte,
  };
}

export async function fetchPramujasaPnpTurunAkhir(
  idPerjalanan: string,
  arah?: string,
  terminalAkhir?: string
): Promise<PramujasaTurunAkhirResult> {
  const idClean = String(idPerjalanan || '').trim();
  const idUp = idClean.toUpperCase();
  if (!idClean) {
    return { found: false, pnpTurun: 0, source: 'none' };
  }

  const arahParam = String(arah || '').trim();
  const termParam = String(terminalAkhir || '').trim();

  if (API_PRAMUJASA) {
    try {
      const url =
        `${API_PRAMUJASA}?action=getPnpTurunAkhir` +
        `&id_perjalanan=${encodeURIComponent(idClean)}` +
        `&idPerjalanan=${encodeURIComponent(idClean)}` +
        (arahParam ? `&arah=${encodeURIComponent(arahParam)}` : '') +
        (termParam ? `&terminal_akhir=${encodeURIComponent(termParam)}` : '') +
        `&t=${Date.now()}`;
      const res = await getAppsScriptJson<Record<string, unknown>>(url, 8000);

      if (res && res.tidakKetemu !== true && res.found !== false && !res.error) {
        const directRaw =
          res.pnpTurun ??
          res.pnp_turun ??
          res.turunHalteAkhir ??
          res.totalTurunAkhir ??
          res.TOTAL_TURUN;
        if (
          directRaw !== undefined &&
          directRaw !== null &&
          String(directRaw).trim() !== '' &&
          !isNaN(Number(directRaw))
        ) {
          return {
            found: true,
            pnpTurun: Math.max(0, Math.round(Number(directRaw)) || 0),
            idHalte: String(res.idHalte ?? res.ID_HALTE ?? '').trim() || undefined,
            namaHalte: String(res.namaHalte ?? res.NAMA_HALTE ?? '').trim() || undefined,
            source: 'server',
          };
        }

        const listCand = res.detailList ?? res.details ?? res.rows ?? res.data;
        if (Array.isArray(listCand) && listCand.length > 0) {
          const picked = pickPramujasaTurunHalteAkhir(
            listCand as RawPramDetailCandidate[],
            arahParam,
            termParam,
            true
          );
          if (picked) {
            return {
              found: true,
              pnpTurun: picked.pnpTurun,
              idHalte: picked.idHalte || undefined,
              namaHalte: picked.namaHalte || undefined,
              source: 'server',
            };
          }
        }
      }
    } catch {
      // fallback to local storage below
    }
  }

  const localList = bacaStorage<PramujasaRecord>(STORAGE_PRAM_KEY).filter(
    (item) => item && String(item.idPerjalanan || '').toUpperCase().trim() === idUp
  );
  if (localList.length > 0) {
    const picked = pickPramujasaTurunHalteAkhir(
      localList as unknown as RawPramDetailCandidate[],
      arahParam,
      termParam,
      false
    );
    if (picked) {
      return {
        found: true,
        pnpTurun: picked.pnpTurun,
        idHalte: picked.idHalte || undefined,
        namaHalte: picked.namaHalte || undefined,
        source: 'local',
      };
    }
  }

  return { found: false, pnpTurun: 0, source: 'none' };
}

export function kompresGambarFile(
  file: File,
  maxDim = 360,
  kualitas = 0.42,
  maxChars = 9000
): Promise<{ dataUrl: string; width: number; height: number; kb: number }> {
  return new Promise((resolve, reject) => {
    const HARD_SHEET_CELL_LIMIT = 45000;
    const renderAdaptive = (img: HTMLImageElement) => {
      const origW = img.naturalWidth || img.width || 800;
      const origH = img.naturalHeight || img.height || 800;
      const attempts: [number, number][] = [
        [maxDim, kualitas],
        [400, 0.44],
        [320, 0.36],
        [240, 0.28],
        [180, 0.22],
        [150, 0.2],
        [120, 0.16],
        [96, 0.14],
        [72, 0.12],
      ];

      let bestUrl = '';
      let bestW = origW;
      let bestH = origH;

      for (const [dimLimit, q] of attempts) {
        let w = origW;
        let h = origH;
        if (w > dimLimit || h > dimLimit) {
          if (w >= h) {
            h = Math.max(1, Math.round((h * dimLimit) / w));
            w = dimLimit;
          } else {
            w = Math.max(1, Math.round((w * dimLimit) / h));
            h = dimLimit;
          }
        }
        try {
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
            const candidate = canvas.toDataURL('image/jpeg', q);
            if (candidate.startsWith('data:image/')) {
              if (!bestUrl || candidate.length < bestUrl.length) {
                bestUrl = candidate;
                bestW = w;
                bestH = h;
              }
              if (candidate.length <= maxChars && candidate.length <= HARD_SHEET_CELL_LIMIT) {
                const kb = Math.max(1, Math.round((candidate.length * 3) / 4 / 1024));
                return { dataUrl: candidate, width: w, height: h, kb };
              }
            }
          }
        } catch {
          // continue trying smaller target
        }
      }

      if (bestUrl && bestUrl.length <= HARD_SHEET_CELL_LIMIT) {
        const kb = Math.max(1, Math.round((bestUrl.length * 3) / 4 / 1024));
        return { dataUrl: bestUrl, width: bestW, height: bestH, kb };
      }
      return null;
    };

    const compressFromSrc = (srcUrl: string, shouldRevoke: boolean, isFallback: boolean) => {
      const img = new Image();
      img.onload = () => {
        const result = renderAdaptive(img);
        if (shouldRevoke) {
          try {
            URL.revokeObjectURL(srcUrl);
          } catch {
            // ignore
          }
        }
        if (result) {
          resolve(result);
          return;
        }
        if (!isFallback) {
          readWithFileReader();
        } else {
          reject(new Error('Gagal mengompres gambar agar muat di database.'));
        }
      };
      img.onerror = () => {
        if (shouldRevoke) {
          try {
            URL.revokeObjectURL(srcUrl);
          } catch {
            // ignore
          }
        }
        if (!isFallback) {
          readWithFileReader();
        } else {
          reject(new Error('Terjadi kesalahan saat memuat gambar.'));
        }
      };
      img.src = srcUrl;
    };

    const readWithFileReader = () => {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const rawUrl = String(evt.target?.result || '');
        if (!rawUrl) {
          reject(new Error('Gagal membaca file gambar.'));
          return;
        }
        compressFromSrc(rawUrl, false, true);
      };
      reader.onerror = () => reject(new Error('Terjadi kesalahan saat memuat gambar.'));
      reader.readAsDataURL(file);
    };

    try {
      if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
        const objUrl = URL.createObjectURL(file);
        compressFromSrc(objUrl, true, false);
        return;
      }
    } catch {
      // fall through to FileReader
    }
    readWithFileReader();
  });
}

function escapeBackupHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface AntengBackupStats {
  timer: number;
  ppa: number;
  pramujasa: number;
  kasir: number;
  total: number;
}

export function getLocalBackupStats(): AntengBackupStats {
  const timer = bacaStorage<Record<string, unknown>>(STORAGE_TIMER_KEY).length;
  const ppa = bacaStorage<Record<string, unknown>>(STORAGE_PPA_KEY).length;
  const pramujasa = bacaStorage<Record<string, unknown>>(STORAGE_PRAM_KEY).length;
  const kasir = bacaStorage<Record<string, unknown>>(STORAGE_KASIR_KEY).length;
  return {
    timer,
    ppa,
    pramujasa,
    kasir,
    total: timer + ppa + pramujasa + kasir,
  };
}

export function downloadHtmlBackupData(): { filename: string; stats: AntengBackupStats } {
  const timerData = bacaStorage<Record<string, unknown>>(STORAGE_TIMER_KEY);
  const ppaData = bacaStorage<Record<string, unknown>>(STORAGE_PPA_KEY);
  const pramData = bacaStorage<PramujasaRecord>(STORAGE_PRAM_KEY);
  const kasirData = bacaStorage<Record<string, unknown>>(STORAGE_KASIR_KEY);

  const now = new Date();
  const stamp = `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}-${pad2(now.getHours())}${pad2(now.getMinutes())}`;
  const waktuLabel = timestampSekarang();
  const filename = `backup-data-teman-anteng-${stamp}.html`;

  const snapshot = {
    app: 'TEMAN ANTENG - Teknologi Manajemen Transjateng',
    exportedAt: waktuLabel,
    version: 1,
    data: {
      [STORAGE_TIMER_KEY]: timerData,
      [STORAGE_PPA_KEY]: ppaData,
      [STORAGE_PRAM_KEY]: pramData,
      [STORAGE_KASIR_KEY]: kasirData,
    },
  };

  const jsonEmbedded = JSON.stringify(snapshot).replace(/<\/script/gi, '<\\/script');

  const timerRows = timerData
    .map(
      (d) =>
        `<tr><td>${escapeBackupHtml(d.tanggal)}</td><td>${escapeBackupHtml(d.idPerjalanan)}</td><td>${escapeBackupHtml(d.noLambung)} / ${escapeBackupHtml(d.rit)}</td><td>${escapeBackupHtml(d.jadwal)} → ${escapeBackupHtml(d.aktual)}</td><td>${escapeBackupHtml(d.pnpNaik)} / Tr:${escapeBackupHtml(d.pnpTransit)} / Tur:${escapeBackupHtml(d.pnpTurun)}</td><td>${escapeBackupHtml(d.petugas)}</td><td>${escapeBackupHtml(d.status)}</td></tr>`
    )
    .join('');

  const ppaRows = ppaData
    .map(
      (d) =>
        `<tr><td>${escapeBackupHtml(d.tanggal)}</td><td>${escapeBackupHtml(d.idPerjalanan)}</td><td>${escapeBackupHtml(d.pos)}</td><td>${escapeBackupHtml(d.jamTiba)}</td><td>All:${escapeBackupHtml(d.all)} | Naik:${escapeBackupHtml(d.naik)} | Turun:${escapeBackupHtml(d.turun)}</td><td>${escapeBackupHtml(d.headwayPos)}</td><td>${escapeBackupHtml(d.status)}</td></tr>`
    )
    .join('');

  const pramRows = pramData
    .map((d) => {
      const n = normalizePramRecord(d);
      return `<tr><td>${escapeBackupHtml(d.tanggal)}</td><td>${escapeBackupHtml(d.idPerjalanan)}</td><td>${escapeBackupHtml(d.namaHalte)} (${escapeBackupHtml(d.idHalte)})</td><td>${escapeBackupHtml(d.namaPramudi || '-')}</td><td>Tunai ${n.totalTunai} (U:${n.tunai.umum}, B:${n.tunai.buruh}, P:${n.tunai.pelajar}, L:${n.tunai.lansia}, D:${n.tunai.disabilitas}, V:${n.tunai.veteran})</td><td>Non-Tunai ${n.totalNonTunai} (U:${n.nonTunai.umum}, B:${n.nonTunai.buruh}, P:${n.nonTunai.pelajar}, L:${n.nonTunai.lansia}, D:${n.nonTunai.disabilitas}, V:${n.nonTunai.veteran})</td><td>Naik:${n.totalHalte} | Turun:${escapeBackupHtml(d.penumpangTurun)}</td><td>${escapeBackupHtml(d.status)}</td></tr>`;
    })
    .join('');

  const kasirRows = kasirData
    .map(
      (d) =>
        `<tr><td>${escapeBackupHtml(d.tanggal)}</td><td>${escapeBackupHtml(d.idPerjalanan)}</td><td>${escapeBackupHtml(d.noLambung)} / ${escapeBackupHtml(d.rit)}</td><td>Tunai: ${escapeBackupHtml(formatRupiah(Number(d.setoranTunai) || 0))}</td><td>Non-Tunai: ${escapeBackupHtml(formatRupiah(Number(d.setoranNonTunai) || 0))}</td><td>${escapeBackupHtml(formatRupiah(Number(d.totalPendapatan) || 0))} (${escapeBackupHtml(d.totalPenumpang)} pnp)</td><td>${escapeBackupHtml(d.statusKirim)}</td></tr>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Backup Data TEMAN ANTENG (${escapeBackupHtml(stamp)})</title>
<style>
  body{font-family:Segoe UI,Arial,sans-serif;background:#f8fafc;color:#0f172a;margin:0;padding:20px}
  .wrap{max-width:1100px;margin:0 auto;background:#fff;border:1px solid #cbd5e1;border-radius:16px;padding:24px}
  h1{margin:0 0 6px;font-size:22px;color:#b91c1c}
  .meta{color:#475569;font-size:13px;margin-bottom:18px}
  .cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-bottom:20px}
  .card{background:#f1f5f9;border:1px solid #cbd5e1;border-radius:12px;padding:12px;text-align:center}
  .card b{display:block;font-size:22px;color:#0f172a}
  .card span{font-size:12px;color:#475569;font-weight:700}
  h2{font-size:16px;margin:22px 0 8px;padding-bottom:6px;border-bottom:2px solid #e2e8f0}
  .tbl-wrap{overflow-x:auto}
  table{width:100%;border-collapse:collapse;font-size:12px}
  th,td{border:1px solid #cbd5e1;padding:7px 9px;text-align:left;vertical-align:top}
  th{background:#f8fafc;font-weight:800}
  .empty{color:#64748b;font-style:italic;font-size:13px;padding:10px 0}
</style>
</head>
<body>
<div class="wrap">
  <h1>BACKUP DATA OPERASIONAL - TEMAN ANTENG</h1>
  <div class="meta">Waktu Ekspor: <b>${escapeBackupHtml(waktuLabel)}</b> · File HTML ini dapat dibuka kapan saja sebagai arsip dan juga bisa di-restore kembali di layar Login TEMAN ANTENG.</div>
  <div class="cards">
    <div class="card"><b>${timerData.length}</b><span>Data Timer</span></div>
    <div class="card"><b>${ppaData.length}</b><span>Data PPA</span></div>
    <div class="card"><b>${pramData.length}</b><span>Data Pramujasa</span></div>
    <div class="card"><b>${kasirData.length}</b><span>Data Kasir</span></div>
  </div>
  <h2>1. Riwayat Timer</h2>
  ${timerRows ? `<div class="tbl-wrap"><table><thead><tr><th>Tanggal</th><th>ID Perjalanan</th><th>Bus / Rit</th><th>Jadwal → Aktual</th><th>Penumpang</th><th>Petugas</th><th>Status</th></tr></thead><tbody>${timerRows}</tbody></table></div>` : `<div class="empty">Belum ada data Timer di perangkat ini.</div>`}
  <h2>2. Riwayat PPA</h2>
  ${ppaRows ? `<div class="tbl-wrap"><table><thead><tr><th>Tanggal</th><th>ID Perjalanan</th><th>POS</th><th>Jam Tiba</th><th>Penumpang</th><th>Headway</th><th>Status</th></tr></thead><tbody>${ppaRows}</tbody></table></div>` : `<div class="empty">Belum ada data PPA di perangkat ini.</div>`}
  <h2>3. Riwayat Pramujasa (Termasuk Draft Sementara Per Halte)</h2>
  ${pramRows ? `<div class="tbl-wrap"><table><thead><tr><th>Tanggal</th><th>ID Perjalanan</th><th>Halte</th><th>Pramudi</th><th>Tunai</th><th>Non-Tunai</th><th>Total</th><th>Status</th></tr></thead><tbody>${pramRows}</tbody></table></div>` : `<div class="empty">Belum ada data Pramujasa di perangkat ini.</div>`}
  <h2>4. Riwayat Setoran Kasir</h2>
  ${kasirRows ? `<div class="tbl-wrap"><table><thead><tr><th>Tanggal</th><th>ID Perjalanan</th><th>Bus / Rit</th><th>Setoran Tunai</th><th>Setoran Non-Tunai</th><th>Total</th><th>Status</th></tr></thead><tbody>${kasirRows}</tbody></table></div>` : `<div class="empty">Belum ada data Kasir di perangkat ini.</div>`}
</div>
<script id="anteng-backup-json" type="application/json">${jsonEmbedded}</script>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  return {
    filename,
    stats: {
      timer: timerData.length,
      ppa: ppaData.length,
      pramujasa: pramData.length,
      kasir: kasirData.length,
      total: timerData.length + ppaData.length + pramData.length + kasirData.length,
    },
  };
}

export function restoreBackupFromFileText(fileText: string): AntengBackupStats {
  let jsonText = fileText.trim();
  const match = fileText.match(/<script[^>]*id=["']anteng-backup-json["'][^>]*>([\s\S]*?)<\/script>/i);
  if (match && match[1]) {
    jsonText = match[1].trim();
  }
  const parsed = JSON.parse(jsonText) as {
    data?: Record<string, unknown[]>;
  };
  if (!parsed || typeof parsed !== 'object' || !parsed.data) {
    throw new Error('Format file backup tidak valid.');
  }
  const keys = [STORAGE_TIMER_KEY, STORAGE_PPA_KEY, STORAGE_PRAM_KEY, STORAGE_KASIR_KEY] as const;
  for (const k of keys) {
    const arr = parsed.data[k];
    if (Array.isArray(arr)) {
      tulisStorage(k, arr);
    }
  }
  return getLocalBackupStats();
}

export function buildWhatsAppSendUrl(message: string): string {
  return `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;
}

export function triggerWhatsAppSend(message: string): void {
  const url = buildWhatsAppSendUrl(message);
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export async function salinTeksClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function getMissingSequence(
  lb: string,
  rit: string,
  tanggal: string,
  riwayat: Array<{ noLambung?: string; rit?: string; tanggal?: string; status?: string }>
): string[] {
  if (lb === 'LBC01' || lb === 'LBCO1' || !lb) return [];
  const regList = LIST_LB.filter((b) => b !== 'LBC01' && b !== 'LBCO1');
  const idx = regList.indexOf(lb);
  if (idx <= 0) return [];

  const precedingLb = regList.slice(0, idx);
  const tglCompact = String(tanggal || '').split('-').join('');
  const ritUp = String(rit || '').toUpperCase().trim();

  return precedingLb.filter((b) => {
    const idPerj = `KOR01-${b}${ritUp}${tglCompact}`;
    const inRiwayat = riwayat.some(
      (r) =>
        r &&
        (!r.tanggal || r.tanggal === tanggal) &&
        String(r.rit || '').toUpperCase().trim() === ritUp &&
        String(r.noLambung || '').toUpperCase().trim() === b &&
        r.status !== 'GAGAL_KIRIM'
    );
    const inSavedTimer = hasSavedIdPerjalanan(IDS_TIMER_KEY, idPerj);
    const inSavedPpa = hasSavedIdPerjalanan(IDS_PPA_KEY, idPerj);
    return !inRiwayat && !inSavedTimer && !inSavedPpa;
  });
}

export function getDefaultUrutHarian(pola = 'REGULER'): MasterUrutItem[] {
  const list: MasterUrutItem[] = [];
  const pUpper = String(pola || 'REGULER').toUpperCase().trim();

  const jadwalBukateja: Record<string, string[]> = {
    R01: ['05:15', '05:25', '05:40', '05:50', '06:00', '06:10', '06:20'],
    R02: ['06:50', '07:05', '07:20', '07:30', '07:45', '07:55', '08:05'],
    R03: ['08:20', '08:35', '08:50', '09:05', '09:15', '09:30', '09:40'],
    R04: ['10:00', '10:15', '10:30', '10:45', '10:55', '11:10', '11:20'],
    R05: ['11:30', '11:45', '12:00', '12:15', '12:25', '12:40', '12:50'],
    R06: ['13:15', '13:30', '13:45', '14:00', '14:10', '14:25', '14:35'],
    R07: ['14:40', '14:55', '15:10', '15:25', '15:35', '15:50', '16:00'],
    R08: ['16:40', '16:55', '17:10', '17:25', '17:35', '17:50', '18:00'],
  };

  let urutBk = 1;
  for (let rIdx = 1; rIdx <= 8; rIdx++) {
    const rKey = `R${pad2(rIdx)}`;
    const startBus = rIdx % 2 === 1 ? 1 : 8;
    const jamList = jadwalBukateja[rKey] || [];
    for (let b = 0; b < 7; b++) {
      const busNum = startBus + b;
      list.push({
        noUrut: urutBk++,
        terminalAwal: 'BUKATEJA',
        terminalAkhir: 'BULUPITU',
        koridor: 'KOR01',
        idArmada: `LB${pad2(busNum)}`,
        rit: rKey,
        polaOperasional: pUpper,
        jamJadwal: jamList[b] || undefined,
        shift: rIdx <= 4 ? 'SHIFT_1' : 'SHIFT_2',
        status: 'AKTIF',
      });
    }
  }

  const jadwalBulupitu: Record<string, string[]> = {
    R01: ['05:15', '05:30', '05:45', '06:00', '06:10', '06:20', '06:35'],
    R02: ['06:50', '07:05', '07:20', '07:30', '07:45', '07:55', '08:05'],
    R03: ['08:20', '08:35', '08:50', '09:05', '09:15', '09:30', '09:45'],
    R04: ['10:00', '10:15', '10:30', '10:45', '10:55', '11:10', '11:20'],
    R05: ['11:15', '11:30', '11:45', '12:00', '12:10', '12:25', '12:40'],
    R06: ['13:15', '13:30', '13:45', '14:00', '14:10', '14:25', '14:35'],
    R07: ['14:40', '14:55', '15:10', '15:25', '15:35', '15:50', '16:05'],
    R08: ['16:40', '16:55', '17:10', '17:25', '17:35', '17:50', '18:00'],
  };

  let urutBp = 1;
  for (let rIdx = 1; rIdx <= 8; rIdx++) {
    const rKey = `R${pad2(rIdx)}`;
    const startBus = rIdx % 2 === 1 ? 8 : 1;
    const jamList = jadwalBulupitu[rKey] || [];
    for (let b = 0; b < 7; b++) {
      const busNum = startBus + b;
      list.push({
        noUrut: urutBp++,
        terminalAwal: 'BULUPITU',
        terminalAkhir: 'BUKATEJA',
        koridor: 'KOR01',
        idArmada: `LB${pad2(busNum)}`,
        rit: rKey,
        polaOperasional: pUpper,
        jamJadwal: jamList[b] || undefined,
        shift: rIdx <= 4 ? 'SHIFT_1' : 'SHIFT_2',
        status: 'AKTIF',
      });
    }
  }

  return list;
}

export async function fetchMasterNoUrutHarian(): Promise<MasterUrutItem[]> {
  const sheetNames = ['NO_URUT_HARIAN', 'No_Urut_Harian', 'URUT_HARIAN', 'NO_URUT'];
  for (const sheetName of sheetNames) {
    try {
      const url = `https://docs.google.com/spreadsheets/d/${MASTER_SHEET_ID}/gviz/tq?tqx=out:json&sheet=${sheetName}&t=${Date.now()}`;
      const res = await fetchWithTimeout(url, undefined, 12000);
      if (!res.ok) continue;
      const txt = await res.text();
      const g = parseGvizJson(txt);
      if (!g || g.status === 'error' || !g.table?.rows) continue;

      const cols = g.table.cols || [];
      const rows = g.table.rows || [];
      const idxMap: Record<string, number> = {};
      for (let c = 0; c < cols.length; c++) {
        const lbl = String(cols[c]?.label || cols[c]?.id || '').toUpperCase().trim();
        if (lbl) idxMap[lbl] = c;
      }

      let startRow = 0;
      if (idxMap['ID_ARMADA'] === undefined && rows.length > 0) {
        const fc = rows[0]?.c || [];
        for (let c = 0; c < fc.length; c++) {
          const lbl = getGvizCellText(fc[c]).toUpperCase().trim();
          if (lbl) idxMap[lbl] = c;
        }
        if (idxMap['ID_ARMADA'] !== undefined) startRow = 1;
      }

      const getVal = (cells: (GvizCell | null)[], key: string, fallbackIdx = -1) => {
        const idx = idxMap[key] !== undefined ? idxMap[key] : fallbackIdx;
        if (idx < 0 || !cells[idx]) return '';
        return getGvizCellText(cells[idx]);
      };

      const items: MasterUrutItem[] = [];
      for (let i = startRow; i < rows.length; i++) {
        const cells = rows[i]?.c || [];
        const armadaRaw = getVal(cells, 'ID_ARMADA', 4).toUpperCase().trim();
        const ritRaw = getVal(cells, 'ID_RIT', 5).toUpperCase().trim();
        if (!armadaRaw || !ritRaw || armadaRaw === 'ID_ARMADA') continue;

        const terminalAwal = (getVal(cells, 'TERMINAL_AWAL', 1) || getTerminalAwalFromMasterRit(armadaRaw, ritRaw)).toUpperCase().trim();
        const terminalAkhir = (getVal(cells, 'TERMINAL_AKHIR', 2) || getTerminalAkhirFromMasterRit(armadaRaw, ritRaw)).toUpperCase().trim();
        const koridor = (getVal(cells, 'ID_KORIDOR', 3) || 'KOR01').toUpperCase().trim();
        const pola = (getVal(cells, 'POLA_OPERASIONAL', 6) || 'REGULER').toUpperCase().trim();
        const jamJadwal = normalisasiJamHHMM(getVal(cells, 'JAM_BERANGKAT', 7)) || getVal(cells, 'JAM_BERANGKAT', 7) || undefined;
        const shift = getVal(cells, 'SHIFT', 8).toUpperCase().trim() || undefined;
        const status = getVal(cells, 'STATUS', 9).toUpperCase().trim() || 'AKTIF';
        const noUrut = parseInt(getVal(cells, 'NO_RIT_HARIAN', 0), 10) || (items.length + 1);

        items.push({
          noUrut,
          terminalAwal,
          terminalAkhir,
          koridor,
          idArmada: armadaRaw,
          rit: ritRaw.startsWith('R') ? ritRaw : `R${pad2(ritRaw)}`,
          polaOperasional: pola,
          jamJadwal,
          shift,
          status,
        });
      }

      if (items.length > 0) return items;
    } catch {
      // try next candidate
    }
  }

  return getDefaultUrutHarian();
}

export async function fetchDataPramujasaDb(): Promise<Record<string, DataPramujasaDbItem>> {
  const map: Record<string, DataPramujasaDbItem> = {};
  const urls = [
    `https://docs.google.com/spreadsheets/d/${DB_PRAMUJASA_SHEET_ID}/gviz/tq?tqx=out:json&sheet=DATA_PRAMUJASA&t=${Date.now()}`,
    `https://docs.google.com/spreadsheets/d/${OPERASIONAL_SHEET_ID}/gviz/tq?tqx=out:json&sheet=DATA_PRAMUJASA&t=${Date.now()}`,
  ];

  for (const url of urls) {
    try {
      const res = await fetchWithTimeout(url, undefined, 10000);
      if (!res.ok) continue;
      const txt = await res.text();
      const g = parseGvizJson(txt);
      if (!g || g.status === 'error' || !g.table?.rows) continue;

      const cols = g.table.cols || [];
      const rows = g.table.rows || [];
      const idxMap: Record<string, number> = {};

      for (let c = 0; c < cols.length; c++) {
        const lbl = String(cols[c]?.label || cols[c]?.id || '').toUpperCase().trim();
        if (lbl) idxMap[lbl] = c;
      }

      let startRow = 0;
      if (idxMap['ID_PERJALANAN'] === undefined && rows.length > 0) {
        const fc = rows[0]?.c || [];
        for (let c = 0; c < fc.length; c++) {
          const lbl = getGvizCellText(fc[c]).toUpperCase().trim();
          if (lbl) idxMap[lbl] = c;
        }
        if (idxMap['ID_PERJALANAN'] !== undefined) startRow = 1;
      }

      const iIdPerj = idxMap['ID_PERJALANAN'] ?? 3;
      const iTgl = idxMap['TANGGAL'] ?? idxMap['TANGGAL_OPERASIONAL'] ?? 1;
      const iKor = idxMap['KORIDOR'] ?? idxMap['ID_KORIDOR'] ?? 2;
      const iLb = idxMap['ID_ARMADA'] ?? 4;
      const iRit = idxMap['RIT'] ?? idxMap['ID_RIT'] ?? 5;
      const iShift = idxMap['SHIFT'] ?? 6;
      const iPetugas = idxMap['ID_PRAMUJASA'] ?? idxMap['PRAMUJASA'] ?? 7;
      const iStatus = idxMap['STATUS_VALIDASI'] ?? idxMap['STATUS_PERJALANAN'] ?? 25;

      for (let i = startRow; i < rows.length; i++) {
        const cells = rows[i]?.c || [];
        const idPerj = getGvizCellText(cells[iIdPerj]).trim();
        if (!idPerj || idPerj.toUpperCase() === 'ID_PERJALANAN') continue;
        const lb = getGvizCellText(cells[iLb]).trim().toUpperCase();
        const rit = getGvizCellText(cells[iRit]).trim().toUpperCase();
        const tgl = getGvizCellText(cells[iTgl]).trim();
        const status = getGvizCellText(cells[iStatus]).trim();
        const item: DataPramujasaDbItem = {
          idPerjalanan: idPerj,
          tanggal: tgl,
          koridor: getGvizCellText(cells[iKor]).trim().toUpperCase(),
          noLambung: lb,
          rit: rit,
          shift: getGvizCellText(cells[iShift]).trim(),
          petugas: getGvizCellText(cells[iPetugas]).trim(),
          statusValidasi: status,
        };
        map[idPerj.toUpperCase()] = item;
        if (lb && rit) {
          map[`${lb}|${rit}`] = item;
          if (tgl) {
            map[`${tgl}|${lb}|${rit}`] = item;
          }
        }
      }

      if (Object.keys(map).length > 0) {
        break; // Successfully loaded
      }
    } catch {
      // try next
    }
  }

  return map;
}

export interface ResolveQueueSlotParams {
  queue: MasterUrutItem[];
  tanggal: string;
  koridor?: string;
  terminalAwal?: string;
  targetPos?: string;
  pola?: string;
  doneEntries: Array<{
    tanggal?: string;
    noLambung?: string;
    rit?: string;
    koridor?: string;
    idPerjalanan?: string;
    idPerjalananAsal?: string;
    pos?: string;
    status?: string;
    waktuKirim?: string;
    idTransaksi?: string;
  }>;
  savedIds?: Record<string, boolean>;
  dataPramujasaDb?: Record<string, DataPramujasaDbItem>;
}

export function resolveNextLockedQueueSlot(
  params: ResolveQueueSlotParams
): MasterUrutItem | null {
  const { queue, tanggal, koridor = 'KOR01', terminalAwal, targetPos, pola, doneEntries, savedIds = {} } = params;
  if (!Array.isArray(queue) || queue.length === 0) return null;

  const tglCompact = String(tanggal || '').split('-').join('');
  const korUp = String(koridor || 'KOR01').toUpperCase().trim();
  const polaUp = String(pola || '').toUpperCase().trim();

  let targetTerm = String(terminalAwal || '').toUpperCase().trim();
  if (!targetTerm && targetPos) {
    const posUp = String(targetPos).toUpperCase();
    if (posUp.includes('BK_BP') || posUp.endsWith('_BP')) targetTerm = 'BUKATEJA';
    else if (posUp.includes('BP_BK') || posUp.endsWith('_BK')) targetTerm = 'BULUPITU';
  }

  const filteredQueue = queue.filter((item) => {
    if (item.koridor && korUp && item.koridor !== korUp) return false;
    if (targetTerm && item.terminalAwal && item.terminalAwal !== targetTerm) return false;
    if (polaUp && item.polaOperasional && item.polaOperasional !== polaUp && item.polaOperasional !== 'REGULER') {
      return false;
    }
    return true;
  });

  if (filteredQueue.length === 0) return null;

  const doneSet = new Set<string>();
  const doneList: Array<{ lb: string; rit: string; idPerj: string }> = [];

  for (const entry of doneEntries || []) {
    if (!entry || entry.status === 'GAGAL_KIRIM') continue;
    if (entry.tanggal && tanggal && entry.tanggal !== tanggal) continue;

    if (targetPos && entry.pos && entry.pos !== targetPos) continue;

    const lbDirect = String(entry.noLambung || '').toUpperCase().trim();
    const lbReplaced = String(entry.idPerjalananAsal || '').toUpperCase().trim();
    const ritDirect = String(entry.rit || '').toUpperCase().trim();
    const idPerj = String(entry.idPerjalanan || '').toUpperCase().trim();

    if (lbDirect && ritDirect) {
      doneSet.add(`${lbDirect}|${ritDirect}`);
      doneList.push({ lb: lbDirect, rit: ritDirect, idPerj });
    }
    if (lbReplaced && ritDirect) {
      doneSet.add(`${lbReplaced}|${ritDirect}`);
      doneList.push({ lb: lbReplaced, rit: ritDirect, idPerj });
    }
    if (idPerj) {
      doneSet.add(idPerj);
    }
  }

  // 1. Cari slot dari riwayat input terakhir (most recently saved trip)
  let latestRecordedIdx = -1;
  for (const doneItem of doneList) {
    const idx = filteredQueue.findIndex(
      (slot) =>
        (slot.idArmada.toUpperCase() === doneItem.lb || slot.idArmada.toUpperCase() === doneItem.idPerj) &&
        slot.rit.toUpperCase() === doneItem.rit
    );
    if (idx !== -1) {
      latestRecordedIdx = idx;
      break;
    }
  }

  // 2. Jika tidak ditemukan dari list urutan teratas, cari index tertinggi yang sudah tercatat
  if (latestRecordedIdx === -1) {
    for (let i = filteredQueue.length - 1; i >= 0; i--) {
      const slot = filteredQueue[i];
      const expectedId = `${slot.koridor || korUp}-${slot.idArmada}${slot.rit}${tglCompact}`;
      const keyCombo = `${slot.idArmada}|${slot.rit}`;

      const isDone =
        doneSet.has(keyCombo) ||
        doneSet.has(expectedId) ||
        Boolean(savedIds[expectedId]) ||
        (!targetPos && hasSavedIdPerjalanan(IDS_TIMER_KEY, expectedId));

      if (isDone) {
        latestRecordedIdx = i;
        break;
      }
    }
  }

  // 3. Jika ada input terakhir (misal LB10 R05 pada index 30), ambil urutan berikutnya (LB11 R05 pada index 31)
  if (latestRecordedIdx >= 0) {
    const nextIdx = latestRecordedIdx + 1;
    if (nextIdx < filteredQueue.length) {
      return filteredQueue[nextIdx];
    }
    return filteredQueue[filteredQueue.length - 1];
  }

  // Jika belum ada input hari ini, mulai dari urutan pertama (No Urut #1)
  return filteredQueue[0];
}

export function getNextQueueSlotAfterLastRecorded(
  params: ResolveQueueSlotParams
): MasterUrutItem | null {
  return resolveNextLockedQueueSlot(params);
}