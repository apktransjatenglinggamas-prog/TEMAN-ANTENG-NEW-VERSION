import { ArrowLeft } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface ModuleHeaderProps {
  petugasNama: string;
  roleTitle: string; // e.g. "Petugas Pramujasa", "Petugas Kasir", "Petugas Timer", etc.
  keterangan: string; // e.g. "Isi jumlah penumpang Tunai, Non-Tunai, Manual & PPT di kolom kategori halte!"
  onBackToLogin?: () => void;
}

export function ModuleHeader({
  petugasNama,
  roleTitle,
  keterangan,
  onBackToLogin,
}: ModuleHeaderProps) {
  return (
    <div className="relative pt-3 pb-2 px-3 sm:px-4">
      {/* Kartu Biru Utama (Sesuai Gambar Referensi) */}
      <div className="relative overflow-hidden rounded-[26px] bg-[#005ea6] text-white p-4 sm:p-5 shadow-md border border-sky-600/30">
        <div className="flex items-center gap-3 sm:gap-4 relative z-10">
          {/* Badge Lingkaran Putih Logo */}
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-white flex items-center justify-center p-1.5 shadow-sm shrink-0 border border-slate-100">
            <BrandLogo className="w-full h-full object-contain" />
          </div>

          {/* Teks Selamat Datang, Nama, dan Keterangan */}
          <div className="min-w-0 flex-1">
            <div className="text-sm sm:text-base font-bold text-white/95 leading-tight">
              Selamat Datang
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white tracking-wide uppercase leading-tight truncate mt-0.5">
              {petugasNama}
            </h1>
            <p className="text-[11px] sm:text-xs text-white/90 font-medium leading-snug mt-1">
              {keterangan}
            </p>
          </div>

          {onBackToLogin && (
            <button
              type="button"
              onClick={onBackToLogin}
              className="w-9 h-9 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
              title="Kembali ke Halaman Login"
              aria-label="Kembali ke Halaman Login"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Subheader: Nama Besar & Petugas [Role] (Sesuai Gambar Referensi) */}
      <div className="text-center mt-5 mb-2">
        <h2 className="text-2xl sm:text-3xl font-black text-slate-900 uppercase tracking-wide">
          {petugasNama}
        </h2>
        <p className="text-sm sm:text-base font-bold text-slate-500 mt-0.5">
          {roleTitle}
        </p>
      </div>
    </div>
  );
}

export function ModuleCornerDecor() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden z-0" aria-hidden="true">
      {/* Aksen Gelombang Kuning Kanan Atas */}
      <div className="absolute -top-16 -right-16 w-64 h-64 sm:w-80 sm:h-80 rounded-full bg-gradient-to-br from-[#ffd54f] via-[#ffca28] to-[#ffb300] opacity-90 blur-xs" />

      {/* Aksen Gelombang Biru Kiri Bawah dengan Titik Kuning Polka Dot */}
      <div className="absolute -bottom-16 -left-16 w-56 h-56 sm:w-72 sm:h-72 rounded-tr-[100px] bg-[#005ea6] opacity-95 flex items-center justify-center">
        {/* Grid Titik Kuning */}
        <div className="grid grid-cols-4 gap-2.5 p-6 translate-x-3 translate-y-3">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="w-2.5 h-2.5 rounded-full bg-[#ffd028]" />
          ))}
        </div>
      </div>
    </div>
  );
}
