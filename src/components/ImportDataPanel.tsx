import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileUp,
  Lock,
  RotateCcw,
  Search,
  Upload,
} from 'lucide-react';
import React, { useMemo, useRef, useState } from 'react';
import { formatPeriodLabel, formatRupiah } from '../lib/calculations.ts';
import {
  applyImportToReport,
  parseCsvToMatrix,
  parseImportMatrices,
  type CsvImportHint,
  type ImportMergeMode,
  type ImportParseResult,
  type ImportSectionId,
  type ImportTargetScope,
} from '../lib/dataImport.ts';
import {
  downloadTemplateCsvSample,
  downloadTemplateDataDukungExcel,
  readXlsxToMatrices,
} from '../lib/dataImportExcel.ts';
import { readPdfToPages } from '../lib/dataImportPdf.ts';
import { parsePdfPages } from '../lib/dataImportPdfParser.ts';
import type { ReportWorkspaceData, SatkerProfile } from '../lib/types.ts';

interface ImportHistoryEntry {
  id: string;
  timestamp: string;
  fileName: string;
  sectionsCount: number;
  changesCount: number;
  targetLabel: string;
}

interface ImportDataPanelProps {
  report: ReportWorkspaceData;
  satker: SatkerProfile;
  onApplyReport: (updated: ReportWorkspaceData) => void;
  onNotify: (msg: string) => void;
  onOpenDashboard: () => void;
}

const SECTION_LABELS: Record<ImportSectionId, string> = {
  calk_lra: 'CaLK — I. Realisasi Anggaran (LRA)',
  calk_neraca: 'CaLK — II. Neraca',
  calk_lo: 'CaLK — III. Laporan Operasional (LO)',
  calk_lpe: 'CaLK — IV. Perubahan Ekuitas (LPE)',
  bmn_ringkasan: 'BMN — Ringkasan Nilai (Tabel 1/63)',
  bmn_persediaan: 'BMN — Mutasi Persediaan (M01–K99)',
  bmn_aset_tetap: 'BMN — Aset Tetap per Bidang',
  bmn_rekonsiliasi: 'BMN — Rekonsiliasi Tabel 65',
  bmn_lainnya_psp: 'BMN — Aset Lainnya & PSP',
};

export const ImportDataPanel: React.FC<ImportDataPanelProps> = ({
  report,
  satker,
  onApplyReport,
  onNotify,
  onOpenDashboard,
}) => {
  const isLocked = report.status === 'final';
  const periodInfo = formatPeriodLabel(report.periodType, report.periodValue, report.fiscalYear);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [targetScope, setTargetScope] = useState<ImportTargetScope>('all');
  const [mergeMode, setMergeMode] = useState<ImportMergeMode>('merge');
  const [csvHint, setCsvHint] = useState<CsvImportHint>('auto');
  const [autoSyncReconcile, setAutoSyncReconcile] = useState<boolean>(true);
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [isDownloadingTpl, setIsDownloadingTpl] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  const [parsedResult, setParsedResult] = useState<ImportParseResult | null>(null);
  const [selectedSections, setSelectedSections] = useState<ImportSectionId[]>([]);
  const [diffFilter, setDiffFilter] = useState<'all' | 'changed'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [undoSnapshot, setUndoSnapshot] = useState<ReportWorkspaceData | null>(null);
  const [history, setHistory] = useState<ImportHistoryEntry[]>([]);

  const handleDownloadExcelTemplate = async () => {
    try {
      setIsDownloadingTpl(true);
      const filename = await downloadTemplateDataDukungExcel(report, satker);
      onNotify(`Template Excel Data Dukung diunduh: ${filename}`);
    } catch (err) {
      console.error(err);
      onNotify('Gagal membuat template Excel Data Dukung.');
    } finally {
      setIsDownloadingTpl(false);
    }
  };

  const handleDownloadCsvTemplate = () => {
    const filename = downloadTemplateCsvSample(report, satker);
    onNotify(`Template CSV Tabel 65 diunduh: ${filename}`);
  };

  const processFile = async (file: File) => {
    setParseError(null);
    setIsParsing(true);
    try {
      const lower = file.name.toLowerCase();
      let parsed: ImportParseResult;

      if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
        const buffer = await file.arrayBuffer();
        const sheets = await readXlsxToMatrices(buffer);
        parsed = parseImportMatrices({
          fileName: file.name,
          fileType: 'xlsx',
          sheets,
          currentReport: report,
          targetScope,
        });
      } else if (lower.endsWith('.csv') || lower.endsWith('.tsv') || lower.endsWith('.txt')) {
        const text = await file.text();
        const matrix = parseCsvToMatrix(text);
        parsed = parseImportMatrices({
          fileName: file.name,
          fileType: 'csv',
          sheets: [{ name: file.name, rows: matrix }],
          currentReport: report,
          csvHint,
          targetScope,
        });
      } else if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
        const buffer = await file.arrayBuffer();
        const pages = await readPdfToPages(buffer);
        const hasReadableText = pages.some((p) => p.rows.length > 0);
        if (!hasReadableText) {
          setParseError(
            'Berkas PDF tidak memiliki lapisan teks yang dapat dibaca (kemungkinan hasil scan gambar). Gunakan PDF berbasis teks (CaLK/LBMN/SAKTI) atau format Excel/CSV.',
          );
          setParsedResult(null);
          return;
        }
        parsed = parsePdfPages({
          fileName: file.name,
          pages,
          currentReport: report,
          targetScope,
          csvHint,
        });
      } else {
        setParseError('Format berkas belum didukung. Unggah berkas Excel (.xlsx), CSV/TSV (.csv), atau PDF (.pdf).');
        setParsedResult(null);
        return;
      }

      setParsedResult(parsed);
      setSelectedSections(parsed.detectedSections);
      if (parsed.detectedSections.length === 0) {
        setParseError(parsed.warnings[0] ?? 'Berkas tidak memuat tabel CaLK atau BMN yang dikenali.');
      }
    } catch (err) {
      console.error(err);
      setParseError(
        'Gagal membaca struktur file Excel/CSV/PDF. Pastikan file tidak terenkripsi password dan berformat .xlsx, .csv, atau .pdf yang valid.',
      );
      setParsedResult(null);
    } finally {
      setIsParsing(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const toggleSection = (sec: ImportSectionId) => {
    setSelectedSections((prev) =>
      prev.includes(sec) ? prev.filter((item) => item !== sec) : [...prev, sec],
    );
  };

  const filteredChanges = useMemo(() => {
    if (!parsedResult) return [];
    const activeSet = new Set(selectedSections);
    const q = searchQuery.trim().toLowerCase();
    return parsedResult.changes.filter((c) => {
      if (!activeSet.has(c.sectionId)) return false;
      if (diffFilter === 'changed' && Math.round(c.selisih) === 0) return false;
      if (q && !c.uraian.toLowerCase().includes(q) && !c.kode.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [parsedResult, selectedSections, diffFilter, searchQuery]);

  const changedItemsCount = useMemo(
    () =>
      (parsedResult?.changes ?? []).filter(
        (c) => selectedSections.includes(c.sectionId) && Math.round(c.selisih) !== 0,
      ).length,
    [parsedResult, selectedSections],
  );

  const handleApply = () => {
    if (!parsedResult || isLocked || selectedSections.length === 0) return;
    setUndoSnapshot(structuredClone(report));
    const updated = applyImportToReport(report, parsedResult, {
      selectedSections,
      mergeMode,
      autoSyncReconcile,
    });
    onApplyReport(updated);

    setHistory((prev) => [
      {
        id: `imp-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        fileName: parsedResult.fileName,
        sectionsCount: selectedSections.length,
        changesCount: changedItemsCount,
        targetLabel: parsedResult.detectedFormatLabel,
      },
      ...prev,
    ]);
    onNotify(
      `Data dukung dari "${parsedResult.fileName}" berhasil diterapkan (${selectedSections.length} modul diperbarui).`,
    );
    setParsedResult(null);
  };

  const handleUndoLastImport = () => {
    if (!undoSnapshot || isLocked) return;
    onApplyReport(undoSnapshot);
    setUndoSnapshot(null);
    onNotify('Pembaruan data dukung terakhir berhasil dibatalkan (Undo).');
  };

  return (
    <div className="space-y-6">
      {/* Header Panel */}
      <div className="flex flex-col gap-4 border border-slate-200 bg-white p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
            <span className="uppercase">{periodInfo.periodKindBadge}</span>
            <span>/</span>
            <span className="font-mono">{satker.kodeSatker}</span>
            <span>/</span>
            <span>Integrasi Data Dukung SAKTI &amp; SIMAK-BMN</span>
          </div>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
            Import Data Dukung CaLK &amp; Laporan BMN (CaLBMN)
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Perbarui angka LRA, Neraca, LO, LPE, Persediaan, Aset Tetap, dan Tabel 65 untuk periode{' '}
            <span className="font-semibold text-slate-800">{periodInfo.shortLabel}</span> dari file Excel, CSV, atau PDF.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          {undoSnapshot && !isLocked && (
            <button
              type="button"
              onClick={handleUndoLastImport}
              className="inline-flex h-10 items-center gap-2 border border-amber-300 bg-amber-50 px-3.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
            >
              <RotateCcw className="h-4 w-4" />
              Batalkan Import Terakhir
            </button>
          )}
          <button
            type="button"
            onClick={handleDownloadCsvTemplate}
            className="inline-flex h-10 items-center gap-2 border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4 text-slate-600" />
            Unduh Template CSV
          </button>
          <button
            type="button"
            disabled={isDownloadingTpl}
            onClick={handleDownloadExcelTemplate}
            className="inline-flex h-10 items-center gap-2 bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            <FileSpreadsheet className="h-4 w-4" />
            {isDownloadingTpl ? 'Menyiapkan...' : 'Unduh Template Excel (.xlsx)'}
          </button>
        </div>
      </div>

      {isLocked && (
        <div className="flex flex-col gap-2 border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 font-semibold">
            <Lock className="h-4 w-4 shrink-0" />
            Laporan periode ini berstatus Final &amp; Terkunci. Kembalikan ke Draf di Dashboard Progres sebelum mengimpor pembaruan.
          </div>
          <button
            type="button"
            onClick={onOpenDashboard}
            className="inline-flex h-9 shrink-0 items-center border border-amber-400 bg-white px-3 font-semibold text-amber-900 hover:bg-amber-100"
          >
            Buka Dashboard Progres
          </button>
        </div>
      )}

      {/* Konfigurasi & Zona Unggah */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Pengaturan Import */}
        <div className="border border-slate-200 bg-white p-5 space-y-4">
          <h2 className="text-sm font-bold text-slate-900">1. Pengaturan Target &amp; Mode</h2>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Cakupan Data yang Diperbarui
            </label>
            <div className="grid grid-cols-3 gap-1 border border-slate-200 bg-slate-50 p-1">
              {(
                [
                  ['all', 'Semua'],
                  ['calk', 'CaLK'],
                  ['bmn', 'CaLBMN'],
                ] as const
              ).map(([key, lbl]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTargetScope(key)}
                  className={`h-8 text-xs font-semibold transition-colors ${
                    targetScope === key
                      ? 'bg-blue-900 text-white'
                      : 'text-slate-600 hover:bg-white hover:text-slate-900'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Metode Pembaruan Tabel BMN
            </label>
            <div className="grid grid-cols-2 gap-1 border border-slate-200 bg-slate-50 p-1">
              <button
                type="button"
                onClick={() => setMergeMode('merge')}
                className={`h-8 px-2 text-xs font-semibold transition-colors ${
                  mergeMode === 'merge'
                    ? 'bg-blue-900 text-white'
                    : 'text-slate-600 hover:bg-white hover:text-slate-900'
                }`}
              >
                Perbarui (Merge)
              </button>
              <button
                type="button"
                onClick={() => setMergeMode('replace')}
                className={`h-8 px-2 text-xs font-semibold transition-colors ${
                  mergeMode === 'replace'
                    ? 'bg-blue-900 text-white'
                    : 'text-slate-600 hover:bg-white hover:text-slate-900'
                }`}
              >
                Ganti Penuh
              </button>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              Mode Merge mencocokkan kode akun/barang yang ada; mode Ganti Penuh mengganti isi tabel BMN sesuai file.
            </p>
          </div>

          <div>
            <label htmlFor="csv-hint-select" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Pemetaan Jenis Tabel (File CSV / PDF Parsial)
            </label>
            <select
              id="csv-hint-select"
              value={csvHint}
              onChange={(e) => setCsvHint(e.target.value as CsvImportHint)}
              className="h-9 w-full border border-slate-300 bg-white px-2.5 text-xs text-slate-800 focus:border-blue-800 focus:outline-none"
            >
              <option value="auto">Deteksi Otomatis dari Header</option>
              <option value="calk_lra">CaLK — I. LRA (B.1–B.6)</option>
              <option value="calk_neraca">CaLK — II. Neraca (C.1–C.30)</option>
              <option value="calk_lo_lpe">CaLK — III. LO &amp; IV. LPE (D.1–E.4)</option>
              <option value="bmn_ringkasan">BMN — Ringkasan Nilai (1171–166112)</option>
              <option value="bmn_persediaan">BMN — Mutasi Persediaan (M01–K99)</option>
              <option value="bmn_aset_tetap">BMN — Aset Tetap per Bidang</option>
              <option value="bmn_rekonsiliasi">BMN — Rekonsiliasi Tabel 65</option>
            </select>
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 border-t border-slate-200 pt-3 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={autoSyncReconcile}
              onChange={(e) => setAutoSyncReconcile(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-blue-900"
            />
            <span>
              <span className="font-semibold text-slate-900">Sinkronkan Otomatis ke Tabel 65</span>
              <span className="mt-0.5 block text-[11px] text-slate-500">
                Perbarui kolom Laporan Keuangan dari Neraca &amp; Laporan Barang dari Ringkasan BMN setelah import.
              </span>
            </span>
          </label>
        </div>

        {/* Zona Upload Drag & Drop */}
        <div className="border border-slate-200 bg-white p-5 lg:col-span-2 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">2. Unggah Berkas Data Dukung (.xlsx / .csv / .pdf)</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Mendukung workbook Template Data Dukung SIMPEL, hasil ekspor Excel/PDF SIMPEL, dokumen PDF CaLK &amp; LBMN resmi, maupun CSV SAKTI / SIMAK-BMN.
            </p>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`mt-4 flex flex-1 flex-col items-center justify-center border-2 border-dashed p-8 text-center transition-colors ${
              isDragging
                ? 'border-blue-700 bg-blue-50/70'
                : 'border-slate-300 bg-slate-50/60 hover:border-slate-400'
            }`}
          >
            <Upload className="h-8 w-8 text-blue-900" />
            <p className="mt-3 text-sm font-semibold text-slate-900">
              {isParsing
                ? 'Membaca dan memetakan baris laporan...'
                : 'Seret file Excel (.xlsx), CSV, atau PDF (.pdf) ke area ini'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Seluruh pemrosesan dilakukan di peramban Anda sebelum diterapkan ke laporan.
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv,.tsv,.txt,.pdf"
              onChange={handleFileChange}
              className="hidden"
              aria-label="Pilih Berkas Data Dukung"
            />
            <button
              type="button"
              disabled={isParsing || isLocked}
              onClick={() => fileInputRef.current?.click()}
              className="mt-4 inline-flex h-10 items-center gap-2 bg-blue-900 px-5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              <FileUp className="h-4 w-4" />
              Pilih Berkas Excel / CSV / PDF
            </button>
          </div>

          {parseError && (
            <div className="mt-3 flex items-start gap-2 border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{parseError}</span>
            </div>
          )}
        </div>
      </div>

      {/* Pratinjau Hasil Parsing Sebelum Diterapkan */}
      {parsedResult && (
        <div className="border border-slate-200 bg-white">
          <div className="flex flex-col gap-3 border-b border-slate-200 p-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="shrink-0 border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-slate-700">
                  {parsedResult.fileType}
                </span>
                <span className="font-mono font-semibold text-slate-800 [overflow-wrap:anywhere]">
                  {parsedResult.fileName}
                </span>
                <span>·</span>
                <span className="shrink-0">{parsedResult.detectedFormatLabel}</span>
              </div>
              <h2 className="mt-1 text-base font-bold text-slate-900">
                Pratinjau Pembaruan Data Sebelum Diterapkan
              </h2>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setParsedResult(null)}
                className="inline-flex h-10 shrink-0 items-center border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isLocked || selectedSections.length === 0}
                onClick={handleApply}
                className="inline-flex h-10 shrink-0 items-center gap-2 bg-emerald-700 px-5 text-xs font-semibold whitespace-nowrap text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                Terapkan ke Laporan ({selectedSections.length} Modul)
              </button>
            </div>
          </div>

          {/* Ringkasan Modul Terdeteksi */}
          <div className="grid grid-cols-1 gap-px border-b border-slate-200 bg-slate-200 sm:grid-cols-3">
            <div className="bg-white p-4">
              <div className="text-xs font-semibold text-slate-500 uppercase">Modul Terdeteksi</div>
              <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {parsedResult.detectedSections.length}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                {selectedSections.length} dipilih untuk diterapkan
              </div>
            </div>
            <div className="bg-white p-4">
              <div className="text-xs font-semibold text-slate-500 uppercase">Pos CaLK &amp; Baris BMN</div>
              <div className="mt-1 font-mono text-2xl font-bold text-blue-900 tabular-nums">
                {parsedResult.calkFieldCount} / {parsedResult.bmnRowCount}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">Pos Keuangan / Baris Aset BMN</div>
            </div>
            <div className="bg-white p-4">
              <div className="text-xs font-semibold text-slate-500 uppercase">Item Mengalami Perubahan</div>
              <div className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                {changedItemsCount}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                Dari {parsedResult.changes.length} baris yang terpetakan
              </div>
            </div>
          </div>

          {/* Pemilih Bagian Modul */}
          <div className="border-b border-slate-200 bg-slate-50 px-5 py-3">
            <div className="mb-2 text-xs font-bold text-slate-700">Pilih Modul yang Akan Diperbarui:</div>
            <div className="flex flex-wrap gap-2">
              {parsedResult.detectedSections.map((sec) => {
                const checked = selectedSections.includes(sec);
                return (
                  <label
                    key={sec}
                    className={`inline-flex cursor-pointer items-center gap-2 border px-3 py-1.5 text-xs font-semibold ${
                      checked
                        ? 'border-blue-800 bg-blue-900 text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSection(sec)}
                      className="sr-only"
                    />
                    <span>{SECTION_LABELS[sec]}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Filter & Tabel Perbandingan */}
          <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kode akun atau uraian..."
                className="h-9 w-full border border-slate-300 bg-white pr-3 pl-9 text-xs text-slate-900 focus:border-blue-800 focus:outline-none"
              />
            </div>
            <div className="flex items-center border border-slate-300 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setDiffFilter('all')}
                className={`h-8 px-3 text-xs font-medium ${
                  diffFilter === 'all' ? 'bg-white font-semibold text-slate-900' : 'text-slate-600'
                }`}
              >
                Semua Terpetakan ({parsedResult.changes.length})
              </button>
              <button
                type="button"
                onClick={() => setDiffFilter('changed')}
                className={`h-8 px-3 text-xs font-medium ${
                  diffFilter === 'changed' ? 'bg-white font-semibold text-slate-900' : 'text-slate-600'
                }`}
              >
                Hanya Berubah ({changedItemsCount})
              </button>
            </div>
          </div>

          <div className="max-h-96 overflow-x-auto overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 border-b border-slate-200 bg-slate-100 text-[11px] font-bold tracking-wider text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-2.5">Modul</th>
                  <th className="px-4 py-2.5">Kode</th>
                  <th className="px-4 py-2.5">Uraian Pos / Akun</th>
                  <th className="px-4 py-2.5 text-right">Nilai Saat Ini</th>
                  <th className="px-4 py-2.5 text-right">Nilai Baru (File)</th>
                  <th className="px-4 py-2.5 text-right">Selisih</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredChanges.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      Tidak ada baris yang sesuai filter pratinjau.
                    </td>
                  </tr>
                ) : (
                  filteredChanges.map((item, idx) => (
                    <tr key={`${item.sectionId}-${item.kode}-${idx}`} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 whitespace-nowrap text-slate-600">{item.sectionLabel}</td>
                      <td className="px-4 py-2.5 font-mono font-semibold text-slate-800">{item.kode}</td>
                      <td className="px-4 py-2.5 font-medium text-slate-900">{item.uraian}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-slate-600 tabular-nums">
                        {formatRupiah(item.nilaiLama, false)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {formatRupiah(item.nilaiBaru, false)}
                      </td>
                      <td
                        className={`px-4 py-2.5 text-right font-mono font-semibold tabular-nums ${
                          item.selisih > 0
                            ? 'text-emerald-700'
                            : item.selisih < 0
                              ? 'text-amber-700'
                              : 'text-slate-400'
                        }`}
                      >
                        {item.selisih === 0 ? '-' : formatRupiah(item.selisih, false)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Panduan Struktur Kolom & Riwayat Sesi */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-bold text-slate-900">Referensi Sheet Template Resmi</h3>
          <p className="mt-1 text-xs text-slate-600">
            Template Excel SIMPEL menyediakan 8 lembar kerja standar yang dapat diisi langsung dari output SAKTI / SIMAK-BMN:
          </p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
                <tr>
                  <th className="px-3 py-2">Nama Sheet</th>
                  <th className="px-3 py-2">Cakupan Data</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-700">
                <tr>
                  <td className="px-3 py-2 font-mono font-semibold">CaLK_LRA</td>
                  <td className="px-3 py-2">Anggaran &amp; Realisasi Pendapatan/Belanja (B.1–B.6)</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-mono font-semibold">CaLK_Neraca</td>
                  <td className="px-3 py-2">Aset Lancar, Tetap, Lainnya, Kewajiban &amp; Ekuitas (C.1–C.30)</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-mono font-semibold">CaLK_LO_LPE</td>
                  <td className="px-3 py-2">Pendapatan/Beban LO (D.1–D.12) &amp; Ekuitas/Antar Entitas (E.1–E.4)</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-mono font-semibold">BMN_Ringkasan</td>
                  <td className="px-3 py-2">Saldo Awal, Mutasi Tambah/Kurang BMN (1171–166112)</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-mono font-semibold">BMN_Persediaan</td>
                  <td className="px-3 py-2">Mutasi Persediaan SAKTI (M02, M03, M04, K01, K02, K04, Opname)</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-mono font-semibold">BMN_AsetTetap</td>
                  <td className="px-3 py-2">Aset Tetap Bidang 2.01–7.01, Penyusutan &amp; Kondisi</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-mono font-semibold">BMN_Rekonsiliasi_T65</td>
                  <td className="px-3 py-2">Perbandingan Laporan Barang vs Laporan Keuangan (Tabel 65)</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-mono font-semibold">BMN_Lainnya_PSP</td>
                  <td className="px-3 py-2">Aset Dihentikan, Ekstrakomptabel, PSP &amp; Temuan BPK</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-bold text-slate-900">Riwayat Import Sesi Ini</h3>
          <p className="mt-1 text-xs text-slate-600">
            Catatan pembaruan data dukung yang baru diterapkan ke laporan aktif.
          </p>
          {history.length === 0 ? (
            <div className="mt-4 border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
              Belum ada berkas data dukung yang diterapkan pada sesi ini. Unduh Template Excel di atas untuk memulai, atau unggah berkas SAKTI/SIMAK-BMN Anda.
            </div>
          ) : (
            <div className="mt-3 divide-y divide-slate-200 border border-slate-200">
              {history.map((h) => (
                <div key={h.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-slate-900">{h.fileName}</div>
                    <div className="text-[11px] text-slate-500">
                      {h.targetLabel} · {h.sectionsCount} modul · {h.changesCount} item berubah
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-slate-500">{h.timestamp}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
