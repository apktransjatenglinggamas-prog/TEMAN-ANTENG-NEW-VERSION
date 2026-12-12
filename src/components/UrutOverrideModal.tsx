import { useState, useMemo } from 'react';
import {
  AlertTriangle,
  Bus,
  CheckCircle2,
  Clock,
  RotateCcw,
  Search,
  X,
  Zap,
} from 'lucide-react';
import { DataPramujasaDbItem, MasterUrutItem } from '../types/anteng';

interface UrutOverrideModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  tanggal?: string;
  activeSlot: MasterUrutItem;
  isLbcActive: boolean;
  effectiveQueue: MasterUrutItem[];
  isSlotDone: (slot: MasterUrutItem) => boolean;
  dataPramujasaDb?: Record<string, DataPramujasaDbItem>;
  onSelectSlot: (slot: MasterUrutItem) => void;
  onToggleLbc: (active: boolean) => void;
  onResetToAuto: () => void;
  isAutoActive: boolean;
}

const RIT_LIST = ['SEMUA', 'R01', 'R02', 'R03', 'R04', 'R05', 'R06', 'R07', 'R08'];

export function UrutOverrideModal({
  isOpen,
  onClose,
  title = 'Menu Khusus Urutan & Armada Cadangan',
  subtitle = 'Gunakan jika ada bus yang terlewat atau Armada Cadangan (LBC01) beroperasi.',
  tanggal,
  activeSlot,
  isLbcActive,
  effectiveQueue,
  isSlotDone,
  dataPramujasaDb = {},
  onSelectSlot,
  onToggleLbc,
  onResetToAuto,
  isAutoActive,
}: UrutOverrideModalProps) {
  const [selectedRitFilter, setSelectedRitFilter] = useState('SEMUA');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredQueue = useMemo(() => {
    return effectiveQueue.filter((item) => {
      if (selectedRitFilter !== 'SEMUA' && item.rit !== selectedRitFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toUpperCase();
        const lbMatch = item.idArmada.toUpperCase().includes(q);
        const ritMatch = item.rit.toUpperCase().includes(q);
        const urutMatch = String(item.noUrut || '').includes(q);
        const jamMatch = (item.jamJadwal || '').includes(q);
        if (!lbMatch && !ritMatch && !urutMatch && !jamMatch) {
          return false;
        }
      }
      return true;
    });
  }, [effectiveQueue, selectedRitFilter, searchQuery]);

  // Hitung jumlah trip yang sudah tercatat di DATA_PRAMUJASA
  const countPramujasaInput = useMemo(() => {
    let count = 0;
    for (const slot of effectiveQueue) {
      const keyCombo = `${slot.idArmada.toUpperCase()}|${slot.rit.toUpperCase()}`;
      const keyTgl = tanggal ? `${tanggal}|${keyCombo}` : '';
      if (dataPramujasaDb[keyCombo] || (keyTgl && dataPramujasaDb[keyTgl])) {
        count++;
      }
    }
    return count;
  }, [effectiveQueue, dataPramujasaDb, tanggal]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/70 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-4 bg-linear-to-r from-amber-500 via-amber-600 to-amber-700 text-white flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-xl bg-white/20 text-white">
                <AlertTriangle className="w-5 h-5 text-amber-100" />
              </span>
              <h3 className="text-base sm:text-lg font-black tracking-tight">{title}</h3>
            </div>
            <p className="text-xs text-amber-100 mt-1 font-medium leading-relaxed">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/20 hover:bg-white/30 text-white transition-colors cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {/* Card Status Saat Ini */}
          <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-slate-500">
                Slot Terpilih Saat Ini
              </span>
              {isAutoActive ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-black px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                  <Zap className="w-3 h-3 text-emerald-600" /> Otomatis Urutan
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                  <AlertTriangle className="w-3 h-3 text-amber-600" /> Override Khusus
                </span>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <div>
                <div className="text-lg font-black text-slate-900 flex items-center gap-2">
                  <span>{isLbcActive ? 'LBC01 (Cadangan)' : activeSlot.idArmada}</span>
                  <span className="text-slate-400">·</span>
                  <span className="text-blue-700">{activeSlot.rit}</span>
                </div>
                <div className="text-xs font-bold text-slate-600">
                  No. Urut #{activeSlot.noUrut || '-'} • Jadwal:{' '}
                  {activeSlot.jamJadwal || '-'} • Dari: {activeSlot.terminalAwal}
                </div>
                {isLbcActive && (
                  <div className="text-xs font-extrabold text-amber-700 mt-0.5">
                    Menggantikan bus reguler: {activeSlot.idArmada}
                  </div>
                )}
              </div>

              {!isAutoActive && (
                <button
                  type="button"
                  onClick={() => {
                    onResetToAuto();
                    onClose();
                  }}
                  className="px-3 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-black flex items-center gap-1 shadow-xs cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-blue-600" />
                  Reset Otomatis
                </button>
              )}
            </div>
          </div>

          {/* Opsi Armada Cadangan (LBC01) */}
          <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/80 p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
                <Bus className="w-4 h-4 text-amber-700" /> Operasional Armada Cadangan (LBC01)
              </span>
              <span
                className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                  isLbcActive
                    ? 'bg-amber-600 text-white'
                    : 'bg-amber-200/80 text-amber-900'
                }`}
              >
                {isLbcActive ? 'LBC01 AKTIF' : 'NORMAL'}
              </span>
            </div>
            <p className="text-xs text-amber-800 font-medium">
              Aktifkan mode ini jika bus reguler (<span className="font-extrabold">{activeSlot.idArmada}</span>) mengalami kendala teknis dan digantikan oleh <span className="font-extrabold">LBC01</span>.
            </p>

            <div className="pt-1">
              {isLbcActive ? (
                <button
                  type="button"
                  onClick={() => {
                    onToggleLbc(false);
                    onClose();
                  }}
                  className="w-full py-2.5 px-3 rounded-xl bg-white border-2 border-slate-300 text-slate-800 hover:bg-slate-100 font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-xs transition-colors"
                >
                  <RotateCcw className="w-4 h-4 text-slate-600" />
                  Kembalikan ke Bus Reguler ({activeSlot.idArmada})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onToggleLbc(true);
                    onClose();
                  }}
                  className="w-full py-2.5 px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-xs flex items-center justify-center gap-2 cursor-pointer shadow-md transition-colors"
                >
                  <Bus className="w-4 h-4 text-amber-100" />
                  Aktifkan LBC01 Menggantikan {activeSlot.idArmada} - {activeSlot.rit}
                </button>
              )}
            </div>
          </div>

          {/* Bagian Armada Terlewat / Loncat Urutan */}
          <div className="space-y-2.5">
            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-black uppercase tracking-wider text-slate-800">
                  Pilih Armada Terlewat / Masuk Duluan
                </label>
                <span className="text-[11px] font-bold text-slate-500">
                  {filteredQueue.length} perjalanan
                </span>
              </div>
              <div className="flex items-center justify-between mt-0.5">
                <p className="text-xs text-slate-500">
                  Pilih bus dari daftar jika terjadi loncatan urutan kedatangan di lapangan.
                </p>
                {countPramujasaInput > 0 && (
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 whitespace-nowrap">
                    {countPramujasaInput} tercatat di DATA_PRAMUJASA
                  </span>
                )}
              </div>
            </div>

            {/* Filter Quick Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar text-xs">
              {RIT_LIST.map((rit) => (
                <button
                  key={rit}
                  type="button"
                  onClick={() => setSelectedRitFilter(rit)}
                  className={`px-2.5 py-1 rounded-lg font-black text-xs shrink-0 transition-colors cursor-pointer ${
                    selectedRitFilter === rit
                      ? 'bg-[#005ea6] text-white shadow-xs'
                      : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                  }`}
                >
                  {rit}
                </button>
              ))}
            </div>

            {/* Search Box */}
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Cari no. lambung (misal: LB03, R02)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs font-bold bg-white border border-slate-300 rounded-xl focus:border-[#005ea6] focus:outline-hidden"
              />
            </div>

            {/* List Slot Urutan */}
            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {filteredQueue.length === 0 ? (
                <div className="p-4 text-center text-xs font-bold text-slate-400 bg-slate-50 rounded-xl">
                  Tidak ada jadwal yang cocok dengan filter.
                </div>
              ) : (
                filteredQueue.map((item) => {
                  const localDone = isSlotDone(item);
                  const keyCombo = `${item.idArmada.toUpperCase()}|${item.rit.toUpperCase()}`;
                  const keyTgl = tanggal ? `${tanggal}|${keyCombo}` : '';
                  const pramItem = dataPramujasaDb[keyCombo] || (keyTgl ? dataPramujasaDb[keyTgl] : undefined);
                  const isPramDone = Boolean(pramItem);
                  const isDone = localDone || isPramDone;

                  const isCurrent =
                    item.idArmada === activeSlot.idArmada && item.rit === activeSlot.rit;

                  return (
                    <div
                      key={`${item.idArmada}-${item.rit}-${item.noUrut}`}
                      onClick={() => {
                        onSelectSlot(item);
                        onClose();
                      }}
                      className={`p-2.5 rounded-xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                        isCurrent
                          ? 'border-[#005ea6] bg-blue-50/80 ring-2 ring-[#005ea6]/30'
                          : isPramDone && localDone
                          ? 'border-emerald-300 bg-emerald-50/70 hover:bg-emerald-50'
                          : isPramDone
                          ? 'border-teal-300 bg-teal-50/60 hover:bg-teal-50'
                          : localDone
                          ? 'border-emerald-200 bg-emerald-50/40 hover:bg-emerald-50'
                          : 'border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center font-black text-xs ${
                            isCurrent
                              ? 'bg-[#005ea6] text-white'
                              : isDone
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {item.noUrut || '•'}
                        </span>
                        <div>
                          <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                            <span>{item.idArmada}</span>
                            <span className="text-slate-400">·</span>
                            <span className="text-[#005ea6]">{item.rit}</span>
                            {item.shift && (
                              <span className="text-[10px] font-bold text-slate-400">
                                ({item.shift === 'SHIFT_1' ? 'Sh 1' : 'Sh 2'})
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                            <Clock className="w-3 h-3 text-slate-400" />
                            <span>Jadwal: {item.jamJadwal || '-'}</span>
                          </div>
                          {isPramDone && pramItem?.petugas && (
                            <div className="text-[10px] text-teal-700 font-bold">
                              Petugas: {pramItem.petugas}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1">
                        {isCurrent ? (
                          <span className="text-[10px] font-black px-2 py-1 rounded-md bg-[#005ea6] text-white">
                            Dipilih
                          </span>
                        ) : isPramDone && localDone ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-1 rounded-md bg-emerald-100 text-emerald-800">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Sudah Input (DB & Pram)
                          </span>
                        ) : isPramDone ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-1 rounded-md bg-teal-100 text-teal-900 border border-teal-300">
                            <CheckCircle2 className="w-3 h-3 text-teal-600" /> Sudah Input (DATA_PRAMUJASA)
                          </span>
                        ) : localDone ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-1 rounded-md bg-emerald-100 text-emerald-800">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Sudah Input
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold px-2 py-1 rounded-md bg-slate-100 text-slate-700 hover:bg-slate-200">
                            Pilih Ini
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-slate-100 border-t border-slate-200 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              onResetToAuto();
              onClose();
            }}
            className="text-xs font-bold text-slate-600 hover:text-slate-900 hover:underline cursor-pointer"
          >
            Reset ke Otomatis
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-extrabold text-xs shadow-xs cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
