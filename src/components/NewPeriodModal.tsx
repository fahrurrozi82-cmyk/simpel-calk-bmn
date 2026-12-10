import { X } from 'lucide-react';
import React, { useState } from 'react';
import { formatPeriodLabel } from '../lib/calculations.ts';
import type { PeriodType, ReportWorkspaceData } from '../lib/types.ts';

interface NewPeriodModalProps {
  open: boolean;
  existingReports: ReportWorkspaceData[];
  onClose: () => void;
  onCreate: (params: {
    periodType: PeriodType;
    periodValue: number;
    fiscalYear: number;
    copyFromId?: string;
  }) => void;
}

const BULAN_OPTIONS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export function NewPeriodModal({
  open,
  existingReports,
  onClose,
  onCreate,
}: NewPeriodModalProps) {
  const [periodType, setPeriodType] = useState<PeriodType>('tahunan');
  const [periodValue, setPeriodValue] = useState<number>(1);
  const [fiscalYear, setFiscalYear] = useState<number>(2026);
  const [copyFromId, setCopyFromId] = useState<string>(existingReports[0]?.id ?? '');

  if (!open) return null;

  const previewLabel = formatPeriodLabel(periodType, periodValue, fiscalYear);

  const handleTypeChange = (nextType: PeriodType) => {
    setPeriodType(nextType);
    setPeriodValue(1);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-lg border border-slate-300 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-bold text-slate-900">Buat Periode Laporan Baru</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="inline-flex h-8 w-8 items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">
              Jenis Periode Pelaporan Pemerintah
            </span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(
                [
                  ['bulanan', 'Bulanan'],
                  ['triwulanan', 'Triwulanan'],
                  ['semesteran', 'Semesteran'],
                  ['tahunan', 'Tahunan'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => handleTypeChange(val)}
                  className={`h-10 border text-xs font-semibold transition-colors ${
                    periodType === val
                      ? 'border-blue-900 bg-blue-900 text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {periodType === 'bulanan' && (
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">Pilih Bulan</span>
                <select
                  value={periodValue}
                  onChange={(e) => setPeriodValue(Number(e.target.value))}
                  className="h-10 w-full border border-slate-300 bg-white px-3 text-sm"
                >
                  {BULAN_OPTIONS.map((name, i) => (
                    <option key={name} value={i + 1}>
                      {i + 1}. {name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {periodType === 'triwulanan' && (
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">
                  Pilih Triwulan
                </span>
                <select
                  value={periodValue}
                  onChange={(e) => setPeriodValue(Number(e.target.value))}
                  className="h-10 w-full border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value={1}>Triwulan I (Jan – Mar)</option>
                  <option value={2}>Triwulan II (Apr – Jun)</option>
                  <option value={3}>Triwulan III (Jul – Sep)</option>
                  <option value={4}>Triwulan IV (Okt – Des)</option>
                </select>
              </label>
            )}

            {periodType === 'semesteran' && (
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">
                  Pilih Semester
                </span>
                <select
                  value={periodValue}
                  onChange={(e) => setPeriodValue(Number(e.target.value))}
                  className="h-10 w-full border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value={1}>Semester I (s.d. 30 Juni)</option>
                  <option value={2}>Semester II (s.d. 31 Desember)</option>
                </select>
              </label>
            )}

            {periodType === 'tahunan' && (
              <div className="flex items-end pb-2 text-xs font-medium text-slate-600">
                Periode penuh 1 Januari – 31 Desember (Audited/Tahunan)
              </div>
            )}

            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-slate-700">
                Tahun Anggaran (TA)
              </span>
              <input
                type="number"
                min={2020}
                max={2035}
                value={fiscalYear}
                onChange={(e) => setFiscalYear(Number(e.target.value) || 2026)}
                className="h-10 w-full border border-slate-300 bg-white px-3 font-mono text-sm tabular-nums"
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-700">
              Sumber Saldo Awal / Template Data
            </span>
            <select
              value={copyFromId}
              onChange={(e) => setCopyFromId(e.target.value)}
              className="h-10 w-full border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="">Mulai dari Template Kosong (Rp 0)</option>
              {existingReports.map((r) => (
                <option key={r.id} value={r.id}>
                  Salin dari: {r.title}
                </option>
              ))}
            </select>
          </label>

          <div className="border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
            <div className="font-bold text-slate-900">{previewLabel.formalTitleSuffix}</div>
            <div className="mt-0.5 text-slate-600">{previewLabel.endingDateText}</div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="h-10 border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => {
              onCreate({
                periodType,
                periodValue,
                fiscalYear,
                copyFromId: copyFromId || undefined,
              });
              onClose();
            }}
            className="h-10 bg-blue-900 px-4 text-xs font-semibold text-white hover:bg-blue-800"
          >
            Buat Periode Laporan
          </button>
        </div>
      </div>
    </div>
  );
}
