import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  Lock,
  Search,
  Unlock,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { formatPeriodLabel, formatRupiah } from '../lib/calculations.ts';
import type { ReportProgressSummary } from '../lib/progress.ts';
import type { ModuleKey, ReportStatus, ReportWorkspaceData, SatkerProfile } from '../lib/types.ts';

interface ProgressDashboardProps {
  report: ReportWorkspaceData;
  satker: SatkerProfile;
  progress: ReportProgressSummary;
  onNavigateModule: (moduleKey: ModuleKey) => void;
  onStatusChange: (status: ReportStatus) => void;
  onExportExcel: () => void;
  onExportPdf: () => void;
  onOpenPreview: () => void;
}

export function ProgressDashboard({
  report,
  satker,
  progress,
  onNavigateModule,
  onStatusChange,
  onExportExcel,
  onExportPdf,
  onOpenPreview,
}: ProgressDashboardProps) {
  const [groupFilter, setGroupFilter] = useState<'ALL' | 'CaLK' | 'BMN' | 'INCOMPLETE'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  const periodInfo = formatPeriodLabel(report.periodType, report.periodValue, report.fiscalYear);

  const filteredModules = useMemo(() => {
    return progress.moduleProgress.filter((m) => {
      if (groupFilter === 'CaLK' && m.group !== 'CaLK') return false;
      if (groupFilter === 'BMN' && m.group !== 'BMN') return false;
      if (groupFilter === 'INCOMPLETE' && m.status === 'lengkap') return false;
      if (searchTerm.trim().length > 0) {
        const q = searchTerm.toLowerCase();
        return (
          m.label.toLowerCase().includes(q) ||
          m.code.toLowerCase().includes(q) ||
          m.missingItems.some((item) => item.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [groupFilter, progress.moduleProgress, searchTerm]);

  const statusTextMap: Record<ReportStatus, string> = {
    draft: 'Draf Penyusunan',
    review: 'Siap Reviu Internal',
    final: 'Final & Terkunci',
  };

  return (
    <div className="space-y-6">
      {/* Header Konteks Periode & Aksi Status */}
      <div className="flex flex-wrap items-center justify-between gap-4 border border-slate-200 bg-white p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold tracking-wide text-blue-900 uppercase">
            <span>{periodInfo.periodKindBadge}</span>
            <span className="text-slate-300">/</span>
            <span className="font-mono">{satker.kodeSatker}</span>
            <span className="text-slate-300">/</span>
            <span>{statusTextMap[report.status]}</span>
          </div>
          <h1 className="mt-1 text-xl font-bold text-slate-900">
            Dashboard Monitoring Progres Penyusunan CaLK &amp; BMN
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {satker.namaSatker} — {periodInfo.endingDateText}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {report.status !== 'final' ? (
            <>
              <button
                type="button"
                onClick={() => onStatusChange(report.status === 'draft' ? 'review' : 'draft')}
                className="inline-flex h-10 items-center gap-2 border border-slate-300 bg-white px-4 text-xs font-semibold whitespace-nowrap text-slate-700 hover:bg-slate-50"
              >
                <ClipboardCheck className="h-4 w-4 text-blue-900" />
                {report.status === 'draft' ? 'Tandai Siap Reviu' : 'Kembalikan ke Draf'}
              </button>
              <button
                type="button"
                onClick={() => onStatusChange('final')}
                disabled={!progress.isReadyToExport}
                title={
                  progress.isReadyToExport
                    ? 'Kunci laporan sebagai versi final'
                    : 'Selesaikan selisih Neraca, LPE, dan Tabel 65 sebelum finalisasi'
                }
                className="inline-flex h-10 items-center gap-2 bg-blue-900 px-4 text-xs font-semibold whitespace-nowrap text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                <Lock className="h-4 w-4" />
                Finalisasi Laporan
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onStatusChange('review')}
              className="inline-flex h-10 items-center gap-2 border border-amber-300 bg-amber-50 px-4 text-xs font-semibold whitespace-nowrap text-amber-900 hover:bg-amber-100"
            >
              <Unlock className="h-4 w-4" />
              Buka Kunci untuk Revisi
            </button>
          )}
        </div>
      </div>

      {/* 4 KPI Progres Pengisian & Validasi */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="border border-slate-200 bg-white p-5">
          <div className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Progres Keseluruhan
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-3xl font-bold text-slate-900 tabular-nums">
              {progress.overallPercent}%
            </span>
            <span className="font-mono text-xs font-medium text-slate-600 tabular-nums">
              {progress.completedModules}/{progress.totalModules} Modul Lengkap
            </span>
          </div>
          <div className="mt-3 h-2 w-full bg-slate-100">
            <div
              className={`h-2 transition-all ${
                progress.overallPercent === 100 ? 'bg-emerald-600' : 'bg-blue-900'
              }`}
              style={{ width: `${progress.overallPercent}%` }}
            />
          </div>
        </div>

        <div className="border border-slate-200 bg-white p-5">
          <div className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Kelengkapan CaLK (Bab I–V)
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-3xl font-bold text-slate-900 tabular-nums">
              {progress.calkPercent}%
            </span>
            <span
              className={`text-xs font-semibold ${
                progress.isNeracaBalanced && progress.isLpeReconciled
                  ? 'text-emerald-700'
                  : 'text-red-700'
              }`}
            >
              {progress.isNeracaBalanced && progress.isLpeReconciled
                ? 'Neraca & LPE Balance'
                : 'Perlu Penyesuaian'}
            </span>
          </div>
          <div className="mt-3 h-2 w-full bg-slate-100">
            <div
              className="h-2 bg-blue-800 transition-all"
              style={{ width: `${progress.calkPercent}%` }}
            />
          </div>
        </div>

        <div className="border border-slate-200 bg-white p-5">
          <div className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Kelengkapan Laporan BMN
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-3xl font-bold text-slate-900 tabular-nums">
              {progress.bmnPercent}%
            </span>
            <span
              className={`text-xs font-semibold ${
                progress.rekonMismatchCount === 0 ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {progress.rekonMismatchCount === 0
                ? 'Tabel 65 Nihil Selisih'
                : `${progress.rekonMismatchCount} Pos Selisih`}
            </span>
          </div>
          <div className="mt-3 h-2 w-full bg-slate-100">
            <div
              className="h-2 bg-amber-500 transition-all"
              style={{ width: `${progress.bmnPercent}%` }}
            />
          </div>
        </div>

        <div className="border border-slate-200 bg-white p-5">
          <div className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Kesiapan Ekspor Resmi
          </div>
          <div className="mt-2 flex items-center gap-2">
            {progress.isReadyToExport ? (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            ) : (
              <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
            )}
            <span className="text-sm font-bold text-slate-900">
              {progress.isReadyToExport ? 'Valid & Siap Ekspor' : `${progress.validationAlerts.length} Temuan Validasi`}
            </span>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={onExportExcel}
              className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 border border-slate-300 bg-white px-2.5 text-xs font-semibold whitespace-nowrap text-slate-800 hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
              Excel
            </button>
            <button
              type="button"
              onClick={onExportPdf}
              className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 bg-blue-900 px-2.5 text-xs font-semibold whitespace-nowrap text-white hover:bg-blue-800"
            >
              <FileText className="h-3.5 w-3.5" />
              PDF Resmi
            </button>
          </div>
        </div>
      </div>

      {/* Peringatan Validasi Silang & Rekonsiliasi */}
      <section className="border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Validasi Silang Akuntansi &amp; Rekonsiliasi BMN
            </h2>
            <p className="text-xs text-slate-600">
              Pemeriksaan otomatis keseimbangan Neraca, sinkronisasi LPE, persediaan, dan Tabel 65.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenPreview}
            className="inline-flex h-9 items-center gap-1.5 border border-slate-300 bg-white px-3 text-xs font-semibold whitespace-nowrap text-slate-700 hover:bg-slate-50"
          >
            Pratinjau Dokumen A4
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="divide-y divide-slate-200">
          {progress.validationAlerts.length === 0 ? (
            <div className="flex items-center gap-3 px-5 py-4 text-sm text-emerald-800">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
              <div>
                <span className="font-semibold">Seluruh validasi silang terpenuhi.</span> Neraca
                seimbang, Ekuitas Akhir LPE sama dengan Neraca C.30, serta rekonsiliasi Laporan
                Barang vs Laporan Keuangan nihil selisih.
              </div>
            </div>
          ) : (
            progress.validationAlerts.map((alert) => (
              <div
                key={alert.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 hover:bg-slate-50"
              >
                <div className="flex items-start gap-3">
                  <AlertTriangle
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      alert.severity === 'error' ? 'text-red-600' : 'text-amber-600'
                    }`}
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">{alert.title}</span>
                      {typeof alert.amountDiff === 'number' && alert.amountDiff !== 0 && (
                        <span className="font-mono text-xs font-semibold text-red-700 tabular-nums">
                          Selisih: {formatRupiah(alert.amountDiff)}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">{alert.description}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateModule(alert.moduleKey)}
                  className="inline-flex h-9 items-center gap-1.5 border border-slate-300 bg-white px-3 text-xs font-semibold whitespace-nowrap text-blue-900 hover:bg-blue-50"
                >
                  Periksa Modul
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Tabel Monitoring Progres 12 Modul Pengisian */}
      <section className="border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Checklist Progres Pengisian per Bab &amp; Modul
            </h2>
            <p className="text-xs text-slate-600">
              Klik modul untuk melengkapi data angka maupun narasi penjelasan resmi.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari bab atau item..."
                className="h-9 w-48 border border-slate-300 bg-white pr-3 pl-8 text-xs text-slate-900 focus:border-blue-800 focus:outline-none"
              />
            </div>

            <div className="flex border border-slate-300 bg-white">
              {(
                [
                  ['ALL', 'Semua'],
                  ['CaLK', 'CaLK'],
                  ['BMN', 'BMN'],
                  ['INCOMPLETE', 'Belum Lengkap'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setGroupFilter(key)}
                  className={`h-9 px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
                    groupFilter === key
                      ? 'bg-blue-900 text-white'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold tracking-wide text-slate-600 uppercase">
                <th className="px-5 py-3">Kode</th>
                <th className="px-4 py-3">Bagian Laporan</th>
                <th className="px-4 py-3">Kelompok</th>
                <th className="px-4 py-3 text-right">Item Terisi</th>
                <th className="w-44 px-4 py-3">Progres</th>
                <th className="px-4 py-3">Status &amp; Catatan Kekurangan</th>
                <th className="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredModules.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-sm text-slate-500">
                    Tidak ada modul yang sesuai dengan filter pencarian.
                  </td>
                </tr>
              ) : (
                filteredModules.map((mod) => {
                  const statusLabel =
                    mod.status === 'lengkap'
                      ? 'Lengkap'
                      : mod.status === 'perlu_perbaikan'
                        ? 'Perlu Perbaikan'
                        : mod.status === 'kosong'
                          ? 'Belum Diisi'
                          : 'Sebagian Terisi';
                  const statusColor =
                    mod.status === 'lengkap'
                      ? 'text-emerald-700'
                      : mod.status === 'perlu_perbaikan'
                        ? 'text-red-700'
                        : mod.status === 'kosong'
                          ? 'text-slate-500'
                          : 'text-amber-700';

                  return (
                    <tr key={mod.moduleKey} className="hover:bg-slate-50/80">
                      <td className="px-5 py-3 font-mono font-semibold text-slate-700">
                        {mod.code}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">{mod.label}</td>
                      <td className="px-4 py-3 font-medium text-slate-600">{mod.group}</td>
                      <td className="px-4 py-3 text-right font-mono text-slate-700 tabular-nums">
                        {mod.completedChecks}/{mod.totalChecks}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-2 flex-1 bg-slate-100">
                            <div
                              className={`h-2 ${
                                mod.status === 'perlu_perbaikan'
                                  ? 'bg-red-600'
                                  : mod.percent === 100
                                    ? 'bg-emerald-600'
                                    : 'bg-blue-800'
                              }`}
                              style={{ width: `${mod.percent}%` }}
                            />
                          </div>
                          <span className="w-9 text-right font-mono font-semibold text-slate-700 tabular-nums">
                            {mod.percent}%
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className={`font-semibold ${statusColor}`}>{statusLabel}</div>
                        {mod.missingItems.length > 0 && (
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            Belum lengkap: {mod.missingItems.join('; ')}
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onNavigateModule(mod.moduleKey)}
                          className="inline-flex h-8 items-center gap-1 border border-slate-300 bg-white px-3 text-xs font-semibold whitespace-nowrap text-slate-800 hover:border-blue-800 hover:text-blue-900"
                        >
                          Isi / Edit
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
