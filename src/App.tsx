import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  Building2,
  CalendarRange,
  Check,
  Cloud,
  CloudOff,
  CloudUpload,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  PackageCheck,
  Plus,
  Printer,
  Upload,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BmnEditor, isBmnModule, type BmnTab } from './components/BmnEditor.tsx';
import { CaLKEditor, isCaLKModule, type CaLKTab } from './components/CaLKEditor.tsx';
import { DocumentPreview } from './components/DocumentPreview.tsx';
import { ImportDataPanel } from './components/ImportDataPanel.tsx';
import { NewPeriodModal } from './components/NewPeriodModal.tsx';
import { ProgressDashboard } from './components/ProgressDashboard.tsx';
import { SatkerSettingsPanel } from './components/SatkerSettingsPanel.tsx';
import { exportReportToExcel } from './exports/excelExport.ts';
import { exportReportToPdf } from './exports/pdfExport.ts';
import { formatPeriodLabel } from './lib/calculations.ts';
import { auth, googleProvider, testConnection } from './lib/firebase.ts';
import { evaluateReportProgress } from './lib/progress.ts';
import {
  loadCloudWorkspace,
  loadLocalWorkspace,
  saveLocalWorkspace,
  saveReportToCloud,
  saveSatkerToCloud,
} from './lib/repository.ts';
import { createBlankReportWorkspace } from './lib/seedData.ts';
import type {
  ModuleKey,
  PeriodType,
  ReportFinalizationInfo,
  ReportStatus,
  ReportWorkspaceData,
  SatkerProfile,
} from './lib/types.ts';

type MainSection = 'dashboard' | 'calk' | 'bmn' | 'import' | 'preview' | 'satker';

const STATUS_BADGE_LABEL: Record<ReportStatus, string> = {
  draft: 'DRAF',
  review: 'REVIU',
  final: 'FINAL',
};

export default function App() {
  const initialLocal = useMemo(() => loadLocalWorkspace(), []);
  const [satker, setSatker] = useState<SatkerProfile>(initialLocal.satker);
  const [reports, setReports] = useState<ReportWorkspaceData[]>(initialLocal.reports);
  const [activeReportId, setActiveReportId] = useState<string>(initialLocal.reports[0]?.id ?? '');

  const [section, setSection] = useState<MainSection>('dashboard');
  const [calkTab, setCalkTab] = useState<CaLKTab>('calk_identitas');
  const [bmnTab, setBmnTab] = useState<BmnTab>('bmn_ringkasan');
  const [periodFilter, setPeriodFilter] = useState<PeriodType | 'semua'>('semua');

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [newPeriodOpen, setNewPeriodOpen] = useState(false);
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [isCloudSyncing, setIsCloudSyncing] = useState(false);
  const knownCloudSatkerIds = useRef<Set<string>>(new Set());
  const knownCloudReportIds = useRef<Set<string>>(new Set());

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 4000);
  };

  // Startup connection validation & Auth subscription
  useEffect(() => {
    const connectionCheck = testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        knownCloudSatkerIds.current = new Set();
        knownCloudReportIds.current = new Set();
        return;
      }

      const reachable = await connectionCheck;
      if (!reachable) {
        showToast('Koneksi Cloud Firestore sedang offline. Perubahan disimpan di browser lokal.');
        return;
      }

      try {
        setIsCloudSyncing(true);
        const cloudData = await loadCloudWorkspace(nextUser.uid);
        knownCloudSatkerIds.current = cloudData.existingSatkerIds;
        knownCloudReportIds.current = cloudData.existingReportIds;
        if (cloudData.satker) {
          setSatker(cloudData.satker);
        }
        if (cloudData.reports.length > 0) {
          setReports(cloudData.reports);
          setActiveReportId(cloudData.reports[0].id);
          showToast(`Data cloud dimuat (${cloudData.reports.length} periode laporan).`);
        }
      } catch (err) {
        console.warn('Sinkronisasi cloud tertunda, menggunakan data lokal:', err);
        showToast('Gagal memuat data cloud sementara. Aplikasi tetap berjalan dengan data lokal.');
      } finally {
        setIsCloudSyncing(false);
      }
    });
    return unsub;
  }, []);

  // Persist local state whenever satker or reports change
  useEffect(() => {
    saveLocalWorkspace(satker, reports);
  }, [satker, reports]);

  const activeReport = useMemo(
    () => reports.find((r) => r.id === activeReportId) ?? reports[0],
    [reports, activeReportId],
  );

  const filteredReports = useMemo(() => {
    if (periodFilter === 'semua') return reports;
    return reports.filter((r) => r.periodType === periodFilter);
  }, [reports, periodFilter]);

  const progress = useMemo(
    () => (activeReport ? evaluateReportProgress(activeReport, satker) : null),
    [activeReport, satker],
  );

  const activePeriodInfo = activeReport
    ? formatPeriodLabel(activeReport.periodType, activeReport.periodValue, activeReport.fiscalYear)
    : null;

  const handleUpdateActiveReport = (
    updater: (prev: ReportWorkspaceData) => ReportWorkspaceData,
  ) => {
    setReports((prevList) =>
      prevList.map((item) =>
        item.id === activeReport?.id
          ? { ...updater(item), updatedAtIso: new Date().toISOString() }
          : item,
      ),
    );
  };

  const handleNavigateModule = (moduleKey: ModuleKey) => {
    if (isCaLKModule(moduleKey)) {
      setCalkTab(moduleKey);
      setSection('calk');
    } else if (isBmnModule(moduleKey)) {
      setBmnTab(moduleKey);
      setSection('bmn');
    }
  };

  const handleStatusChange = (
    nextStatus: ReportStatus,
    finalization?: ReportFinalizationInfo,
  ) => {
    handleUpdateActiveReport((prev) => ({
      ...prev,
      status: nextStatus,
      finalization: nextStatus === 'final' ? finalization : undefined,
    }));
    const labelMap: Record<ReportStatus, string> = {
      draft: 'Draf Penyusunan',
      review: 'Siap Reviu Internal',
      final: 'Final & Terkunci',
    };
    if (nextStatus === 'final' && finalization) {
      showToast(
        `Status laporan diperbarui menjadi FINAL oleh ${finalization.role}.`,
      );
      return;
    }
    showToast(`Status laporan diperbarui menjadi: ${labelMap[nextStatus]}`);
  };

  const handleCreatePeriod = (params: {
    periodType: PeriodType;
    periodValue: number;
    fiscalYear: number;
    copyFromId?: string;
  }) => {
    const sourceReport = params.copyFromId
      ? reports.find((r) => r.id === params.copyFromId)
      : undefined;
    const newId = `rep-${params.fiscalYear}-${params.periodType.slice(0, 3)}-${params.periodValue}-${Date.now().toString().slice(-4)}`;
    const created = createBlankReportWorkspace({
      id: newId,
      ownerId: user?.uid ?? satker.ownerId,
      satkerId: satker.id,
      periodType: params.periodType,
      periodValue: params.periodValue,
      fiscalYear: params.fiscalYear,
      copyFrom: sourceReport,
    });
    setReports((prev) => [created, ...prev]);
    setActiveReportId(created.id);
    setPeriodFilter('semua');
    setSection('dashboard');
    showToast(`Periode baru "${created.title}" berhasil dibuat.`);
  };

  const handleSaveToCloud = async () => {
    if (!user || !activeReport) return;
    try {
      setIsCloudSyncing(true);
      const isNewSatker = !knownCloudSatkerIds.current.has(satker.id);
      await saveSatkerToCloud({ ...satker, ownerId: user.uid }, user.uid, isNewSatker);
      knownCloudSatkerIds.current.add(satker.id);

      const isNewReport = !knownCloudReportIds.current.has(activeReport.id);
      await saveReportToCloud(
        { ...activeReport, ownerId: user.uid, satkerId: satker.id },
        { ...satker, ownerId: user.uid },
        user.uid,
        isNewReport,
      );
      knownCloudReportIds.current.add(activeReport.id);
      showToast(`"${activeReport.title}" berhasil disinkronkan ke Firestore.`);
    } catch (err) {
      console.error(err);
      showToast('Gagal menyimpan ke Cloud Firestore. Periksa koneksi atau status verifikasi email.');
    } finally {
      setIsCloudSyncing(false);
    }
  };

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error(err);
      showToast('Proses masuk Google dibatalkan atau terblokir popup browser.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    showToast('Keluar dari akun cloud. Perubahan tetap tersimpan secara lokal.');
  };

  const handleExportExcel = async () => {
    if (!activeReport) return;
    try {
      setIsExportingExcel(true);
      const filename = await exportReportToExcel(activeReport, satker);
      showToast(`File Excel resmi berhasil diunduh: ${filename}`);
    } catch (err) {
      console.error(err);
      showToast('Gagal mengekspor file Excel.');
    } finally {
      setIsExportingExcel(false);
    }
  };

  const handleExportPdf = () => {
    if (!activeReport) return;
    try {
      const filename = exportReportToPdf(activeReport, satker);
      showToast(`File PDF resmi berhasil diunduh: ${filename}`);
    } catch (err) {
      console.error(err);
      showToast('Gagal mengekspor file PDF.');
    }
  };

  const sectionTitleMap: Record<MainSection, string> = {
    dashboard: 'Dashboard Monitoring Progres',
    calk: 'Editor CaLK',
    bmn: 'Editor Laporan BMN',
    import: 'Import Data Dukung',
    preview: 'Pratinjau & Ekspor Resmi',
    satker: 'Profil Satker & Penandatangan',
  };

  const navItems: Array<{ key: MainSection; label: string; icon: React.ReactNode }> = [
    {
      key: 'dashboard',
      label: 'Dashboard Progres',
      icon: <LayoutDashboard className="h-4 w-4" />,
    },
    {
      key: 'calk',
      label: 'Penyusunan CaLK',
      icon: <FolderKanban className="h-4 w-4" />,
    },
    {
      key: 'bmn',
      label: 'Laporan BMN (LBMN)',
      icon: <PackageCheck className="h-4 w-4" />,
    },
    {
      key: 'import',
      label: 'Import Data Dukung',
      icon: <Upload className="h-4 w-4" />,
    },
    {
      key: 'preview',
      label: 'Pratinjau & Ekspor',
      icon: <Printer className="h-4 w-4" />,
    },
    {
      key: 'satker',
      label: 'Profil Satker',
      icon: <Building2 className="h-4 w-4" />,
    },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      {/* Brand */}
      <div className="border-b border-slate-800 px-5 py-4">
        <div className="flex items-center justify-between">
          <div className="text-sm font-extrabold tracking-tight text-white">
            SIMPEL CaLK &amp; BMN
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="inline-flex h-8 w-8 items-center justify-center text-slate-400 hover:text-white lg:hidden"
            aria-label="Tutup Menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-1 truncate text-xs text-slate-400">
          {satker.namaSatker} ({satker.kodeSatker})
        </div>
      </div>

      {/* Menu Utama */}
      <nav className="space-y-1 border-b border-slate-800 p-3">
        {navItems.map((item) => {
          const active = section === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setSection(item.key);
                setMobileMenuOpen(false);
              }}
              className={`flex h-10 w-full items-center gap-3 px-3 text-left text-xs font-semibold transition-colors ${
                active
                  ? 'bg-blue-800 text-white'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Pemilih Periode Pelaporan */}
      <div className="flex min-h-0 flex-1 flex-col p-3">
        <div className="mb-2 flex items-center justify-between px-1">
          <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
            <CalendarRange className="h-3.5 w-3.5" />
            Periode Laporan
          </span>
          <button
            type="button"
            onClick={() => setNewPeriodOpen(true)}
            className="inline-flex h-7 items-center gap-1 bg-slate-800 px-2 text-[11px] font-semibold text-white hover:bg-blue-800"
          >
            <Plus className="h-3 w-3" />
            Baru
          </button>
        </div>

        {/* Filter Periode: Bulanan, Triwulanan, Semesteran, Tahunan */}
        <div className="mb-2 grid grid-cols-3 gap-1">
          {(
            [
              ['semua', 'Semua'],
              ['bulanan', 'Bulanan'],
              ['triwulanan', 'Triwulan'],
              ['semesteran', 'Semester'],
              ['tahunan', 'Tahunan'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setPeriodFilter(key)}
              className={`h-7 px-1.5 text-[11px] font-medium transition-colors ${
                periodFilter === key
                  ? 'bg-amber-400 font-bold text-slate-950'
                  : 'bg-slate-800/70 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 space-y-1 overflow-y-auto pr-0.5">
          {filteredReports.length === 0 ? (
            <div className="border border-slate-800 p-3 text-xs text-slate-400">
              Belum ada laporan untuk periode ini. Klik &quot;+ Baru&quot; untuk membuat.
            </div>
          ) : (
            filteredReports.map((rep) => {
              const pInfo = formatPeriodLabel(rep.periodType, rep.periodValue, rep.fiscalYear);
              const prog = evaluateReportProgress(rep, satker);
              const isSelected = rep.id === activeReport?.id;

              return (
                <button
                  key={rep.id}
                  type="button"
                  onClick={() => {
                    setActiveReportId(rep.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full border p-2.5 text-left transition-colors ${
                    isSelected
                      ? 'border-blue-500 bg-slate-800 text-white'
                      : 'border-slate-800 bg-slate-900/40 text-slate-300 hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold">{pInfo.shortLabel}</span>
                    <span className="font-mono text-[11px] font-semibold text-amber-300 tabular-nums">
                      {prog.overallPercent}%
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
                    <span>{pInfo.periodKindBadge}</span>
                    <span className="font-semibold uppercase">
                      {STATUS_BADGE_LABEL[rep.status]}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Status Cloud & Akun */}
      <div className="border-t border-slate-800 p-3">
        {user ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate text-slate-300" title={user.email ?? ''}>
                {user.email}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                title="Keluar Akun"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center text-slate-400 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
            <button
              type="button"
              disabled={isCloudSyncing}
              onClick={handleSaveToCloud}
              className="flex h-9 w-full items-center justify-center gap-2 bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-60"
            >
              <CloudUpload className="h-3.5 w-3.5" />
              {isCloudSyncing ? 'Menyimpan...' : 'Simpan ke Cloud'}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleSignIn}
            className="flex h-9 w-full items-center justify-center gap-2 border border-slate-700 bg-slate-800 px-3 text-xs font-semibold text-slate-100 hover:bg-slate-700"
          >
            <LogIn className="h-3.5 w-3.5" />
            Masuk Google &amp; Sinkron Cloud
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Sidebar Desktop */}
      <aside className="no-print hidden w-64 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Drawer Mobile */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div className="w-72 max-w-[85vw]">{sidebarContent}</div>
          <div
            className="flex-1 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar Contract (3 Zona: Kiri Breadcrumb, Kanan Maks 2 Aksi Ekspor Utama) */}
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka Menu"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex min-w-0 items-center gap-2 text-xs sm:text-sm">
              <span className="hidden font-mono font-semibold text-slate-500 md:inline">
                {satker.kodeSatker}
              </span>
              <span className="hidden text-slate-300 md:inline">/</span>
              <span className="hidden truncate font-semibold text-slate-800 sm:inline">
                {activePeriodInfo?.shortLabel ?? 'Pilih Periode'}
              </span>
              <span className="hidden text-slate-300 sm:inline">/</span>
              <span className="truncate font-bold text-blue-900">
                {sectionTitleMap[section]}
              </span>
              {activeReport && (
                <span
                  className={`hidden shrink-0 border px-2 py-0.5 text-[11px] font-bold uppercase md:inline-flex ${
                    activeReport.status === 'final'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : activeReport.status === 'review'
                        ? 'border-blue-200 bg-blue-50 text-blue-900'
                        : 'border-slate-200 bg-slate-100 text-slate-700'
                  }`}
                >
                  {STATUS_BADGE_LABEL[activeReport.status]}
                </span>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {user && (
              <span className="hidden items-center gap-1 text-xs font-medium text-emerald-700 xl:inline-flex">
                <Cloud className="h-3.5 w-3.5" />
                Cloud Aktif
              </span>
            )}
            <button
              type="button"
              disabled={!activeReport || isExportingExcel}
              onClick={handleExportExcel}
              className="inline-flex h-10 shrink-0 items-center gap-2 border border-slate-300 bg-white px-3.5 text-xs font-semibold whitespace-nowrap text-slate-800 hover:bg-slate-50 disabled:opacity-50"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
              <span className="hidden sm:inline">
                {isExportingExcel ? 'Ekspor...' : 'Ekspor Excel'}
              </span>
              <span className="sm:hidden">Excel</span>
            </button>
            <button
              type="button"
              disabled={!activeReport}
              onClick={handleExportPdf}
              className="inline-flex h-10 shrink-0 items-center gap-2 bg-blue-900 px-3.5 text-xs font-semibold whitespace-nowrap text-white hover:bg-blue-800 disabled:opacity-50"
            >
              <FileText className="h-4 w-4" />
              <span className="hidden sm:inline">Ekspor PDF</span>
              <span className="sm:hidden">PDF</span>
            </button>
          </div>
        </header>

        {/* Indikator Mode Lokal saat belum masuk Google/Cloud */}
        {!user && (
          <div className="no-print border-b border-amber-200 bg-amber-50/75 px-4 py-2 sm:px-6">
            <div className="mx-auto flex max-w-7xl items-center">
              <div
                role="status"
                className="inline-flex items-center gap-2 border border-amber-200 bg-amber-100/80 px-2.5 py-1 text-xs font-medium text-amber-900"
              >
                <CloudOff className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                <span>
                  Mode Lokal (Data tersimpan di browser ini. Masuk Google untuk sinkronisasi otomatis)
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Konten Utama */}
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          {!activeReport || !progress ? (
            <div className="border border-slate-200 bg-white p-8 text-center">
              <h2 className="text-base font-bold text-slate-900">Belum Ada Periode Laporan</h2>
              <p className="mt-1 text-sm text-slate-600">
                Buat periode laporan Bulanan, Triwulanan, Semesteran, atau Tahunan untuk mulai menyusun CaLK &amp; BMN.
              </p>
              <button
                type="button"
                onClick={() => setNewPeriodOpen(true)}
                className="mt-4 inline-flex h-10 items-center gap-2 bg-blue-900 px-4 text-xs font-semibold text-white"
              >
                <Plus className="h-4 w-4" />
                Buat Periode Pertama
              </button>
            </div>
          ) : (
            <>
              {section === 'dashboard' && (
                <ProgressDashboard
                  report={activeReport}
                  satker={satker}
                  progress={progress}
                  onNavigateModule={handleNavigateModule}
                  onStatusChange={handleStatusChange}
                  onOpenPreview={() => setSection('preview')}
                />
              )}

              {section === 'calk' && (
                <CaLKEditor
                  report={activeReport}
                  satkerKode={satker.kodeSatker}
                  activeTab={calkTab}
                  onSelectTab={setCalkTab}
                  onChange={handleUpdateActiveReport}
                />
              )}

              {section === 'bmn' && (
                <BmnEditor
                  report={activeReport}
                  activeTab={bmnTab}
                  onSelectTab={setBmnTab}
                  onChange={handleUpdateActiveReport}
                />
              )}

              {section === 'import' && (
                <ImportDataPanel
                  report={activeReport}
                  satker={satker}
                  onApplyReport={(updated) => handleUpdateActiveReport(() => updated)}
                  onNotify={showToast}
                  onOpenDashboard={() => setSection('dashboard')}
                />
              )}

              {section === 'preview' && (
                <DocumentPreview
                  report={activeReport}
                  satker={satker}
                  onExportExcel={handleExportExcel}
                  onExportPdf={handleExportPdf}
                  isExportingExcel={isExportingExcel}
                />
              )}

              {section === 'satker' && (
                <SatkerSettingsPanel
                  satker={satker}
                  onSave={(updated) => {
                    setSatker(updated);
                    showToast('Profil Satker dan pejabat penandatangan diperbarui.');
                  }}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Modal Buat Periode Baru */}
      <NewPeriodModal
        open={newPeriodOpen}
        existingReports={reports}
        onClose={() => setNewPeriodOpen(false)}
        onCreate={handleCreatePeriod}
      />

      {/* Toast Umpan Balik */}
      {toastMessage && (
        <div className="no-print fixed right-4 bottom-4 z-50 flex max-w-[min(28rem,calc(100vw-2rem))] items-start gap-2.5 border border-slate-800 bg-slate-900 px-4 py-3 text-xs font-medium text-white">
          <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span className="min-w-0 [overflow-wrap:anywhere]">{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
