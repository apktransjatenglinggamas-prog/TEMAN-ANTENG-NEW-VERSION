import { useState } from 'react';
import { X } from 'lucide-react';
import { RoleType } from '../types/anteng';

interface LogoutModalProps {
  petugasNama: string;
  role: RoleType;
  onConfirmLogout: (jamPulang: string) => void;
  onCancel: () => void;
  showToast: (msg: string, type?: '' | 'ok' | 'err' | 'warn') => void;
}

export function LogoutModal({
  petugasNama,
  onConfirmLogout,
  onCancel,
  showToast,
}: LogoutModalProps) {
  const [jamPulang, setJamPulang] = useState(() => {
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  });

  const handleOke = () => {
    const jp = jamPulang.trim();
    if (!jp) {
      showToast('Isi dulu Jam Pulang.', 'warn');
      return;
    }
    onConfirmLogout(jp);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-red-600 to-red-800 text-white p-5 flex items-center justify-between relative">
          <div>
            <h3 className="text-xl font-extrabold">Konfirmasi Keluar (Logout)</h3>
            <p className="text-xs text-white/90 font-medium">{petugasNama}</p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="w-9 h-9 rounded-full bg-slate-900/40 text-white flex items-center justify-center hover:bg-slate-900/70 cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4">
          <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 rounded-2xl p-4 text-xs text-amber-900 dark:text-amber-200 leading-relaxed font-medium space-y-2 shadow-xs">
            <p className="font-bold">
              Apabila sudah selesai shift isi dulu jam pulang untuk log out.
            </p>
            <p>
              Hati-hati di jalan raya, patuhi rambu-rambu lalu lintas dan jangan tergoda untuk melanggar, keluarga anda menanti dirumah.
            </p>
            <p>
              Persiapan terbaik untuk bekerja besok adalah dengan melakukan pekerjaan dengan baik hari ini.
            </p>
          </div>

          <div>
            <label className="block text-xs font-extrabold uppercase text-slate-600 dark:text-slate-400 mb-1">
              Jam Pulang <span className="text-red-500">*</span>
            </label>
            <input
              type="time"
              value={jamPulang}
              onChange={(e) => setJamPulang(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-red-500 outline-none transition-all"
            />
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={handleOke}
              className="w-full bg-red-700 hover:bg-red-800 text-white font-extrabold py-3.5 px-4 rounded-xl transition-all shadow-md cursor-pointer text-sm"
            >
              Oke
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
