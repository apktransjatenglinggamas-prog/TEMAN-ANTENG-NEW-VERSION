// KasirScreen.tsx — 4 JENIS (Tunai, Non-Tunai, Manual, PPT).
// Total Penumpang & Total Setoran = Tunai + Non-Tunai + Manual.
// PPT terpisah, Rp-nya 0, tidak masuk total.
// Manual & PPT per kategori disimpan di record (field rincianManualPnp / rincianPptPnp).
// BLOK JENIS BISA DILIPAT: tiap jenis punya tombol Lihat / Sembunyikan supaya halaman pendek di HP. Menutup blok TIDAK menghapus isi input.
// PERUBAHAN NOMOR 3 SAJA (duplikat ID_PERJALANAN): handleSimpan kini cek dulu ke server (GET ?action=cek_id_perjalanan) + cek lokal, dan Apps Script doPost juga menolak kalau ID sudah ada di DB_KASIR. Selain itu tidak ada yang diubah.
// KL1: tombol LIHAT KL1 -> tampil persis seperti Sheet KL 1 FIX, otomatis Landscape + langsung siap print (window.print).
import { ChangeEvent, Fragment, useEffect, useMemo, useRef, useState } from 'react';
import {
ArrowLeft,
Bus,
Camera,
ChevronDown,
ChevronUp,
CreditCard,
Filter,
Image as ImageIcon,
Layers,
PackageSearch,
RotateCcw,
Search,
Trash2,
Users,
Wallet,
} from 'lucide-react';
import {
KasirRecord,
KategoriCounts,
KategoriKey,
LostFoundData,
MasterPramujasaItem,
OperasionalMap,
ToastType,
} from '../types/anteng';
import {
API_KASIR,
API_PRAMUJASA,
IDS_KASIR_KEY,
KATEGORI_LIST,
LIST_KORIDOR,
LIST_LB,
LIST_RIT,
STORAGE_KASIR_KEY,
bacaStorage,
cacheLfPhoto,
clearLfPhotoCache,
emptyKategoriCounts,
findOperasionalRecord,
formatRupiah,
getAppsScriptJson,
hasSavedIdPerjalanan,
jamSekarangHHMM,
kompresGambarFile,
markSavedIdPerjalanan,
postAppsScriptJson,
resolveLfPhotoUrl,
tglHariIni,
timestampSekarang,
tulisStorage,
getTerminalAkhirFromMasterRit,
} from '../utils/anteng';
import { BrandLogo } from './BrandLogo';


const KASIR_DRAFT_KEY = 'anteng_kasir_draft';


interface KasirDraft {
tanggal: string;
koridor: string;
lb: string;
rit: string;
shift?: string;
tunaiPnp: KategoriCounts;
nonTunaiPnp: KategoriCounts;
qrisPnp?: KategoriCounts;
tapPnp?: KategoriCounts;
siAntengPnp?: KategoriCounts;
manualPnp: KategoriCounts;
pptPnp: KategoriCounts;
ket: string;
adaLF: boolean;
lfJam: string;
lfKategori: string;
lfNamaBarang: string;
lfWarna: string;
lfMerek: string;
lfLokasi: string;
lfDetail: string;
lfFoto1: { url: string; info: string };
lfFoto2: { url: string; info: string };
lfDitemukanOleh: string;
lfPenerima: string;
lfStatus: string;
lfCatatan: string;
}


function readKasirDraft(today: string): Partial {
try {
const raw =
sessionStorage.getItem(KASIR_DRAFT_KEY) || localStorage.getItem(KASIR_DRAFT_KEY);
if (!raw) return {};
const parsed = JSON.parse(raw) as Partial;
if (parsed && parsed.tanggal === today) {
const f1 = resolveLfPhotoUrl('kasir_draft', 1, parsed.lfFoto1?.url) || '-';
const f2 = resolveLfPhotoUrl('kasir_draft', 2, parsed.lfFoto2?.url) || '-';
return {
...parsed,
lfFoto1: { url: f1, info: f1 !== '-' ? parsed.lfFoto1?.info || '' : '' },
lfFoto2: { url: f2, info: f2 !== '-' ? parsed.lfFoto2?.info || '' : '' },
};
}
} catch {
// ignore
}
return {};
}


function writeKasirDraft(draft: KasirDraft | null) {
try {
if (!draft) {
sessionStorage.removeItem(KASIR_DRAFT_KEY);
localStorage.removeItem(KASIR_DRAFT_KEY);
clearLfPhotoCache('kasir_draft', 1);
clearLfPhotoCache('kasir_draft', 2);
return;
}
if (draft.lfFoto1?.url && draft.lfFoto1.url !== '-') {
cacheLfPhoto('kasir_draft', 1, draft.lfFoto1.url);
} else {
clearLfPhotoCache('kasir_draft', 1);
}
if (draft.lfFoto2?.url && draft.lfFoto2.url !== '-') {
cacheLfPhoto('kasir_draft', 2, draft.lfFoto2.url);
} else {
clearLfPhotoCache('kasir_draft', 2);
}
const serialized = JSON.stringify(draft);
let savedToSession = false;
try {
sessionStorage.setItem(KASIR_DRAFT_KEY, serialized);
savedToSession = true;
} catch {
// ignore session quota
}
try {
localStorage.setItem(KASIR_DRAFT_KEY, serialized);
} catch {
const compactDraft: KasirDraft = {
...draft,
lfFoto1: {
url: draft.lfFoto1.url.startsWith('data:image/') ? '[Tersimpan di Sesi]' : draft.lfFoto1.url,
info: draft.lfFoto1.info,
},
lfFoto2: {
url: draft.lfFoto2.url.startsWith('data:image/') ? '[Tersimpan di Sesi]' : draft.lfFoto2.url,
info: draft.lfFoto2.info,
},
};
const textSerialized = JSON.stringify(compactDraft);
if (!savedToSession) {
try {
sessionStorage.setItem(KASIR_DRAFT_KEY, textSerialized);
} catch {
// ignore
}
}
localStorage.setItem(KASIR_DRAFT_KEY, textSerialized);
}
} catch {
// ignore storage errors
}
}


export interface CategoryBreakdownRow {
key: KategoriKey;
label: string;
tarif: number;
tunaiPnp: number;
tunaiRp: number;
nonTunaiPnp: number;
nonTunaiRp: number;
manualPnp: number;
manualRp: number;
pptPnp: number;
totalPnp: number;
totalRp: number;
}


export function computeCategoryBreakdown(records: KasirRecord[]) {
const rows: CategoryBreakdownRow[] = KATEGORI_LIST.map((kat) => {
let tunaiPnp = 0;
let tunaiRp = 0;
let nonTunaiPnp = 0;
let nonTunaiRp = 0;
let manualPnp = 0;
let manualRp = 0;
let pptPnp = 0;

for (const rec of records) {
// Field Manual/PPT belum ada di KasirRecord lama -> baca lewat cast agar
// record lama (tanpa field itu) tetap terbaca sebagai 0.
const loose = rec as unknown as Record<
string,
Record<string, number> | undefined
>;
const tp = Number(rec.rincianTunaiPnp?.[kat.key]) || 0;
const tr =
rec.rincianTunaiRp?.[kat.key] !== undefined
? Number(rec.rincianTunaiRp[kat.key]) || 0
: tp * kat.tarif;

const ntp = Number(rec.rincianNonTunaiPnp?.[kat.key]) || 0;
const ntr =
rec.rincianNonTunaiRp?.[kat.key] !== undefined
? Number(rec.rincianNonTunaiRp[kat.key]) || 0
: ntp * kat.tarif;

const mp = Number(loose.rincianManualPnp?.[kat.key]) || 0;
const mr =
loose.rincianManualRp?.[kat.key] !== undefined
? Number(loose.rincianManualRp[kat.key]) || 0
: mp * kat.tarif;

const pp = Number(loose.rincianPptPnp?.[kat.key]) || 0;

tunaiPnp += tp;
tunaiRp += tr;
nonTunaiPnp += ntp;
nonTunaiRp += ntr;
manualPnp += mp;
manualRp += mr;
pptPnp += pp;
}


return {
key: kat.key,
label: kat.label,
tarif: kat.tarif,
tunaiPnp,
tunaiRp,
nonTunaiPnp,
nonTunaiRp,
manualPnp,
manualRp,
pptPnp,
// Total Pnp & Total Setoran HANYA Tunai + Non-Tunai + Manual.
// PPT terpisah, tidak masuk total.
totalPnp: tunaiPnp + nonTunaiPnp + manualPnp,
totalRp: tunaiRp + nonTunaiRp + manualRp,
};
});


const subtotalTunaiPnp = rows.reduce((acc, r) => acc + r.tunaiPnp, 0);
const subtotalTunaiRp = rows.reduce((acc, r) => acc + r.tunaiRp, 0);
const subtotalNonTunaiPnp = rows.reduce((acc, r) => acc + r.nonTunaiPnp, 0);
const subtotalNonTunaiRp = rows.reduce((acc, r) => acc + r.nonTunaiRp, 0);
const subtotalManualPnp = rows.reduce((acc, r) => acc + r.manualPnp, 0);
const subtotalManualRp = rows.reduce((acc, r) => acc + r.manualRp, 0);
const subtotalPptPnp = rows.reduce((acc, r) => acc + r.pptPnp, 0);
const totalPnp = subtotalTunaiPnp + subtotalNonTunaiPnp + subtotalManualPnp;
const totalRp = subtotalTunaiRp + subtotalNonTunaiRp + subtotalManualRp;


return {
rows,
subtotalTunaiPnp,
subtotalTunaiRp,
subtotalNonTunaiPnp,
subtotalNonTunaiRp,
subtotalManualPnp,
subtotalManualRp,
subtotalPptPnp,
totalPnp,
totalRp,
};
}



// ===== KL1: TERBILANG + TIPE DATA + TAMPILAN CETAK =====
function terbilangKL1(n: number): string {
const satuan = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas'];
const nn = Math.floor(Math.abs(n) || 0);
if (nn < 12) return satuan[nn];
if (nn < 20) return terbilangKL1(nn - 10) + ' Belas';
if (nn < 100) return (terbilangKL1(Math.floor(nn / 10)) + ' Puluh ' + terbilangKL1(nn % 10)).trim();
if (nn < 200) return ('Seratus ' + terbilangKL1(nn - 100)).trim();
if (nn < 1000) return (terbilangKL1(Math.floor(nn / 100)) + ' Ratus ' + terbilangKL1(nn % 100)).trim();
if (nn < 2000) return ('Seribu ' + terbilangKL1(nn - 1000)).trim();
if (nn < 1000000) return (terbilangKL1(Math.floor(nn / 1000)) + ' Ribu ' + terbilangKL1(nn % 1000)).trim();
if (nn < 1000000000) return (terbilangKL1(Math.floor(nn / 1000000)) + ' Juta ' + terbilangKL1(nn % 1000000)).trim();
return '';
}
export interface KL1RowData { label: string; eTickPnp: number; eTickRp: number; manPnp: number; manRp: number; qrisPnp: number; qrisRp: number; tapPnp: number; tapRp: number; siAntengPnp: number; siAntengRp: number; }
export interface KL1Data { idPerjalanan: string; pool: string; lambung: string; shift: string; hari: string; tanggal: string; tabel1: KL1RowData[]; tabel2: KL1RowData[]; totalPnp: number; totalRp: number; terbilang: string; adminKasir: string; pramujasa: string; keterangan: string; }
const KL1_CSS = `
#kl1-print-area { background:#e5e7eb; padding:16px; min-height:100vh; }
.kl1-no-print { display:flex; gap:8px; max-width:1000px; margin:0 auto 12px; }
.kl1-btn-abu { flex:1; padding:12px; border-radius:12px; background:#fff; font-weight:800; border:2px solid #cbd5e1; cursor:pointer; }
.kl1-btn-hijau { flex:2; padding:12px; border-radius:12px; background:#059669; color:#fff; font-weight:800; border:none; cursor:pointer; }
.kl1-kertas { background:#fff; max-width:980px; margin:0 auto; padding:12px 12px; font-family:"Times New Roman",Times,serif; color:#000; }
.kl1-head-kanan { text-align:right; font-size:13px; font-weight:700; }
.kl1-judul { text-align:center; font-size:15px; font-weight:800; text-decoration:underline; margin:8px 0 14px; }
.kl1-meta { font-size:14px; margin-bottom:12px; }
.kl1-meta td:first-child { width:180px; font-weight:700; }
.kl1-meta td { padding:1px 4px; }
.kl1-table { width:100%; border-collapse:collapse; font-size:10px; }
.kl1-th, .kl1-td { border:1.5px solid #000; padding:3px 2px; text-align:center; }
.kl1-kiri { text-align:left; font-weight:700; width:110px; }
.kl1-sub { font-size:10px; }
.kl1-total-head { font-size:11px; width:120px; background:#f1f5f9; }
.kl1-total { font-weight:800; font-size:13px; }
.kl1-bold { font-weight:700; }
.kl1-abu { color:#94a3b8; }
.kl1-jarak { height:12px; }
.kl1-terbilang { border:1.5px solid #000; border-top:none; padding:8px 10px; font-size:13px; font-style:italic; }
.kl1-bawah { width:100%; margin-top:14px; font-size:13px; }
.kl1-bawah td { vertical-align:top; padding:4px; }
.kl1-ket { width:34%; }
.kl1-ttd { width:33%; text-align:center; font-weight:700; }
.kl-modal-overlay { position:fixed; inset:0; background:rgba(15,23,42,0.6); display:flex; align-items:center; justify-content:center; padding:16px; z-index:9999; }
.kl-modal-box { background:#fff; border-radius:16px; max-width:380px; width:100%; padding:20px; box-shadow:0 20px 25px -5px rgba(0,0,0,0.2); font-family:system-ui,-apple-system,sans-serif; color:#0f172a; text-align:center; }
.kl-modal-title { font-size:15px; font-weight:800; color:#059669; margin:0 0 6px; }
.kl-modal-msg { font-size:16px; font-weight:800; margin:0 0 16px; color:#0f172a; }
.kl-modal-actions { display:flex; gap:10px; }
.kl-modal-no { flex:1; padding:11px; border-radius:10px; border:2px solid #cbd5e1; background:#fff; color:#334155; font-weight:800; cursor:pointer; }
.kl-modal-yes { flex:1; padding:11px; border-radius:10px; border:none; background:#059669; color:#fff; font-weight:800; cursor:pointer; }
@page { size:215mm 165mm; margin:5mm; } /* KERTAS 1/2 F4 landscape: F4 215x330 dilipat jadi 215x165 */
@media print {
body { background:#fff !important; margin:0; }
body * { visibility:visible; }
#kl1-print-area { position:static; width:100%; background:#fff; padding:0; min-height:auto; }
.kl1-no-print { display:none !important; }
.kl-modal-overlay { display:none !important; visibility:hidden !important; }
.kl1-kertas { max-width:none; margin:0; padding:0; }
}
`;
function KL1Tabel({ rows, totalPnp, totalRp }: { rows: KL1RowData[]; totalPnp: number; totalRp: number }) {
const totalRow = (r: KL1RowData) => r.eTickPnp + r.manPnp + r.qrisPnp + r.tapPnp + r.siAntengPnp;
const totalRowRp = (r: KL1RowData) => r.eTickRp + r.manRp + r.qrisRp + r.tapRp + r.siAntengRp;
return (
{rows.map((r) => ())} {rows.map((r) => ( ))} {rows.map((r) => ( ))} {rows.map((r) => ( ))} {rows.map((r) => ( ))} {rows.map((r) => ( ))} {rows.map((r) => ( ))}
KLASIFIKASI	{r.label}	TOTAL PENUMPANG
DAN
SETORAN TUNAI
TUNAI	NON TUNAI
E-TICK	MAN	QRIS	TAP	SI ANTENG
PENUMPANG	{r.eTickPnp || ''}	{r.manPnp || ''}	{r.qrisPnp || ''}	{r.tapPnp || ''}	{r.siAntengPnp || ''}	{totalPnp || ''}
{totalRp ? formatRupiah(totalRp) : ''}
PENDAPATAN	{r.eTickRp ? formatRupiah(r.eTickRp) : ''}	{r.manRp ? formatRupiah(r.manRp) : ''}	{r.qrisRp ? formatRupiah(r.qrisRp) : ''}	{r.tapRp ? formatRupiah(r.tapRp) : ''}	{r.siAntengRp ? formatRupiah(r.siAntengRp) : ''}
JUMLAH PENUMPANG	{totalRow(r) || ''}	-	-	-	-
JUMLAH PENDAPATAN	{totalRowRp(r) ? formatRupiah(totalRowRp(r)) : ''}	-	-	-	-

);
}
function KL1SheetView({
data,
onClose,
onPramujasaChange,
onSaveBeforePrint,
autoPrintOnMount,
onAutoPrintDone,
}: {
data: KL1Data;
onClose: () => void;
onPramujasaChange?: (nama: string) => void;
onSaveBeforePrint?: () => void;
autoPrintOnMount?: boolean;
onAutoPrintDone?: () => void;
}) {
const [confirmPrint, setConfirmPrint] = useState(false);

useEffect(() => {
if (!autoPrintOnMount) return;
const t = window.setTimeout(() => {
document.title = `KL1-${data.idPerjalanan || data.tanggal}`;
window.print();
onAutoPrintDone?.();
}, 120);
return () => window.clearTimeout(t);
}, [autoPrintOnMount, data.idPerjalanan, data.tanggal, onAutoPrintDone]);

const handleKlikCetakPdf = () => {
onSaveBeforePrint?.();
setConfirmPrint(true);
};

const handleLanjutCetak = () => {
setConfirmPrint(false);
document.title = `KL1-${data.idPerjalanan || data.tanggal}`;
window.print();
};

return (


{confirmPrint && (


Data KL1 tersimpan ke storage aplikasi


Apakah akan lanjut mencetak?



setConfirmPrint(false)} className="kl-modal-no">TIDAK
IYA



)}

{/* PRAMUJASA BELUM MUNCUL? Ketik manual di sini — langsung tampil di tanda tangan di bawah. Tidak ikut keprint. */}

Nama Pramujasa:
<input
type="text"
value={data.pramujasa}
placeholder="Contoh: IKA W — ketik di sini kalau belum muncul otomatis"
onChange={(e) => onPramujasaChange && onPramujasaChange(e.target.value)}
style={{ flex: 1, padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontWeight: 700 }}
/>


← KEMBALI
🖨 CETAK / SIMPAN PDF (Kertas 1/2 F4)



BRT.JATENG.03

FORM : KL1

RINCIAN HASIL PENJUALAN TIKET BUS BRT TRANS JATENG

Pool / Terminal Awal	: {data.pool}
No. Lambung	: {data.lambung}
Shift	: {data.shift}
Hari	: {data.hari}
Tanggal	: {data.tanggal}


 


TERBILANG   :   {data.terbilang}

KETERANGAN :
UMUM = 5,000
PELAJAR = 1,000
BURUH = 1,000
VETERAN = 1,000
DISABILITAS = 1,000
LANSIA = 1,000{data.keterangan && data.keterangan !== '-' ? (<>

Ket: {data.keterangan}</>) : null}	ADMIN KASIR



________________________
{data.adminKasir}	PRAMUJASA



________________________
{data.pramujasa}



);
}


// ===== KL2: REKAP 1 HARI / 1 SHIFT / 1 SHELTER (persis file Excel KL2) =====
// File Excel KL2 punya 2 sheet: PBG (Purbalingga) dan PWT (Purwokerto).
// Tiap sheet = 2 tabel x 10 baris NOMOR LAMBUNG / NAMA HALTE.
// Tabel 1: UMUM + PELAJAR. Tabel 2: BURUH + VETERAN.
// Per kategori, yang DIISI hanya 5 angka: QRIS, TAPPING, SI ANTENG, MANUAL, E-TICKETING.
// Yang lain HITUNG OTOMATIS:
// TIKET NON TUNAI = QRIS + TAPPING + SI ANTENG
// TIKET TUNAI = MANUAL + E-TICKETING
// RUPIAH NON TUNAI = TIKET NON TUNAI x tarif kategori (UMUM 5000, sisanya 1000)
// RUPIAH TUNAI = TIKET TUNAI x tarif kategori
// JUMLAH TOTAL = RUPIAH NON TUNAI + RUPIAH TUNAI
// Kolom TOTAL AKHIR (tabel 1) / TOTAL (tabel 2): per baris = gabungan 2 kategori di tabel itu.
// TIKET NON TUNAI / TIKET TUNAI / TR / RUPIAH NON TUNAI / RUPIAH TUNAI / JUMLAH TOTAL.
// TR di file Excel tidak dijelaskan — di sini TR = total tiket (Non Tunai + Tunai).
// CATATAN PENTING: file Excel KL2 TIDAK punya kolom LANSIA & DISABILITAS.
// Jadi LANSIA & DISABILITAS tidak masuk KL2 (ikut file aslinya). Kalau ternyata
// harus ada, bilang saja — nanti ditambah jadi tabel ke-3.
export interface KL2KatInput { qris: number; tap: number; siAnteng: number; manual: number; eTick: number; }
export interface KL2Row { lambung: string; umum: KL2KatInput; pelajar: KL2KatInput; buruh: KL2KatInput; veteran: KL2KatInput; }
export type KL2Shelter = 'PBG' | 'PWT';
export interface KL2Data { hari: string; tanggal: string; shift: string; shelter: KL2Shelter; adminKasir: string; rows: KL2Row[]; }
export const KL2_TARIF: Record<'umum' | 'pelajar' | 'buruh' | 'veteran', number> = { umum: 5000, pelajar: 1000, buruh: 1000, veteran: 1000 };
export function kl2EmptyKat(): KL2KatInput { return { qris: 0, tap: 0, siAnteng: 0, manual: 0, eTick: 0 }; }
export function kl2EmptyRow(): KL2Row { return { lambung: '', umum: kl2EmptyKat(), pelajar: kl2EmptyKat(), buruh: kl2EmptyKat(), veteran: kl2EmptyKat() }; }
export function kl2KatHitung(kat: KL2KatInput, tarif: number) {
const nonTunai = (kat.qris || 0) + (kat.tap || 0) + (kat.siAnteng || 0);
const tunai = (kat.manual || 0) + (kat.eTick || 0);
const rpNon = nonTunai * tarif;
const rpTunai = tunai * tarif;
return { nonTunai, tunai, rpNon, rpTunai, jumlah: rpNon + rpTunai, totalTiket: nonTunai + tunai };
}
const KL2_CSS = `
#kl2-print-area { background:#e5e7eb; padding:12px; min-height:100vh; }
.kl2-no-print { display:flex; gap:8px; max-width:1100px; margin:0 auto 12px; flex-wrap:wrap; }
.kl2-btn-abu { flex:1; padding:12px; border-radius:12px; background:#fff; font-weight:800; border:2px solid #cbd5e1; cursor:pointer; min-width:120px; }
.kl2-btn-hijau { flex:2; padding:12px; border-radius:12px; background:#059669; color:#fff; font-weight:800; border:none; cursor:pointer; min-width:180px; }
.kl2-btn-biru { flex:1; padding:12px; border-radius:12px; background:#0369a1; color:#fff; font-weight:800; border:none; cursor:pointer; min-width:180px; }
.kl2-kertas { background:#fff; max-width:1100px; margin:0 auto; padding:12px; font-family:"Times New Roman",Times,serif; color:#000; }
.kl2-head-kanan { text-align:right; font-size:12px; font-weight:700; }
.kl2-judul { text-align:center; font-size:14px; font-weight:800; text-decoration:underline; margin:6px 0 2px; }
.kl2-subjudul { text-align:center; font-size:15px; font-weight:800; margin:0 0 10px; }
.kl2-meta { font-size:13px; margin-bottom:10px; width:100%; }
.kl2-meta td { padding:1px 4px; }
.kl2-table { width:100%; border-collapse:collapse; font-size:9px; margin-bottom:10px; }
.kl2-th, .kl2-td { border:1.5px solid #000; padding:2px 1px; text-align:center; }
.kl2-kiri { text-align:left; font-weight:700; }
.kl2-total-head { background:#f1f5f9; }
.kl2-bold { font-weight:700; }
.kl2-input { width:100%; border:none; background:transparent; text-align:center; font-family:inherit; font-size:10px; font-weight:700; padding:2px 0; }
.kl2-input-lambung { width:100%; border:none; background:transparent; font-family:inherit; font-size:10px; font-weight:700; padding:2px; }
.kl2-bawah { width:100%; margin-top:10px; font-size:12px; }
.kl2-bawah td { vertical-align:top; padding:4px; }
.kl2-ttd { width:33%; text-align:center; font-weight:700; }
.kl2-catatan { font-size:11px; color:#334155; margin:6px 0 0; }
.kl-modal-overlay { position:fixed; inset:0; background:rgba(15,23,42,0.6); display:flex; align-items:center; justify-content:center; padding:16px; z-index:9999; }
.kl-modal-box { background:#fff; border-radius:16px; max-width:380px; width:100%; padding:20px; box-shadow:0 20px 25px -5px rgba(0,0,0,0.2); font-family:system-ui,-apple-system,sans-serif; color:#0f172a; text-align:center; }
.kl-modal-title { font-size:15px; font-weight:800; color:#059669; margin:0 0 6px; }
.kl-modal-msg { font-size:16px; font-weight:800; margin:0 0 16px; color:#0f172a; }
.kl-modal-actions { display:flex; gap:10px; }
.kl-modal-no { flex:1; padding:11px; border-radius:10px; border:2px solid #cbd5e1; background:#fff; color:#334155; font-weight:800; cursor:pointer; }
.kl-modal-yes { flex:1; padding:11px; border-radius:10px; border:none; background:#059669; color:#fff; font-weight:800; cursor:pointer; }
@page { size:297mm 210mm landscape; margin:5mm; }
@media print {
body { background:#fff !important; margin:0; }
#kl2-print-area { position:static; width:100%; background:#fff; padding:0; min-height:auto; }
.kl2-no-print { display:none !important; }
.kl-modal-overlay { display:none !important; visibility:hidden !important; }
.kl2-kertas { max-width:none; margin:0; padding:0; }
.kl2-input, .kl2-input-lambung { border:none !important; }
}
`;
function KL2Tabel({ rows, katKiri, katKanan }: { rows: KL2Row[]; katKiri: 'umum' | 'buruh'; katKanan: 'pelajar' | 'veteran' }) {
const labelKiri = katKiri === 'umum' ? 'UMUM' : 'BURUH';
const labelKanan = katKanan === 'pelajar' ? 'PELAJAR' : 'VETERAN';
const tarifKiri = KL2_TARIF[katKiri];
const tarifKanan = KL2_TARIF[katKanan];
const renderKatCells = (row: KL2Row, kat: 'umum' | 'pelajar' | 'buruh' | 'veteran', tarif: number) => {
const v = row[kat] || kl2EmptyKat();
const h = kl2KatHitung(v, tarif);
const fields: Array = ['qris', 'tap', 'siAnteng', 'manual', 'eTick'];
return (

{fields.map((f) => (
{v[f] || ''}
))}
{h.nonTunai || ''}{h.tunai || ''}{h.rpNon ? formatRupiah(h.rpNon) : ''}{h.rpTunai ? formatRupiah(h.rpTunai) : ''}{h.jumlah ? formatRupiah(h.jumlah) : ''}

);
};
const renderTotalCells = (row: KL2Row) => {
const a = kl2KatHitung(row[katKiri] || kl2EmptyKat(), tarifKiri);
const b = kl2KatHitung(row[katKanan] || kl2EmptyKat(), tarifKanan);
const nt = a.nonTunai + b.nonTunai; const t = a.tunai + b.tunai; const rpN = a.rpNon + b.rpNon; const rpT = a.rpTunai + b.rpTunai;
return ({nt || ''}{t || ''}{(nt + t) || ''}{rpN ? formatRupiah(rpN) : ''}{rpT ? formatRupiah(rpT) : ''}{(rpN + rpT) ? formatRupiah(rpN + rpT) : ''});
};
const sumKat = (kat: 'umum' | 'pelajar' | 'buruh' | 'veteran', tarif: number) => {
let nt = 0, t = 0, rpN = 0, rpT = 0;
rows.forEach((r) => { const h = kl2KatHitung(r[kat] || kl2EmptyKat(), tarif); nt += h.nonTunai; t += h.tunai; rpN += h.rpNon; rpT += h.rpTunai; });
return { nt, t, rpN, rpT, jumlah: rpN + rpT };
};
const sKiri = sumKat(katKiri, tarifKiri); const sKanan = sumKat(katKanan, tarifKanan);
const totalLabel = katKiri === 'umum' ? 'TOTAL AKHIR' : 'TOTAL';
return (
{rows.map((row, idx) => ( {renderKatCells(row, katKiri, tarifKiri)} {renderKatCells(row, katKanan, tarifKanan)} {renderTotalCells(row)} ))}
NO	NOMOR LAMBUNG / NAMA HALTE	{labelKiri}	{labelKanan}	{totalLabel}
NON TUNAI	TUNAI	TOTAL	NON TUNAI	TUNAI	TOTAL	TOTAL
QRIS	TAPPING	SI ANTENG	MANUAL	E-TICKETING	TIKET NON TUNAI	TIKET TUNAI	RUPIAH NON TUNAI	RUPIAH TUNAI	JUMLAH TOTAL	QRIS	TAPPING	SI ANTENG	MANUAL	E-TICKETING	TIKET NON TUNAI	TIKET TUNAI	RUPIAH NON TUNAI	RUPIAH TUNAI	JUMLAH TOTAL	TIKET NON TUNAI	TIKET TUNAI	TR	RUPIAH NON TUNAI	RUPIAH TUNAI	JUMLAH TOTAL
{idx + 1}	{row.lambung || ''}
J U M L A H	{rows.reduce((a, r) => a + (r[katKiri]?.qris || 0), 0) || ''}	{rows.reduce((a, r) => a + (r[katKiri]?.tap || 0), 0) || ''}	{rows.reduce((a, r) => a + (r[katKiri]?.siAnteng || 0), 0) || ''}	{rows.reduce((a, r) => a + (r[katKiri]?.manual || 0), 0) || ''}	{rows.reduce((a, r) => a + (r[katKiri]?.eTick || 0), 0) || ''}	{sKiri.nt || ''}	{sKiri.t || ''}	{sKiri.rpN ? formatRupiah(sKiri.rpN) : ''}	{sKiri.rpT ? formatRupiah(sKiri.rpT) : ''}	{sKiri.jumlah ? formatRupiah(sKiri.jumlah) : ''}	{rows.reduce((a, r) => a + (r[katKanan]?.qris || 0), 0) || ''}	{rows.reduce((a, r) => a + (r[katKanan]?.tap || 0), 0) || ''}	{rows.reduce((a, r) => a + (r[katKanan]?.siAnteng || 0), 0) || ''}	{rows.reduce((a, r) => a + (r[katKanan]?.manual || 0), 0) || ''}	{rows.reduce((a, r) => a + (r[katKanan]?.eTick || 0), 0) || ''}	{sKanan.nt || ''}	{sKanan.t || ''}	{sKanan.rpN ? formatRupiah(sKanan.rpN) : ''}	{sKanan.rpT ? formatRupiah(sKanan.rpT) : ''}	{sKanan.jumlah ? formatRupiah(sKanan.jumlah) : ''}	{(sKiri.nt + sKanan.nt) || ''}	{(sKiri.t + sKanan.t) || ''}	{(sKiri.nt + sKanan.nt + sKiri.t + sKanan.t) || ''}	{(sKiri.rpN + sKanan.rpN) ? formatRupiah(sKiri.rpN + sKanan.rpN) : ''}	{(sKiri.rpT + sKanan.rpT) ? formatRupiah(sKiri.rpT + sKanan.rpT) : ''}	{(sKiri.jumlah + sKanan.jumlah) ? formatRupiah(sKiri.jumlah + sKanan.jumlah) : ''}

);
}
function KL2SheetView({
data,
onClose,
onShelterChange,
onShiftChange,
onTerminalChange,
onSaveBeforePrint,
}: {
data: KL2Data & { terminalAwal: string };
onClose: () => void;
onShelterChange: (s: KL2Shelter) => void;
onShiftChange: (s: string) => void;
onTerminalChange: (t: string) => void;
onSaveBeforePrint?: () => void;
}) {
const [confirmPrint, setConfirmPrint] = useState(false);
const kota = data.shelter === 'PBG' ? 'Purbalingga' : 'Purwokerto';
const grand = (() => {
let nt = 0, t = 0, rpN = 0, rpT = 0;
(['umum', 'pelajar', 'buruh', 'veteran'] as const).forEach((k) => {
data.rows.forEach((r) => { const h = kl2KatHitung(r[k] || kl2EmptyKat(), KL2_TARIF[k]); nt += h.nonTunai; t += h.tunai; rpN += h.rpNon; rpT += h.rpTunai; });
});
return { nt, t, rpN, rpT, jumlah: rpN + rpT, tiket: nt + t };
})();
const handleKlikCetakPdf = () => {
onSaveBeforePrint?.();
setConfirmPrint(true);
};
const handleLanjutCetak = () => {
setConfirmPrint(false);
document.title = `KL2-${data.shelter}-${data.tanggal}-${data.shift}-${data.terminalAwal}`;
window.print();
};
return (


{confirmPrint && (


Data KL2 tersimpan ke storage aplikasi


Apakah akan lanjut mencetak?



setConfirmPrint(false)} className="kl-modal-no">TIDAK
IYA



)}

← KEMBALI
🖨 CETAK / SIMPAN PDF (KL2 Landscape)

Shift:



SHIFT 1


SHIFT 2




Terminal Awal:



Bukateja


Bulupitu




Shelter / Sheet:



PBG — Purbalingga


PWT — Purwokerto





BRT.JATENG.08. REV

FORM : KL2

HASIL PENJUALAN TIKET BUS BRT TRANS JATENG

KL2

Hari	: {data.hari}	Shelter	: {data.shelter}
Tanggal	: {data.tanggal}	Administrasi Kasir (Pengelola Pendapatan)	: {data.adminKasir}
Shift	: {data.shift}	Terminal Awal	: {data.terminalAwal}



JUMLAH TOTAL	{grand.nt || ''}	{grand.t || ''}	{grand.tiket || ''}	{grand.rpN ? formatRupiah(grand.rpN) : ''}	{grand.rpT ? formatRupiah(grand.rpT) : ''}	{grand.jumlah ? formatRupiah(grand.jumlah) : ''}	Tiket Non Tunai {grand.nt || 0} + Tiket Tunai {grand.t || 0} = TR {grand.tiket || 0} · Total {grand.jumlah ? formatRupiah(grand.jumlah) : 'Rp 0'}

Catatan: Rekap otomatis dari riwayat setoran kasir berdasarkan Shift dan Terminal Awal. Tarif: UMUM Rp 5.000, PELAJAR / BURUH / VETERAN Rp 1.000. TR = total tiket (Non Tunai + Tunai).


 	 	{kota}, {data.tanggal}
 	Mengetahui,
ADMINISTRASI KANTOR (PENGELOLA DATA)


_______________________	ADMINISTRASI KASIR (PENGELOLA PENDAPATAN)


_______________________
{data.adminKasir}



);
}

interface KasirScreenProps {
petugasNama: string;
dataOperasional?: OperasionalMap;
masterPramujasa?: MasterPramujasaItem[];
onBackToLogin: () => void;
onOpenLostFound: () => void;
showToast: (msg: string, type?: ToastType) => void;
}


export function KasirScreen({
petugasNama,
dataOperasional,
masterPramujasa,
onBackToLogin,
onOpenLostFound,
showToast,
}: KasirScreenProps) {
const [tanggal, setTanggal] = useState(tglHariIni());
const [initialDraft] = useState<Partial>(() => readKasirDraft(tglHariIni()));
const [koridor, setKoridor] = useState(initialDraft.koridor || 'KOR01');
const [lb, setLb] = useState(initialDraft.lb || 'LB01');
const [rit, setRit] = useState(initialDraft.rit || 'R01');
const [statusPerjalanan, setStatusPerjalanan] = useState('NORMAL');
const [idPerjalananAsal, setIdPerjalananAsal] = useState('');
const [titikGanti, setTitikGanti] = useState('TERMINAL_AWAL');
const [halteTitikGanti, setHalteTitikGanti] = useState('');
const isCadangan = lb === 'LBC01';
const tampilPanelCadangan = isCadangan || statusPerjalanan === 'LANJUTAN_SETELAH_PERBAIKAN';
const statusPerjalananEfektif = tampilPanelCadangan ? statusPerjalanan : 'NORMAL';
const [shift, setShift] = useState(
initialDraft.shift ||
(parseInt(String(initialDraft.rit || 'R01').replace(/\D/g, ''), 10) >= 5
? 'SHIFT 2'
: 'SHIFT 1')
);
const [expandedLb, setExpandedLb] = useState(null);
const [filterHanyaSetor, setFilterHanyaSetor] = useState(false);
const [selectedDetailTerminal, setSelectedDetailTerminal] = useState('Semua');
const [selectedDetailShift, setSelectedDetailShift] = useState('Semua');
const [selectedDetailLb, setSelectedDetailLb] = useState('Semua');
const [detailSubView, setDetailSubView] = useState<'kategori' | 'rekap'>('kategori');
const [selectedSetoranTerminal, setSelectedSetoranTerminal] = useState(() => {
try {
if (
petugasNama.toLowerCase().includes('bulupitu') ||
petugasNama.toLowerCase().includes('bp')
) {
return 'Bulupitu';
}
} catch {}
return 'Bukateja';
});
const [selectedSetoranShift, setSelectedSetoranShift] = useState(() => {
try {
if (/shift\s*2|\bs2\b/i.test(petugasNama || '')) {
return 'Shift 2';
}
} catch {}
return 'Shift 1';
});
const [showRekap4Shift, setShowRekap4Shift] = useState(false);
const [showSetoranHariIni, setShowSetoranHariIni] = useState(false);
const [showDetailPerShift, setShowDetailPerShift] = useState(false);
const [showRiwayatSetoran, setShowRiwayatSetoran] = useState(false);
// KL1: tampilkan form KL1
const [showKL1, setShowKL1] = useState(false);
const [autoPrintKL1, setAutoPrintKL1] = useState(false);
const [showSavePrintConfirm, setShowSavePrintConfirm] = useState(false);
// KL1 TTD PRAMUJASA: nama dari DB_PRAMUJASA lewat API Pramujasa (kunci ID_PERJALANAN)
const [pramujasaKL1, setPramujasaKL1] = useState('');
const [pramujasaKL1Loading, setPramujasaKL1Loading] = useState(false);
// BLOK JENIS BISA DILIPAT: default hanya TUNAI terbuka
const [openJenis, setOpenJenis] = useState({ tunai: true, nonTunai: false, manual: false, ppt: false });
const toggleJenis = (jenis: 'tunai' | 'nonTunai' | 'manual' | 'ppt') => setOpenJenis((prev) => ({ ...prev, [jenis]: !prev[jenis] }));


const [tunaiPnp, setTunaiPnp] = useState(
() => initialDraft.tunaiPnp || emptyKategoriCounts()
);
const [nonTunaiPnp, setNonTunaiPnp] = useState(
() => initialDraft.nonTunaiPnp || emptyKategoriCounts()
);
// KL1 TERBARU: NON TUNAI dipecah QRIS + TAP + SI ANTENG. Total Non-Tunai = ketiganya.
// Data lama (hanya ada total Non-Tunai, tanpa rincian) -> seluruh total dianggap QRIS,
// supaya total di KL1 lama tetap cocok dan tidak hilang.
const initialSub = (field: 'qrisPnp' | 'tapPnp' | 'siAntengPnp') => {
const d = initialDraft as unknown as Record<string, KategoriCounts | undefined>;
const v = d[field] || emptyKategoriCounts();
return v;
};
const [qrisPnp, setQrisPnp] = useState(() => {
const q = initialSub('qrisPnp'); const t = initialSub('tapPnp'); const s = initialSub('siAntengPnp');
const sumSub = KATEGORI_LIST.reduce((a, k) => a + (q[k.key] || 0) + (t[k.key] || 0) + (s[k.key] || 0), 0);
if (sumSub === 0) return { ...(initialDraft.nonTunaiPnp || emptyKategoriCounts()) };
return q;
});
const [tapPnp, setTapPnp] = useState(() => initialSub('tapPnp'));
const [siAntengPnp, setSiAntengPnp] = useState(() => initialSub('siAntengPnp'));
const [manualPnp, setManualPnp] = useState(
() => initialDraft.manualPnp || emptyKategoriCounts()
);
const [pptPnp, setPptPnp] = useState(
() => initialDraft.pptPnp || emptyKategoriCounts()
);
const [ket, setKet] = useState(initialDraft.ket || '');


// Lost & Found state
const [adaLF, setAdaLF] = useState(Boolean(initialDraft.adaLF));
const [lfJam, setLfJam] = useState(initialDraft.lfJam || jamSekarangHHMM());
const [lfKategori, setLfKategori] = useState(initialDraft.lfKategori || 'Lainnya');
const [lfNamaBarang, setLfNamaBarang] = useState(initialDraft.lfNamaBarang || '');
const [lfWarna, setLfWarna] = useState(initialDraft.lfWarna || '');
const [lfMerek, setLfMerek] = useState(initialDraft.lfMerek || '');
const [lfLokasi, setLfLokasi] = useState(initialDraft.lfLokasi || '');
const [lfDetail, setLfDetail] = useState(initialDraft.lfDetail || '');
const [lfFoto1, setLfFoto1] = useState<{ url: string; info: string }>(
() => initialDraft.lfFoto1 || { url: '-', info: '' }
);
const [lfFoto2, setLfFoto2] = useState<{ url: string; info: string }>(
() => initialDraft.lfFoto2 || { url: '-', info: '' }
);
const [lfDitemukanOleh, setLfDitemukanOleh] = useState(
initialDraft.lfDitemukanOleh || petugasNama
);
const [lfPenerima, setLfPenerima] = useState(
initialDraft.lfPenerima || 'Admin Kasir / Kantor Terminal'
);
const [lfStatus, setLfStatus] = useState(initialDraft.lfStatus || 'DI_KANTOR');
const [lfCatatan, setLfCatatan] = useState(initialDraft.lfCatatan || '');


useEffect(() => {
writeKasirDraft({
tanggal,
koridor,
lb,
rit,
shift,
tunaiPnp,
nonTunaiPnp,
qrisPnp,
tapPnp,
siAntengPnp,
manualPnp,
pptPnp,
ket,
adaLF,
lfJam,
lfKategori,
lfNamaBarang,
lfWarna,
lfMerek,
lfLokasi,
lfDetail,
lfFoto1,
lfFoto2,
lfDitemukanOleh,
lfPenerima,
lfStatus,
lfCatatan,
});
}, [
tanggal,
koridor,
lb,
rit,
shift,
tunaiPnp,
nonTunaiPnp,
qrisPnp,
tapPnp,
siAntengPnp,
manualPnp,
pptPnp,
ket,
adaLF,
lfJam,
lfKategori,
lfNamaBarang,
lfWarna,
lfMerek,
lfLokasi,
lfDetail,
lfFoto1,
lfFoto2,
lfDitemukanOleh,
lfPenerima,
lfStatus,
lfCatatan,
]);


const [riwayat, setRiwayat] = useState<KasirRecord[]>(() =>
bacaStorage(STORAGE_KASIR_KEY)
);

const [showKL2, setShowKL2] = useState(false);
const [kl2Shelter, setKl2Shelter] = useState('PBG');
const [kl2Shift, setKl2Shift] = useState(shift.toUpperCase().includes('2') ? 'SHIFT 2' : 'SHIFT 1');
const [kl2Terminal, setKl2Terminal] = useState('Bukateja');

const kl2Rows = useMemo(() => {
const shiftNorm = kl2Shift.toUpperCase().includes('2') ? 'SHIFT 2' : 'SHIFT 1';
const targetTerm = kl2Terminal.toUpperCase();

const cocok = (riwayat as unknown as Array<Record<string, unknown>>).filter((r) => {
const t = String(r.tanggal || '');
const idp = String(r.idPerjalanan || '');
const cocokTgl = t === tanggal || idp.endsWith(tanggal.split('-').join(''));
const s = String(r.shift || '').toUpperCase();
const rNum = parseInt(String(r.rit || '').replace(/\D/g, ''), 10);
const isShift2 = s.includes('2') || (!isNaN(rNum) && rNum >= 5);
const cocokShift = shiftNorm.includes('2') ? isShift2 : !isShift2;

const lbName = String((r as { noLambung?: string; lb?: string }).noLambung || (r as { lb?: string }).lb || 'LB01').toUpperCase();
const ritName = String((r as { rit?: string }).rit || 'R01').toUpperCase();
const akhir = String(getTerminalAkhirFromMasterRit(lbName, ritName) || '').toUpperCase();
const awal = akhir.includes('BULUPITU') ? 'BUKATEJA' : 'BULUPITU';
const cocokTerm = awal.toUpperCase() === targetTerm;

return cocokTgl && cocokShift && cocokTerm;
});

const lambungMap: Record<string, {
umum: KL2KatInput;
pelajar: KL2KatInput;
buruh: KL2KatInput;
veteran: KL2KatInput;
}> = {};

const loose = (r: unknown) => r as unknown as Record<string, Record<string, number> | undefined>;

for (const r of cocok) {
const lbName = String((r as { noLambung?: string; lb?: string }).noLambung || (r as { lb?: string }).lb || 'LB01').toUpperCase();
if (!lambungMap[lbName]) {
lambungMap[lbName] = {
umum: kl2EmptyKat(),
pelajar: kl2EmptyKat(),
buruh: kl2EmptyKat(),
veteran: kl2EmptyKat(),
};
}
const L = loose(r);
const addKat = (katKey: 'umum' | 'pelajar' | 'buruh' | 'veteran') => {
const q = Number(L.rincianQrisPnp?.[katKey]) || 0;
const tap = Number(L.rincianTapPnp?.[katKey]) || 0;
const sia = Number(L.rincianSiAntengPnp?.[katKey]) || 0;
const man = Number(L.rincianManualPnp?.[katKey]) || 0;
const e = Number(L.rincianTunaiPnp?.[katKey]) || 0;
const nt = Number(L.rincianNonTunaiPnp?.[katKey]) || 0;
const finalQris = (q + tap + sia === 0 && nt > 0) ? nt : q;

lambungMap[lbName][katKey].qris += finalQris;
lambungMap[lbName][katKey].tap += tap;
lambungMap[lbName][katKey].siAnteng += sia;
lambungMap[lbName][katKey].manual += man;
lambungMap[lbName][katKey].eTick += e;
};

addKat('umum');
addKat('pelajar');
addKat('buruh');
addKat('veteran');
}

const keys = Object.keys(lambungMap).sort();
const rows: KL2Row[] = Array.from({ length: 10 }, () => kl2EmptyRow());
for (let i = 0; i < Math.min(keys.length, 10); i++) {
const b = keys[i];
rows[i] = {
lambung: b,
umum: lambungMap[b].umum,
pelajar: lambungMap[b].pelajar,
buruh: lambungMap[b].buruh,
veteran: lambungMap[b].veteran,
};
}
return rows;
}, [riwayat, tanggal, kl2Shift, kl2Terminal]);

const dataKL2: KL2Data & { terminalAwal: string } = {
hari: (() => { try { return ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][new Date(Number(tanggal.slice(0, 4)), Number(tanggal.slice(5, 7)) - 1, Number(tanggal.slice(8, 10))).getDay()]; } catch { return '-'; } })(),
tanggal: `${tanggal.slice(8, 10)}-${tanggal.slice(5, 7)}-${tanggal.slice(0, 4)}`,
shift: kl2Shift,
terminalAwal: kl2Terminal,
shelter: kl2Shelter,
adminKasir: petugasNama,
rows: kl2Rows,
};
const [filterHariIni, setFilterHariIni] = useState(true);
const [sending, setSending] = useState(false);
const [photoBusyCount, setPhotoBusyCount] = useState(0);
const [showNextBtn, setShowNextBtn] = useState(false);


const foto1CamRef = useRef(null);
const foto1GalRef = useRef(null);
const foto2CamRef = useRef(null);
const foto2GalRef = useRef(null);


const idPerjalanan = useMemo(
() =>
isCadangan && idPerjalananAsal.trim()
? `${koridor}-LBC01${rit}${tanggal.split('-').join('')}-GANTI-${idPerjalananAsal.trim()}`
: `${koridor}-${lb}${rit}${tanggal.split('-').join('')}`,
[koridor, lb, rit, tanggal, isCadangan, idPerjalananAsal]
);


const matriks = useMemo(() => {
const tunaiRp = emptyKategoriCounts();
const nonTunaiRp = emptyKategoriCounts();
const manualRp = emptyKategoriCounts();
const qrisRp = emptyKategoriCounts();
const tapRp = emptyKategoriCounts();
const siAntengRp = emptyKategoriCounts();
let subTunaiPnp = 0;
let subTunaiRp = 0;
let subNonTunaiPnp = 0;
let subNonTunaiRp = 0;
let subQrisPnp = 0;
let subQrisRp = 0;
let subTapPnp = 0;
let subTapRp = 0;
let subSiAntengPnp = 0;
let subSiAntengRp = 0;
let subManualPnp = 0;
let subManualRp = 0;
let subPptPnp = 0;

for (const k of KATEGORI_LIST) {
const tp = Math.max(0, tunaiPnp[k.key] || 0);
const qp = Math.max(0, qrisPnp[k.key] || 0);
const tap = Math.max(0, tapPnp[k.key] || 0);
const sia = Math.max(0, siAntengPnp[k.key] || 0);
const ntp = qp + tap + sia;
const mp = Math.max(0, manualPnp[k.key] || 0);
const pp = Math.max(0, pptPnp[k.key] || 0);
const tr = tp * k.tarif;
const ntr = ntp * k.tarif;
const mr = mp * k.tarif;
tunaiRp[k.key] = tr;
nonTunaiRp[k.key] = ntr;
manualRp[k.key] = mr;
qrisRp[k.key] = qp * k.tarif;
tapRp[k.key] = tap * k.tarif;
siAntengRp[k.key] = sia * k.tarif;
subTunaiPnp += tp;
subTunaiRp += tr;
subNonTunaiPnp += ntp;
subNonTunaiRp += ntr;
subQrisPnp += qp;
subQrisRp += qp * k.tarif;
subTapPnp += tap;
subTapRp += tap * k.tarif;
subSiAntengPnp += sia;
subSiAntengRp += sia * k.tarif;
subManualPnp += mp;
subManualRp += mr;
subPptPnp += pp;
}

return {
tunaiRp,
nonTunaiRp,
manualRp,
qrisRp,
tapRp,
siAntengRp,
subTunaiPnp,
subTunaiRp,
subNonTunaiPnp,
subNonTunaiRp,
subQrisPnp,
subQrisRp,
subTapPnp,
subTapRp,
subSiAntengPnp,
subSiAntengRp,
subManualPnp,
subManualRp,
subPptPnp,
// Total Pnp & Total Setoran = Tunai + Non-Tunai + Manual.
// PPT terpisah, Rp-nya 0, tidak masuk total.
totalPnp: subTunaiPnp + subNonTunaiPnp + subManualPnp,
totalSetoran: subTunaiRp + subNonTunaiRp + subManualRp,
};
}, [tunaiPnp, nonTunaiPnp, qrisPnp, tapPnp, siAntengPnp, manualPnp, pptPnp]);



// ===== KL1: data dari input yang sedang diisi (kalau sudah ada) =====
// Kalau input masih kosong tapi riwayat ada untuk ID ini, pakai riwayat.
const dataKL1: KL1Data | null = useMemo(() => {
const saved = riwayat.find((r) => r.idPerjalanan === idPerjalanan);
const pakaiInput = matriks.totalPnp > 0 || matriks.subPptPnp > 0;
if (!pakaiInput && !saved) return null;
const getRow = (key: KategoriKey): KL1RowData => {
const kat = KATEGORI_LIST.find((x) => x.key === key)!;
if (pakaiInput) {
const t = tunaiPnp[key] || 0; const m = manualPnp[key] || 0;
const q = qrisPnp[key] || 0; const tap = tapPnp[key] || 0; const sia = siAntengPnp[key] || 0;
return { label: kat.label, eTickPnp: t, eTickRp: t * kat.tarif, manPnp: m, manRp: m * kat.tarif, qrisPnp: q, qrisRp: q * kat.tarif, tapPnp: tap, tapRp: tap * kat.tarif, siAntengPnp: sia, siAntengRp: sia * kat.tarif };
}
const loose = saved as unknown as Record<string, Record<string, number> | undefined>;
const t = Number(saved?.rincianTunaiPnp?.[key]) || 0; const nt = Number(saved?.rincianNonTunaiPnp?.[key]) || 0; const m = Number(loose.rincianManualPnp?.[key]) || 0;
let q = Number(loose.rincianQrisPnp?.[key]) || 0; let tap = Number(loose.rincianTapPnp?.[key]) || 0; let sia = Number(loose.rincianSiAntengPnp?.[key]) || 0;
if (q + tap + sia === 0 && nt > 0) q = nt; // data lama tanpa rincian -> anggap QRIS supaya total cocok
return { label: kat.label, eTickPnp: t, eTickRp: t * kat.tarif, manPnp: m, manRp: m * kat.tarif, qrisPnp: q, qrisRp: q * kat.tarif, tapPnp: tap, tapRp: tap * kat.tarif, siAntengPnp: sia, siAntengRp: sia * kat.tarif };
};
const tabel1 = [getRow('umum'), getRow('pelajar'), getRow('buruh')];
const tabel2 = [getRow('veteran'), getRow('disabilitas'), getRow('lansia')];
const totalPnp = pakaiInput ? matriks.totalPnp : Number(saved?.totalPenumpang) || 0;
const totalRp = pakaiInput ? matriks.totalSetoran : Number(saved?.totalPendapatan) || 0;
const m = idPerjalanan.match(/^(KOR\d+)-([A-Z]+\d+)(R\d+)(\d{8})$/);
const tglRaw = m?.[4] || '';
const tanggalKL1 = tglRaw ? `${tglRaw.slice(6, 8)}-${tglRaw.slice(4, 6)}-${tglRaw.slice(0, 4)}` : tanggal;
const hariKL1 = tglRaw ? ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][new Date(Number(tglRaw.slice(0, 4)), Number(tglRaw.slice(4, 6)) - 1, Number(tglRaw.slice(6, 8))).getDay()] : '-';
// POOL / TERMINAL AWAL — JANGAN pakai KOR01 (itu koridor, bukan terminal).
// Ambil dari DB_MASTER sheet MASTER_JADWAL lewat util yang sama dengan
// Terminal Akhir (getTerminalAkhirFromMasterRit sudah baca MASTER_JADWAL).
// Di MASTER_JADWAL terminal hanya ada 2: BULUPITU & BUKATEJA, jadi
// TERMINAL_AWAL = lawan TERMINAL_AKHIR untuk LB + RIT yang sama.
// Contoh: RIT yang TERMINAL_AKHIR-nya BULUPITU -> TERMINAL_AWAL-nya BUKATEJA.
// Pakai LB + RIT dari ID_PERJALANAN (bukan dari input sekarang), supaya
// KL1 dari riwayat lama tetap dapat terminal yang benar.
const lbKL1 = m?.[2] || lb;
const ritKL1 = m?.[3] || rit;
const akhirKL1 = String(getTerminalAkhirFromMasterRit(lbKL1, ritKL1) || '').toUpperCase();
const poolKL1 = akhirKL1.includes('BULUPITU') ? 'BUKATEJA' : akhirKL1.includes('BUKATEJA') ? 'BULUPITU' : '';
return {
idPerjalanan, pool: poolKL1 || '-', lambung: lbKL1, shift: shift.toUpperCase().includes('2') ? 'SHIFT 2' : 'SHIFT 1',
hari: hariKL1, tanggal: tanggalKL1, tabel1, tabel2, totalPnp, totalRp,
terbilang: `# ${terbilangKL1(totalRp).trim()} Rupiah #`,
adminKasir: petugasNama, pramujasa: pramujasaKL1, keterangan: pakaiInput ? (ket.trim() || '-') : (saved?.keterangan || '-'),
};
}, [riwayat, idPerjalanan, matriks, tunaiPnp, nonTunaiPnp, qrisPnp, tapPnp, siAntengPnp, manualPnp, koridor, lb, shift, tanggal, petugasNama, ket, pramujasaKL1]);

const operasionalRecord = useMemo(() => {
const fallbackId =
isCadangan && idPerjalananAsal.trim()
? `${koridor}-${idPerjalananAsal.trim()}${rit}${tanggal.split('-').join('')}`
: undefined;
return findOperasionalRecord(dataOperasional, idPerjalanan, fallbackId);
}, [dataOperasional, idPerjalanan, isCadangan, idPerjalananAsal, koridor, rit, tanggal]);

const idPramujasaOperasional = (operasionalRecord?.idPramujasa || '').trim();

const namaPramujasaFromDb = useMemo(() => {
if (!idPramujasaOperasional) return '';
const idUp = idPramujasaOperasional.toUpperCase();
const found = (masterPramujasa || []).find(
(p) => p.id.toUpperCase().trim() === idUp
);
return (found?.nama || '').trim();
}, [idPramujasaOperasional, masterPramujasa]);

// KL1 TTD PRAMUJASA — OTOMATIS dari DB_OPERASIONAL (ID_PRAMUJASA) -> MASTER_PRAMUJASA,
// fallback ke cache lokal / API Pramujasa / API Kasir jika belum terdaftar di DB_OPERASIONAL.
useEffect(() => {
if (!idPerjalanan) return;
if (namaPramujasaFromDb) {
setPramujasaKL1(namaPramujasaFromDb);
setPramujasaKL1Loading(false);
try {
const cache = JSON.parse(localStorage.getItem('anteng_pramujasa_by_id') || '{}') as Record<string, string>;
cache[idPerjalanan] = namaPramujasaFromDb;
localStorage.setItem('anteng_pramujasa_by_id', JSON.stringify(cache));
} catch {}
return;
}
let batal = false;
// 1) Ambil dari simpanan HP dulu (langsung tampil)
try {
const cache = JSON.parse(localStorage.getItem('anteng_pramujasa_by_id') || '{}') as Record<string, string>;
if (cache[idPerjalanan]) { setPramujasaKL1(cache[idPerjalanan]); setPramujasaKL1Loading(false); return; }
} catch {}
// 2) Belum ada di HP -> jemput dari server di latar belakang
setPramujasaKL1Loading(true);
const ambilDari = async (base: string): Promise => {
if (!base) return '';
const j = await getAppsScriptJson<{ pramujasa?: string }>(
`${base}?action=getPramujasa&id_perjalanan=${encodeURIComponent(idPerjalanan)}&t=${Date.now()}`,
6000
);
return String((j && j.pramujasa) || '');
};
(async () => {
let nama = await ambilDari(API_PRAMUJASA);
if (!nama && API_KASIR && String(API_KASIR) !== String(API_PRAMUJASA)) nama = await ambilDari(API_KASIR);
if (batal) return;
setPramujasaKL1(nama);
setPramujasaKL1Loading(false);
// 3) Simpan ke HP kalau ketemu, untuk buka berikutnya
if (nama) {
try {
const cache = JSON.parse(localStorage.getItem('anteng_pramujasa_by_id') || '{}') as Record<string, string>;
cache[idPerjalanan] = nama;
localStorage.setItem('anteng_pramujasa_by_id', JSON.stringify(cache));
} catch {}
}
})();
return () => { batal = true; };
}, [idPerjalanan, namaPramujasaFromDb]);

// KL1: begitu dibuka, langsung siap print (Landscape via @page di KL1_CSS)
// SIMPAN PDF: JANGAN auto-print. window.print() otomatis tanpa klik diblokir browser
// (terutama di HP), jadi dialog tidak muncul / PDF blank. Print hanya dari klik tombol
// CETAK / SIMPAN PDF di bawah — itu user gesture, jadi diizinkan browser.

useEffect(() => {
for (const r of riwayat) {
if (r?.idPerjalanan && r.statusKirim !== 'GAGAL_KIRIM') {
markSavedIdPerjalanan(IDS_KASIR_KEY, r.idPerjalanan);
}
}
}, [riwayat]);


const existingValidRecord = useMemo(
() =>
Boolean(
riwayat.find((r) => r.idPerjalanan === idPerjalanan && r.statusKirim !== 'GAGAL_KIRIM') ||
hasSavedIdPerjalanan(IDS_KASIR_KEY, idPerjalanan)
),
[riwayat, idPerjalanan]
);


const existingFailedRecord = useMemo(
() =>
riwayat.find(
(r) => r.idPerjalanan === idPerjalanan && r.statusKirim === 'GAGAL_KIRIM'
),
[riwayat, idPerjalanan]
);


const displayedRiwayat = useMemo(
() => (filterHariIni ? riwayat.filter((r) => !r.tanggal || r.tanggal === tanggal) : riwayat),
[riwayat, filterHariIni, tanggal]
);


const handleRitChange = (newRit: string) => {
setRit(newRit);
const rNum = parseInt(String(newRit).replace(/\D/g, ''), 10);
setShift(!isNaN(rNum) && rNum >= 5 ? 'SHIFT 2' : 'SHIFT 1');
};


const todayKasirRecords = useMemo(
() => riwayat.filter((r) => !r.tanggal || r.tanggal === tanggal),
[riwayat, tanggal]
);


const summaryHariIni = useMemo(() => {
let totalSetoran = 0;
let totalPnp = 0;
let totalTunaiRp = 0;
let totalTunaiPnp = 0;
let totalNonTunaiRp = 0;
let totalNonTunaiPnp = 0;
let totalManualRp = 0;
let totalManualPnp = 0;
let totalPptPnp = 0;


let shift1Rp = 0;
let shift1Pnp = 0;
let shift1Count = 0;


let shift2Rp = 0;
let shift2Pnp = 0;
let shift2Count = 0;


for (const r of todayKasirRecords) {
const tot = Number(r.totalPendapatan) || 0;
const pnp = Number(r.totalPenumpang) || 0;
const tRp = Number(r.setoranTunai) || Number(r.subtotalTunaiRp) || 0;
const tPnp = Number(r.subtotalTunaiPnp) || 0;
const ntRp = Number(r.setoranNonTunai) || Number(r.subtotalNonTunaiRp) || 0;
const ntPnp = Number(r.subtotalNonTunaiPnp) || 0;
const loose = r as unknown as Record<string, number | undefined>;
const mRp = Number(loose.setoranManual) || Number(loose.subtotalManualRp) || 0;
const mPnp = Number(loose.subtotalManualPnp) || 0;
const ppPnp = Number(loose.subtotalPptPnp) || 0;

totalSetoran += tot;
totalPnp += pnp;
totalTunaiRp += tRp;
totalTunaiPnp += tPnp;
totalNonTunaiRp += ntRp;
totalNonTunaiPnp += ntPnp;
totalManualRp += mRp;
totalManualPnp += mPnp;
totalPptPnp += ppPnp;


const rNum = parseInt(String(r.rit || '').replace(/\D/g, ''), 10);
const isShift2 = r.shift?.toUpperCase().includes('2') || (!isNaN(rNum) && rNum >= 5);


if (isShift2) {
shift2Rp += tot;
shift2Pnp += pnp;
shift2Count += 1;
} else {
shift1Rp += tot;
shift1Pnp += pnp;
shift1Count += 1;
}
}


return {
totalSetoran,
totalPnp,
totalTunaiRp,
totalTunaiPnp,
totalNonTunaiRp,
totalNonTunaiPnp,
totalManualRp,
totalManualPnp,
totalPptPnp,
totalRitCount: todayKasirRecords.length,
shift1: { rp: shift1Rp, pnp: shift1Pnp, count: shift1Count },
shift2: { rp: shift2Rp, pnp: shift2Pnp, count: shift2Count },
};
}, [todayKasirRecords]);


const detailPerShiftPerLambung = useMemo(() => {
const map: Record<
string,
{
lb: string;
shift1: {
rp: number;
pnp: number;
rits: { rit: string; rp: number; pnp: number; status: string }[];
};
shift2: {
rp: number;
pnp: number;
rits: { rit: string; rp: number; pnp: number; status: string }[];
};
totalRp: number;
totalPnp: number;
hasData: boolean;
}
> = {};


for (const b of LIST_LB) {
map[b] = {
lb: b,
shift1: { rp: 0, pnp: 0, rits: [] },
shift2: { rp: 0, pnp: 0, rits: [] },
totalRp: 0,
totalPnp: 0,
hasData: false,
};
}


for (const r of todayKasirRecords) {
const b = r.noLambung || 'LB01';
if (!map[b]) {
map[b] = {
lb: b,
shift1: { rp: 0, pnp: 0, rits: [] },
shift2: { rp: 0, pnp: 0, rits: [] },
totalRp: 0,
totalPnp: 0,
hasData: false,
};
}


const tot = Number(r.totalPendapatan) || 0;
const pnp = Number(r.totalPenumpang) || 0;
const rNum = parseInt(String(r.rit || '').replace(/\D/g, ''), 10);
const isShift2 = r.shift?.toUpperCase().includes('2') || (!isNaN(rNum) && rNum >= 5);


const targetShift = isShift2 ? map[b].shift2 : map[b].shift1;
targetShift.rp += tot;
targetShift.pnp += pnp;
targetShift.rits.push({
rit: r.rit,
rp: tot,
pnp,
status: r.statusKirim,
});


map[b].totalRp += tot;
map[b].totalPnp += pnp;
map[b].hasData = true;
}


return Object.values(map);
}, [todayKasirRecords]);


const filteredDetailPerShift = useMemo(() => {
if (filterHanyaSetor) {
return detailPerShiftPerLambung.filter((d) => d.hasData);
}
return detailPerShiftPerLambung;
}, [detailPerShiftPerLambung, filterHanyaSetor]);


const armadaSudahSetorCount = useMemo(
() => detailPerShiftPerLambung.filter((d) => d.hasData).length,
[detailPerShiftPerLambung]
);


const allowedDetailLambungs = useMemo(() => {
if (selectedDetailTerminal === 'Bukateja') {
return ['LB01', 'LB02', 'LB03', 'LB04', 'LB05', 'LB06', 'LB07', 'LBC01'];
}
if (selectedDetailTerminal === 'Bulupitu') {
return ['LB08', 'LB09', 'LB10', 'LB11', 'LB12', 'LB13', 'LB14', 'LBC01'];
}
return LIST_LB;
}, [selectedDetailTerminal]);


const filteredDetailRecords = useMemo(() => {
return todayKasirRecords.filter((r) => {
const term = getTerminalAkhirFromMasterRit(r.noLambung, r.rit);
const rNum = parseInt(String(r.rit || '').replace(/\D/g, ''), 10);
const isShift2 = r.shift?.toUpperCase().includes('2') || (!isNaN(rNum) && rNum >= 5);
const shiftName = isShift2 ? 'Shift 2' : 'Shift 1';


const matchTerminal =
selectedDetailTerminal === 'Semua' ||
term.toLowerCase() === selectedDetailTerminal.toLowerCase();


const matchShift =
selectedDetailShift === 'Semua' ||
shiftName.toLowerCase() === selectedDetailShift.toLowerCase();


const matchLb =
selectedDetailLb === 'Semua' ||
r.noLambung.toUpperCase() === selectedDetailLb.toUpperCase() ||
((selectedDetailLb === 'LBC01' || selectedDetailLb === 'LBCO1') &&
(r.noLambung.toUpperCase() === 'LBC01' || r.noLambung.toUpperCase() === 'LBCO1'));


return matchTerminal && matchShift && matchLb;
});
}, [todayKasirRecords, selectedDetailTerminal, selectedDetailShift, selectedDetailLb]);


const detailBreakdown = useMemo(() => {
return computeCategoryBreakdown(filteredDetailRecords);
}, [filteredDetailRecords]);


const setoranHariIniFilteredRecords = useMemo(() => {
return todayKasirRecords.filter((r) => {
const term = getTerminalAkhirFromMasterRit(r.noLambung, r.rit);
const isShift2 =
r.shift?.toUpperCase().includes('2') ||
(parseInt(String(r.rit || '').replace(/\D/g, ''), 10) >= 5);
const shiftName = isShift2 ? 'Shift 2' : 'Shift 1';
return (
term.toUpperCase() === selectedSetoranTerminal.toUpperCase() &&
shiftName.toLowerCase() === selectedSetoranShift.toLowerCase()
);
});
}, [todayKasirRecords, selectedSetoranTerminal, selectedSetoranShift]);


const setoranHariIniBreakdown = useMemo(() => {
return computeCategoryBreakdown(setoranHariIniFilteredRecords);
}, [setoranHariIniFilteredRecords]);


const rekap4ShiftList = useMemo(() => {
const combos = [
{ terminal: 'Bukateja', shift: 'Shift 1' },
{ terminal: 'Bukateja', shift: 'Shift 2' },
{ terminal: 'Bulupitu', shift: 'Shift 1' },
{ terminal: 'Bulupitu', shift: 'Shift 2' },
];
return combos.map((c) => {
const recs = todayKasirRecords.filter((r) => {
const term = getTerminalAkhirFromMasterRit(r.noLambung, r.rit);
const isShift2 =
r.shift?.toUpperCase().includes('2') ||
(parseInt(String(r.rit || '').replace(/\D/g, ''), 10) >= 5);
const shiftName = isShift2 ? 'Shift 2' : 'Shift 1';
return (
term.toUpperCase() === c.terminal.toUpperCase() &&
shiftName.toLowerCase() === c.shift.toLowerCase()
);
});
const totalRp = recs.reduce((sum, r) => sum + (Number(r.totalPendapatan) || 0), 0);
const totalPnp = recs.reduce((sum, r) => sum + (Number(r.totalPenumpang) || 0), 0);
return {
...c,
totalRp,
totalPnp,
count: recs.length,
};
});
}, [todayKasirRecords]);


const updatePnp = (
jenis: 'tunai' | 'nonTunai' | 'manual' | 'ppt' | 'qris' | 'tap' | 'siAnteng',
key: KategoriKey,
val: string
) => {
const n = Math.max(0, parseInt(val, 10) || 0);
if (jenis === 'tunai') setTunaiPnp((prev) => ({ ...prev, [key]: n }));
else if (jenis === 'nonTunai') setNonTunaiPnp((prev) => ({ ...prev, [key]: n }));
else if (jenis === 'manual') setManualPnp((prev) => ({ ...prev, [key]: n }));
else if (jenis === 'qris') { setQrisPnp((prev) => ({ ...prev, [key]: n })); setNonTunaiPnp((prev) => ({ ...prev, [key]: n + (tapPnp[key] || 0) + (siAntengPnp[key] || 0) })); }
else if (jenis === 'tap') { setTapPnp((prev) => ({ ...prev, [key]: n })); setNonTunaiPnp((prev) => ({ ...prev, [key]: (qrisPnp[key] || 0) + n + (siAntengPnp[key] || 0) })); }
else if (jenis === 'siAnteng') { setSiAntengPnp((prev) => ({ ...prev, [key]: n })); setNonTunaiPnp((prev) => ({ ...prev, [key]: (qrisPnp[key] || 0) + (tapPnp[key] || 0) + n })); }
else setPptPnp((prev) => ({ ...prev, [key]: n }));
};


const handleFileChange = async (slot: 1 | 2, e: ChangeEvent) => {
const file = e.target.files?.[0];
if (!file) return;
const isImageFile =
!file.type ||
file.type.startsWith('image/') ||
/\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i.test(file.name || '');
if (!isImageFile) {
showToast('Pilih file gambar (JPG, PNG, WEBP, dll).', 'warn');
return;
}
setPhotoBusyCount((c) => c + 1);
try {
const { dataUrl, width, height, kb } = await kompresGambarFile(file, 360, 0.42, 9000);
cacheLfPhoto('kasir_draft', slot, dataUrl);
const dim = width && height ? `${width}x${height} · ~${kb} KB` : `~${kb} KB`;
const payload = { url: dataUrl, info: `${file.name || `Foto_${slot}`} (${dim})` };
if (slot === 1) setLfFoto1(payload);
else setLfFoto2(payload);
showToast(`Foto ${slot} siap (${dim}).`, 'ok');
} catch {
showToast(`Gagal memuat Foto ${slot}.`, 'err');
} finally {
setPhotoBusyCount((c) => Math.max(0, c - 1));
e.target.value = '';
}
};


const handleToggleLF = (checked: boolean) => {
setAdaLF(checked);
if (checked) {
if (!lfJam) setLfJam(jamSekarangHHMM());
if (!lfDitemukanOleh.trim()) setLfDitemukanOleh(petugasNama);
}
};


const buildKasirSheetRow = (rec: KasirRecord) => ({
ID_KASIR_TRANSAKSI: rec.idKasirTransaksi,
ID_PERJALANAN: rec.idPerjalanan,
ID_LOKASI: rec.koridor || 'KOR01',
TUNAI_UMUM: rec.rincianTunaiPnp?.umum || 0,
TUNAI_PELAJAR: rec.rincianTunaiPnp?.pelajar || 0,
TUNAI_BURUH: rec.rincianTunaiPnp?.buruh || 0,
TUNAI_LANSIA: rec.rincianTunaiPnp?.lansia || 0,
TUNAI_VETERAN: rec.rincianTunaiPnp?.veteran || 0,
TUNAI_DISABILITAS: rec.rincianTunaiPnp?.disabilitas || 0,
NONTUNAI_UMUM: rec.rincianNonTunaiPnp?.umum || 0,
NONTUNAI_PELAJAR: rec.rincianNonTunaiPnp?.pelajar || 0,
NONTUNAI_BURUH: rec.rincianNonTunaiPnp?.buruh || 0,
NONTUNAI_LANSIA: rec.rincianNonTunaiPnp?.lansia || 0,
NONTUNAI_VETERAN: rec.rincianNonTunaiPnp?.veteran || 0,
NONTUNAI_DISABILITAS: rec.rincianNonTunaiPnp?.disabilitas || 0,
NONTUNAI__LANSIA: rec.rincianNonTunaiPnp?.lansia || 0,
NONTUNAI__VETERAN: rec.rincianNonTunaiPnp?.veteran || 0,
NONTUNAI__DISABILITAS: rec.rincianNonTunaiPnp?.disabilitas || 0,
QRIS_UMUM: (rec as unknown as Record<string, Record<string, number> | undefined>).rincianQrisPnp?.umum || 0,
QRIS_PELAJAR: (rec as unknown as Record<string, Record<string, number> | undefined>).rincianQrisPnp?.pelajar || 0,
QRIS_BURUH: (rec as unknown as Record<string, Record<string, number> | undefined>).rincianQrisPnp?.buruh || 0,
QRIS_LANSIA: (rec as unknown as Record<string, Record<string, number> | undefined>).rincianQrisPnp?.lansia || 0,
QRIS_VETERAN: (rec as unknown as Record<string, Record<string, number> | undefined>).rincianQrisPnp?.veteran || 0,
QRIS_DISABILITAS: (rec as unknown as Record<string, Record<string, number> | undefined>).rincianQrisPnp?.disabilitas || 0,
TAP_UMUM: (rec as unknown as Record<string, Record<string, number> | undefined>).rincianTapPnp?.umum || 0,
TAP_PELAJAR: (rec as unknown as Record<string, Record<string, number> | undefined>).rincianTapPnp?.pelajar || 0,
TAP_BURUH: (rec as unknown as Record<string, Record<string, number> | undefined>).rincianTapPnp?.buruh || 0,
TAP_LANSIA: (rec as unknown as Record<string, Record<string, number> | undefined>).rincianTapPnp?.lansia || 0,
TAP_VETERAN: (rec as unknown as Record<string, Record<string, number> | undefined>).rincianTapPnp?.veteran || 0,
TAP_DISABILITAS: (rec as unknown as Record<string, Record<string, number> | undefined>).rincianTapPnp?.disabilitas || 0,
SI_ANTENG_UMUM: (rec as unknown as Record<string, Record<string, number> | undefined>).rincianSiAntengPnp?.umum || 0,
SI_ANTENG_PELAJAR: (rec as unknown as Record<string, Record<string, number> | undefined>).rincianSiAntengPnp?.pelajar || 0,
SI_ANTENG_BURUH: (rec as unknown as Record<string, Record<string, number> | undefined>).rincianSiAntengPnp?.buruh || 0,
SI_ANTENG_LANSIA: (rec as unknown as Record<string, Record<string, number> | undefined>).rincianSiAntengPnp?.lansia || 0,
SI_ANTENG_VETERAN: (rec as unknown as Record<string, Record<string, number> | undefined>).rincianSiAntengPnp?.veteran || 0,
SI_ANTENG_DISABILITAS: (rec as unknown as Record<string, Record<string, number> | undefined>).rincianSiAntengPnp?.disabilitas || 0,
MANUAL_UMUM: (rec as unknown as Record<string, Record<string, number> | undefined>).rincianManualPnp?.umum || 0,
MANUAL_PELAJAR: (rec as unknown as Record<string, Record<string, number> | undefined>).rincianManualPnp?.pelajar || 0,
MANUAL_BURUH: (rec as unknown as Record<string, Record<string, number> | undefined>).rincianManualPnp?.buruh || 0,
MANUAL_LANSIA: (rec as unknown as Record<string, Record<string, number> | undefined>).rincianManualPnp?.lansia || 0,
MANUAL_VETERAN: (rec as unknown as Record<string, Record<string, number> | undefined>).rincianManualPnp?.veteran || 0,
MANUAL_DISABILITAS: (rec as unknown as Record<string, Record<string, number> | undefined>).rincianManualPnp?.disabilitas || 0,
PPT_UMUM: (rec as unknown as Record<string, Record<string, number> | undefined>).rincianPptPnp?.umum || 0,
PPT_PELAJAR: (rec as unknown as Record<string, Record<string, number> | undefined>).rincianPptPnp?.pelajar || 0,
PPT_BURUH: (rec as unknown as Record<string, Record<string, number> | undefined>).rincianPptPnp?.buruh || 0,
PPT_LANSIA: (rec as unknown as Record<string, Record<string, number> | undefined>).rincianPptPnp?.lansia || 0,
PPT_VETERAN: (rec as unknown as Record<string, Record<string, number> | undefined>).rincianPptPnp?.veteran || 0,
PPT_DISABILITAS: (rec as unknown as Record<string, Record<string, number> | undefined>).rincianPptPnp?.disabilitas || 0,
TOTAL_PPT: (rec as unknown as Record<string, number | undefined>).subtotalPptPnp || 0,
TOTAL_PENUMPANG: rec.totalPenumpang,
TOTAL_PENDAPATAN: rec.totalPendapatan,
STATUS_VALIDASI: 'TERVALIDASI',
KETERANGAN: rec.keterangan || '-',
CREATED_AT: rec.createdAt,
CREATED_BY: rec.petugasKasir,
UPDATED_AT: rec.createdAt,
UPDATED_BY: rec.petugasKasir,
});


const kirimKasirKeServer = async (
item: KasirRecord
): Promise<'ok' | 'duplicate' | 'error'> => {
let dataLF = item.lostFoundData;
if (item.adaLostFound && dataLF) {
const f1 = resolveLfPhotoUrl(dataLF.ID_BARANG, 1, dataLF.FOTO_1 || dataLF.foto1) || '-';
const f2 = resolveLfPhotoUrl(dataLF.ID_BARANG, 2, dataLF.FOTO_2 || dataLF.foto2) || '-';
dataLF = {
...dataLF,
FOTO_1: f1,
FOTO_2: f2,
};
if (f1 !== '-') cacheLfPhoto(dataLF.ID_BARANG, 1, f1);
if (f2 !== '-') cacheLfPhoto(dataLF.ID_BARANG, 2, f2);
}

const kasirSheetRow = buildKasirSheetRow(item);
const { lostFoundData: _omitLf, ...itemTanpaLfDuplikat } = item;
const payload = {
action: 'saveKasir',
tanggal: item.tanggal,
sheetKasir: 'DATA_KASIR',
sheetKasirAlt: 'DB_KASIR',
sheetLostFound: 'DATA_LOST_FOUND',
sheetLostFoundAlt: 'DB_LOST_FOUND',
kasirData: kasirSheetRow,
data: { ...kasirSheetRow, ...itemTanpaLfDuplikat },
lostFoundData: dataLF,
};

setSending(true);
try {
const res = await postAppsScriptJson(API_KASIR, payload, 25000);

if (res.duplicate) {
markSavedIdPerjalanan(IDS_KASIR_KEY, item.idPerjalanan);
const latest = bacaStorage(STORAGE_KASIR_KEY);
const updated = latest.filter(
(r) => r.idKasirTransaksi !== item.idKasirTransaksi || r.statusKirim === 'TERKIRIM'
);
tulisStorage(STORAGE_KASIR_KEY, updated);
setRiwayat(updated);
showToast(
`ID_PERJALANAN ${item.idPerjalanan} SUDAH ADA DI DB_KASIR. Simpan ditolak agar data tidak ganda.`,
'err'
);
return 'duplicate';
}

if (!res.ok) {
const latest = bacaStorage(STORAGE_KASIR_KEY);
const updated = latest.map((r) =>
r.idKasirTransaksi === item.idKasirTransaksi
? { ...r, statusKirim: 'GAGAL_KIRIM' as const }
: r
);
tulisStorage(STORAGE_KASIR_KEY, updated);
setRiwayat(updated);
showToast(
res.networkError
? 'Gagal terhubung ke server. Data tersimpan lokal.'
: `Gagal simpan ke database Kasir: ${res.error || 'Server error'}`,
'err'
);
return 'error';
}

// Kunci ID_PERJALANAN agar tidak bisa disimpan ganda
markSavedIdPerjalanan(IDS_KASIR_KEY, item.idPerjalanan);
// Re-read storage terbaru agar tidak menimpa data lain (perbaikan race condition)
const latest = bacaStorage(STORAGE_KASIR_KEY);
const updated = latest.map((r) =>
r.idKasirTransaksi === item.idKasirTransaksi
? { ...r, lostFoundData: dataLF, statusKirim: 'TERKIRIM' as const }
: r
);
tulisStorage(STORAGE_KASIR_KEY, updated);
setRiwayat(updated);
writeKasirDraft(null);
showToast(
item.adaLostFound
? 'ID_PERJALANAN tersimpan! Setoran Kasir & Laporan Lost & Found (DATA_LOST_FOUND) berhasil dikirim ke database.'
: 'ID_PERJALANAN tersimpan! Setoran Kasir (DATA_KASIR) berhasil dikirim ke database.',
'ok'
);
return 'ok';
} finally {
setSending(false);
}
};


// === NOMOR 3 SAJA: cek duplikat ID_PERJALANAN langsung ke DB_KASIR (server) ===
const cekIdPerjalananDiServer = async (): Promise => {
if (!API_KASIR) return false;
const json = await getAppsScriptJson<{ sudahAda?: boolean; status?: string }>(
`${API_KASIR}?action=cek_id_perjalanan&id_perjalanan=${encodeURIComponent(idPerjalanan)}&t=${Date.now()}`,
5000
);
return Boolean(
json &&
(json.sudahAda === true ||
json.status === 'DUPLIKAT' ||
json.status === 'duplicate')
);
};

const handleSimpan = async () => {
if (sending) return;
if (isCadangan && !idPerjalananAsal.trim()) {
showToast('Pilih dulu No. Lambung yang diganti untuk LBC01.', 'warn');
return;
}
if (photoBusyCount > 0) {
showToast('Foto sedang diproses, tunggu sebentar lalu klik Simpan lagi.', 'warn');
return;
}
if (existingFailedRecord && matriks.totalPnp === 0 && matriks.subPptPnp === 0 && !adaLF) {
const resendStatus = await kirimKasirKeServer(existingFailedRecord);
if (resendStatus === 'duplicate') return;
saveTransactionPdfSimulation(existingFailedRecord);
setShowSavePrintConfirm(true);
return;
}
// === NOMOR 3 SAJA: tolak simpan kalau ID_PERJALANAN sudah ada di DB_KASIR ===
if (await cekIdPerjalananDiServer()) {
showToast(`ID_PERJALANAN ${idPerjalanan} SUDAH ADA DI DB_KASIR. Simpan ditolak agar data tidak ganda.`, 'err');
return;
}
const freshRiw = bacaStorage(STORAGE_KASIR_KEY);
if (
freshRiw.some((r) => r.idPerjalanan === idPerjalanan && r.statusKirim !== 'GAGAL_KIRIM') ||
hasSavedIdPerjalanan(IDS_KASIR_KEY, idPerjalanan)
) {
showToast(`ID_PERJALANAN ${idPerjalanan} SUDAH ADA. Simpan ditolak agar data tidak ganda.`, 'err');
return;
}


let dataLF: LostFoundData | null = null;
let lfDetailText = '-';


if (adaLF) {
const namaBarang = lfNamaBarang.trim();
if (!namaBarang) {
showToast('Nama Barang Lost & Found wajib diisi jika Laporan L&F aktif!', 'warn');
return;
}
const jamLF = lfJam || jamSekarangHHMM();
const idBarang = `LF_${tanggal.split('-').join('')}_${jamLF.replace(':', '')}_${Math.floor(Math.random() * 9000) + 1000}`;
const lokasiLF = lfLokasi.trim() || `Di Bus ${lb}`;
const deskripsiLF = lfDetail.trim() || '-';
const foto1Clean = resolveLfPhotoUrl('kasir_draft', 1, lfFoto1.url) || '-';
const foto2Clean = resolveLfPhotoUrl('kasir_draft', 2, lfFoto2.url) || '-';
if (foto1Clean !== '-') cacheLfPhoto(idBarang, 1, foto1Clean);
if (foto2Clean !== '-') cacheLfPhoto(idBarang, 2, foto2Clean);


lfDetailText = `${namaBarang} (${lfKategori}) - ${deskripsiLF}`;
dataLF = {
ID_BARANG: idBarang,
TANGGAL: tanggal,
JAM: jamLF,
ID_PERJALANAN: idPerjalanan,
ID_ARMADA: lb,
RIT: rit,
KORIDOR: koridor,
LOKASI_DITEMUKAN: lokasiLF,
NMA_BARANG: namaBarang,
KATEGORI: lfKategori,
WARNA: lfWarna.trim() || '-',
MEREK: lfMerek.trim() || '-',
DESKRIPSI: deskripsiLF,
FOTO_1: foto1Clean,
FOTO_2: foto2Clean,
DITEMUKAN_OLEH: lfDitemukanOleh.trim() || petugasNama,
PENERIMA: lfPenerima.trim() || 'Admin Kasir / Kantor Terminal',
STATUS: lfStatus,
NAMA_PEMILIK: '-',
NO_HP: '-',
NO_IDENTITAS: '-',
TANGGAL_DIAMBIL: '-',
JAM_DIAMBIL: '-',
PENERIMA_BARANG: '-',
CATATAN: lfCatatan.trim() || '-',
};
}


const nowMs = Date.now();
const nowTs = timestampSekarang();
const idKasirTransaksi = `KSR_${nowMs}`;
const ketVal = ket.trim() || '-';


const item = {
idKasirTransaksi,
tanggal,
koridor,
noLambung: lb,
rit,
shift,
idPerjalanan,
petugasKasir: petugasNama,
totalPenumpang: matriks.totalPnp,
subtotalTunaiPnp: matriks.subTunaiPnp,
subtotalNonTunaiPnp: matriks.subNonTunaiPnp,
subtotalManualPnp: matriks.subManualPnp,
subtotalPptPnp: matriks.subPptPnp,
totalPnpRincian: matriks.totalPnp,
setoranTunai: matriks.subTunaiRp,
setoranNonTunai: matriks.subNonTunaiRp,
setoranManual: matriks.subManualRp,
subtotalTunaiRp: matriks.subTunaiRp,
subtotalNonTunaiRp: matriks.subNonTunaiRp,
subtotalManualRp: matriks.subManualRp,
totalPendapatan: matriks.totalSetoran,
rincianTunaiPnp: { ...tunaiPnp },
rincianTunaiRp: { ...matriks.tunaiRp },
rincianNonTunaiPnp: { ...nonTunaiPnp },
rincianNonTunaiRp: { ...matriks.nonTunaiRp },
rincianQrisPnp: { ...qrisPnp },
rincianQrisRp: { ...matriks.qrisRp },
rincianTapPnp: { ...tapPnp },
rincianTapRp: { ...matriks.tapRp },
rincianSiAntengPnp: { ...siAntengPnp },
rincianSiAntengRp: { ...matriks.siAntengRp },
rincianManualPnp: { ...manualPnp },
rincianManualRp: { ...matriks.manualRp },
rincianPptPnp: { ...pptPnp },
adaLostFound: adaLF,
rincianLostFound: lfDetailText,
lostFoundData: dataLF,
keterangan: ketVal,
statusKirim: API_KASIR ? 'MENUNGGU_SYNC' : 'TERSIMPAN_LOKAL',
waktuCatat: jamSekarangHHMM(),
createdAt: nowTs,
statusPerjalanan: statusPerjalananEfektif,
idPerjalananAsal: tampilPanelCadangan ? idPerjalananAsal.trim() : '',
titikGanti: tampilPanelCadangan ? titikGanti : '',
halteTitikGanti: tampilPanelCadangan ? halteTitikGanti : '',
} as unknown as KasirRecord;


const currentRiw = bacaStorage(STORAGE_KASIR_KEY).filter(
(r) => r.idPerjalanan !== idPerjalanan
);
const initialRiw = [item, ...currentRiw];
tulisStorage(STORAGE_KASIR_KEY, initialRiw);
setRiwayat(initialRiw);
setShowNextBtn(true);

const sendStatus = await kirimKasirKeServer(item);
if (sendStatus === 'duplicate') {
setShowNextBtn(false);
return;
}
saveTransactionPdfSimulation(item);
setShowSavePrintConfirm(true);
};


const handleReset = () => {
setTanggal(tglHariIni());
setTunaiPnp(emptyKategoriCounts());
setNonTunaiPnp(emptyKategoriCounts());
setQrisPnp(emptyKategoriCounts());
setTapPnp(emptyKategoriCounts());
setSiAntengPnp(emptyKategoriCounts());
setManualPnp(emptyKategoriCounts());
setPptPnp(emptyKategoriCounts());
setShift('SHIFT 1');
setKet('');
setAdaLF(false);
setLfJam(jamSekarangHHMM());
setLfKategori('Lainnya');
setLfNamaBarang('');
setLfWarna('');
setLfMerek('');
setLfLokasi('');
setLfDetail('');
setLfFoto1({ url: '-', info: '' });
setLfFoto2({ url: '-', info: '' });
setLfDitemukanOleh(petugasNama);
setLfPenerima('Admin Kasir / Kantor Terminal');
setLfStatus('DI_KANTOR');
setLfCatatan('');
setShowNextBtn(false);
writeKasirDraft(null);
window.scrollTo({ top: 0, behavior: 'smooth' });
};


// ===== Helper: 1 blok jenis (Tunai / Non-Tunai / Manual / PPT) =====
// Tiap blok berisi 6 kategori di bawahnya. PPT Rp-nya selalu 0
// (tidak masuk setoran), Manual Rp = pnp x tarif (masuk setoran).
const renderBlokJenis = (
jenis: 'tunai' | 'nonTunai' | 'manual' | 'ppt',
judul: string,
headClass: string,
inputClass: string,
subtotalPnp: number,
subtotalRp: number,
terbuka: boolean,
onToggle: () => void
) => {
const pnpState =
jenis === 'tunai' ? tunaiPnp : jenis === 'nonTunai' ? nonTunaiPnp : jenis === 'manual' ? manualPnp : pptPnp;
const rpState =
jenis === 'tunai'
? matriks.tunaiRp
: jenis === 'nonTunai'
? matriks.nonTunaiRp
: jenis === 'manual'
? matriks.manualRp
: emptyKategoriCounts();
return (

<button
type="button"
onClick={onToggle}
className={`w-full px-3 py-2 text-sm font-extrabold text-center flex justify-between items-center gap-2 cursor-pointer ${headClass}`}
>
{judul}

{subtotalPnp} org · {formatRupiah(subtotalRp)}
{terbuka ? '▲ Sembunyikan' : '▼ Lihat'}


{terbuka && (

{KATEGORI_LIST.map((kat) => (


{kat.label}

Tarif: {formatRupiah(jenis === 'ppt' ? 0 : kat.tarif)}


{jenis === 'nonTunai' ? (


{([['qris', 'QRIS', qrisPnp], ['tap', 'TAP', tapPnp], ['siAnteng', 'SI ANTENG', siAntengPnp]] as const).map(([sub, labelSub, stateSub]) => (

{labelSub}
0
 updatePnp(sub, kat.key, e.target.value)} className="w-full px-2 py-2 rounded-xl border-2 border-slate-700 bg-white font-mono-num font-extrabold text-center text-sm" />

))}


Non-Tunai {kat.label} (QRIS+TAP+SI ANTENG){nonTunaiPnp[kat.key] || 0} org · {formatRupiah(matriks.nonTunaiRp[kat.key] || 0)}


) : (



Jumlah Pnp {judul.replace('PNP ', '')}

<input
type="number"
min={0}
placeholder="0"
value={pnpState[kat.key] || ''}
onChange={(e) => updatePnp(jenis, kat.key, e.target.value)}
className={`w-full px-2 py-2 rounded-xl border-2 border-slate-700 bg-white font-mono-num font-extrabold text-center text-sm ${inputClass}`}
/>



Setoran {judul.replace('PNP ', '')}

<input
type="text"
readOnly
value={formatRupiah(rpState[kat.key])}
className="w-full px-2 py-1.5 rounded-lg border-2 border-emerald-600 bg-emerald-50 font-mono-num font-extrabold text-center text-xs text-emerald-800"
/>


)}

))}

)}

);
};

const handleSaveKL1ToStorage = () => {
if (!dataKL1) return;
try {
writeKasirDraft({
tanggal,
koridor,
lb,
rit,
shift,
tunaiPnp,
nonTunaiPnp,
qrisPnp,
tapPnp,
siAntengPnp,
manualPnp,
pptPnp,
ket,
adaLF,
lfJam,
lfKategori,
lfNamaBarang,
lfWarna,
lfMerek,
lfLokasi,
lfDetail,
lfFoto1,
lfFoto2,
lfDitemukanOleh,
lfPenerima,
lfStatus,
lfCatatan,
});
if (dataKL1.pramujasa.trim()) {
const cache = JSON.parse(localStorage.getItem('anteng_pramujasa_by_id') || '{}') as Record<string, string>;
cache[idPerjalanan] = dataKL1.pramujasa.trim();
localStorage.setItem('anteng_pramujasa_by_id', JSON.stringify(cache));
}
const kl1Map = JSON.parse(localStorage.getItem('anteng_kl1_saved') || '{}') as Record<string, unknown>;
const savedEntry = { ...dataKL1, savedAt: timestampSekarang() };
kl1Map[dataKL1.idPerjalanan || idPerjalanan] = savedEntry;
localStorage.setItem('anteng_kl1_saved', JSON.stringify(kl1Map));
localStorage.setItem('anteng_kl1_last', JSON.stringify(savedEntry));
showToast('Data KL1 berhasil disimpan ke storage aplikasi.', 'ok');
} catch {
showToast('Gagal menyimpan KL1 ke storage lokal.', 'err');
}
};

const handleSaveKL2ToStorage = () => {
try {
const kl2StorageKey = `anteng_kl2_${tanggal}_${kl2Shift}_${kl2Shelter}`;
localStorage.setItem(kl2StorageKey, JSON.stringify(kl2Rows));
const kl2Map = JSON.parse(localStorage.getItem('anteng_kl2_saved') || '{}') as Record<string, unknown>;
const savedEntry = { ...dataKL2, savedAt: timestampSekarang() };
kl2Map[`${tanggal}_${dataKL2.shift}_${kl2Shelter}`] = savedEntry;
localStorage.setItem('anteng_kl2_saved', JSON.stringify(kl2Map));
localStorage.setItem('anteng_kl2_last', JSON.stringify(savedEntry));
showToast('Data KL2 berhasil disimpan ke storage aplikasi.', 'ok');
} catch {
showToast('Gagal menyimpan KL2 ke storage lokal.', 'err');
}
};

const saveTransactionPdfSimulation = (rec: KasirRecord) => {
try {
const pdfSimPayload = {
idKasirTransaksi: rec.idKasirTransaksi,
idPerjalanan: rec.idPerjalanan,
tanggal: rec.tanggal,
koridor: rec.koridor,
noLambung: rec.noLambung,
rit: rec.rit,
shift: rec.shift || shift,
petugasKasir: rec.petugasKasir,
pramujasa: pramujasaKL1 || '-',
totalPenumpang: rec.totalPenumpang,
totalPendapatan: rec.totalPendapatan,
terbilang: `# ${terbilangKL1(Number(rec.totalPendapatan) || 0).trim()} Rupiah #`,
rincian: {
tunai: rec.rincianTunaiPnp,
nonTunai: rec.rincianNonTunaiPnp,
},
kl1Data: dataKL1,
savedAt: timestampSekarang(),
};
const pdfMap = JSON.parse(localStorage.getItem('anteng_kasir_pdf_simulasi') || '{}') as Record<string, unknown>;
pdfMap[rec.idPerjalanan || rec.idKasirTransaksi] = pdfSimPayload;
localStorage.setItem('anteng_kasir_pdf_simulasi', JSON.stringify(pdfMap));
localStorage.setItem('anteng_kasir_pdf_last', JSON.stringify(pdfSimPayload));
if (dataKL1) {
const kl1Map = JSON.parse(localStorage.getItem('anteng_kl1_saved') || '{}') as Record<string, unknown>;
const savedEntry = { ...dataKL1, savedAt: timestampSekarang() };
kl1Map[dataKL1.idPerjalanan || rec.idPerjalanan] = savedEntry;
localStorage.setItem('anteng_kl1_saved', JSON.stringify(kl1Map));
localStorage.setItem('anteng_kl1_last', JSON.stringify(savedEntry));
}
} catch {
// ignore quota error
}
};

// KL2: kalau mode KL2 aktif, tampilkan hanya KL2 (persis sheet Excel, Landscape, siap print)
if (showKL2) {
return (
<KL2SheetView
data={dataKL2}
onClose={() => setShowKL2(false)}
onShelterChange={setKl2Shelter}
onShiftChange={setKl2Shift}
onTerminalChange={setKl2Terminal}
onSaveBeforePrint={handleSaveKL2ToStorage}
/>
);
}
// KL1: kalau mode KL1 aktif, tampilkan hanya KL1 (persis sheet, Landscape, siap print)
if (showKL1 && dataKL1) {
return (
<KL1SheetView
data={dataKL1}
onClose={() => {
setAutoPrintKL1(false);
setShowKL1(false);
}}
onPramujasaChange={(nama) => {
setPramujasaKL1(nama);
try {
const cache = JSON.parse(localStorage.getItem('anteng_pramujasa_by_id') || '{}') as Record<string, string>;
if (nama.trim()) {
cache[idPerjalanan] = nama.trim();
localStorage.setItem('anteng_pramujasa_by_id', JSON.stringify(cache));
}
} catch {}
}}
onSaveBeforePrint={handleSaveKL1ToStorage}
autoPrintOnMount={autoPrintKL1}
onAutoPrintDone={() => setAutoPrintKL1(false)}
/>
);
}

return (

{showSavePrintConfirm && (
<div
className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
role="dialog"
aria-modal="true"
>


Data transaksi & PDF simulasi tersimpan ke storage lokal



Apakah akan lanjut mencetak?



<button
type="button"
onClick={() => setShowSavePrintConfirm(false)}
className="flex-1 py-3 rounded-xl border-2 border-slate-700 bg-slate-900 text-slate-200 font-extrabold cursor-pointer hover:bg-slate-800"
>
TIDAK

<button
type="button"
onClick={() => {
setShowSavePrintConfirm(false);
if (dataKL1) {
setAutoPrintKL1(true);
setShowKL1(true);
} else {
window.print();
}
}}
className="flex-1 py-3 rounded-xl bg-emerald-600 text-white font-extrabold cursor-pointer hover:bg-emerald-700"
>
IYA




)}

{/* Header */}



Selamat Bekerja {petugasNama}


Isi data setoran & rekonsiliasi dengan teliti ya!



<button
type="button"
onClick={onBackToLogin}
className="absolute top-3 right-3 w-10 h-10 rounded-full bg-slate-900/90 text-white flex items-center justify-center hover:bg-slate-900 cursor-pointer"
aria-label="Kembali ke Login"
>







{petugasNama}

Petugas Admin Kasir







Tanggal Operasional

<input
type="date"
value={tanggal}
readOnly
className="w-full px-3 py-3 rounded-xl border-2 border-slate-400 bg-slate-200 text-slate-700 font-bold text-center text-lg"
/>





Koridor
<select
value={koridor}
onChange={(e) => setKoridor(e.target.value)}
className="w-full px-2 py-3 rounded-xl border-2 border-slate-800 font-bold text-center bg-slate-900 text-slate-100"
>
{LIST_KORIDOR.map((c) => (

{c}


))}



No. Lambung
<select
value={lb}
onChange={(e) => setLb(e.target.value)}
className="w-full px-2 py-3 rounded-xl border-2 border-slate-800 font-bold text-center bg-slate-900 text-slate-100"
>
{LIST_LB.map((c) => (

{c}


))}
PPT



Rit Ke
<select
value={rit}
onChange={(e) => handleRitChange(e.target.value)}
className="w-full px-2 py-3 rounded-xl border-2 border-slate-800 font-bold text-center bg-slate-900 text-slate-100"
>
{LIST_RIT.map((c) => (

{c}


))}



Shift
<select
value={shift}
onChange={(e) => setShift(e.target.value)}
className="w-full px-2 py-3 rounded-xl border-2 border-slate-800 font-bold text-center bg-slate-900 text-slate-100"
>
Shift 1
Shift 2




{tampilPanelCadangan && (

🚌 ARMADA CADANGAN AKTIF — {lb}


Bus ini menggantikan bus reguler. Lengkapi keterangan pengganti di bawah.



Status Perjalanan



PENGGANTI


LANJUTAN_SETELAH_PERBAIKAN




Menggantikan No. Lambung (Bus Reguler)



-- Pilih No. Lambung yang Diganti --




{b}







Titik Ganti



TERMINAL_AWAL


TENGAH_JALAN


AKHIR_RIT




Halte Titik Ganti
{halteTitikGanti}
 setHalteTitikGanti(e.target.value)} className="w-full px-3 py-3 rounded-xl border-2 border-slate-800 bg-slate-900 text-slate-100 font-bold text-center" />



)}


{lb === 'PPT' ? (

✨ PPT HALTE (TIDAK MELEKAT PADA ARMADA)



Nama Petugas: {petugasNama} · {shift}


Kolom ID_Perjalanan dinonaktifkan karena PPT bersifat mandiri per halte.



) : (


ID_PERJALANAN

<input
type="text"
value={idPerjalanan}
readOnly
className="w-full px-3 py-3 rounded-xl border-2 border-violet-600 bg-slate-900 text-slate-100 font-mono-num font-extrabold text-center text-violet-950 text-lg"
/>
{existingValidRecord && (

ID_PERJALANAN SUDAH ADA ({idPerjalanan})

)}
{/* PRAMUJASA BERTUGAS — otomatis terisi dari DB_OPERASIONAL -> MASTER_PRAMUJASA */}

PRAMUJASA BERTUGAS:

{pramujasaKL1Loading
? 'Mengambil...'
: pramujasaKL1
? `${pramujasaKL1}${idPramujasaOperasional ? ` (${idPramujasaOperasional})` : ''}`
: '— belum ketemu —'}



)}


{/* Matriks Setoran Per Kategori */}


SETORAN PER KATEGORI (RP)


Isi jumlah penumpang per kategori; nominal setoran (Rp) dihitung otomatis





{renderBlokJenis('tunai', 'PNP TUNAI', 'bg-emerald-600 text-white', '', matriks.subTunaiPnp, matriks.subTunaiRp, openJenis.tunai, () => toggleJenis('tunai'))}
{renderBlokJenis('nonTunai', 'PNP NON-TUNAI', 'bg-sky-600 text-white', '', matriks.subNonTunaiPnp, matriks.subNonTunaiRp, openJenis.nonTunai, () => toggleJenis('nonTunai'))}
{renderBlokJenis('manual', 'PNP MANUAL', 'bg-amber-500 text-white', '', matriks.subManualPnp, matriks.subManualRp, openJenis.manual, () => toggleJenis('manual'))}
{lb !== 'PPT' && renderBlokJenis('ppt', 'PNP PPT', 'bg-violet-600 text-white', '', matriks.subPptPnp, 0, openJenis.ppt, () => toggleJenis('ppt'))}



Subtotal Pnp Tunai:
{matriks.subTunaiPnp} org


Subtotal Setoran Tunai:
{formatRupiah(matriks.subTunaiRp)}


Subtotal Pnp Non-Tunai:
{matriks.subNonTunaiPnp} org


Subtotal Setoran Non-Tunai:
{formatRupiah(matriks.subNonTunaiRp)}


Subtotal Pnp Manual:
{matriks.subManualPnp} org


Subtotal Setoran Manual:
{formatRupiah(matriks.subManualRp)}


Subtotal Pnp PPT (tidak masuk setoran):
{matriks.subPptPnp} org








Setoran Tunai (Rp)

<input
type="text"
readOnly
value={formatRupiah(matriks.subTunaiRp)}
className="w-full px-3 py-3 rounded-xl border-2 border-emerald-600 bg-slate-900 text-slate-100 font-mono-num font-extrabold text-center text-emerald-800"
/>



Setoran Non-Tunai (Rp)

<input
type="text"
readOnly
value={formatRupiah(matriks.subNonTunaiRp)}
className="w-full px-3 py-3 rounded-xl border-2 border-emerald-600 bg-slate-900 text-slate-100 font-mono-num font-extrabold text-center text-emerald-800"
/>



Setoran Manual (Rp)

<input
type="text"
readOnly
value={formatRupiah(matriks.subManualRp)}
className="w-full px-3 py-3 rounded-xl border-2 border-emerald-600 bg-slate-900 text-slate-100 font-mono-num font-extrabold text-center text-emerald-800"
/>






Total Penumpang Terangkut

{matriks.totalPnp} org



Total Setoran (Tunai + Non-Tunai + Manual)

{formatRupiah(matriks.totalSetoran)}



Total Pnp PPT (terpisah, tidak masuk setoran)

{matriks.subPptPnp} org



TOTAL SETORAN OTOMATIS: {formatRupiah(matriks.totalSetoran)} ({matriks.totalPnp} ORG)




{/* Toggle Lost & Found */}


Laporan Lost & Found?


Aktifkan jika ada barang tertinggal untuk dicatat ke DB_LOST_FOUND


<input
type="checkbox"
checked={adaLF}
onChange={(e) => handleToggleLF(e.target.checked)}
className="w-6 h-6 accent-amber-600 shrink-0 cursor-pointer"
/>



{adaLF && (


FORMULIR LAPORAN LOST & FOUND (DB_LOST_FOUND)






Jam Ditemukan

<input
type="time"
value={lfJam}
onChange={(e) => setLfJam(e.target.value)}
className="w-full px-2.5 py-2 rounded-xl border-2 border-slate-800 bg-slate-900 text-slate-100 font-mono-num font-bold text-center text-sm"
/>



Kategori Barang

<select
value={lfKategori}
onChange={(e) => setLfKategori(e.target.value)}
className="w-full px-2.5 py-2 rounded-xl border-2 border-slate-800 bg-slate-900 text-slate-100 font-bold text-sm"
>
Elektronik
Dokumen / Kartu
Dompet / Uang
Pakaian / Tas
Aksesoris
Lainnya







Nama Barang *

<input
type="text"
placeholder="Cth: Dompet Coklat, HP Samsung, Tas Ransel..."
value={lfNamaBarang}
onChange={(e) => setLfNamaBarang(e.target.value)}
className="w-full px-3 py-2.5 rounded-xl border-2 border-slate-800 bg-slate-900 text-slate-100 font-bold text-sm"
/>





Warna
<input
type="text"
placeholder="Cth: Hitam, Biru"
value={lfWarna}
onChange={(e) => setLfWarna(e.target.value)}
className="w-full px-2.5 py-2 rounded-xl border-2 border-slate-800 bg-slate-900 text-slate-100 font-bold text-sm"
/>



Merek / Brand

<input
type="text"
placeholder="Cth: Samsung, Eiger"
value={lfMerek}
onChange={(e) => setLfMerek(e.target.value)}
className="w-full px-2.5 py-2 rounded-xl border-2 border-slate-800 bg-slate-900 text-slate-100 font-bold text-sm"
/>






Lokasi Ditemukan

<input
type="text"
placeholder="Cth: Kursi Belakang Bus LB01 / Halte Bukateja"
value={lfLokasi}
onChange={(e) => setLfLokasi(e.target.value)}
className="w-full px-3 py-2 rounded-xl border-2 border-slate-800 bg-slate-900 text-slate-100 font-bold text-sm"
/>





Deskripsi Rinci Barang

<textarea
placeholder="Tuliskan ciri-ciri khusus, isi barang, kondisi fisik..."
value={lfDetail}
onChange={(e) => setLfDetail(e.target.value)}
rows={2}
className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-900 text-slate-100 text-sm font-medium"
/>



{/* Upload Foto 1 & 2 */}

{[
{
slot: 1 as const,
foto: lfFoto1,
setFoto: setLfFoto1,
camRef: foto1CamRef,
galRef: foto1GalRef,
},
{
slot: 2 as const,
foto: lfFoto2,
setFoto: setLfFoto2,
camRef: foto2CamRef,
galRef: foto2GalRef,
},
].map(({ slot, foto, setFoto, camRef, galRef }) => (
<div
key={slot}
className="bg-slate-900 border border-slate-700 rounded-xl p-2.5 space-y-2"
>

Foto {slot} (Kamera / Galeri)

<input
ref={camRef}
type="file"
accept="image/*"
capture="environment"
className="hidden"
onChange={(e) => void handleFileChange(slot, e)}
/>
<input
ref={galRef}
type="file"
accept="image/*"
className="hidden"
onChange={(e) => void handleFileChange(slot, e)}
/>

<button
type="button"
onClick={() => camRef.current?.click()}
className="flex-1 py-2 px-2 rounded-lg bg-violet-600 text-white text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer"
>
Kamera

<button
type="button"
onClick={() => galRef.current?.click()}
className="flex-1 py-2 px-2 rounded-lg bg-sky-600 text-white text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer"
>
Galeri

{foto.url !== '-' && (
<button
type="button"
onClick={() => setFoto({ url: '-', info: '' })}
className="p-2 rounded-lg border border-red-300 bg-slate-900 text-slate-100 text-red-700 cursor-pointer"
title={`Hapus Foto ${slot}`}
>


)}

{foto.url !== '-' && (

<img
src={foto.url}
alt={`Preview Foto ${slot}`}
className="w-14 h-14 object-cover rounded-md shrink-0"
/>

{foto.info}


)}

))}






Ditemukan Oleh

<input
type="text"
value={lfDitemukanOleh}
onChange={(e) => setLfDitemukanOleh(e.target.value)}
className="w-full px-2.5 py-2 rounded-xl border-2 border-slate-800 bg-slate-900 text-slate-100 font-bold text-xs"
/>



Penerima di POS

<input
type="text"
value={lfPenerima}
onChange={(e) => setLfPenerima(e.target.value)}
className="w-full px-2.5 py-2 rounded-xl border-2 border-slate-800 bg-slate-900 text-slate-100 font-bold text-xs"
/>







Status Barang

<select
value={lfStatus}
onChange={(e) => setLfStatus(e.target.value)}
className="w-full px-2.5 py-2 rounded-xl border-2 border-slate-800 bg-slate-900 text-slate-100 font-bold text-xs"
>
DI_KANTOR
PROSES_VERIFIKASI
SUDAH_DIAMBIL




Catatan L&F

<input
type="text"
placeholder="Catatan tambahan..."
value={lfCatatan}
onChange={(e) => setLfCatatan(e.target.value)}
className="w-full px-2.5 py-2 rounded-xl border-2 border-slate-800 bg-slate-900 text-slate-100 font-bold text-xs"
/>



)}




Keterangan (Opsional)

<input
type="text"
placeholder="Catatan kasir / rekonsiliasi..."
value={ket}
onChange={(e) => setKet(e.target.value)}
className="w-full px-3 py-3 rounded-xl border-2 border-slate-800 bg-slate-900 text-slate-100 font-bold text-sm"
/>




<button
type="button"
disabled={sending}
onClick={() => void handleSimpan()}
className={`w-full py-4 rounded-2xl text-white font-extrabold text-lg cursor-pointer disabled:opacity-60 ${
existingValidRecord
? 'bg-red-700 hover:bg-red-800'
: 'bg-emerald-600 hover:bg-emerald-700'
}`}
>
{sending
? 'MENYIMPAN...'
: existingValidRecord
? 'ID_PERJALANAN SUDAH ADA'
: existingFailedRecord
? 'KIRIM ULANG'
: 'SIMPAN'}



{showNextBtn && (
<button
type="button"
onClick={handleReset}
className="w-full py-3.5 rounded-2xl bg-sky-500 hover:bg-sky-600 text-white font-extrabold text-base cursor-pointer"
>
INPUT RIT / ARMADA BERIKUTNYA

)}


{/* KL1: tombol LIHAT KL1 - di bawah SIMPAN, di atas BARANG TERTINGGAL */}
setShowKL1(true)} className="w-full py-3.5 rounded-2xl bg-slate-800 hover:bg-slate-900 text-white font-extrabold text-base cursor-pointer disabled:opacity-50">{dataKL1 ? 'LIHAT KL1' : 'FORM KL1 (ISI DATA DULU)'}
setShowKL2(true)} className="w-full py-3.5 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white font-extrabold text-base cursor-pointer">LIHAT KL2 (REKAP 1 HARI / 1 SHIFT)
<button
type="button"
onClick={onOpenLostFound}
className="w-full py-3.5 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white font-extrabold text-base flex items-center justify-center gap-2 cursor-pointer"
>
BARANG TERTINGGAL




{/* 1. SETORAN HARI INI (DENGAN 2 DROPDOWN & 1 BLOK UTAMA) */}

<button
type="button"
onClick={() => setShowSetoranHariIni((v) => !v)}
className="w-full flex flex-wrap justify-between items-center gap-2 border-b border-slate-700 pb-2.5 cursor-pointer text-left"
>



SETORAN HARI INI


{showSetoranHariIni ? '▲' : '▼'}



{tanggal}


{showSetoranHariIni && (
<>


{/* 2 Dropdown Filter */}



Terminal Akhir:

<select
value={selectedSetoranTerminal}
onChange={(e) => setSelectedSetoranTerminal(e.target.value)}
className="w-full h-10 px-3 bg-slate-900 border border-slate-600 rounded-lg text-xs font-bold text-white focus:border-emerald-400 focus:outline-none"
>
Bukateja
Bulupitu




Shift:

<select
value={selectedSetoranShift}
onChange={(e) => setSelectedSetoranShift(e.target.value)}
className="w-full h-10 px-3 bg-slate-900 border border-slate-600 rounded-lg text-xs font-bold text-white focus:border-emerald-400 focus:outline-none"
>
Shift 1 (Rit 1 - 4)
Shift 2 (Rit 5 - 8)





{/* 1 Blok Setoran Sesuai Pilihan Dropdown */}



SETORAN HARI INI - {selectedSetoranTerminal.toUpperCase()} - {selectedSetoranShift.toUpperCase()}


{formatRupiah(setoranHariIniBreakdown.totalRp)}



{setoranHariIniBreakdown.totalPnp} Penumpang Terangkut
•
{setoranHariIniFilteredRecords.length} Rit Disetor




{/* Ringkasan Tunai, Non-Tunai, Manual & PPT */}


Setoran Tunai:

{formatRupiah(setoranHariIniBreakdown.subtotalTunaiRp)}


{setoranHariIniBreakdown.subtotalTunaiPnp} org penumpang



Setoran Non-Tunai:

{formatRupiah(setoranHariIniBreakdown.subtotalNonTunaiRp)}


{setoranHariIniBreakdown.subtotalNonTunaiPnp} org penumpang



Setoran Manual:

{formatRupiah(setoranHariIniBreakdown.subtotalManualRp)}


{setoranHariIniBreakdown.subtotalManualPnp} org penumpang



Pnp PPT (tidak masuk setoran):

{setoranHariIniBreakdown.subtotalPptPnp} org


{formatRupiah(0)}





{/* Uraian per Kategori Penumpang */}

{setoranHariIniBreakdown.rows.map((r) => ( ))}
Kategori	Tarif	Pnp	Tunai (Rp)	Non-Tunai (Rp)	Manual (Rp)	PPT (Pnp)	Total (Rp)
{r.label}	{formatRupiah(r.tarif)}	{r.totalPnp} org	{formatRupiah(r.tunaiRp)}	{formatRupiah(r.nonTunaiRp)}	{formatRupiah(r.manualRp)}	{r.pptPnp} org	{formatRupiah(r.totalRp)}
TOTAL:	{setoranHariIniBreakdown.totalPnp} org	{formatRupiah(setoranHariIniBreakdown.subtotalTunaiRp)}	{formatRupiah(setoranHariIniBreakdown.subtotalNonTunaiRp)}	{formatRupiah(setoranHariIniBreakdown.subtotalManualRp)}	{setoranHariIniBreakdown.subtotalPptPnp} org	{formatRupiah(setoranHariIniBreakdown.totalRp)}





{/* Tombol kecil Lihat Rekap 4 Shift */}

<button
type="button"
onClick={() => setShowRekap4Shift((v) => !v)}
className="text-xs font-bold text-emerald-300 hover:text-emerald-200 underline cursor-pointer"
>
{showRekap4Shift ? '▲ Sembunyikan Rekap 4 Shift' : '▼ Lihat Rekap 4 Shift'}



{showRekap4Shift && (


Rekapitulasi 4 Shift Hari Ini:


{rekap4ShiftList.map((item, idx) => (


{item.terminal} — {item.shift}


{item.totalPnp} pnp · {formatRupiah(item.totalRp)} ({item.count} rit)


))}


)}

</>
)}



{/* 2. DETAIL SETORAN PER SHIFT */}

<button
type="button"
onClick={() => setShowDetailPerShift((v) => !v)}
className="w-full flex flex-wrap justify-between items-center gap-2 border-b border-slate-200 pb-2.5 cursor-pointer text-left"
>




DETAIL SETORAN PER SHIFT


Pencarian data setoran via model dropdown & rincian per kategori serta metode pembayaran



{showDetailPerShift ? '▲' : '▼'}



{showDetailPerShift && (
<>



{/* View Switcher: Detail Kategori & Metode vs Tabel Rekap Shift */}

<button
type="button"
onClick={() => setDetailSubView('kategori')}
className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
detailSubView === 'kategori'
? 'bg-violet-700 text-white shadow-xs'
: 'text-slate-600 hover:text-slate-900'
}`}
>
Detail Kategori & Metode

<button
type="button"
onClick={() => setDetailSubView('rekap')}
className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
detailSubView === 'rekap'
? 'bg-violet-700 text-white shadow-xs'
: 'text-slate-600 hover:text-slate-900'
}`}
>
Rekap Shift Armada





{/* Model Dropdown Pencarian Data */}




PENCARIAN SETORAN (MODEL DROPDOWN)

{(selectedDetailTerminal !== 'Semua' || selectedDetailShift !== 'Semua' || selectedDetailLb !== 'Semua') && (
<button
type="button"
onClick={() => {
setSelectedDetailTerminal('Semua');
setSelectedDetailShift('Semua');
setSelectedDetailLb('Semua');
}}
className="flex items-center gap-1 text-[11px] font-bold text-violet-700 hover:text-violet-900 hover:underline cursor-pointer"
>

Reset Dropdown

)}




{/* Dropdown 1: Pilih Terminal Akhir */}


1. Pilih Terminal Akhir:

<select
value={selectedDetailTerminal}
onChange={(e) => {
setSelectedDetailTerminal(e.target.value);
setSelectedDetailLb('Semua');
}}
className="w-full h-10 px-3 bg-slate-900 text-slate-100 border-2 border-violet-200 rounded-lg text-xs font-bold text-slate-800 focus:border-violet-600 focus:outline-none"
>
Semua
Bulupitu
Bukateja




{/* Dropdown 2: Pilih Shift */}


2. Pilih Shift:

<select
value={selectedDetailShift}
onChange={(e) => setSelectedDetailShift(e.target.value)}
className="w-full h-10 px-3 bg-slate-900 text-slate-100 border-2 border-violet-200 rounded-lg text-xs font-bold text-slate-800 focus:border-violet-600 focus:outline-none"
>
Semua
Shift 1
Shift 2




{/* Dropdown 3: Pilih No. Lambung (Armada) */}


3. Pilih No. Lambung (Armada):

<select
value={selectedDetailLb}
onChange={(e) => setSelectedDetailLb(e.target.value)}
className="w-full h-10 px-3 bg-slate-900 text-slate-100 border-2 border-violet-200 rounded-lg text-xs font-bold text-slate-800 focus:border-violet-600 focus:outline-none"
>
Semua
{allowedDetailLambungs.map((b) => {
const isCadangan = b === 'LBC01' || b === 'LBCO1';
const label = isCadangan ? 'LBCO1 (Cadangan / Pengganti Trouble)' : b;
return (

{label}


);
})}






{/* Konten Berdasarkan View: Kategori & Metode vs Rekap Shift */}
{detailSubView === 'kategori' ? (

{/* Status Bar Pencarian */}


Ditemukan: {filteredDetailRecords.length} data setoran




{filteredDetailRecords.length === 0 ? (



Tidak ada data setoran yang cocok



Belum ada data setoran kasir untuk Terminal: {selectedDetailTerminal}, Shift: {selectedDetailShift}, Lambung: {selectedDetailLb} pada tanggal {tanggal}.


{(selectedDetailTerminal !== 'Semua' || selectedDetailShift !== 'Semua' || selectedDetailLb !== 'Semua') && (
<button
type="button"
onClick={() => {
setSelectedDetailTerminal('Semua');
setSelectedDetailShift('Semua');
setSelectedDetailLb('Semua');
}}
className="mt-2 px-3 py-1.5 bg-violet-700 text-white text-xs font-bold rounded-lg hover:bg-violet-800 cursor-pointer"
>
Reset Filter Pencarian

)}

) : (
<>
{/* TABEL DETAIL PER KATEGORI & PER METODE PEMBAYARAN */}

{detailBreakdown.rows.map((row) => ( {/* TUNAI */} {/* NON-TUNAI */} {/* MANUAL */} {/* PPT */} {/* TOTAL KATEGORI */} ))} {/* SUBTOTAL TUNAI */} {/* SUBTOTAL NON-TUNAI */} {/* SUBTOTAL MANUAL */} {/* SUBTOTAL PPT */} {/* TOTAL AKHIR */}
Kategori Penumpang	Tarif	
Metode TUNAI

Metode NON-TUNAI

Metode MANUAL

PPT (Pnp)

TOTAL KATEGORI
Jenis Tiket	Rp / Org	
Pnp & Nominal

Pnp & Nominal

Pnp & Nominal

Pnp

Pnp & Nominal

{row.label}

{formatRupiah(row.tarif)}

{row.tunaiPnp} org
·
{formatRupiah(row.tunaiRp)}

{row.nonTunaiPnp} org
·
{formatRupiah(row.nonTunaiRp)}

{row.manualPnp} org
·
{formatRupiah(row.manualRp)}

{row.pptPnp} org

{row.totalPnp} org
·
{formatRupiah(row.totalRp)}

JUMLAH / SUBTOTAL:


{detailBreakdown.subtotalTunaiPnp} org

·

{formatRupiah(detailBreakdown.subtotalTunaiRp)}



{detailBreakdown.subtotalNonTunaiPnp} org

·

{formatRupiah(detailBreakdown.subtotalNonTunaiRp)}



{detailBreakdown.subtotalManualPnp} org

·

{formatRupiah(detailBreakdown.subtotalManualRp)}



{detailBreakdown.subtotalPptPnp} org



{detailBreakdown.totalPnp} org

·

{formatRupiah(detailBreakdown.totalRp)}





{/* Ringkasan Kartu 3 Kolom */}



Subtotal Tunai:


{formatRupiah(detailBreakdown.subtotalTunaiRp)}


{detailBreakdown.subtotalTunaiPnp} penumpang




Subtotal Non-Tunai:


{formatRupiah(detailBreakdown.subtotalNonTunaiRp)}


{detailBreakdown.subtotalNonTunaiPnp} penumpang




Subtotal Manual:


{formatRupiah(detailBreakdown.subtotalManualRp)}


{detailBreakdown.subtotalManualPnp} penumpang




Total Pnp PPT (tidak masuk setoran):


{detailBreakdown.subtotalPptPnp} org


{formatRupiah(0)}




Total Setoran:


{formatRupiah(detailBreakdown.totalRp)}


{detailBreakdown.totalPnp} penumpang ({new Set(filteredDetailRecords.map(r => r.noLambung)).size} lambung)





{/* Daftar Rincian Per Lambung Per Shift */}


Daftar Rincian Per Lambung Per Shift ({filteredDetailRecords.length} Data Tersedia)


{filteredDetailRecords.map((item) => {
const term = getTerminalAkhirFromMasterRit(item.noLambung, item.rit);
const rNum = parseInt(String(item.rit || '').replace(/\D/g, ''), 10);
const isShift2 = item.shift?.toUpperCase().includes('2') || (!isNaN(rNum) && rNum >= 5);
const shiftLabel = item.shift || (isShift2 ? 'SHIFT 2' : 'SHIFT 1');
const isCadangan = item.noLambung.toUpperCase().includes('LBC') || item.noLambung.toUpperCase().includes('LBCO');
const lbDisplay = isCadangan ? 'LBCO1 (Cadangan)' : item.noLambung;


return (
<div
key={item.idKasirTransaksi}
className="bg-slate-900 border border-slate-700 rounded-xl p-2.5 flex flex-wrap justify-between items-center gap-2 text-xs"
>

{lbDisplay} - {term} - {shiftLabel} - {item.waktuCatat || '-'} WIB - {formatRupiah(item.totalPendapatan)} ({item.totalPenumpang} pnp)


({item.statusKirim})


);
})}


</>
)}

) : (
/* TABEL REKAP SHIFT PER LAMBUNG (Alternatif view) */



Tabel Rekapitulasi Shift 1 & Shift 2 Per Lambung

<button
type="button"
onClick={() => setFilterHanyaSetor((v) => !v)}
className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
filterHanyaSetor
? 'bg-violet-700 text-white border-violet-800'
: 'bg-slate-900 text-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
}`}
>
{filterHanyaSetor
? `Armada Setor Saja (${armadaSudahSetorCount})`
: `Semua Armada (${LIST_LB.length})`}





{filteredDetailPerShift.length === 0 ? ( ) : ( filteredDetailPerShift.map((row) => { const isExpanded = expandedLb === row.lb; return ( <tr onClick={() => { if (row.hasData) { setExpandedLb(isExpanded ? null : row.lb); } }} className={`transition-colors ${ row.hasData ? 'bg-slate-900 text-slate-100 hover:bg-slate-900 text-slate-100/60 cursor-pointer' : 'bg-slate-900 text-slate-100/50 text-slate-400' }`} >

<Bus
className={`w-3.5 h-3.5 ${
row.hasData ? 'text-violet-600' : 'text-slate-400'
}`}
/>
{row.lb}
{row.hasData && (

)}
{row.hasData && (

{isExpanded ? (

) : (

)}

)}


{row.shift1.rp > 0 ? (


{formatRupiah(row.shift1.rp)}


{row.shift1.pnp} org · Rit:{' '}
{row.shift1.rits.map((x) => x.rit).join(', ')}


) : (
-
)}

{row.shift2.rp > 0 ? (


{formatRupiah(row.shift2.rp)}


{row.shift2.pnp} org · Rit:{' '}
{row.shift2.rits.map((x) => x.rit).join(', ')}


) : (
-
)}

{row.totalRp > 0 ? (


{formatRupiah(row.totalRp)}

{row.totalPnp} org


) : (
Rp 0
)}
{/* Accordion Rincian Detail Tiap Rit */} {isExpanded && row.hasData && (
Lambung	Shift 1 (R01-R04)	Shift 2 (R05-R08)	Total Setoran

Belum ada armada yang menyetor setoran hari ini ({tanggal})



Rincian Setoran Bus {row.lb}
<button
type="button"
onClick={(e) => {
e.stopPropagation();
setSelectedDetailLb(row.lb);
setSelectedDetailShift('Semua');
setSelectedDetailTerminal('Semua');
setDetailSubView('kategori');
}}
className="text-[11px] text-violet-700 underline font-bold cursor-pointer hover:text-violet-900"
>
Buka di Tampilan Detail Kategori →





SHIFT 1 (R01 - R04)
{formatRupiah(row.shift1.rp)}

{row.shift1.rits.length === 0 ? (

Belum ada rit disetor

) : (
row.shift1.rits.map((it, idx) => (
<div
key={idx}
className="flex justify-between py-1 text-[11px] border-b border-slate-100 last:border-b-0"
>

{it.rit}


{it.pnp} pnp · {formatRupiah(it.rp)}{' '}
<span
className={`text-[10px] font-bold ${
it.status === 'TERKIRIM'
? 'text-emerald-700'
: 'text-amber-700'
}`}
>
({it.status})



))
)}



SHIFT 2 (R05 - R08)
{formatRupiah(row.shift2.rp)}

{row.shift2.rits.length === 0 ? (

Belum ada rit disetor

) : (
row.shift2.rits.map((it, idx) => (
<div
key={idx}
className="flex justify-between py-1 text-[11px] border-b border-slate-100 last:border-b-0"
>

{it.rit}


{it.pnp} pnp · {formatRupiah(it.rp)}{' '}
<span
className={`text-[10px] font-bold ${
it.status === 'TERKIRIM'
? 'text-emerald-700'
: 'text-amber-700'
}`}
>
({it.status})



))
)}





)}

);
})
)}




)}
</>
)}



{/* Riwayat Kasir */}

<button
type="button"
onClick={() => setShowRiwayatSetoran((v) => !v)}
className="w-full flex flex-wrap justify-between items-center gap-2 cursor-pointer text-left"
>

RIWAYAT SETORAN KASIR ({displayedRiwayat.length} data)


{showRiwayatSetoran ? '▲' : '▼'}


{showRiwayatSetoran && (
<>

<button
type="button"
onClick={() => setFilterHariIni((v) => !v)}
className="text-xs font-bold text-violet-700 underline cursor-pointer"
>
{filterHariIni ? 'Tampilkan Semua Tanggal' : 'Filter Hari Ini Saja'}


{displayedRiwayat.length === 0 ? (

Belum ada setoran kasir tersimpan


) : (
displayedRiwayat.map((d) => (
<div
key={d.idKasirTransaksi}
className="bg-slate-900 border border-slate-700 rounded-xl p-3 text-sm space-y-1"
>


{d.noLambung} | {d.rit}

<span
className={`text-xs font-extrabold ${
d.statusKirim === 'GAGAL_KIRIM' ? 'text-red-700' : 'text-emerald-700'
}`}
>
{d.statusKirim}



{d.idPerjalanan} · {d.waktuCatat}


Total: {formatRupiah(d.totalPendapatan)} · Pnp: {d.totalPenumpang} org


Tunai: {d.subtotalTunaiPnp} org ({formatRupiah(d.setoranTunai)}) · Non-Tunai:{' '}
{d.subtotalNonTunaiPnp} org ({formatRupiah(d.setoranNonTunai)}) · Manual:{' '}
{(d as unknown as Record<string, number | undefined>).subtotalManualPnp || 0} org (
{formatRupiah((d as unknown as Record<string, number | undefined>).setoranManual || 0)}) · PPT:{' '}
{(d as unknown as Record<string, number | undefined>).subtotalPptPnp || 0} org

{d.adaLostFound && (

Lost & Found: {d.rincianLostFound}

)}
{d.statusKirim === 'GAGAL_KIRIM' && (
<button
type="button"
disabled={sending}
onClick={() => void kirimKasirKeServer(d)}
className="mt-1 text-xs font-extrabold text-blue-700 underline cursor-pointer disabled:opacity-50"
>
Kirim Ulang Sekarang

)}

))
)}
</>
)}




);
  }
