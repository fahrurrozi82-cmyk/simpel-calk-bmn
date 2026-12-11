import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Lock,
  Search,
  ShieldCheck,
  Unlock,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { formatPeriodLabel, formatRupiah } from '../lib/calculations.ts';
import type { ReportProgressSummary } from '../lib/progress.ts';
import type {
  FinalizationRole,
  ModuleKey,
  ReportFinalizationInfo,
  ReportStatus,
  ReportWorkspaceData,
  SatkerProfile,
} from '../lib/types.ts';

interface ProgressDashboardProps {
  report: ReportWorkspaceData;
  satker: SatkerProfile;
  progress: ReportProgressSummary;
  onNavigateModule: (moduleKey: ModuleKey) => void;
  onStatusChange: (status: ReportStatus, finalization?: ReportFinalizationInfo) => void;
  onOpenPreview: () => void;
}

const STATUS_BADGE_MAP: Record<ReportStatus, string> = {
  draft: 'DRAF',
  review: 'REVIU',
  final: 'FINAL',
};

function formatUpdatedTimestamp(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return '-';
  }
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
}

export function ProgressDashboard({
  report,
  satker,
  progress,
  onNavigateModule,
  onStatusChange,
  onOpenPreview,
}: ProgressDashboardProps) {
  const [groupFilter, setGroupFilter] = useState<'ALL' | 'CaLK' | 'BMN' | 'INCOMPLETE'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  const [finalizeModalOpen, setFinalizeModalOpen] = useState(false);
  const [selectedRole, setSelectedRole] = useState<FinalizationRole | ''>('');
  const [finalizationNote, setFinalizationNote] = useState('');
  const [finalizeError, setFinalizeError] = useState<string | null>(null);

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

  const roleOptions: Array<{ value: FinalizationRole; title: string; holder: string }> = [
    {
      value: 'Operator',
      title: 'Operator SAKTI / SIMAK-BMN',
      holder: satker.operatorBmnNama || 'Operator Penyusun',
    },
    {
      value: 'PPK',
      title: 'Pejabat Pembuat Komitmen (PPK)',
      holder: satker.ppkNama || 'Pejabat Pembuat Komitmen',
    },
    {
      value: 'KPA',
      title: 'Kuasa Pengguna Anggaran (KPA)',
      holder: satker.kpaNama || 'Kepala Satuan Kerja',
    },
  ];

  const handleOpenFinalizeModal = () => {
    setSelectedRole('');
    setFinalizationNote('');
    setFinalizeError(null);
    setFinalizeModalOpen(true);
  };

  const handleConfirmFinalize = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedNote = finalizationNote.trim();
    if (!selectedRole && trimmedNote.length === 0) {
      setFinalizeError(
        'Pilih peran pengesah (Operator / PPK / KPA) atau masukkan catatan pengesahan sebelum mengunci laporan.',
      );
      return;
    }

    const resolvedRole: FinalizationRole = selectedRole || 'Operator';
    onStatusChange('final', {
      role: resolvedRole,
      note: trimmedNote,
      finalizedAtIso: new Date().toISOString(),
    });
    setFinalizeModalOpen(false);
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
            <span
              className={`border px-1.5 py-0.5 text-[11px] font-bold ${
                report.status === 'final'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : report.status === 'review'
                    ? 'border-blue-200 bg-blue-50 text-blue-900'
                    : 'border-slate-200 bg-slate-100 text-slate-700'
              }`}
            >
              {STATUS_BADGE_MAP[report.status]}
            </span>
            <span className="text-slate-600 normal-case">{statusTextMap[report.status]}</span>
          </div>
          <h1 className="mt-1 text-xl font-bold text-slate-900">
            Dashboard Monitoring Progres Penyusunan CaLK &amp; BMN
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {satker.namaSatker} ({satker.kodeSatker}) — {periodInfo.endingDateText}
          </p>
          {report.status === 'final' && report.finalization && (
            <div className="mt-2 inline-flex flex-wrap items-center gap-1.5 border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs text-emerald-900">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
              <span>
                Disahkan oleh <strong>{report.finalization.role}</strong>
                {report.finalization.note ? ` — "${report.finalization.note}"` : ''}
              </span>
            </div>
          )}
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
                onClick={handleOpenFinalizeModal}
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
              {progress.isReadyToExport
                ? 'Valid & Siap Ekspor'
                : `${progress.validationAlerts.length} Temuan Validasi`}
            </span>
          </div>
          <div className="mt-3 space-y-1 border-t border-slate-100 pt-2.5 text-xs">
            <div className="font-semibold text-slate-700">
              {progress.isReadyToExport
                ? 'Format Standar A4 • Siap Cetak'
                : 'Format Standar A4 • Menunggu Validasi'}
            </div>
            <div className="flex items-center gap-1.5 font-mono text-[11px] text-slate-500 tabular-nums">
              <Clock className="h-3 w-3 shrink-0 text-slate-400" />
              <span>Diperbarui: {formatUpdatedTimestamp(report.updatedAtIso)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Peringatan Validasi Silang & Rekonsiliasi */}
      <section className="border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-5 py-3.5">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Validasi Silang Akuntansi &amp; Rekonsiliasi BMN
            </h2>
            <p className="mt-0.5 text-sm text-slate-600">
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
                aria-label="Cari bab atau item"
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
                <th className="px-4 py-3">Kode</th>
                <th className="px-3 py-3">Bagian Laporan</th>
                <th className="px-3 py-3">Kelompok</th>
                <th className="px-3 py-3 text-right whitespace-nowrap">Item Terisi</th>
                <th className="w-36 px-3 py-3">Progres</th>
                <th className="min-w-[300px] px-4 py-3">Status &amp; Catatan Kekurangan</th>
                <th className="px-4 py-3 text-right">Aksi</th>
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
                  const statusBadgeStyle =
                    mod.status === 'lengkap'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : mod.status === 'perlu_perbaikan'
                        ? 'border-red-200 bg-red-50 text-red-700'
                        : mod.status === 'kosong'
                          ? 'border-slate-200 bg-slate-100 text-slate-600'
                          : 'border-amber-200 bg-amber-50 text-amber-800';
                  const isCompleteClean =
                    mod.status === 'lengkap' && mod.percent === 100 && mod.missingItems.length === 0;

                  return (
                    <tr key={mod.moduleKey} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3 font-mono font-semibold whitespace-nowrap text-slate-700">
                        {mod.code}
                      </td>
                      <td className="px-3 py-3 font-semibold text-slate-900">{mod.label}</td>
                      <td className="px-3 py-3 font-medium text-slate-600">{mod.group}</td>
                      <td className="px-3 py-3 text-right font-mono text-slate-700 tabular-nums">
                        {mod.completedChecks}/{mod.totalChecks}
                      </td>
                      <td className="px-3 py-3">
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
                        <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                          <span
                            className={`inline-flex shrink-0 items-center border px-2 py-0.5 text-[11px] font-semibold ${statusBadgeStyle}`}
                          >
                            {statusLabel}
                          </span>
                          {isCompleteClean && (
                            <span className="text-xs whitespace-nowrap text-slate-500">
                              ✓ Sesuai &amp; Tidak ada catatan kekurangan
                            </span>
                          )}
                        </div>
                        {mod.missingItems.length > 0 && (
                          <div className="mt-1 text-[11px] text-slate-500">
                            Belum lengkap: {mod.missingItems.join('; ')}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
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

      {/* Modal Konfirmasi Keamanan Finalisasi Laporan */}
      {finalizeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="finalize-modal-title"
            className="w-full max-w-xl border border-slate-300 bg-white"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-blue-900" />
                <h2 id="finalize-modal-title" className="text-base font-bold text-slate-900">
                  Konfirmasi Finalisasi &amp; Penguncian Laporan
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setFinalizeModalOpen(false)}
                aria-label="Tutup Modal Finalisasi"
                className="inline-flex h-8 w-8 items-center justify-center text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmFinalize} className="space-y-4 p-5">
              <div className="border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                Setelah dikunci menjadi status <strong>FINAL</strong>, seluruh angka dan narasi CaLK
                serta BMN untuk periode <strong>{periodInfo.shortLabel}</strong> tidak dapat
                diubah hingga kunci dibuka kembali untuk revisi.
              </div>

              <fieldset className="space-y-2">
                <legend className="text-xs font-bold tracking-wide text-slate-700 uppercase">
                  Pilih Peran Pengesah
                </legend>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {roleOptions.map((opt) => {
                    const checked = selectedRole === opt.value;
                    return (
                      <label
                        key={opt.value}
                        className={`flex cursor-pointer flex-col border p-3 transition-colors ${
                          checked
                            ? 'border-blue-900 bg-blue-50 text-blue-950'
                            : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="finalizationRole"
                            value={opt.value}
                            checked={checked}
                            onChange={() => {
                              setSelectedRole(opt.value);
                              setFinalizeError(null);
                            }}
                            className="h-4 w-4 accent-blue-900"
                          />
                          <span className="text-xs font-bold">{opt.value}</span>
                        </div>
                        <span className="mt-1 text-[11px] font-medium text-slate-600">
                          {opt.title}
                        </span>
                        <span className="mt-0.5 truncate text-[11px] text-slate-500">
                          {opt.holder}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <label className="block">
                <span className="mb-1.5 block text-xs font-bold tracking-wide text-slate-700 uppercase">
                  Catatan Pengesahan
                </span>
                <textarea
                  rows={3}
                  value={finalizationNote}
                  onChange={(e) => {
                    setFinalizationNote(e.target.value);
                    if (finalizeError) setFinalizeError(null);
                  }}
                  placeholder="Contoh: Telah direviu dan sesuai dengan dokumen sumber SAKTI / SIMAN serta rekonsiliasi KPPN."
                  className="w-full border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-800 focus:outline-none"
                />
              </label>

              {finalizeError && (
                <div
                  role="alert"
                  className="border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
                >
                  {finalizeError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setFinalizeModalOpen(false)}
                  className="inline-flex h-10 items-center border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="inline-flex h-10 items-center gap-2 bg-blue-900 px-4 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Kunci &amp; Finalisasi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
