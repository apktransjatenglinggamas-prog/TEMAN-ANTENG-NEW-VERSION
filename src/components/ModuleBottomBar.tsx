import { ArrowLeftRight, Database, LogOut, Luggage } from 'lucide-react';

interface ModuleBottomBarProps {
  onOpenLostFound: () => void;
  onSave: () => void;
  onOpenTukar: () => void;
  onLogout: () => void;
  isSaving?: boolean;
  saveLabel?: string;
}

export function ModuleBottomBar({
  onOpenLostFound,
  onSave,
  onOpenTukar,
  onLogout,
  isSaving = false,
  saveLabel = 'SIMPAN DATABASE',
}: ModuleBottomBarProps) {
  return (
    <nav
      aria-label="Navigasi Operasional"
      className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/90 shadow-[0_-4px_25px_rgba(0,0,0,0.09)] [color-scheme:light]"
    >
      <div className="max-w-xl mx-auto px-2 py-2 flex items-center justify-between gap-1">
        {/* 1. BARANG TERTINGGAL */}
        <button
          type="button"
          onClick={onOpenLostFound}
          className="flex-1 min-w-0 flex flex-col items-center justify-center py-1.5 px-1 rounded-xl hover:bg-slate-50 active:scale-[0.97] transition-all cursor-pointer group"
          title="Buka Menu Barang Tertinggal (Lost & Found)"
        >
          <div className="w-8 h-8 rounded-lg flex items-center justify-center text-[#005ea6] group-hover:scale-105 transition-transform">
            <Luggage className="w-6 h-6 stroke-[2.2]" />
          </div>
          <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-tight text-slate-800 text-center leading-tight mt-0.5 truncate w-full">
            BARANG TERTINGGAL
          </span>
        </button>

        {/* 2. SIMPAN DATABASE (Golden Yellow Pill Highlight) */}
        <button
          type="button"
          disabled={isSaving}
          onClick={onSave}
          className="flex-[1.25] min-w-0 bg-[#ffd028] hover:bg-[#ffc800] active:scale-[0.97] disabled:opacity-60 flex flex-col items-center justify-center py-2 px-2 rounded-2xl shadow-sm transition-all cursor-pointer text-black"
          title="Simpan & Validasi Data ke Database"
        >
          <div className="w-7 h-7 flex items-center justify-center text-black">
            <Database className="w-5 h-5 stroke-[2.5]" />
          </div>
          <span className="text-[9.5px] sm:text-[10.5px] font-black uppercase tracking-tight text-black text-center leading-tight mt-0.5 truncate w-full">
            {isSaving ? 'MENYIMPAN...' : saveLabel}
          </span>
        </button>

        {/* 3. PENGAJUAN TUKAR */}
        <button
          type="button"
          onClick={onOpenTukar}
          className="flex-1 min-w-0 flex flex-col items-center justify-center py-1.5 px-1 rounded-xl hover:bg-slate-50 active:scale-[0.97] transition-all cursor-pointer group"
          title="Buka Kotak Konfirmasi & Pengajuan Perubahan Role"
        >
          <div className="w-8 h-8 rounded-lg flex items-center justify-center text-[#005ea6] group-hover:scale-105 transition-transform">
            <ArrowLeftRight className="w-6 h-6 stroke-[2.2]" />
          </div>
          <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-tight text-slate-800 text-center leading-tight mt-0.5 truncate w-full">
            PENGAJUAN TUKAR
          </span>
        </button>

        {/* 4. LOGOUT */}
        <button
          type="button"
          onClick={onLogout}
          className="flex-1 min-w-0 flex flex-col items-center justify-center py-1.5 px-1 rounded-xl hover:bg-slate-50 active:scale-[0.97] transition-all cursor-pointer group"
          title="Logout / Keluar"
        >
          <div className="w-8 h-8 rounded-lg flex items-center justify-center text-[#005ea6] group-hover:scale-105 transition-transform">
            <LogOut className="w-6 h-6 stroke-[2.2]" />
          </div>
          <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-tight text-slate-800 text-center leading-tight mt-0.5 truncate w-full">
            LOGOUT
          </span>
        </button>
      </div>
    </nav>
  );
}
